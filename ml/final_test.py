"""The Türkiye test. Run once, after the protocol in Verification.md is written and committed.

Reads the frozen settings in ml/results/tuned.json, refuses to run a second time. Usage: python ml/final_test.py
"""
import hashlib, json, sys, time
from pathlib import Path
import numpy as np
import pick
from pick import picks_peaks, picks_trigger, stalta
from score import score_window, prf, bootstrap, f1

mode = "smoke" if "smoke" in sys.argv else "test"
OUT = Path(f"ml/results/turkiye-{mode}.json")
if mode == "test" and OUT.exists(): sys.exit("The final test has already been run. Its result stands.")
T = json.load(open("ml/results/tuned.json")); D = Path("data/turkiye") / mode; R = json.load(open(D / "records.json"))
E = np.load(D / "events.npy"); Q = np.load(D / "quiet.npy")
ZONE = (1000, 11900); W = 12000; NP = Q.shape[2] // W
# noise windows for F1: 120 s pieces of the quiet hours, one for every two earthquake windows, as in dev
nq = min(len(E) // 2, len(Q) * NP); sel = np.sort(np.random.default_rng(0).choice(len(Q) * NP, nq, replace=False))
NW = np.stack([Q[i // NP][:, (i % NP) * W:(i % NP + 1) * W] for i in sel]); X = np.concatenate([E, NW])
P = [[round(p * 100) for p in r["P"]] for r in R["events"]] + [[]] * nq; S = [[round(p * 100) for p in r["S"]] for r in R["events"]] + [[]] * nq
groups = np.array([r["event"] for r in R["events"]] + [-1 - int(i // NP) for i in sel])
hours = len(Q) * (Q.shape[2] / 100) / 3600

def curves(name, x):
    if name == "dipses": return pick.dipses(pick.load(T["dipses"]["checkpoint"]), x)
    return pick.phasenet(name.split("_", 1)[1], x)

def st_picks(z, s, on=None):
    on = on or s["on"]; r = stalta(z, s["band"], s["sta"], s["lta"])
    return [[k - s["shift"] for k, _ in picks_trigger(q, on, s["off"] / s["on"] * on)] for q in r]

out = dict(run_at=time.strftime("%Y-%m-%d %H:%M"), test_days=R["days"], windows_requested=R["requested"], event_windows=len(E), earthquakes=len({r["event"] for r in R["events"]}),
           stations=len({r["sta"] for r in R["events"]}), noise_windows=nq, quiet_hours=hours, labelled_P=sum(map(len, P)), labelled_S=sum(map(len, S)),
           checkpoint_sha256=hashlib.sha256(open(T["dipses"]["checkpoint"], "rb").read()).hexdigest(), methods={})
cnt, detail = {}, {}
for name in [k for k in T if k != "stalta"] + ["stalta"]:
    if name == "stalta":
        s = T["stalta"]["settings"]; pp = st_picks(X[:, 0], s); quiet = st_picks(Q[:, 0], s); sp = None
    else:
        y = curves(name, X); yq = curves(name, Q)
        pp = [[k for k, _ in picks_peaks(c, T[name]["p_threshold"])] for c in y[:, 0]]; sp = [[k for k, _ in picks_peaks(c, T[name]["s_threshold"])] for c in y[:, 1]]
        quiet = [[k for k, _ in picks_peaks(c, T[name]["p_threshold"])] for c in yq[:, 0]]; quiet_s = sum(len(picks_peaks(c, T[name]["s_threshold"])) for c in yq[:, 1])
        if name == "dipses": np.savez_compressed(D / "dipses-curves.npz", y=y.astype(np.float16))
    a = [score_window(k, p, ZONE) for k, p in zip(pp, P)]; c = np.array([q[:3] for q in a], float); res = np.array([v for q in a for v in q[3]]) / 100; cnt[name] = c
    strict = np.array([score_window(k, p, ZONE, False)[:3] for k, p in zip(pp, P)], float)
    m = dict(P=prf(c.sum(0)), P_strict=prf(strict.sum(0)), P_residual_s=dict(median=round(float(np.median(res)), 3), mad=round(float(np.median(np.abs(res - np.median(res)))), 3)),
             quiet_P_per_hour=sum(map(len, quiet)) / hours)
    if sp is not None: m["S"] = prf(np.array([score_window(sp[i], S[i], ZONE, False)[:3] for i in range(len(P)) if S[i] or not P[i]], float).sum(0)); m["quiet_S_per_hour"] = quiet_s / hours
    out["methods"][name] = m; detail[name] = dict(P=pp, counts=c.tolist())
b = bootstrap(cnt, groups)
for k in cnt: out["methods"][k]["P"]["ci95"] = np.percentile(b[k], [2.5, 97.5]).round(4).tolist()
out["difference_to_dipses"] = {k: dict(f1=out["methods"]["dipses"]["P"]["f1"] - out["methods"][k]["P"]["f1"], ci95=np.percentile(b["dipses"] - b[k], [2.5, 97.5]).round(4).tolist()) for k in cnt if k != "dipses"}
# How much of the gap is only a badly placed threshold? Give STA/LTA the best threshold for this very test.
s = T["stalta"]["settings"]; best = max(((prf(np.sum([score_window(k, p, ZONE)[:3] for k, p in zip(st_picks(X[:, 0], s, on), P)], 0)), on) for on in (1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 13, 17, 22, 30)), key=lambda q: q[0]["f1"])
out["stalta_best_possible_threshold_on_test"] = dict(on=best[1], **best[0])
# where it fails: by distance of the station
d = np.array([r["dist_km"] for r in R["events"]]); out["by_distance"] = [dict(km=[a, z], windows=int(((d >= a) & (d < z)).sum()), **{k: round(f1(*cnt[k][: len(E)][(d >= a) & (d < z)].sum(0)), 4) for k in cnt}) for a, z in ((0, 50), (50, 100), (100, 200), (200, 2000))]
json.dump(out, open(OUT, "w"), indent=1); json.dump(detail, open(D / "detail.json", "w")); print(json.dumps(out, indent=1))
