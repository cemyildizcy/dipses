"""The Dipses picker: a small 1-D U-Net. Input (batch, 3, 3072) raw counts, order Z N E, 100 Hz. Output (batch, 3, 3072): P, S, noise.

Filtering and scaling are part of the network, so the browser and PyTorch cannot disagree about them.
Scaling uses only the window itself; nothing is fitted on any dataset.
"""
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F

N = 3072


def highpass(cut=1.0, taps=257, fs=100.0):
    n = np.arange(taps) - taps // 2
    h = np.sinc(2 * cut / fs * n) * np.hamming(taps); h = -h / h.sum(); h[taps // 2] += 1
    return torch.tensor(h, dtype=torch.float32)


class Conv(nn.Module):
    def __init__(s, a, b, k=7, stride=1, groups=1):
        super().__init__()
        s.c = nn.Conv1d(a, b, k, stride, k // 2, groups=groups, bias=False); s.n = nn.BatchNorm1d(b)
    def forward(s, x): return F.relu(s.n(s.c(x)))


class Res(nn.Module):
    def __init__(s, c, k=7, d=1, drop=0.0):
        super().__init__()
        s.a = nn.Conv1d(c, c, k, padding=d * (k // 2), dilation=d, bias=False); s.na = nn.BatchNorm1d(c)
        s.b = nn.Conv1d(c, c, k, padding=d * (k // 2), dilation=d, bias=False); s.nb = nn.BatchNorm1d(c); s.d = nn.Dropout(drop)
    def forward(s, x): return F.relu(x + s.nb(s.b(s.d(F.relu(s.na(s.a(x)))))))


class Dipses(nn.Module):
    def __init__(s, ch=(16, 24, 32, 48, 80), drop=0.1):
        super().__init__()
        s.register_buffer("hp", highpass()[None, None].repeat(3, 1, 1))
        s.stem = Conv(6, ch[0], 11)
        s.down = nn.ModuleList(nn.Sequential(Res(a, 7, drop=drop / 2), Conv(a, b, 9, 4 if i < 3 else 2)) for i, (a, b) in enumerate(zip(ch, ch[1:])))
        # dilated blocks at 1/128 of the sample rate see the whole 30 s window, which is what tells P from S
        s.mid = nn.Sequential(*[Res(ch[-1], 5, d, drop) for d in (1, 2, 4, 8, 1)])
        s.lat = nn.ModuleList(Conv(b, a, 1) for a, b in zip(ch, ch[1:]))
        s.up = nn.ModuleList(nn.Sequential(Conv(2 * a, a, 7), Res(a, 7, drop=drop / 2)) for a in ch[:-1])
        s.out = nn.Conv1d(ch[0], 3, 1)
        s.f = [4, 4, 4, 2]

    def norm(s, x):
        # one scale for all three components keeps their relative size, which separates P from S
        return x / (x.pow(2).mean((1, 2), keepdim=True).sqrt() + 1e-6)

    def logits(s, x):
        x = x - x.mean(2, keepdim=True)
        x = x / (x.abs().amax((1, 2), keepdim=True) + 1e-6)
        p = s.hp.shape[-1] // 2
        h = F.conv1d(F.pad(x, (p, p), mode="replicate"), s.hp, groups=3)
        x = s.stem(torch.cat([s.norm(x), s.norm(h)], 1).clamp(-30, 30))
        skip = []
        for d in s.down:
            x = d[0](x); skip.append(x); x = d[1](x)
        x = s.mid(x)
        for i in reversed(range(len(skip))):
            x = F.interpolate(s.lat[i](x), scale_factor=float(s.f[i]), mode="nearest")
            x = s.up[i](torch.cat([x, skip[i]], 1))
        return s.out(x)

    def forward(s, x): return s.logits(x).softmax(1)


if __name__ == "__main__":
    m = Dipses(); print(sum(p.numel() for p in m.parameters()), m(torch.randn(2, 3, N)).shape)
