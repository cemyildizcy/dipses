"""Build the Türkiye test set: KO recordings with arrival times picked by Kandilli analysts (reporter ISK) in the ISC Bulletin.

Nothing here is used for training or for choosing a setting. Stages: bulletin -> select -> waveforms.
Usage: python ml/build_turkiye_test.py [test|reviewed|smoke]
`test`: everyday small earthquakes, routine picks, plus the quiet pieces. `reviewed`: earthquakes re-checked by the ISC, arrivals that fit the location.
`smoke` is one day outside the test period, used only to check that the code runs.
"""
import io, json, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path
import numpy as np, obspy, pandas as pd

MODE = sys.argv[1] if len(sys.argv) > 1 else "test"
D = Path("data/turkiye") / MODE
SEED = 2026
FIRST, LAST, N_DAYS = datetime(2025, 7, 1), datetime(2026, 6, 30), 30
N_EVENTS, PER_EVENT, QUIET_PIECES = 400, 4, 120
QUIET_LEN = 900  # seconds; whole hours without a gap are rare
if MODE == "smoke":
    FIRST = LAST = datetime(2024, 3, 12); N_DAYS, N_EVENTS, QUIET_PIECES = 1, 12, 4
REVIEW = MODE == "reviewed"
if REVIEW:
    FIRST, LAST, N_DAYS, N_EVENTS, QUIET_PIECES = datetime(2023, 12, 1), datetime(2024, 11, 30), 366, 300, 0
MAX_RES = 1.0  # seconds between the reported arrival and the one computed from the reviewed location
ISC = "https://www.isc.ac.uk/cgi-bin/web-db-run?"
KO = "http://eida.koeri.boun.edu.tr/fdsnws/"
WIN = 120.0


def bulletin(day, days=1):
    f = D / f"isc-{day:%Y%m%d}.csv"
    if not f.exists():
        e = day + timedelta(days=days)
        q = dict(iscreview="on" if REVIEW else "", out_format="CSV", ttime="on", stnsearch="GLOBAL", searchshape="RECT", bot_lat=34, top_lat=43, left_lon=24, right_lon=47,
                 start_year=day.year, start_month=day.month, start_day=day.day, start_time="00:00:00",
                 end_year=e.year, end_month=e.month, end_day=e.day, end_time="00:00:00", request="STNARRIVALS")
        for k in range(4):
            t = urllib.request.urlopen(ISC + urllib.parse.urlencode(q), timeout=180).read().decode("utf8", "ignore")
            if "EVENTID" in t:
                f.write_text(t, encoding="utf8"); break
            time.sleep(20)
        else:
            raise RuntimeError(f"no bulletin for {day}")
    rows = []
    for l in f.read_text(encoding="utf8").splitlines():
        c = [x.strip() for x in l.split(",")]
        if len(c) < 25 or not c[0].isdigit():
            continue
        try:
            rows.append(dict(event=int(c[0]), etype=c[1], reporter=c[2], sta=c[3], dist_deg=float(c[9]), phase=c[12], res=float(c[15]) if c[15] else np.nan, tdef=c[16] == "True",
                             t=obspy.UTCDateTime(c[13] + "T" + c[14]).timestamp, ot=obspy.UTCDateTime(c[20] + "T" + c[21]).timestamp,
                             elat=float(c[22]), elon=float(c[23]), slat=float(c[5]), slon=float(c[6]), day=c[20].replace("-", "")))
        except Exception:
            pass
    return pd.DataFrame(rows)


def km(a, b, c, d):
    a, b, c, d = map(np.radians, (a, b, c, d))
    return 6371 * 2 * np.arcsin(np.sqrt(np.sin((c - a) / 2) ** 2 + np.cos(a) * np.cos(c) * np.sin((d - b) / 2) ** 2))


def fetch(lines):
    body = "quality=B\n" + "\n".join(f"KO {s} -- HH? {obspy.UTCDateTime(a).strftime('%Y-%m-%dT%H:%M:%S.%f')} {obspy.UTCDateTime(b).strftime('%Y-%m-%dT%H:%M:%S.%f')}" for s, a, b in lines) + "\n"
    for k in range(7):
        try:
            with urllib.request.urlopen(KO + "dataselect/1/query", data=body.encode(), timeout=120) as r:
                b = r.read()
            return obspy.read(io.BytesIO(b)) if b else obspy.Stream()
        except Exception as e:
            print("retry", type(e).__name__, e, flush=True); time.sleep(15 * (k + 1))
    raise RuntimeError("server did not answer")  # never cache this as 'station has no data'


def cut(st, sta, a, seconds):
    """ZNE array at 100 Hz without gaps, or None."""
    n = int(seconds * 100); out = np.zeros((3, n), np.float32)
    for i, c in enumerate("ZNE"):
        s = st.select(station=sta, channel="HH" + c).slice(obspy.UTCDateTime(a - 1), obspy.UTCDateTime(a + seconds + 1)).copy().merge(method=1)
        if len(s) != 1 or abs(s[0].stats.sampling_rate - 100) > 0.01 or np.ma.is_masked(s[0].data):
            return None
        k = round((a - s[0].stats.starttime.timestamp) * 100)
        x = s[0].data[max(k, 0): max(k, 0) + n]
        if k < 0 or len(x) < n:
            return None
        x = np.asarray(x, np.float64); out[i] = x - np.median(x)
    return out


