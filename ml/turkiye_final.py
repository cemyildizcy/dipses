"""The Türkiye test. Run once, after the protocol in Verification.md is written and committed.

Reads the frozen settings in ml/results/tuned.json and refuses to run a second time.
Usage: python ml/turkiye_final.py          (parts `reviewed` and `test`)
       python ml/turkiye_final.py smoke    (one other day, to see that the code runs)
"""
import hashlib, json, sys, time
from pathlib import Path
import numpy as np
import pick
from pick import picks_peaks, picks_trigger, stalta
from score import score_window, prf, bootstrap, f1

SMOKE = "smoke" in sys.argv
OUT = Path("ml/results/turkiye-smoke.json" if SMOKE else "ml/results/turkiye-test.json")
if __name__ != "__main__": raise ImportError("run this file directly; it is the one-time final test")
if not SMOKE and OUT.exists(): sys.exit("The final test has already been run. Its result stands.")
T = json.load(open("ml/results/tuned.json")); ROOT = Path("data/turkiye"); ZONE = (1000, 11900); W = 12000
METHODS = ["dipses"] + [k for k in T if k.startswith("phasenet")] + ["stalta"]
Q = np.load(ROOT / ("smoke" if SMOKE else "test") / "quiet.npy"); NP = Q.shape[2] // W; hours = Q.shape[0] * Q.shape[2] / 100 / 3600


def curves(name, x):
    return pick.dipses(pick.load(T["dipses"]["checkpoint"]), x) if name == "dipses" else pick.phasenet(name.split("_", 1)[1], x)


def st_picks(z, on=None):
    s = T["stalta"]["settings"]; off = s["off"] / s["on"]; on = on or s["on"]
    return [[k - s["shift"] for k, _ in picks_trigger(q, on, off * on)]
            for i in range(0, len(z), 200) for q in stalta(z[i:i + 200], s["band"], s["sta"], s["lta"])]


def run(name, x):
    """P picks and S picks for every recording."""
    if name == "stalta": return st_picks(x[:, 0]), None, None
    y = curves(name, x)
    return ([[k for k, _ in picks_peaks(c, T[name]["p_threshold"])] for c in y[:, 0]], [[k for k, _ in picks_peaks(c, T[name]["s_threshold"])] for c in y[:, 1]], y)


def part(folder):
    D = ROOT / folder; R = json.load(open(D / "records.json")); E = np.load(D / "events.npy"); recs = R["events"]
    # noise: 120 s pieces of the quiet recordings, one for every two earthquake windows, as in dev
    nq = min(len(E) // 2, len(Q) * NP); sel = np.sort(np.random.default_rng(0).choice(len(Q) * NP, nq, replace=False))
    X = np.concatenate([E, np.stack([Q[i // NP][:, (i % NP) * W:(i % NP + 1) * W] for i in sel])])
    P = [[round(p * 100) for p in r["P"]] for r in recs] + [[]] * nq; S = [[round(p * 100) for p in r["S"]] for r in recs] + [[]] * nq
    hasS = [i for i in range(len(P)) if S[i] or not P[i]]; groups = np.array([r["event"] for r in recs] + [-1 - int(i // NP) for i in sel])
    out = dict(windows_requested=R["requested"], event_windows=len(E), earthquakes=len({r["event"] for r in recs}), stations=len({r["sta"] for r in recs}),
               noise_windows=nq, labelled_P=sum(map(len, P)), labelled_S=sum(map(len, S)), first_day=R["days"][0], last_day=R["days"][-1], methods={})
    cnt, detail = {}, {}
    for name in METHODS:
        pp, sp, y = run(name, X)
        if name == "dipses": np.savez_compressed(D / "dipses-curves.npz", y=y.astype(np.float16))
        a = [score_window(k, p, ZONE) for k, p in zip(pp, P)]; res = np.array([v for q in a for v in q[3]]) / 100; cnt[name] = np.array([q[:3] for q in a], float)
        m = dict(P=prf(cnt[name].sum(0)), P_strict=prf(np.array([score_window(k, p, ZONE, False)[:3] for k, p in zip(pp, P)], float).sum(0)),
                 P_residual_s=dict(median=round(float(np.median(res)), 3), mad=round(float(np.median(np.abs(res - np.median(res)))), 3)))
        if sp: m["S"] = prf(np.array([score_window(sp[i], S[i], ZONE, False)[:3] for i in hasS], float).sum(0))
        out["methods"][name] = m; detail[name] = dict(P=pp, counts=cnt[name].tolist())
    b = bootstrap(cnt, groups)
    for k in cnt: out["methods"][k]["P"]["ci95"] = np.percentile(b[k], [2.5, 97.5]).round(4).tolist()
    out["dipses_minus"] = {k: dict(f1=round(out["methods"]["dipses"]["P"]["f1"] - out["methods"][k]["P"]["f1"], 4), ci95=np.percentile(b["dipses"] - b[k], [2.5, 97.5]).round(4).tolist()) for k in cnt if k != "dipses"}
    # how much of the gap is only a badly placed threshold? Give STA/LTA the best threshold for this very test
    best = max(((prf(np.sum([score_window(k, p, ZONE)[:3] for k, p in zip(st_picks(X[:, 0], on), P)], 0)), on) for on in (1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 13, 17, 22, 30)), key=lambda q: q[0]["f1"])
    out["stalta_with_best_threshold_for_this_test"] = dict(on=best[1], **best[0])
    d = np.array([r["dist_km"] for r in recs])
    out["by_distance"] = [dict(km=[a, z], windows=int(((d >= a) & (d < z)).sum()), **{k: round(float(f1(*cnt[k][: len(E)][(d >= a) & (d < z)].sum(0))), 4) for k in cnt}) for a, z in ((0, 50), (50, 100), (100, 200), (200, 2000))]
    json.dump(detail, open(D / "detail.json", "w")); return out


res = dict(run_at=time.strftime("%Y-%m-%d %H:%M"), checkpoint=T["dipses"]["checkpoint"], checkpoint_sha256=hashlib.sha256(open(T["dipses"]["checkpoint"], "rb").read()).hexdigest(), parts={}, quiet=dict(hours=hours, pieces=len(Q)))
for f in (["smoke"] if SMOKE else ["reviewed", "test"]): res["parts"][f] = part(f)
for name in METHODS:
    pp, sp, _ = run(name, Q); res["quiet"][name] = dict(P_per_hour=round(sum(map(len, pp)) / hours, 3), **({"S_per_hour": round(sum(map(len, sp)) / hours, 3)} if sp else {}))
json.dump(res, open(OUT, "w"), indent=1); print(json.dumps(res, indent=1))
