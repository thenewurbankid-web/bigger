/**
 * Bigger's voice on the page. Every voice offers the same two calls, so the built-in one here
 * and the Kokoro one can be swapped:
 *   say(textOrSounds): text is a reply exactly as Bigger said it; an array is Bigger's own sound names
 *     (as in voice/sounds.json), said one by one. Stops anything playing first. Always resolves, when it
 *     has finished or was stopped; a voice whose `sounds` is false says nothing for an array.
 *   stop(): stops at once.
 * `sounds` tells the page whether the voice can say sound names. Nothing is ever sent to a server.
 */
export interface Voice {
  readonly sounds: boolean;
  say(textOrSounds: string | readonly string[]): Promise<void>;
  stop(): void;
}

/** A little higher than the voice's own pitch so it sounds younger, a little slower so it is easy to follow. */
const PITCH = 1.3, RATE = 0.9;

/** Only voices that run on this device. A remote voice would send the text out, so it is never used. */
function localVoice(synth: SpeechSynthesis, lang: string): SpeechSynthesisVoice | null {
  const local = synth.getVoices().filter((v) => v.localService);
  const base = lang.split("-")[0]!.toLowerCase();
  const same = local.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === base);
  return same.find((v) => v.default) ?? same[0] ?? null;
}

/** The browser's built-in speech, with an on-device voice only. It can't say sound names: given them, it stops and says nothing. */
function builtIn(synth: SpeechSynthesis, voice: SpeechSynthesisVoice): Voice {
  return {
    sounds: false,
    say(textOrSounds) {
      synth.cancel();
      if (typeof textOrSounds !== "string") return Promise.resolve();
      return new Promise((done) => {
        const u = new SpeechSynthesisUtterance(textOrSounds);
        u.voice = voice; u.lang = voice.lang; u.pitch = PITCH; u.rate = RATE;
        u.onend = u.onerror = () => done();
        synth.speak(u);
      });
    },
    stop() { synth.cancel(); },
  };
}

/** Calls `ready` with the built-in voice, or with null when this browser has no on-device voice for `lang`. Voices can arrive late, so it may call again. */
export function watchBuiltInVoice(lang: string, ready: (v: Voice | null) => void): void {
  const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") { ready(null); return; }
  const check = () => { const v = localVoice(synth, lang); ready(v ? builtIn(synth, v) : null); };
  synth.addEventListener("voiceschanged", check);
  addEventListener("pagehide", () => synth.cancel());
  check();
}
