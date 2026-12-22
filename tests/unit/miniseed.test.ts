import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse, RecordingError, stretches, toRecording } from "@/lib/miniseed";

const file = (n: string) => { const b = readFileSync(`public/recordings/${n}.mseed`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const reason = (f: () => unknown) => { try { f(); } catch (e) { return (e as RecordingError).reason; } return "no error"; };
/** cut whole 512-byte records out of a file */
const without = (b: ArrayBuffer, drop: (i: number, channel: string) => boolean) => {
  const u = new Uint8Array(b), keep: number[] = [];
  for (let i = 0; i < u.length / 512; i++) if (!drop(i, String.fromCharCode(...u.subarray(i * 512 + 15, i * 512 + 18)))) keep.push(...u.subarray(i * 512, i * 512 + 512));
  return new Uint8Array(keep).buffer;
};

describe("miniSEED", () => {
  it("reads a Kandilli file: three channels, all records pass their own check", () => {
    const { blocks, dropped, truncated } = parse(file("stored-SVRH"));
    expect(dropped).toBe(0); expect(truncated).toBe(false);
    expect(new Set(blocks.map((b) => b.channel))).toEqual(new Set(["HHZ", "HHN", "HHE"]));
    expect(blocks.every((b) => b.rate === 100 && b.station === "SVRH")).toBe(true);
  });
  it("puts the three components on one time axis", () => {
    const r = toRecording(file("round1"), "NURH");
    expect(r.n).toBe(12000); expect(new Date(r.start).toISOString()).toBe("2024-10-23T07:19:00.071Z");
    expect(stretches(r.ok)).toEqual([[0, 12000]]);
  });
  it("keeps only the last seconds when asked", () => {
    const all = toRecording(file("stored-SVRH"), "SVRH"), r = toRecording(file("stored-SVRH"), "SVRH", 60);
    expect(r.n).toBe(6000); expect(r.start + r.n * 10).toBeCloseTo(all.start + all.n * 10, 0); expect(r.z[5999]).toBe(all.z[all.n - 1]);
  });
  it("shows a missing record as a gap and does not shift what follows", () => {
    const whole = toRecording(file("stored-SVRH"), "SVRH"); let z = 0;
    const r = toRecording(without(file("stored-SVRH"), (_, c) => c === "HHZ" && ++z === 40), "SVRH"), s = stretches(r.ok);
    expect(s.length).toBe(2); expect(s[1][0]).toBeGreaterThan(s[0][1]); expect(r.n).toBe(whole.n);
    expect(r.z.subarray(s[1][0], s[1][0] + 500)).toEqual(whole.z.subarray(s[1][0], s[1][0] + 500));
  });
  it("finds the real gap in the 6 February recording", () => {
    const s = stretches(toRecording(file("feb06-SVRH"), "SVRH").ok);
    expect(s.length).toBe(3); expect((s[1][0] - s[0][1]) / 100).toBeGreaterThan(1);
  });
  it("names an empty answer", () => expect(reason(() => toRecording(new ArrayBuffer(0), "SVRH"))).toBe("empty"));
  it("keeps the whole records of a file cut off in the middle", () => {
    const b = file("round2"), r = toRecording(b.slice(0, b.byteLength - 300), "TVSB");
    expect(r.damaged).toBe(true); expect(r.n).toBeGreaterThan(8000);
  });
  it("refuses another station's data", () => expect(reason(() => toRecording(file("round1"), "SVRH"))).toBe("wrong-station"));
  it("refuses a page of text", () => expect(reason(() => toRecording(new TextEncoder().encode("<html>".repeat(200)).buffer as ArrayBuffer, "SVRH"))).toBe("broken"));
  it("refuses a file without one of the components", () => expect(reason(() => toRecording(without(file("round1"), (_, c) => c === "HHN"), "NURH"))).toBe("too-short"));
  it("drops a record whose check value is wrong", () => {
    const b = file("round1").slice(0); new DataView(b).setInt32(512 * 3 + 64 + 8, 123456789);
    expect(parse(b).dropped).toBe(1);
  });
  it("survives random damage without hanging or inventing time", () => {
    const src = new Uint8Array(file("round2")); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 200; t++) {
      const b = src.slice(0, 512 * 12); for (let k = 0; k < 20; k++) b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256);
      try { const r = toRecording(b.buffer as ArrayBuffer, "TVSB"); expect(r.n).toBeLessThanOrEqual(720000); } catch (e) { expect(e).toBeInstanceOf(RecordingError); }
    }
  });
});
