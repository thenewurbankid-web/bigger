/**
 * Bigger's own voice: Kokoro-82M (Apache-2.0, by hexgrad), run on this device with kokoro-js (Apache-2.0).
 * It offers the same calls as the built-in voice in ./voice, and it can also say Bigger's own sounds:
 * each sound name becomes Kokoro's symbol through voice/sounds.json, and the symbols are said one by one.
 * Every file comes from the page's own address (voice/README.md lists them). No request goes to another site.
 */
import table from "../voice/sounds.json";
import type { Voice } from "./voice";

/** Kokoro's symbols for Bigger's sound names, one per sound. Null if a name isn't in the table: a sound is never guessed. */
export function kokoroSymbols(sounds: readonly string[]): string[] | null {
  const k: Record<string, string> = table.kokoro;
  const out = sounds.map((s) => (Object.hasOwn(k, s) ? k[s]! : null));
  return out.length > 0 && out.every((x) => x !== null) ? (out as string[]) : null;
}

/** Sentences of a reply, kept exactly as Bigger said them. Each one is made while the one before it plays. */
export const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s !== "");

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX", FROM = ["https://huggingface.co/" + MODEL + "/resolve/main/", "/models/" + MODEL + "/"];
/** The voice, and how much higher it sounds: made this much slower, then played this much faster, so the speed stays the same. GAP: seconds between two sounds. */
const VOICE = "af_heart", RAISE = 1.12, GAP = 0.3;

/** kokoro-js asks huggingface.co for the model and the voice. Send those requests to `base` instead, and refuse any other request to those sites. */
function keepAtHome(base: string) {
  const fetch0 = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    for (const f of FROM) if (url.startsWith(f)) return fetch0(base + url.slice(f.length), init);
    if (/^https:\/\/([^/]*\.)?(huggingface\.co|hf\.co|jsdelivr\.net)\//.test(url)) return Promise.reject(new Error("not fetched from another site"));
    return fetch0(input, init);
  };
}

interface Tts {
  tokenizer(s: string, o: { truncation: boolean }): { input_ids: unknown };
  generate(s: string, o: { voice: string; speed: number }): Promise<{ audio: Float32Array; sampling_rate: number }>;
  generate_from_ids(ids: unknown, o: { voice: string; speed: number }): Promise<{ audio: Float32Array; sampling_rate: number }>;
}

/** Loads Kokoro from `base` (a folder on the page's own address). Null when this browser can't play it or a file is missing; the page then keeps the built-in voice. */
export async function loadKokoroVoice(base: string): Promise<Voice | null> {
  if (typeof AudioContext === "undefined") return null;
  try {
    keepAtHome(base);
    const { KokoroTTS, env } = await import(base + "kokoro.web.js");
    env.wasmPaths = base;
    const tts: Tts = await KokoroTTS.from_pretrained(MODEL, { dtype: "q8", device: "wasm" });
    return kokoroVoice(tts, new AudioContext());
  } catch { return null; }
}

function kokoroVoice(tts: Tts, ctx: AudioContext): Voice {
  let turn = 0, playing: AudioBufferSourceNode | null = null;
  const opts = { voice: VOICE, speed: 1 / RAISE };
  const wait = (mine: number) => new Promise<void>((done) => { if (mine === turn) setTimeout(done, GAP * 1000); else done(); });
  const play = (a: { audio: Float32Array; sampling_rate: number }, mine: number) => new Promise<void>((done) => {
    if (mine !== turn || a.audio.length === 0) { done(); return; }
    const buf = ctx.createBuffer(1, a.audio.length, a.sampling_rate);
    buf.copyToChannel(a.audio as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = RAISE; src.connect(ctx.destination);
    src.onended = () => { if (playing === src) playing = null; done(); };
    playing = src; src.start();
  });
  const stop = () => { turn++; const p = playing; playing = null; p?.stop(); };
  return {
    sounds: true,
    async say(textOrSounds) {
      stop(); const mine = turn;
      try {
        await ctx.resume();
        // Sounds are made one at a time and said with a short gap; a reply is made sentence by sentence.
        const make: (s: string) => ReturnType<Tts["generate"]> = typeof textOrSounds === "string"
          ? (s) => tts.generate(s, opts) : (s) => tts.generate_from_ids(tts.tokenizer(s, { truncation: true }).input_ids, opts);
        const all = typeof textOrSounds === "string" ? sentences(textOrSounds) : kokoroSymbols(textOrSounds) ?? [];
        let next = all.length > 0 ? make(all[0]!) : null;
        for (let i = 0; next && mine === turn; i++) {
          const now = next;
          next = i + 1 < all.length ? make(all[i + 1]!) : null;
          await play(await now, mine);
          if (next && typeof textOrSounds !== "string") await wait(mine);
        }
      } catch { /* a voice that fails says nothing more; say() still finishes */ }
    },
    stop,
  };
}
