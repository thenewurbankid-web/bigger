# Bigger's voice: samples to pick from

Open `index.html` and press the play buttons. Each sample says "Hello, I am Bigger. I can learn and answer."

## The voices

[Kokoro-82M](https://github.com/hexgrad/kokoro) (Apache-2.0) has 28 English voices: American and British women and men. It has no child voice. Every voice is made by the model. No voice comes from a recording of a child.

All 28 voices said the line once. Each one was measured for its middle pitch and for its brightness (how much high sound it has). These five are the highest and brightest. `af_jessica` (205 Hz, grade D) was left out, because `af_heart` and `af_bella` are nearly as high and have much better grades.

| Voice | Pitch | Higher | Quality grade (Kokoro's) |
|---|---|---|---|
| `bf_alice` | 238 Hz | 264 Hz | D |
| `bf_isabella` | 211 Hz | 238 Hz | C |
| `af_heart` | 200 Hz | 220 Hz | A |
| `af_bella` | 197 Hz | 218 Hz | A- |
| `bf_emma` | 180 Hz | 202 Hz | B- (the brightest) |

"Higher" raises both pitch and tone by 12%, about two semitones. Kokoro first says the line 12% slower. The sound is then played back 12% faster, so the speed stays the same. A child's voice is usually 250 to 300 Hz, so the higher samples move toward a child's pitch without reaching it. That keeps them from sounding squeaky.

`make-samples.mjs` made these files with the `q8` model. Each file is a 48 kbps mono MP3 of about 20 KB.

## Speaking live in the browser

These were measured in Chrome on a Mac (18 cores), with kokoro-js 1.2.1 and the `q8` model. Every file was served from the page's own address, and no request went to any other site.

| What | Size |
|---|---|
| Model (`model_quantized.onnx`) | 92.4 MB |
| Speech runtime (`ort-wasm-simd-threaded.jsep.wasm` and `.mjs`) | 21.6 MB |
| kokoro-js (`kokoro.web.js`) | 2.1 MB |
| One voice (`.bin`) | 0.5 MB |
| **Total for the first visit** | **116.7 MB** |

| Time | Like GitHub Pages (one thread) | With threads (needs two extra page headers) |
|---|---|---|
| Load, after the files are downloaded | 1.0 to 1.4 s | 1.0 s |
| First sound ("Hello, I am Bigger.") | 3.4 to 3.6 s | 2.0 to 2.4 s |
| Whole line (3.8 s of speech) | 6.9 to 7.4 s | 3.8 to 4.5 s |

Downloading 116.7 MB takes about 47 s at 20 Mbit/s, or about 9 s at 100 Mbit/s. On later visits the model comes from the browser's cache.

## Notes for the next tasks (K2, K3)

- The model is 92.4 MB. That is below GitHub's 100 MB limit for one file, but above the 50 MB size where GitHub warns. It is not in this repo.
- kokoro-js fetches voices from huggingface.co by default, and its speech runtime from cdn.jsdelivr.net. The page must send those requests to its own address instead: set `env.wasmPaths` and redirect the voice and model requests. The measurement did this, and it sent no requests to other sites.
- `tts.stream(text)` with a plain string never finishes after the last sentence. Call `generate()` once for each sentence instead.
- With one thread, speaking is slower than the speech itself (about 7 s for 3.8 s of speech). Playing each sentence as soon as it is ready hides most of this. The second sentence is ready while the first one plays.
