// The WebAssembly runtime is served from our own address and stays out of git.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/ort", { recursive: true });
copyFileSync("node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", "public/ort/ort-wasm-simd-threaded.wasm");
