"""Three pickers with one interface: probability (or ratio) curves for (n, 3, T) arrays in Z N E order at 100 Hz, then picks."""
import numpy as np, torch
from model import Dipses, N

HOP = N // 2
FS = 100


def window_weight():
    """Triangle, so the middle of a window counts more than its edges. The website uses the same one."""
    return np.minimum(np.arange(N) + 1, N - np.arange(N)).astype(np.float32) / (N / 2)


def starts(T): return sorted(set(list(range(0, T - N + 1, HOP)) + [T - N]))


@torch.no_grad()
def dipses(net, x, batch=256, device="cuda"):
    """(n, 3, T) -> (n, 2, T) P and S probability."""
    n, _, T = x.shape; w = torch.tensor(window_weight(), device=device); out = np.zeros((n, 2, T), np.float32)
    st = starts(T); norm = np.zeros(T, np.float32)
    for a in st: norm[a:a + N] += window_weight()
    jobs = [(i, a) for i in range(n) for a in st]
    for k in range(0, len(jobs), batch):
        j = jobs[k:k + batch]
        b = torch.from_numpy(np.stack([np.asarray(x[i][:, a:a + N], np.float32) for i, a in j])).to(device)
        y = (net(b)[:, :2] * w).cpu().numpy()
        for (i, a), v in zip(j, y): out[i, :, a:a + N] += v
    return out / norm


def load(path, device="cuda"):
    m = Dipses(drop=0); m.load_state_dict(torch.load(path, map_location=device, weights_only=True)); return m.to(device).eval()


def phasenet(weights, x):
    """SeisBench's own annotate(), with its own scaling, overlap and component order."""
    import obspy, seisbench.models as sbm
    m = sbm.PhaseNet.from_pretrained(weights).cuda().eval(); n, _, T = x.shape
    out = np.zeros((n, 2, T), np.float32); t0 = obspy.UTCDateTime(2020, 1, 1)
    for k in range(0, n, 200):
        st = obspy.Stream([obspy.Trace(np.asarray(x[i][c], np.float32), dict(network="XX", station=f"S{i:04d}", channel="HH" + "ZNE"[c], sampling_rate=100, starttime=t0))
                           for i in range(k, min(k + 200, n)) for c in range(3)])
        for tr in m.annotate(st, batch_size=256):
            ph = tr.stats.channel[-1]
            if ph not in "PS": continue
            assert tr.stats.sampling_rate == 100
            i, a = int(tr.stats.station[1:]), round((tr.stats.starttime - t0) * 100); v = np.nan_to_num(tr.data)[: T - a]
            j = "PS".index(ph); out[i, j, a:a + len(v)] = np.maximum(out[i, j, a:a + len(v)], v)
    return out


def stalta(z, band, sta, lta):
    """Classic STA/LTA on the squared, band-passed vertical component. z: (n, T) -> ratio (n, T)."""
    from scipy.signal import butter, sosfilt
    z = np.asarray(z, np.float64); z = z - z[:, :200].mean(1, keepdims=True)
    e = sosfilt(butter(4, band, "bandpass", fs=FS, output="sos"), z, axis=1) ** 2
    c = np.concatenate([np.zeros((len(e), 1)), np.cumsum(e, 1)], 1); T = e.shape[1]; i = np.arange(1, T + 1)
    ns, nl = int(sta * FS), int(lta * FS)
    s = (c[:, i] - c[:, np.maximum(i - ns, 0)]) / ns; m = np.minimum(i, nl); l = (c[:, i] - c[:, np.maximum(i - nl, 0)]) / m
    r = s / (l + 1e-12 * e.max(1, keepdims=True) + 1e-30); r[:, :nl] = 0          # not defined until the long window is full
    return r.astype(np.float32)


def picks_peaks(p, thr, gap=100):
    """Highest point of every stretch above thr; stretches closer than `gap` samples are one pick. -> [(sample, value)]"""
    up = np.flatnonzero(p >= thr)
    if not len(up): return []
    cut = np.flatnonzero(np.diff(up) > gap); a = np.r_[up[0], up[cut + 1]]; b = np.r_[up[cut], up[-1]]
    return [(int(i + np.argmax(p[i:j + 1])), float(p[i:j + 1].max())) for i, j in zip(a, b)]


def picks_trigger(r, on, off):
    """Trigger starts where the ratio rises above `on`; the next one is possible only after it fell below `off`."""
    above = np.flatnonzero((r[1:] >= on) & (r[:-1] < on)) + 1
    if not len(above): return []
    low = np.flatnonzero(r < off); out, last = [], -1
    for a in above:
        if last < 0 or (k := np.searchsorted(low, last)) < len(low) and low[k] < a: out.append((int(a), float(r[a]))); last = a
    return out
