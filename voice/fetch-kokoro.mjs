// Puts Kokoro's files in one folder, so the page can serve them from its own address: node voice/fetch-kokoro.mjs [folder].
// Default folder: page/out/kokoro/ (not in the repo). About 117 MB. Kokoro-82M and kokoro-js are Apache-2.0.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
const out = process.argv[2] ?? new URL("../page/out/kokoro/", import.meta.url).pathname;
const HF = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/";
const ORT = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/";
const FILES = {
  "kokoro.web.js": "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js",
  "ort-wasm-simd-threaded.jsep.wasm": ORT + "ort-wasm-simd-threaded.jsep.wasm",
  "ort-wasm-simd-threaded.jsep.mjs": ORT + "ort-wasm-simd-threaded.jsep.mjs",
  "config.json": HF + "config.json",
  "tokenizer.json": HF + "tokenizer.json",
  "tokenizer_config.json": HF + "tokenizer_config.json",
  "onnx/model_quantized.onnx": HF + "onnx/model_quantized.onnx",
  "voices/af_heart.bin": HF + "voices/af_heart.bin",
};
for (const [name, url] of Object.entries(FILES)) {
  const to = join(out, name);
  if (existsSync(to)) continue;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, Buffer.from(await r.arrayBuffer()));
  console.log(name);
}
