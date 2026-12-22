"""Gate 1: poll five KO stations once a minute and record how old the newest sample is, and any gaps.

Usage: python ml/poll_stations.py OUT.csv [minutes]
"""
import csv, io, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import obspy

STATIONS = ["SVRH", "ISK", "BODT", "KMRS", "VANB"]
URL = "http://eida.koeri.boun.edu.tr/fdsnws/dataselect/1/query"


def poll(sta):
    now = obspy.UTCDateTime()
    q = f"{URL}?network=KO&station={sta}&channel=HH?&starttime={(now - 900).strftime('%Y-%m-%dT%H:%M:%S')}&endtime={now.strftime('%Y-%m-%dT%H:%M:%S')}"
    t0 = time.time()
    row = dict(polled_at=str(now), station=sta, status="", request_s="", bytes=0, channels=0, delay_s="", covered_s="", gaps="", gap_s="")
    try:
        with urllib.request.urlopen(q, timeout=30) as r:
            body = r.read()
            row["status"] = r.status
    except Exception as e:
        row["status"] = type(e).__name__
        row["request_s"] = round(time.time() - t0, 2)
        return row
    row.update(request_s=round(time.time() - t0, 2), bytes=len(body))
    if not body:
        return row
    st = obspy.read(io.BytesIO(body)).merge(method=-1)
    chans = sorted({t.stats.channel for t in st})
    # the display needs all three components, so the slowest one sets the delay
    ends = [max(t.stats.endtime for t in st if t.stats.channel == c) for c in chans]
    gaps = [g for g in st.get_gaps() if g[6] > 0]
    z = [t for t in st if t.stats.channel == "HHZ"]
    row.update(channels=len(chans), delay_s=round(now - min(ends), 1), gaps=len(gaps), gap_s=round(sum(g[6] for g in gaps), 2),
               covered_s=round(sum(t.stats.npts * t.stats.delta for t in z), 1))
    return row


if __name__ == "__main__":
    minutes = int(sys.argv[2]) if len(sys.argv) > 2 else 20
    with open(sys.argv[1], "w", newline="") as f, ThreadPoolExecutor(5) as pool:
        w = None
        start = time.time()
        for i in range(minutes):
            time.sleep(max(0, start + 60 * i - time.time()))
            for row in pool.map(poll, STATIONS):
                if w is None:
                    w = csv.DictWriter(f, row.keys()); w.writeheader()
                w.writerow(row)
            f.flush()
