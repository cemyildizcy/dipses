"""Recordings the website ships: game rounds, failed examples, replays and the stored Sivrihisar recording.

Usage: python ml/build_site_data.py   -> public/recordings/*.mseed, lib/recordings.json, tests/fixtures/parity.json
Needs data/turkiye (test set) and data/replay: the EIDA files named in REPLAY and the KO station list as text, fetched once by hand.
"""
import json
from pathlib import Path
import numpy as np, obspy
import pick
from pick import picks_peaks

OUT = Path("public/recordings"); OUT.mkdir(parents=True, exist_ok=True); T = json.load(open("ml/results/tuned.json"))
ROOT = Path("data/turkiye"); FAIL = json.load(open("ml/results/failures.json"))["examples"]; net = pick.load(T["dipses"]["checkpoint"])
st = {r.split("|")[1]: r.strip().split("|") for r in open("data/replay/stations.txt", encoding="utf-8") if r.startswith("KO|")}
meta, parity = {}, {}


def write(name, x, sta, start):
    x = np.floor(x)          # the test set had its median removed, which leaves half counts; the model removes the mean anyway
    s = obspy.Stream([obspy.Trace(x[c].astype(np.int32), dict(network="KO", station=sta, channel="HH" + "ZNE"[c], sampling_rate=100, starttime=obspy.UTCDateTime(start))) for c in range(3)])
    s.write(str(OUT / f"{name}.mseed"), format="MSEED", encoding="STEIM2", reclen=512)


def expect(name, x):
    y = pick.dipses(net, x[None].astype(np.float32))[0]
    parity[name] = dict(P=[(int(k), round(v, 5)) for k, v in picks_peaks(y[0], T["dipses"]["p_threshold"])], S=[(int(k), round(v, 5)) for k, v in picks_peaks(y[1], T["dipses"]["s_threshold"])],
                        every=50, p=[round(float(v), 5) for v in y[0][::50]], s=[round(float(v), 5) for v in y[1][::50]])
    return parity[name]


def from_test(name, part, i, **extra):
    r = json.load(open(ROOT / part / "records.json"))["events"][i]; x = np.load(ROOT / part / "events.npy", mmap_mode="r")[i]; d = json.load(open(ROOT / part / "detail.json"))
    t = obspy.UTCDateTime(r["start"]); t = obspy.UTCDateTime(round(t.timestamp, 4)); write(name, np.asarray(x), r["sta"], t); e = expect(name, np.asarray(x))
    assert [k for k, _ in e["P"]] == d["dipses"]["P"][i], (name, e["P"], d["dipses"]["P"][i])          # same picks as in the final test
    meta[name] = dict(station=r["sta"], start=str(t), seconds=120, analystP=r["P"], analystS=r["S"], distanceKm=r["dist_km"], stalta=[k / 100 for k in d["stalta"]["P"][i]], source=dict(part=part, index=i), **extra)


# rounds of "find it yourself": chosen by hand to show four different cases, and the page says so
for n, (part, i) in dict(round1=("reviewed", 868), round2=("test", 428), round3=("reviewed", 390), round4=("reviewed", 478)).items(): from_test(n, part, i)
for g, v in FAIL.items(): from_test("fail-" + g.split("_")[0], v["part"], v["index"], group=v["group_size"], snr=v["snr"])

# the surest false alarm in the quiet recordings
Q = np.load(ROOT / "test" / "quiet.npy", mmap_mode="r"); rec = json.load(open(ROOT / "test" / "records.json"))["quiet"]; best = (0,)
for i in range(len(Q)):
    y = pick.dipses(net, np.asarray(Q[i])[None])[0, 0]; best = max(best, (float(y.max()), i, int(y.argmax())))
_, i, k = best; a = int(np.clip(k - 6000, 0, Q.shape[2] - 12000)); x = np.asarray(Q[i][:, a:a + 12000]); t = obspy.UTCDateTime(round(rec[i]["start"] + a / 100, 4))
write("fail-false", x, rec[i]["sta"], t); expect("fail-false", x); meta["fail-false"] = dict(station=rec[i]["sta"], start=str(t), seconds=120, analystP=[], analystS=[])

REPLAY = {"feb06-SVRH": "2023-02-06T01:17:34.342", "marmara-ISK": "2025-04-23T09:49:11.631", "sindirgi-SVRH": "2025-08-10T16:53:47.260", "stored-SVRH": None}
for f, origin in REPLAY.items():
    b = open(f"data/replay/{f}.mseed", "rb").read(); (OUT / f"{f}.mseed").write_bytes(b); s = obspy.read(f"data/replay/{f}.mseed")
    meta[f] = dict(station=f.split("-")[1], start=str(max(min(t.stats.starttime for t in s.select(channel="*" + c)) for c in "ZNE")), origin=origin)

for m in meta.values(): la, lo, town = (st[m["station"]][q] for q in (2, 3, 5)); m.update(town=town, lat=float(la), lon=float(lo))
json.dump(meta, open("lib/recordings.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False); json.dump(parity, open("tests/fixtures/parity.json", "w"), separators=(",", ":"))
for n, m in meta.items(): print(n, {k: v for k, v in m.items() if k not in ("lat", "lon", "source")}, parity.get(n, {}).get("P"), parity.get(n, {}).get("S"))
