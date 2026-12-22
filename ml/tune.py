"""Choose every threshold on INSTANCE dev earthquakes and noise. Türkiye is not touched here.

Usage: python ml/tune.py checkpoints/RUN/best.pt [dipses] [phasenet] [stalta]  -> ml/results/tuned.json
"""
import itertools, json, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pandas as pd
from score import score_window, prf

ZONE = (1000, 11900); N_EV, N_NO = 3000, 1500
STA, LTA = (0.3, 0.5, 1.0, 2.0), (3.0, 5.0, 8.0, 10.0)
BANDS = ((1, 10), (1, 20), (2, 12), (3, 15), (5, 20)); ON = (2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 13, 17, 22, 30); OFF = (0.3, 0.5, 0.7, 0.85); SHIFT = (0, 10, 20, 30, 45, 60)
PHASENETS = ("instance", "original", "stead")


def dev_set(split="dev"):
    t = pd.read_pickle(f"data/instance/{split}.pkl"); x = np.load(f"data/instance/{split}.npy", mmap_mode="r"); rng = np.random.default_rng(7)
    e = np.flatnonzero((t.kind == "event") & (t.trace_P_arrival_sample >= ZONE[0] + 100)); o = np.flatnonzero(t.kind == "noise")
    e = np.sort(rng.choice(e, min(N_EV, len(e)), replace=False)); o = np.sort(rng.choice(o, min(N_NO, len(o)), replace=False)); i = np.r_[e, o]
    P = [[int(p)] if p == p else [] for p in t.trace_P_arrival_sample.values[i]]; S = [[int(p)] if p == p else [] for p in t.trace_S_arrival_sample.values[i]]
    return np.stack([x[k] for k in i]).astype(np.float32), P, S, t.iloc[i].reset_index(drop=True)


def total(picks, P, onset=True, zone=ZONE):
    c = np.zeros(3); res = []
    for k, p in zip(picks, P):
        *a, r = score_window(k, p, zone, onset); c += a; res += r
    return c, res


def best_threshold(curve, P, onset=True, grid=(0.01, 0.02, 0.03, *np.round(np.arange(0.05, 0.96, 0.05), 2))):
    from pick import picks_peaks
    r = [(prf(total([[k for k, _ in picks_peaks(c, t)] for c in curve], P, onset)[0]), float(t)) for t in grid]
    return max(r, key=lambda a: a[0]["f1"]), r


def stalta_job(a):
    from pick import stalta, picks_trigger
    file, every, band, sta, lta = a; z = np.load(file, mmap_mode="r"); P = json.load(open(file + ".json")); n = {}
    for i in range(0, len(P), 200 * every):                               # small pieces keep memory low
        p = P[i:i + 200 * every:every]; r = stalta(z[i:i + 200 * every:every], band, sta, lta)
        for on, off in itertools.product(ON, OFF):
            pk = [[k for k, _ in picks_trigger(q, on, off * on)] for q in r]
            # triggers come late by a nearly constant time; let the baseline correct for it
            for shift in SHIFT: n[on, off, shift] = n.get((on, off, shift), 0) + total([[k - shift for k in v] for v in pk], p)[0]
    (on, off, shift), c = max(n.items(), key=lambda q: prf(q[1])["f1"])
    return prf(c), dict(band=band, sta=sta, lta=lta, on=on, off=off * on, shift=shift)


if __name__ == "__main__":
    import pick
    from pathlib import Path
    ckpt, what = sys.argv[1].replace("\\", "/"), sys.argv[2:] or ["dipses", "phasenet", "stalta"]
    J = Path("ml/results/tuned.json"); t0 = time.time(); X, P, S, _ = dev_set()
    # many earthquakes have no S mark; there an S pick is neither right nor wrong
    hasS = [i for i in range(len(P)) if S[i] or not P[i]]

    def save(k, v):
        d = json.load(open(J)) if J.exists() else {}
        d[k] = v; json.dump(d, open(J, "w"), indent=1); print(k, json.dumps(v), round(time.time() - t0), "s", flush=True)

    def curves(k, y, **extra):
        (b, th), sweep = best_threshold(y[:, 0], P); (bs, ts), _ = best_threshold(y[hasS, 1], [S[i] for i in hasS], onset=False)
        save(k, dict(**extra, p_threshold=th, dev_p=b, s_threshold=ts, dev_s=bs, sweep=[(t, round(r["f1"], 4)) for r, t in sweep]))

    if "dipses" in what: curves("dipses", pick.dipses(pick.load(ckpt), X), checkpoint=ckpt)
    if "phasenet" in what:
        for w in PHASENETS if len(what) == 1 or "-" not in what[-1] else what[-1][1:].split(","): curves(f"phasenet_{w}", pick.phasenet(w, X))
    if "stalta" in what:
        # every third window is enough to rank the 80 filter/window settings; the best ten are then compared on all windows
        F = "data/instance/dev-z.npy"; np.save(F, X[:, 0]); json.dump(P, open(F + ".json", "w")); del X
        with ProcessPoolExecutor(5) as ex:
            r = sorted(ex.map(stalta_job, [(F, 3, *g) for g in itertools.product(BANDS, STA, LTA)]), key=lambda b: -b[0]["f1"])[:10]
            r = max(ex.map(stalta_job, [(F, 1, b[1]["band"], b[1]["sta"], b[1]["lta"]) for b in r]), key=lambda b: b[0]["f1"])
        save("stalta", dict(settings=r[1], dev_p=r[0], grid=dict(bands=BANDS, sta=STA, lta=LTA, on=ON, off=OFF, shift=SHIFT)))
