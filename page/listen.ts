/**
 * Listening on the page: the browser's own speech recognition, on this device only.
 * It is used only where the browser can promise `processLocally`, so the voice never leaves the browser.
 * There is no fallback to a server: if on-device recognition can't be had, `watchListening` says null
 * and the page hides its button. What it hears is handed back as text for the person to check; it is never sent.
 */
export interface Listening {
  /** Listens once. Resolves with what was heard, or "" when nothing was. Asks the browser for its language pack first if it needs one. */
  listen(): Promise<string>;
  stop(): void;
}

/** Only the parts of SpeechRecognition used here, typed locally so older DOM types don't matter. */
type Status = "available" | "downloadable" | "downloading" | "unavailable";
interface Options { langs: string[]; processLocally: boolean }
interface Recognition {
  lang: string; processLocally: boolean; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start(): void; abort(): void;
}
interface RecognitionClass { new (): Recognition; available(o: Options): Promise<Status>; install(o: Options): Promise<boolean> }

/** The unprefixed SpeechRecognition with on-device support, or null. The older prefixed one can't promise on-device, so it is never used. */
function onDeviceClass(): RecognitionClass | null {
  const R = (globalThis as { SpeechRecognition?: RecognitionClass }).SpeechRecognition;
  if (!R || typeof R.available !== "function" || typeof R.install !== "function" || !("processLocally" in R.prototype)) return null;
  return R;
}

function onDevice(R: RecognitionClass, lang: string): Listening {
  const opts: Options = { langs: [lang], processLocally: true };
  let now: Recognition | null = null;
  return {
    async listen() {
      now?.abort();
      // Called from a click, so the browser may download its language pack here if it has to.
      if ((await R.available(opts)) !== "available" && !(await R.install(opts).catch(() => false))) return "";
      return new Promise((done) => {
        const r = new R(); now = r;
        r.lang = lang; r.processLocally = true; r.interimResults = false; r.continuous = false; r.maxAlternatives = 1;
        let heard = "";
        r.onresult = (e) => { heard = Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" ").trim(); };
        r.onerror = () => { heard = ""; };
        r.onend = () => { if (now === r) now = null; done(heard); };
        try { r.start(); } catch { now = null; done(""); }
      });
    },
    stop() { now?.abort(); },
  };
}

/** Calls `ready` with on-device listening for `lang`, or with null when this browser can't listen on the device. */
export function watchListening(lang: string, ready: (l: Listening | null) => void): void {
  const R = onDeviceClass();
  if (!R) { ready(null); return; }
  R.available({ langs: [lang], processLocally: true })
    .then((s) => ready(s === "unavailable" ? null : onDevice(R, lang)), () => ready(null));
}

/** A full language tag for `base` (like "en"): the person's own one if they have it, else `fallback`. Speech packs come per tag. */
export function speechLang(base: string, fallback: string): string {
  return navigator.languages.find((l) => l.toLowerCase().startsWith(base.toLowerCase() + "-")) ?? fallback;
}
