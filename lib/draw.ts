// Drawing of a smoked-paper record: soot, scratched traces, and the model's curves under each line.
import type { Recording } from "./miniseed";
import { stretches } from "./miniseed";

export const COLORS = { p: "#F0B03F", s: "#8CC8E6", trace: "#F4EDE0", you: "#9FD6A0", soot: "#2A2019" };

export type Line = { from: number; to: number };                       // samples, may reach outside the recording
export type Layout = { w: number; h: number; lines: Line[]; rowH: number; top: number };

export function layout(w: number, h: number, first: number, perLine: number, count: number, top = 0): Layout {
  return { w, h, top, rowH: (h - top) / count, lines: Array.from({ length: count }, (_, i) => ({ from: first + i * perLine, to: first + (i + 1) * perLine })) };
}
export const baseline = (l: Layout, row: number) => l.top + (row + 0.5) * l.rowH;
export function place(l: Layout, at: number): { x: number; y: number; row: number } | null {
  const row = l.lines.findIndex((q) => at >= q.from && at < q.to); if (row < 0) return null;
  const q = l.lines[row]; return { x: ((at - q.from) / (q.to - q.from)) * l.w, y: baseline(l, row), row };
}

/** Where each label goes: side, distance from its line, and level. Labels never cover each other or the time at the left edge. */
export type Tag = { left: boolean; push: number; level: number };
export function tags(l: Layout, marks: { at: number; kind: string; label: string }[], clear = 0): Tag[] {
  const taken: { row: number; low: boolean; level: number; a: number; z: number }[] = [];
  return marks.map((m) => {
    const p = place(l, m.at); if (!p) return { left: false, push: 0, level: 0 };
    const wide = m.label.length * 8.5 + 14, low = m.kind === "you" || m.kind === "analyst", left = p.x + wide > l.w, push = !low && !left && p.x < clear ? clear - p.x : 0;
    const a = left ? p.x - wide : p.x + push, z = a + wide; let level = 0;
    while (level < 2 && taken.some((t) => t.row === p.row && t.low === low && t.level === level && a < t.z && z > t.a)) level++;
    taken.push({ row: p.row, low, level, a, z }); return { left, push, level };
  });
}

/** Samples per unit height. "quiet": the noise itself stays visible. "peak": the largest movement fits. */
export function gain(x: Float32Array, ok: Uint8Array, kind: "quiet" | "peak"): number {
  const v: number[] = []; const step = Math.max(1, Math.floor(x.length / 6000));
  if (kind === "peak") { let m = 1; for (let i = 0; i < x.length; i++) if (ok[i]) m = Math.max(m, Math.abs(x[i])); return m; }
  for (let i = 0; i < x.length; i += step) if (ok[i]) v.push(Math.abs(x[i]));
  v.sort((a, b) => a - b); return Math.max(1e-6, (v[Math.floor(v.length * 0.98)] ?? 1) * 1.9);
}

const hash = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Scratches samples [a, z) of one line. */
export function scratch(c: CanvasRenderingContext2D, l: Layout, row: number, x: Float32Array, ok: Uint8Array, unit: number, a: number, z: number, reach = 2.1) {
  const q = l.lines[row], per = (q.to - q.from) / l.w, y0 = baseline(l, row), k = (l.rowH * 0.46) / unit, limit = l.rowH * reach;
  const x0 = Math.floor((Math.max(a, q.from) - q.from) / per), x1 = Math.ceil((Math.min(z, q.to) - q.from) / per);
  c.fillStyle = COLORS.trace; let before: number | null = null;
  for (let px = x0; px < x1; px += 0.5) {
    let lo = Infinity, hi = -Infinity;
    const i0 = Math.max(0, Math.floor(q.from + px * per)), i1 = Math.min(x.length, Math.max(i0 + 1, Math.floor(q.from + (px + 0.5) * per)));
    for (let i = i0; i < i1; i++) if (ok[i]) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
    if (lo > hi) { before = null; continue; }
    if (before !== null) { lo = Math.min(lo, before); hi = Math.max(hi, before); }       // keep the line joined
    before = x[i1 - 1];
    const y1 = y0 - Math.min(limit, Math.max(-limit, hi * k)), y2 = y0 - Math.min(limit, Math.max(-limit, lo * k));
    c.globalAlpha = 0.74 + 0.26 * hash(px * 2 + row * 977);
    c.fillRect(px, y1 - 0.45, 0.8, Math.max(1, y2 - y1 + 0.9));
  }
  c.globalAlpha = 1;
}

