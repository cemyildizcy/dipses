"""Download only the INSTANCE traces we need, with HTTP range reads, as float16 memmaps.

The full INSTANCE file is 167 GB. It is stored uncompressed, one block of 1024 traces after another,
and all traces of one earthquake lie next to each other. So we draw earthquakes at random (inside the
train/dev/test split that INSTANCE ships through SeisBench, which is by earthquake) and read only their bytes.

Needs data/instance/{meta.pkl,noise_meta.pkl,offsets_*.json}; see ml/README.md.
"""
import json, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, pandas as pd, urllib3

BASE = "https://hifis-storage.desy.de/Helmholtz/HelmholtzAI/SeisBench/datasets/"
D = Path("data/instance")
TRACE_BYTES = 3 * 12000 * 4
# earthquakes per split; noise traces per split
EVENTS = {"train": 4500, "dev": 450, "test": 450, "train2": 8000}      # train2: more earthquakes from the train split, for the second run
NOISE = {"train": 20000, "dev": 2000, "test": 2000, "train2": 0}
local = threading.local()


def read(url, a, n):
    if not hasattr(local, "h"):
        local.h = urllib3.PoolManager(retries=urllib3.Retry(6, backoff_factor=1, status_forcelist=[500, 502, 503, 504]))
    for k in range(5):
        r = local.h.request("GET", url, headers={"Range": f"bytes={a}-{a + n - 1}"}, timeout=90)
        if r.status == 206 and len(r.data) == n:
            return r.data
        time.sleep(2 * (k + 1))
    raise RuntimeError(f"short read at {a}")


def locate(names):
    s = names.str.extract(r"(bucket\d+)\$(\d+)")
    return s[0].values, s[1].astype(int).values


def main():
    rng = np.random.default_rng(20261222)
    meta = pd.read_pickle(D / "meta.pkl")
    noise = pd.read_pickle(D / "noise_meta.pkl")
    pool = ThreadPoolExecutor(6)
    for split in ["dev", "test", "train", "train2"]:
        if (D / f"{split}.pkl").exists():
            continue
        m = meta[meta.split == split.rstrip("2")]
        if split == "train2": m = m[~m.source_id.isin(set(pd.read_pickle(D / "train.pkl").source_id))]
        ids = np.sort(m.source_id.unique())
        ids = rng.permutation(ids)[: EVENTS[split]]
        m = m[m.source_id.isin(set(ids))].copy()
        m["kind"] = "event"
        z = noise[noise.split == split.rstrip("2")]
        # noise is ordered by time and station, so take many short runs instead of one block
        runs = rng.permutation(len(z) // 50)[: NOISE[split] // 50]
        z = z.iloc[np.concatenate([np.arange(0)] + [np.arange(r * 50, r * 50 + 50) for r in np.sort(runs)]).astype(int)].copy()
        z["kind"] = "noise"
        jobs = []
        for tab, name in ((m, "instancecounts"), (z, "instancenoise")):
            off = json.load(open(D / f"offsets_{name}.json"))
            b, i = locate(tab.trace_name)
            tab["byte"] = [off[x][0] + j * TRACE_BYTES for x, j in zip(b, i)]
            keep = tab.station_channels.isin(["HH", "EH"])  # velocity sensors, like the KO stations we show
            tab = tab[keep].sort_values("byte")
            # merge neighbours into one request (up to 64 traces, bridging gaps of at most 2)
            cur = []
            for k, a in zip(tab.index, tab.byte):
                if cur and (a - cur[-1][1] > 3 * TRACE_BYTES or a - cur[0][1] >= 64 * TRACE_BYTES):
                    jobs.append((name, cur)); cur = []
                cur.append((k, a))
            if cur: jobs.append((name, cur))
        rows = [(name, k) for name, c in jobs for k, _ in c]
        n = len(rows)
        out = np.lib.format.open_memmap(D / f"{split}.npy", "w+", np.float16, (n, 3, 12000))
        start = np.cumsum([0] + [len(c) for _, c in jobs])
        done = [0, time.time(), 0]

        def work(j):
            name, c = jobs[j]
            a0 = c[0][1]
            raw = read(BASE + name + "/waveforms.hdf5", a0, c[-1][1] - a0 + TRACE_BYTES)
            for q, (_, a) in enumerate(c):
                x = np.frombuffer(raw, "<i4", 36000, a - a0).reshape(3, 12000).astype(np.float32)
                x = x - np.median(x, axis=1, keepdims=True)
                p = np.abs(x).max()
                # float16 keeps ~3 digits at any size, so quiet noise before a large wave is not rounded away
                out[start[j] + q] = x / p * 30000 if p > 0 else 0
            done[0] += len(c); done[2] += len(raw)

        for q, _ in enumerate(pool.map(work, range(len(jobs)))):
            if q % 200 == 0:
                print(split, done[0], "/", n, f"{done[2] / 1e6 / (time.time() - done[1]):.1f} MB/s", flush=True)
        out.flush()
        cols = ["source_id", "station_network_code", "station_code", "station_channels", "trace_start_time", "kind", "split"]
        ev = ["source_magnitude", "path_ep_distance_km", "source_depth_km", "trace_P_arrival_sample", "trace_S_arrival_sample", "trace_P_uncertainty_s"]
        a = pd.concat([m[cols + ev].assign(f="instancecounts"), z[cols].assign(f="instancenoise")]).set_index("f", append=True)
        t = a.loc[[(k, name) for name, k in rows]].reset_index(drop=True)
        t.to_pickle(D / f"{split}.pkl")
        print("DONE", split, n, t.kind.value_counts().to_dict(), t[t.kind == "event"].source_id.nunique(), "earthquakes", flush=True)


if __name__ == "__main__":
    main()
