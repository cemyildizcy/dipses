"""Train the picker on INSTANCE train earthquakes; dev earthquakes only choose the checkpoint.

Usage: python ml/train.py RUN_NAME [steps] [key=value ...]
"""
import json, sys, time, queue, threading
from pathlib import Path
import numpy as np, pandas as pd, torch, torch.nn.functional as F
from model import Dipses, N

RUN = sys.argv[1]; STEPS = int(sys.argv[2]) if len(sys.argv) > 2 else 20000
cfg = dict(bs=256, lr=2e-3, wd=1e-2, sigma=10.0, noise=0.4, stack=0.15, drop=0.1, seed=1, data="train")
for a in sys.argv[3:]:
    k, v = a.split("="); cfg[k] = type(cfg[k])(v)
OUT = Path("checkpoints") / RUN; OUT.mkdir(parents=True, exist_ok=True)
dev_ = "cuda"
torch.manual_seed(cfg["seed"])


class Split:
    def __init__(s, name):
        names = name.split("+"); s.xs = [np.load(f"data/instance/{n}.npy", mmap_mode="r") for n in names]
        t = pd.concat([pd.read_pickle(f"data/instance/{n}.pkl") for n in names], ignore_index=True)
        s.at = [(k, i) for k, x in enumerate(s.xs) for i in range(len(x))]; assert len(s.at) == len(t)
        s.ev = np.flatnonzero(t.kind == "event"); s.no = np.flatnonzero(t.kind == "noise")
        s.p = t.trace_P_arrival_sample.fillna(-1).values.astype(int); s.s = t.trace_S_arrival_sample.fillna(-1).values.astype(int)

    def crop(s, i, rng, train=True):
        """One window with P and S positions relative to it (-9999 if absent)."""
        p, q = s.p[i], s.s[i]
        if p < 0:
            a = int(rng.integers(0, 12000 - N))
        else:
            u = rng.random()
            if u < 0.8: a = p - int(rng.integers(100, N - 60))          # P somewhere in the window
            elif u < 0.92 and q > 0: a = q - int(rng.integers(100, max(101, min(q - p, N - 60))))  # S, usually without its P
            else: a = int(rng.integers(0, 12000 - N))
            a = max(a, -(p - 60)) if p > 60 else max(a, 0)
        a = min(a, 12000 - N)
        # before the start of the recording the noise is mirrored, so P can also sit late in the window
        w = np.abs(np.arange(a, a + N)) if a < 0 else slice(a, a + N)
        k, j = s.at[i]
        return s.xs[k][j][:, w], p - a if p >= 0 else -9999, q - a if q >= 0 else -9999

    def batch(s, n, rng):
        nn = int(n * 0.2); ids = np.concatenate([rng.choice(s.ev, n - nn), rng.choice(s.no, nn)])
        c = [s.crop(i, rng) for i in ids]
        extra = [s.crop(i, rng) for i in rng.choice(s.no, n // 2)]
        return tuple(torch.from_numpy(np.stack([np.asarray(z[k]) for z in c])) for k in range(3)) + (torch.from_numpy(np.stack([e[0] for e in extra])),)


def labels(p, s, sigma):
    t = torch.arange(N, device=p.device)[None]
    g = lambda c: torch.exp(-0.5 * ((t - c[:, None]) / sigma) ** 2) * (c[:, None] > -1000)
    P, S = g(p), g(s); tot = (P + S).clamp(min=1); P, S = P / tot, S / tot
    # S not marked by the analyst: after P we do not know, so those samples do not count
    m = ~((s[:, None] < -5000) & (p[:, None] > -5000) & (t > p[:, None] + 100))
    return torch.stack([P, S, 1 - P - S], 1), m.float()


def augment(x, y, m, extra):
    B = len(x); r = lambda *s: torch.rand(*s, device=x.device)
    x = x - x.mean(2, keepdim=True); rms = lambda z: z.pow(2).mean((1, 2), keepdim=True).sqrt() + 1e-6
    x = x / rms(x)
    # real noise from other stations, from faint to as strong as the whole window
    e = extra[torch.randint(len(extra), (B,), device=x.device)]; e = e - e.mean(2, keepdim=True)
    x = x + e / rms(e) * 10 ** (-2 * r(B, 1, 1)) * (r(B, 1, 1) < cfg["noise"])
    # two earthquakes in one window
    j = torch.randperm(B, device=x.device); on = (r(B, 1, 1) < cfg["stack"]).float()
    x = x + on * x[j] * 10 ** (-1.5 * r(B, 1, 1))
    y2 = torch.maximum(y, on * y[j]); y2[:, 2] = 0; ps = y2[:, :2].sum(1, keepdim=True).clamp(min=1)
    y = torch.cat([y2[:, :2] / ps, 1 - (y2[:, :2] / ps).sum(1, keepdim=True)], 1); m = m * torch.where(on[:, 0] > 0, m[j], torch.ones_like(m))
    # turn the horizontal components
    a = r(B) * 2 * np.pi; c, s = torch.cos(a)[:, None], torch.sin(a)[:, None]
    h = torch.stack([x[:, 0], c * x[:, 1] - s * x[:, 2], s * x[:, 1] + c * x[:, 2]], 1); x = torch.where(r(B, 1, 1) < 0.3, h, x)
    x = x * torch.sign(r(B, 1, 1) - 0.5)
    x = x * (r(B, 3, 1) > 0.03)                                             # dead component
    t = torch.arange(N, device=x.device)[None, None]; g0 = (r(B, 1, 1) * N); gl = r(B, 1, 1) * 400
    x = torch.where((r(B, 1, 1) < 0.04) & (t > g0) & (t < g0 + gl), torch.zeros_like(x), x)   # data gap
    return x, y, m


def loss_fn(logit, y, m): return (-(y * F.log_softmax(logit.float(), 1)).sum(1) * m).sum() / m.sum()


def main():
    tr, dv = Split(cfg["data"]), Split("dev")
    q = queue.Queue(12)
    def feed(seed):
        rng = np.random.default_rng([cfg["seed"], seed])
        while True: q.put(tr.batch(cfg["bs"], rng))
    for i in range(4): threading.Thread(target=feed, args=(i,), daemon=True).start()
    rng = np.random.default_rng(0); val = [dv.batch(256, rng) for _ in range(16)]     # fixed dev windows
    net = Dipses(drop=cfg["drop"]).to(dev_); ema = Dipses(drop=0).to(dev_).eval(); ema.load_state_dict(net.state_dict())
    print(RUN, cfg, sum(p.numel() for p in net.parameters()), "parameters;", len(tr.ev), "event and", len(tr.no), "noise traces", flush=True)
    opt = torch.optim.AdamW(net.parameters(), cfg["lr"], weight_decay=cfg["wd"])
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, cfg["lr"], STEPS, pct_start=0.1)
    log, best, t0, run = [], 9, time.time(), 0.0
    for step in range(1, STEPS + 1):
        x, p, s, e = (z.to(dev_, non_blocking=True) for z in q.get()); x, e = x.float(), e.float()
        y, m = labels(p, s, cfg["sigma"]); x, y, m = augment(x, y, m, e)
        with torch.autocast("cuda", torch.bfloat16): out = net.logits(x)
        l = loss_fn(out, y, m); opt.zero_grad(set_to_none=True); l.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); sch.step(); run += l.item()
        with torch.no_grad():
            d = min(0.999, step / (step + 10))
            for a, b in zip(ema.state_dict().values(), net.state_dict().values()):
                a.mul_(d).add_(b, alpha=1 - d) if a.is_floating_point() else a.copy_(b)
        if step % 1000 == 0 or step == STEPS:
            with torch.no_grad():
                v = np.mean([loss_fn(ema.logits(x.to(dev_).float()), *labels(p.to(dev_), s.to(dev_), cfg["sigma"])).item() for x, p, s, _ in val])
            log.append(dict(step=step, train=round(run / 1000, 5), dev=round(float(v), 5), minutes=round((time.time() - t0) / 60, 1))); run = 0
            print(json.dumps(log[-1]), flush=True); json.dump(dict(cfg=cfg, steps=STEPS, log=log), open(OUT / "log.json", "w"))
            if v < best: best = v; torch.save(ema.state_dict(), OUT / "best.pt")
    print("DONE", RUN, "best dev loss", round(float(best), 5), flush=True)


if __name__ == "__main__":
    main()