/** The model's certainty as a filled curve under the line, and a thin rule where it has already looked. */
export function certainty(c: CanvasRenderingContext2D, l: Layout, p: Float32Array, s: Float32Array, seen: Uint8Array, upTo = Infinity) {
  const h = l.rowH * 0.42; let head = -1;
  l.lines.forEach((q, row) => {
    const y = baseline(l, row) + l.rowH * 0.47, per = (q.to - q.from) / l.w;
    for (const [curve, color] of [[s, COLORS.s], [p, COLORS.p]] as const) {
      for (let px = 0; px < l.w; px += 0.5) {
        let m = 0, any = false; const i0 = Math.max(0, Math.floor(q.from + px * per)), i1 = Math.min(p.length, Math.floor(q.from + (px + 0.5) * per) + 1);
        for (let i = i0; i < i1 && i < upTo; i++) if (seen[i]) { any = true; if (i > head) head = i; if (curve[i] > m) m = curve[i]; }
        if (!any) continue;
        if (color === COLORS.s) { c.fillStyle = COLORS.trace; c.globalAlpha = 0.24; c.fillRect(px, y, 0.5, 1); }
        if (m > 0.02) { c.fillStyle = color; c.globalAlpha = 0.95; c.fillRect(px, y - m * h, 0.6, m * h + 1); }
      }
    }
  });
  c.globalAlpha = 1;
  // while it reads, a bar shows where the model is and the window it has just passed
  const at = upTo === Infinity || head < 0 ? null : place(l, head);
  if (at) {
    const wide = (1536 / (l.lines[0].to - l.lines[0].from)) * l.w, x = Math.max(0, at.x - wide), top = at.y - l.rowH * 0.48;
    c.fillStyle = COLORS.p; c.globalAlpha = 0.2; c.fillRect(x, top, at.x - x, l.rowH * 0.95); c.globalAlpha = 1; c.fillRect(at.x - 1.5, top, 3, l.rowH * 0.95);
  }
}

/** Soot on glazed paper: uneven, a little thinner in long horizontal streaks where the flame passed. Same picture every time. */
export function soot(c: CanvasRenderingContext2D, w: number, h: number) {
  const W = 220, H = 140, t = document.createElement("canvas"); t.width = W; t.height = H;
  const g = t.getContext("2d")!, im = g.createImageData(W, H);
  const noise = (x: number, y: number, seed: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (a: number, b: number) => hash(a * 57 + b * 131 + seed), e = (r: number) => r * r * (3 - 2 * r);
    const a = f(i, j) + (f(i + 1, j) - f(i, j)) * e(u), b = f(i, j + 1) + (f(i + 1, j + 1) - f(i, j + 1)) * e(u); return a + (b - a) * e(v);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = 0.55 * noise(x / 70, y / 16, 1) + 0.3 * noise(x / 24, y / 7, 2) + 0.15 * noise(x / 5, y / 4, 3), k = Math.max(0, n - 0.35) * 1.25, o = (y * W + x) * 4;
    im.data[o] = 34 + 34 * k; im.data[o + 1] = 26 + 23 * k; im.data[o + 2] = 21 + 13 * k; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(t, 0, 0, w, h);
  c.fillStyle = "#F4EDE0";                                              // specks where a grain of soot is missing
  for (let i = 0; i < (w * h) / 900; i++) { c.globalAlpha = 0.03 + 0.1 * hash(i + 0.7); const r = 0.4 + 0.7 * hash(i + 0.3); c.fillRect(hash(i) * w, hash(i + 0.5) * h, r, r); }
  c.globalAlpha = 1;
}

/** Hatching where no data arrived. */
export function gaps(c: CanvasRenderingContext2D, l: Layout, rec: Recording) {
  let at = 0; const holes: [number, number][] = [];
  for (const [a, z] of stretches(rec.ok)) { if (a - at > 20) holes.push([at, a]); at = z; }
  c.strokeStyle = COLORS.trace; c.lineWidth = 1; c.globalAlpha = 0.4;
  for (const [a, z] of holes) l.lines.forEach((q, row) => {
    const f = Math.max(a, q.from), t = Math.min(z, q.to); if (t <= f) return;
    const per = (q.to - q.from) / l.w, x0 = (f - q.from) / per, x1 = Math.max(x0 + 2, (t - q.from) / per), y = baseline(l, row), r = l.rowH * 0.18;
    c.beginPath(); for (let x = x0; x < x1; x += 4) { c.moveTo(x, y + r); c.lineTo(Math.min(x + 3, x1), y - r); } c.stroke();
  });
  c.globalAlpha = 1;
}
