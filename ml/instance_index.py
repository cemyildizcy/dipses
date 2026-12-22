"""Prepare data/instance/: metadata columns as pickles, and the byte offset of every block in the remote HDF5 files."""
import json, os
from pathlib import Path
import h5py, pandas as pd, urllib3

BASE = "https://hifis-storage.desy.de/Helmholtz/HelmholtzAI/SeisBench/datasets/"; D = Path("data/instance")


class Remote:
    """Read-only file over HTTP ranges with a 64 KB block cache, enough for h5py to walk the file structure."""
    def __init__(s, url, bs=65536):
        s.u, s.h, s.bs, s.c, s.p = url, urllib3.PoolManager(), bs, {}, 0; s.n = int(s.h.request("HEAD", url).headers["content-length"])
    def seek(s, o, w=0): s.p = (0, s.p, s.n)[w] + o; return s.p
    def tell(s): return s.p
    def flush(s): pass
    def readinto(s, b): d = s.read(len(b)); b[:len(d)] = d; return len(d)
    def read(s, n=-1):
        n, out = s.n - s.p if n < 0 else n, b""
        while n > 0 and s.p < s.n:
            i = s.p // s.bs
            if i not in s.c: s.c[i] = s.h.request("GET", s.u, headers={"Range": f"bytes={i * s.bs}-{min(s.n, (i + 1) * s.bs) - 1}"}).data
            q = s.c[i][s.p - i * s.bs:][:n]; out += q; s.p += len(q); n -= len(q)
        return out


cols = ["source_id", "station_network_code", "station_code", "station_channels", "source_origin_time", "source_latitude_deg", "source_longitude_deg", "source_depth_km", "source_magnitude",
        "path_ep_distance_km", "path_hyp_distance_km", "trace_start_time", "trace_eval_P", "trace_P_uncertainty_s", "trace_P_arrival_sample", "trace_S_arrival_sample", "trace_eval_S", "trace_name", "split"]
pd.read_csv(D / "metadata.csv", usecols=cols, dtype={"source_id": str}).to_pickle(D / "meta.pkl")
pd.read_csv(D / "noise_metadata.csv").to_pickle(D / "noise_meta.pkl")
for n in ("instancecounts", "instancenoise"):
    h = h5py.File(Remote(BASE + n + "/waveforms.hdf5"), "r"); o = {}
    for b in h["data"]:
        d = h["data"][b]; assert d.chunks is None and d.compression is None and d.dtype == "<i4"
        o[b] = [d.id.get_offset(), d.shape[0]]
    json.dump(o, open(D / f"offsets_{n}.json", "w")); print(n, len(o), "blocks", flush=True)
os._exit(0)  # h5py can crash while closing a file object like this one
