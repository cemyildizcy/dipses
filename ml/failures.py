"""Where does the model fail? Looks at the finished Türkiye test; chooses and changes nothing in the model.

Usage: python ml/failures.py   (after turkiye_final.py)  -> ml/results/failures.json
Failure examples are picked by rule, not by eye: in each group the recording with the median signal-to-noise ratio.
"""
import json
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path("data/turkiye"); SOS = butter(4, (2, 15), "bandpass", fs=100, output="sos")
BINS = ((0, 1.5), (1.5, 3), (3, 5), (5, 10), (10, 1e9)); out = {"parts": {}, "examples": {}}
groups = {"silent": [], "off_by_up_to_2s": [], "elsewhere": []}

for f in ("reviewed", "test"):
    recs = json.load(open(ROOT / f / "records.json"))["events"]; X = np.load(ROOT / f / "events.npy", mmap_mode="r"); D = json.load(open(ROOT / f / "detail.json"))
    snr, kind, hit = [], [], {k: [] for k in D}
    for i, r in enumerate(recs):
        p = round(r["P"][0] * 100); z = np.asarray(X[i][0], float); z = sosfilt(SOS, z - z.mean())
        # wave: 3 s after the analyst's P. noise: up to 10 s before it, without the first 2 s where the filter settles
        s = float(np.sqrt((z[p:p + 300] ** 2).mean() / ((z[max(p - 1000, 200):p - 50] ** 2).mean() + 1e-9))) if p >= 500 else float("nan")
        for k in D: hit[k].append(any(abs(q - p) <= 50 for q in D[k]["P"][i]))
        d = min((abs(q - p) for q in D["dipses"]["P"][i]), default=None)
        g = "silent" if d is None else "found" if d <= 50 else "off_by_up_to_2s" if d <= 200 else "elsewhere"
        snr.append(s); kind.append(g)
        if g != "found" and s == s: groups[g].append((s, f, i))
    snr = np.array(snr)
    out["parts"][f] = dict(outcome={g: kind.count(g) for g in ("found", "off_by_up_to_2s", "elsewhere", "silent")},
        by_strength=[dict(snr=[a, None if z > 1e8 else z], recordings=int(m.sum()), **{k: round(float(np.mean(np.array(v)[m])), 3) for k, v in hit.items()}) for a, z in BINS for m in [(snr >= a) & (snr < z)]])

for g, v in groups.items():
    v.sort(); s, f, i = v[len(v) // 2]; out["examples"][g] = dict(part=f, index=i, snr=round(s, 1), group_size=len(v))
print(json.dumps(out, indent=1)); json.dump(out, open("ml/results/failures.json", "w"), indent=1)
