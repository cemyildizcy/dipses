// Runs the ONNX model off the main thread, one window at a time, so results can be shown as they come.
import * as ort from "onnxruntime-web/wasm";
import { N, scan } from "./picker";
import type { Recording } from "./miniseed";

ort.env.wasm.numThreads = 1;                                   // threads would need cross-origin isolation
ort.env.wasm.wasmPaths = { wasm: "/ort/ort-wasm-simd-threaded.wasm" };

let session: Promise<ort.InferenceSession> | null = null;
const cancelled = new Set<number>();
let queue: Promise<void> = Promise.resolve();

self.onmessage = (e: MessageEvent<{ id: number; rec?: Recording; cancel?: boolean }>) => {
  const { id, rec, cancel } = e.data;
  if (cancel) { cancelled.add(id); return; }
  queue = queue.then(async () => {
    try {
      if (cancelled.has(id)) return;
      session ??= ort.InferenceSession.create("/model/dipses.onnx", { executionProviders: ["wasm"] });
      const s = await session;
      await scan(rec!, async (x) => (await s.run({ counts: new ort.Tensor("float32", x, [1, 3, N]) })).prob.data as Float32Array,
        (from, p, q) => postMessage({ id, from, p, s: q }), () => cancelled.has(id));
      postMessage({ id, done: true });
    } catch (err) { session = null; postMessage({ id, error: String(err) }); }
  });
};
