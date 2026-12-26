# Bigger's voice: the sound table

`sounds.json` maps Bigger's own sound names (the sounds its phonics lessons teach, like `sh`, `ai` and `oo`) to the symbols a speech model reads. With it, Bigger can say a word sound by sound in a real voice.

- `kokoro`: symbols for [Kokoro](https://github.com/hexgrad/kokoro), a small open text-to-speech model (Apache-2.0). It reads [misaki](https://github.com/hexgrad/misaki) symbols, where `A` is the "ay" sound, `O` is "oh", `I` is "eye", `W` is "ow", and `ʧ` and `ʤ` are "ch" and "j".
- `piper`: the same sounds in espeak IPA, for [Piper](https://github.com/rhasspy/piper).
- `vowels`: which of Bigger's sounds are vowels.

The file is data only. It holds no spelling rules, and no model or audio files are in this repo. The page work that uses it is planned on this branch.
