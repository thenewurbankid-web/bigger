// Makes the samples on this page. Run it in a scratch folder, outside the repo: npm i kokoro-js, then node make-samples.mjs <folder>.
// kokoro-js is not part of Bigger. It is used only here, to make these sound files once. It needs ffmpeg.
import { KokoroTTS } from "kokoro-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const LINE = "Hello, I am Bigger. I can learn and answer.";
const VOICES = ["af_heart", "af_bella", "bf_emma", "bf_isabella", "bf_alice"];
const RAISE = 1.12; // pitch and tone up about 2 semitones; speech made slower first so the speed stays the same
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
const resample = (x, r) => { const y = new Float32Array(Math.floor(x.length / r)); for (let n = 0; n < y.length; n++) { const p = n * r, i = Math.floor(p), f = p - i; y[n] = x[i] * (1 - f) + (x[i + 1] ?? 0) * f; } return y; };
for (const v of VOICES) for (const raised of [false, true]) {
  const a = await tts.generate(LINE, { voice: v, speed: raised ? 1 / RAISE : 1 });
  if (raised) a.audio = resample(a.audio, RAISE);
  const name = `${v}${raised ? "-raised" : ""}`;
  await a.save(`tmp-${name}.wav`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `tmp-${name}.wav`, "-ac", "1", "-b:a", "48k", "-map_metadata", "-1", `${out}/${name}.mp3`]);
  console.log(name, (a.audio.length / 24000).toFixed(2) + " s");
}
