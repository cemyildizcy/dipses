// The same windowing, blending and peak rule as ml/pick.py. The tests compare the two.
import { stretches, type Recording } from "./miniseed";

export const N = 3072, HOP = N / 2;
export const P_MIN = 0.25, S_MIN = 0.35;   // chosen on Italian validation data, ml/results/tuned.json

export type Pick = { at: number; sure: number };
export type RunWindow = (counts: Float32Array) => Promise<Float32Array>;   // 3 x N in, 3 x N out: P, S, noise

const weight = Float32Array.from({ length: N }, (_, i) => Math.min(i + 1, N - i) / (N / 2));

export function starts(length: number): number[] {
  const r: number[] = [];
  for (let a = 0; a <= length - N; a += HOP) r.push(a);
  if (r[r.length - 1] !== length - N) r.push(length - N);
  return r;
}

/** Calls `chunk` with final values from left to right. Stretches under 30.72 s are too short for the model and are skipped. */
export async function scan(rec: Recording, run: RunWindow, chunk: (from: number, p: Float32Array, s: Float32Array) => void, stop = () => false) {
  for (const [a, z] of stretches(rec.ok)) {
    const T = z - a; if (T < N) continue;
    const p = new Float32Array(T), s = new Float32Array(T), norm = new Float32Array(T), st = starts(T);
    for (let k = 0; k < st.length; k++) {
      if (stop()) return;
      const o = a + st[k], x = new Float32Array(3 * N);
      x.set(rec.z.subarray(o, o + N), 0); x.set(rec.h1.subarray(o, o + N), N); x.set(rec.h2.subarray(o, o + N), 2 * N);
      const y = await run(x);
      for (let i = 0; i < N; i++) { const w = weight[i], j = st[k] + i; p[j] += w * y[i]; s[j] += w * y[N + i]; norm[j] += w; }
      const from = st[k], to = k + 1 < st.length ? st[k + 1] : T;       // later windows cannot change these any more
      for (let j = from; j < to; j++) { p[j] /= norm[j]; s[j] /= norm[j]; }
      chunk(a + from, p.slice(from, to), s.slice(from, to));
    }
  }
}

/** Highest point of every stretch above `min`; stretches closer than one second are one pick. */
export function peaks(c: Float32Array, min: number, gap = 100): Pick[] {
  const r: Pick[] = []; let last = -1e9;
  for (let i = 0; i < c.length; i++) {
    if (c[i] < min) continue;
    if (i - last > gap) r.push({ at: i, sure: c[i] });
    else if (c[i] > r[r.length - 1].sure) r[r.length - 1] = { at: i, sure: c[i] };
    last = i;
  }
  return r;
}

/** The model's own 1 Hz high-pass (ml/model.py), used for drawing, so people see what the model sees. */
export function highpass(x: Float32Array, ok: Uint8Array): Float32Array {
  const taps = 257, m = taps >> 1, h = new Float64Array(taps); let sum = 0;
  for (let i = 0; i < taps; i++) { const n = i - m, t = 0.02 * n; h[i] = (n ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps - 1))); sum += h[i]; }
  for (let i = 0; i < taps; i++) h[i] = -h[i] / sum; h[m] += 1;
  const out = new Float32Array(x.length);
  for (const [a, z] of stretches(ok)) {
    let mean = 0; for (let i = a; i < z; i++) mean += x[i]; mean /= z - a;
    for (let i = a; i < z; i++) { let v = 0; for (let k = 0; k < taps; k++) v += h[k] * (x[Math.min(z - 1, Math.max(a, i + k - m))] - mean); out[i] = v; }
  }
  return out;
}
