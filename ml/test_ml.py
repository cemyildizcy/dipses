"""Run with: python -m pytest ml -q"""
import numpy as np, torch
from model import Dipses, N
from pick import dipses, picks_peaks, picks_trigger, stalta, starts
from score import bootstrap, f1, score_window
from train import labels


def test_model_ignores_gain_and_offset_and_is_small():
    torch.manual_seed(0); m = Dipses().eval(); x = torch.randn(2, 3, N) * 500
    with torch.no_grad(): a, b = m(x), m(x * 40 + 1000)
    assert sum(p.numel() for p in m.parameters()) < 1_000_000 and a.shape == (2, 3, N)
    assert torch.allclose(a, b, atol=2e-3) and torch.allclose(a.sum(1), torch.ones(2, N), atol=1e-5)


def test_dead_channel_gives_numbers():
    with torch.no_grad(): assert torch.isfinite(Dipses().eval()(torch.zeros(1, 3, N))).all()


def test_sliding_windows_cover_everything():
    assert starts(N) == [0] and starts(12000)[-1] == 12000 - N
    out = dipses(Dipses(drop=0).eval(), np.random.default_rng(0).normal(size=(1, 3, 7000)), device="cpu"); assert out.shape == (1, 2, 7000) and np.isfinite(out).all()


def test_unmarked_s_is_not_punished():
    y, m = labels(torch.tensor([500, 500]), torch.tensor([900, -9999]), 10.0)
    assert m[0].min() == 1 and m[1, :600].min() == 1 and m[1, 601:].max() == 0 and y[0, 0, 500] == 1 and y[0, 1, 900] == 1


def test_picks():
    p = np.zeros(1000); p[100:110] = .9; p[105] = .95; p[150:155] = .8; p[500] = .4
    assert [k for k, _ in picks_peaks(p, .3)] == [105, 500] and [k for k, _ in picks_peaks(p, .5)] == [105]
    r = np.zeros(1000); r[50:60] = 5; r[56] = 3; r[200] = 7
    assert [k for k, _ in picks_trigger(r, 4, 1)] == [50, 200]


def test_stalta_sees_a_sudden_wave():
    z = np.random.default_rng(0).normal(size=(1, 4000)); z[0, 2500:2800] *= 30
    assert abs(picks_trigger(stalta(z, (2, 12), .5, 10)[0], 5, 2)[0][0] - 2500) < 30


def test_scoring_rules():
    assert score_window([260, 900], [310], (0, 1000))[:3] == (1, 0, 0)          # exactly 0.5 s off still counts; later picks are free
    assert score_window([259, 900], [310], (0, 1000))[:3] == (0, 1, 1)
    assert score_window([310, 900], [310], (0, 1000), onset=False)[:3] == (1, 1, 0)
    assert score_window([300, 320], [310], (0, 1000))[:3] == (1, 1, 0)          # one arrival can be matched once
    assert score_window([5], [], (0, 1000))[:3] == (0, 1, 0) and f1(1, 1, 0) == 2 / 3


def test_bootstrap_resamples_earthquakes():
    c = np.array([[1, 0, 0]] * 50 + [[0, 0, 1]] * 50, float)
    wide = bootstrap({"a": c}, np.repeat([0, 1], 50))["a"].std(); narrow = bootstrap({"a": c}, np.arange(100))["a"].std()
    assert wide > 3 * narrow
