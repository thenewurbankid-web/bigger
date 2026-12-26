/** The reader keeps "not" (BIGA-247): a word linked "for kind" to the opposite atom, where "comes after" says, keeps the line
 * with its not; anywhere else, or with nothing after it, nothing is stored and Bigger asks. Writes not-reader-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const c = new Chat(b);
const say = (line: string) => {
  const n = c.pad.model.links.length, r = c.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = c.pad.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`).join("; ") || "nothing";
  log.push(`> ${line}\n  ${t}\n  stored: ${stored}`);
  return { r, t, stored };
};
const kept = (line: string, want: string) => { const { t, stored } = say(line); check(line, t === "OK." && stored === want, `${t} / ${stored}`); };
const asks = (line: string) => { const { r, t, stored } = say(line); check(`${line} (asks, stores nothing)`, r.asks !== null && !t.startsWith("OK.") && stored === "nothing", `${t} / ${stored}`); };

kept("A city is a place.", "city -extends-> place");
kept("America is not a place.", "america -extends (not)-> place");
kept("A dog is not a city.", "dog -extends (not)-> city");
asks("America is not a blorp."); // blorp has no taught meaning
asks("America is not."); // a word with a taught meaning is never taken as a kind
asks("Not America is a place."); // not where it comes
asks("America is a not.");
check("Is a city a place? (the not did not spread)", say("Is a city a place?").t === "Yes. A city is a place.");
check("Is a dog a city? never yes", !say("Is a dog a city?").t.startsWith("Yes"));

writeFileSync(new URL("./not-reader-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} not reader checks pass`);
if (fail > 0) process.exit(1);
