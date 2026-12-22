// The numbers in parity.json were written by PyTorch on the GPU (ml/build_site_data.py).
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-web/wasm";
import { expect, it } from "vitest";
import recordings from "@/lib/recordings.json";
import parity from "../fixtures/parity.json";
import { toRecording } from "@/lib/miniseed";
import { N, P_MIN, peaks, S_MIN, scan, starts } from "@/lib/picker";

ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = readFileSync("public/ort/ort-wasm-simd-threaded.wasm");
const session = ort.InferenceSession.create(new Uint8Array(readFileSync("public/model/dipses.onnx")));

it("uses the thresholds chosen in tuning", () => {
  const t = JSON.parse(readFileSync("ml/results/tuned.json", "utf8")).dipses;
  expect([P_MIN, S_MIN]).toEqual([t.p_threshold, t.s_threshold]);
});
it("covers a recording with half-overlapping windows", () => expect(starts(12000)).toEqual([0, 1536, 3072, 4608, 6144, 7680, 8928]));

it.each(Object.keys(parity) as (keyof typeof parity)[])("%s: same curves and same picks as PyTorch", async (name) => {
  const b = readFileSync(`public/recordings/${name}.mseed`), s = await session, want = parity[name];
  const rec = toRecording(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, recordings[name].station);
  const p = new Float32Array(rec.n), q = new Float32Array(rec.n);
  await scan(rec, async (x) => (await s.run({ counts: new ort.Tensor("float32", x, [1, 3, N]) })).prob.data as Float32Array, (from, a, c) => { p.set(a, from); q.set(c, from); });
  let worst = 0; want.p.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - p[i * want.every]), Math.abs(want.s[i] - q[i * want.every])); });
  expect(worst).toBeLessThan(1e-3);
  expect(peaks(p, P_MIN).map((k) => k.at)).toEqual(want.P.map((k) => k[0])); expect(peaks(q, S_MIN).map((k) => k.at)).toEqual(want.S.map((k) => k[0]));
  console.log(name, "largest difference", worst.toExponential(1));
});
