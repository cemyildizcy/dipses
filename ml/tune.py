"""Choose every threshold on INSTANCE dev earthquakes and noise. Türkiye is not touched here.

Usage: python ml/tune.py checkpoints/RUN/best.pt  -> ml/results/tuned.json
"""
import itertools, json, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pandas as pd
from score import score_window, prf

ZONE = (1000, 11900); N_EV, N_NO = 3000, 1500
STA, LTA = (0.3, 0.5, 1.0, 2.0), (5.0, 8.0, 10.0)
BANDS = ((1, 10), (1, 20), (2, 12), (3, 15), (5, 20)); ON = (2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 13, 17, 22, 30); OFF = (0.3, 0.5, 0.7)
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


def best_threshold(curve, P, onset=True, grid=np.round(np.arange(0.05, 0.96, 0.05), 2)):
    from pick import picks_peaks
    r = [(prf(total([[k for k, _ in picks_peaks(c, t)] for c in curve], P, onset)[0]), float(t)) for t in grid]
    return max(r, key=lambda a: a[0]["f1"]), r


def stalta_job(a):
    from pick import stalta, picks_trigger
    z, P, band, sta, lta = a; r = stalta(z, band, sta, lta); best = []
    for on, off in itertools.product(ON, OFF):
        pk = [[k for k, _ in picks_trigger(q, on, off * on)] for q in r]
        # triggers come late by a nearly constant time; let the baseline correct for it
        for shift in (0, 10, 20, 30, 45, 60):
            c, _ = total([[k - shift for k in p] for p in pk], P); best.append((prf(c), dict(band=band, sta=sta, lta=lta, on=on, off=off * on, shift=shift)))
    return max(best, key=lambda b: b[0]["f1"])


if __name__ == "__main__":
    import pick
    t0 = time.time(); X, P, S, _ = dev_set(); print(X.shape, "dev windows", flush=True); out = {}
    net = pick.load(sys.argv[1]); y = pick.dipses(net, X); (b, th), all_ = best_threshold(y[:, 0], P); (bs, ts), _ = best_threshold(y[:, 1], S, onset=False)
    out["dipses"] = dict(checkpoint=sys.argv[1], p_threshold=th, dev_p=b, s_threshold=ts, dev_s=bs, sweep=[(t, round(r["f1"], 4)) for r, t in all_]); print("dipses", out["dipses"], flush=True)
    if "--fast" in sys.argv: sys.exit()
    for w in PHASENETS:
        y = pick.phasenet(w, X); (b, th), _ = best_threshold(y[:, 0], P); (bs, ts), _ = best_threshold(y[:, 1], S, onset=False)
        out[f"phasenet_{w}"] = dict(p_threshold=th, dev_p=b, s_threshold=ts, dev_s=bs); print(w, out[f"phasenet_{w}"], round(time.time() - t0), "s", flush=True)
    # every third window is enough to rank 180 filter/window settings; the best ten are then compared on all windows
    Z = X[:, 0]; third = slice(None, None, 3); grid = list(itertools.product(BANDS, STA, LTA))
    with ProcessPoolExecutor(6) as ex:
        r = sorted(ex.map(stalta_job, [(Z[third], P[third], *g) for g in grid]), key=lambda b: -b[0]["f1"])[:10]
        top = list({(b[1]["band"], b[1]["sta"], b[1]["lta"]) for b in r})
        r = max(ex.map(stalta_job, [(Z, P, *g) for g in top]), key=lambda b: b[0]["f1"])
    out["stalta"] = dict(settings=r[1], dev_p=r[0], grid=dict(bands=BANDS, sta=STA, lta=LTA, on=ON, off=OFF)); print("stalta", out["stalta"], round(time.time() - t0), "s", flush=True)
    json.dump(out, open("ml/results/tuned.json", "w"), indent=1)
