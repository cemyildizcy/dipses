// miniSEED 2 reader for what the KO stations send: big or little endian, Steim-1/2 or plain integers.
// A record that cannot be trusted is dropped and becomes a gap. It is never repaired or guessed.

export type Block = { station: string; channel: string; start: number; rate: number; data: Int32Array };
export type Parsed = { blocks: Block[]; dropped: number; truncated: boolean };

export class RecordingError extends Error {
  constructor(public reason: "empty" | "broken" | "wrong-station" | "too-short") { super(reason); }
}

const text = (b: Uint8Array, a: number, z: number) => String.fromCharCode(...b.subarray(a, z)).trim();

function steim(v: DataView, at: number, end: number, n: number, version: 1 | 2, le: boolean): Int32Array | null {
  const out = new Int32Array(n);
  let k = 0, last = 0, first = 0, x = 0;
  const put = (w: number, bits: number, count: number) => {
    for (let j = count - 1; j >= 0 && k < n; j--) {
      const d = (w << (32 - bits * (j + 1))) >> (32 - bits);      // sign-extended difference
      x = k === 0 ? first : (x + d) | 0;                          // the first difference points into the record before
      out[k++] = x;
    }
  };
  for (let f = at; f + 64 <= end && k < n; f += 64) {
    const c = v.getUint32(f, le);
    for (let i = 1; i < 16; i++) {
      const w = v.getInt32(f + 4 * i, le);
      if (f === at && i === 1) { first = w; continue; }
      if (f === at && i === 2) { last = w; continue; }
      const code = (c >>> (30 - 2 * i)) & 3, sub = w >>> 30;
      if (code === 0) continue;
      if (code === 1) put(w, 8, 4);
      else if (version === 1) code === 2 ? put(w, 16, 2) : put(w, 32, 1);
      else if (code === 2) { if (sub === 1) put(w, 30, 1); else if (sub === 2) put(w, 15, 2); else if (sub === 3) put(w, 10, 3); else return null; }
      else { if (sub === 0) put(w, 6, 5); else if (sub === 1) put(w, 5, 6); else if (sub === 2) put(w, 4, 7); else return null; }
    }
  }
  return k === n && (n === 0 || out[n - 1] === last) ? out : null;  // the format carries its own check: the last sample
}

export function parse(buffer: ArrayBuffer): Parsed {
  const b = new Uint8Array(buffer), v = new DataView(buffer), blocks: Block[] = [];
  let p = 0, dropped = 0, truncated = false;
  if (!b.length) throw new RecordingError("empty");
  while (p < b.length) {
    if (p + 64 > b.length) { truncated = true; break; }
    if (!/^[\d ]{6}[DRQM]/.test(String.fromCharCode(...b.subarray(p, p + 7)))) {
      if (!blocks.length && !dropped) throw new RecordingError("broken");
      truncated = true; break;
    }
    const year = v.getUint16(p + 20), le = year < 1900 || year > 2100;
    const u16 = (o: number) => v.getUint16(p + o, le), i16 = (o: number) => v.getInt16(p + o, le);
    const n = u16(30), factor = i16(32), mult = i16(34), dataAt = u16(44);
    let q = u16(46), encoding = -1, length = 0, dataLe = le, usec = 0;
    for (let hops = 0; q >= 48 && p + q + 8 <= b.length && hops < 20; hops++) {
      const type = u16(q), next = u16(q + 2);
      if (type === 1000) { encoding = b[p + q + 4]; dataLe = b[p + q + 5] === 0; length = 1 << b[p + q + 6]; }
      if (type === 1001) usec = v.getInt8(p + q + 5);
      if (next <= q) break;
      q = next;
    }
    if (length < 128 || length > 65536) { if (!blocks.length) throw new RecordingError("broken"); truncated = true; break; }
    if (p + length > b.length) { truncated = true; break; }
    const rate = (factor > 0 ? factor : -1 / factor) * (mult > 0 ? mult : -1 / mult);
    // activity flag bit 1 says whether the time correction is already in the start time
    const fix = b[p + 36] & 2 ? 0 : v.getInt32(p + 40, le) / 10;
    const start = Date.UTC(u16(20), 0, u16(22), b[p + 24], b[p + 25], b[p + 26]) + u16(28) / 10 + usec / 1000 + fix;
    let data: Int32Array | null = null;
    if (n > 0 && dataAt >= 48 && Number.isFinite(rate) && rate > 0) {
      if (encoding === 10 || encoding === 11) data = steim(v, p + dataAt, p + length, n, encoding === 10 ? 1 : 2, dataLe);
      else if (encoding === 3 && dataAt + 4 * n <= length) data = Int32Array.from({ length: n }, (_, i) => v.getInt32(p + dataAt + 4 * i, dataLe));
    }
    if (data) blocks.push({ station: text(b, p + 8, p + 13), channel: text(b, p + 15, p + 18), start, rate, data });
    else if (n > 0) dropped++;
    p += length;
  }
  return { blocks, dropped, truncated };
}

/** Three components on one time axis, 100 samples a second. ok[i] is 1 where all three have data. */
export type Recording = { station: string; start: number; n: number; z: Float32Array; h1: Float32Array; h2: Float32Array; ok: Uint8Array; damaged: boolean };

export const RATE = 100;

export function toRecording(buffer: ArrayBuffer, station: string, keepSeconds = Infinity): Recording {
  const { blocks, dropped, truncated } = parse(buffer);
  if (!blocks.length) throw new RecordingError("broken");
  const mine = blocks.filter((r) => r.station === station && Math.abs(r.rate - RATE) < 0.01);
  if (!mine.length) throw new RecordingError("wrong-station");
  const by = ["Z", "N", "E"].map((c) => mine.filter((r) => r.channel === "HH" + c));
  if (by.some((r) => !r.length)) throw new RecordingError("too-short");
  const step = 1000 / RATE, endOf = (r: Block) => r.start + r.data.length * step;
  const end = Math.min(...by.map((r) => Math.max(...r.map(endOf))));
  const start = Math.max(end - keepSeconds * 1000, ...by.map((r) => Math.min(...r.map((q) => q.start))));
  const n = Math.round((end - start) / step);
  if (!(n >= RATE) || n > RATE * 7200) throw new RecordingError("too-short");
  const seen = new Uint8Array(n), out = by.map((list, c) => {
    const x = new Float32Array(n);
    for (const r of list) {
      const at = Math.round((r.start - start) / step);
      for (let i = Math.max(0, -at), z = Math.min(r.data.length, n - at); i < z; i++) { x[at + i] = r.data[i]; seen[at + i] |= 1 << c; }
    }
    return x;
  });
  return { station, start, n, z: out[0], h1: out[1], h2: out[2], ok: seen.map((s) => (s === 7 ? 1 : 0)), damaged: dropped > 0 || truncated };
}

/** Unbroken stretches as [from, to). */
export function stretches(ok: Uint8Array): [number, number][] {
  const r: [number, number][] = [];
  for (let i = 0; i < ok.length; ) {
    if (!ok[i]) { i++; continue; }
    let j = i; while (j < ok.length && ok[j]) j++;
    r.push([i, j]); i = j;
  }
  return r;
}