def main():
    D.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(SEED)
    span = (LAST - FIRST).days + 1
    days = [FIRST + timedelta(days=int(i)) for i in np.sort(rng.choice(span, N_DAYS, replace=False))]
    with ThreadPoolExecutor(2) as p:
        if REVIEW: B = pd.concat(p.map(lambda d: bulletin(d, 10), days[::10]), ignore_index=True)
        else: B = pd.concat(p.map(bulletin, days), ignore_index=True)
    ch = pd.read_csv(io.StringIO(urllib.request.urlopen(KO + "station/1/query?network=KO&level=channel&channel=HHZ,HHN,HHE&format=text", timeout=90).read().decode()), sep="|")
    ch.columns = [c.strip("# ") for c in ch.columns]
    ch = ch[(ch.SampleRate == 100)]
    n3 = ch.groupby("Station").Channel.nunique(); stations = set(n3[n3 == 3].index)
    k = B[(B.reporter == "ISK") & B.sta.isin(stations)].drop_duplicates(["event", "sta", "phase", "t"])
    if REVIEW: k = k[k.tdef & (k.res.abs() <= MAX_RES)]
    P = k[k.phase.isin(["P", "Pg", "Pn", "Pb"])].sort_values("t").drop_duplicates(["event", "sta"])
    S = k[k.phase.isin(["S", "Sg", "Sn", "Sb"])].sort_values("t").drop_duplicates(["event", "sta"])
    ev = np.sort(P.event.unique()); pick = rng.permutation(ev)[:N_EVENTS]
    print(len(days), "days", len(ev), "events with ISK P at open KO stations;", len(P), "P picks; sampled", len(pick), "events", flush=True)
    recs = []
    for e in pick:
        g = P[P.event == e]
        for _, r in g.iloc[rng.permutation(len(g))[:PER_EVENT]].iterrows():
            a = r.t - rng.uniform(30, 60)
            inw = lambda T: [round(x - a, 2) for x in T[(T.sta == r.sta) & (T.t > a) & (T.t < a + WIN)].t]
            recs.append(dict(kind="event", event=int(e), sta=r.sta, start=a, P=inw(P), S=inw(S), dist_km=round(r.dist_deg * 111.19, 1), etype=r.etype, day=r.day))
    # quiet pieces: no catalogued earthquake of any agency within 300 km from 5 min before to the end of the piece, and no reported pick at the station
    E = B.drop_duplicates("event"); pos = B.drop_duplicates("sta").set_index("sta")[["slat", "slon"]]
    quiet, tries = [], 0
    sl = sorted(set(P.sta))
    while len(quiet) < QUIET_PIECES * 1.25 and tries < 20000:
        tries += 1
        d = days[rng.integers(len(days))]; a = d.replace(tzinfo=__import__("datetime").timezone.utc).timestamp() + QUIET_LEN * int(rng.integers(4, 92)); s = sl[rng.integers(len(sl))]
        near = E[(E.ot > a - 300) & (E.ot < a + QUIET_LEN)]
        if len(near) and km(pos.slat[s], pos.slon[s], near.elat.values, near.elon.values).min() < 300: continue
        if ((B.sta == s) & (B.t > a - 60) & (B.t < a + QUIET_LEN + 60)).any(): continue
        if any(q["sta"] == s and q["start"] == a for q in quiet): continue
        quiet.append(dict(kind="quiet", event=-len(quiet) - 1, sta=s, start=a, P=[], S=[], day=f"{d:%Y%m%d}"))
    print("quiet quarter-hour candidates", len(quiet), "tries", tries, flush=True)
    order = sorted(recs, key=lambda r: r["start"])
    (D / "parts").mkdir(exist_ok=True)

    def job(args):  # one small request; finished parts stay on disk so an interrupted run can go on
        name, part, seconds = args
        f = D / "parts" / f"{name}.npz"
        if not f.exists():
            time.sleep(1)
            st = fetch([(r["sta"], r["start"] - 2, r["start"] + seconds + 2) for r in part])
            got = {str(i): x for i, r in enumerate(part) if (x := cut(st, r["sta"], r["start"], seconds)) is not None}
            np.savez(f, **got)
        z = np.load(f)
        return [(part[int(i)], z[i]) for i in z.files]

    jobs = [(f"e{i:05d}", order[i:i + 8], WIN) for i in range(0, len(order), 8)] + [(f"q{i:03d}", [r], QUIET_LEN) for i, r in enumerate(quiet)]
    ev, qu, t0 = [], [], time.time()
    with ThreadPoolExecutor(2) as pool:  # with five, the server began to refuse connections
        for i, got in enumerate(pool.map(job, jobs)):
            for r, x in got: (ev if r["kind"] == "event" else qu).append((r, x))
            if i % 10 == 0: print(f"request {i + 1}/{len(jobs)} usable windows {len(ev)} quiet pieces {len(qu)} {time.time() - t0:.0f}s", flush=True)
    qu = qu[:QUIET_PIECES]
    keep, qk = [r for r, _ in ev], [r for r, _ in qu]
    np.save(D / "events.npy", np.stack([x for _, x in ev])); qu and np.save(D / "quiet.npy", np.stack([x for _, x in qu]))
    json.dump(dict(days=[f"{d:%Y-%m-%d}" for d in days], requested=len(recs), events=keep, quiet=qk), open(D / "records.json", "w"))
    print("DONE", len(keep), "of", len(recs), "windows;", len({r['event'] for r in keep}), "events;", len({r['sta'] for r in keep}), "stations;", len(qk), "quiet pieces", flush=True)


if __name__ == "__main__":
    main()
