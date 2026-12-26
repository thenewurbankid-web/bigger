# Bigger's voice: the sound table

`sounds.json` maps Bigger's own sound names (the sounds its phonics lessons teach, like `sh`, `ai` and `oo`) to the symbols a speech model reads. With it, Bigger can say a word sound by sound in a real voice.

- `kokoro`: symbols for [Kokoro](https://github.com/hexgrad/kokoro), a small open text-to-speech model (Apache-2.0). It reads [misaki](https://github.com/hexgrad/misaki) symbols, where `A` is the "ay" sound, `O` is "oh", `I` is "eye", `W` is "ow", and `ʧ` and `ʤ` are "ch" and "j".
- `piper`: the same sounds in espeak IPA, for [Piper](https://github.com/rhasspy/piper).
- `vowels`: which of Bigger's sounds are vowels.

The file is data only. It holds no spelling rules, and no model or audio files are in this repo.

## Kokoro on the page

`page/kokoro.ts` is Bigger's own voice. It has the same `say(textOrSounds)` and `stop()` as the built-in voice in `page/voice.ts`. Given Bigger's sound names, it looks each one up in `sounds.json` and says them one by one, with 0.3 s between them. If a name isn't in the table, it says nothing, so it never guesses a sound. Given a reply, it says it sentence by sentence, exactly as Bigger said it. The voice is `af_heart`, made 12% higher (as in the K1 samples). No voice comes from a recording of a child.

Every file is served from the page's own address. kokoro-js asks huggingface.co for the model and the voice; `page/kokoro.ts` sends those requests to the page's own `kokoro/` folder and refuses any other request to huggingface.co or jsdelivr.net. `node voice/fetch-kokoro.mjs` puts the files in `page/out/kokoro/` (about 117 MB, not in the repo):

| File | From |
|---|---|
| `kokoro.web.js` | kokoro-js 1.2.1 |
| `ort-wasm-simd-threaded.jsep.wasm`, `.mjs` | the speech runtime that transformers.js 3.5.1 uses |
| `config.json`, `tokenizer.json`, `tokenizer_config.json`, `onnx/model_quantized.onnx` (92.4 MB), `voices/af_heart.bin` | Kokoro-82M-v1.0-ONNX, at a fixed revision |

## Credits

- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad, Apache-2.0. The browser files are [onnx-community/Kokoro-82M-v1.0-ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), Apache-2.0.
- [kokoro-js](https://github.com/hexgrad/kokoro/tree/main/kokoro.js), Apache-2.0, and [transformers.js](https://github.com/huggingface/transformers.js), Apache-2.0.
