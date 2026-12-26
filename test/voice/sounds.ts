/** Bigger's own sounds reach Kokoro as the table says, one per sound, and a name not in the table is never guessed. */
import table from "../../voice/sounds.json";
import { kokoroSymbols, sentences } from "../../page/kokoro";
let bad = 0;
const check = (what: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${what}: ${JSON.stringify(got)}`); };
check("c-a-t", kokoroSymbols(["k", "a", "t"]), ["k", "æ", "t"]);
check("r-ai-n", kokoroSymbols(["r", "ai", "n"]), ["ɹ", "A", "n"]);
check("a name not in the table", kokoroSymbols(["k", "q", "t"]), null);
check("no sounds", kokoroSymbols([]), null);
check("every sound has a symbol", Object.keys(table.kokoro).filter((s) => kokoroSymbols([s]) === null), []);
check("every vowel is a sound", table.vowels.filter((v) => !Object.hasOwn(table.kokoro, v)), []);
check("a reply, sentence by sentence", sentences("Yes. A cup is an object!  Is it red?"), ["Yes.", "A cup is an object!", "Is it red?"]);
if (bad > 0) process.exit(1);
