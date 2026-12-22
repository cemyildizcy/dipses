"""Scoring rules, shared by tuning on dev data and by the final test."""
import numpy as np
TOL = 50            # 0.5 s


def score_window(picks, P, zone, onset=True):
    """(tp, fp, fn, residuals in samples). `picks` are sample positions, `P` all labelled P arrivals in the window.

    onset=True is the main measure: from 0.5 s after the last labelled P on, extra picks are not counted as false. An energy detector
    cannot tell S and coda from P, so counting those would only make STA/LTA look worse. onset=False counts everything.
    """
    lo, hi = zone; P = [p for p in P if lo <= p < hi]; picks = [k for k in picks if lo <= k < hi]
    used, res = set(), []
    for p in P:
        c = [(abs(k - p), i) for i, k in enumerate(picks) if i not in used and abs(k - p) <= TOL]
        if c: d, i = min(c); used.add(i); res.append(picks[i] - p)
    end = max(P) + TOL if (P and onset) else hi
    return len(res), sum(1 for i, k in enumerate(picks) if i not in used and k <= end), len(P) - len(res), res


def f1(tp, fp, fn): return 2 * tp / max(2 * tp + fp + fn, 1)


def prf(c): tp, fp, fn = c; return dict(f1=float(f1(tp, fp, fn)), precision=float(tp / max(tp + fp, 1)), recall=float(tp / max(tp + fn, 1)), tp=int(tp), fp=int(fp), fn=int(fn))


def bootstrap(counts, groups, n=5000, seed=0):
    """counts: {method: (windows, 3)}; earthquakes (groups) are resampled, not windows. -> {method: F1 samples}"""
    u, g = np.unique(groups, return_inverse=True); rng = np.random.default_rng(seed)
    W = np.stack([np.bincount(rng.integers(len(u), size=len(u)), minlength=len(u)) for _ in range(n)]).astype(float)
    out = {}
    for k, c in counts.items():
        s = np.zeros((len(u), 3)); np.add.at(s, g, c); t = W @ s; out[k] = 2 * t[:, 0] / np.maximum(2 * t[:, 0] + t[:, 1] + t[:, 2], 1)
    return out
