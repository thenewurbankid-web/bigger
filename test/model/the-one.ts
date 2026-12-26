/** "The" means one you already know about (a taught line), never every one of the kind. A line about "the X" is read as
 * told about the one X known; with none or several known, nothing is stored and Bigger asks which one. "A X is ..." stays
 * a line about the whole kind. Made-up words, on the frozen part and the page lessons, in a lesson and in a chat.
 * Writes the-one-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
type Runs = { run: (l: string) => ReturnType<Bigger["run"]> };
const say = (b: Runs, line: string) => { const r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${line}\n  ${t}`); return t; };
const is = (b: Runs, line: string, want: string) => { const t = say(b, line); check(line, t === want, t); };
const links = (b: Bigger) => b.model.links.map((l) => `${l.from} ${l.rel} ${l.to}`);

const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
log.push("== no blick known yet: nothing is stored, Bigger asks which one");
const before = b.model.links.length;
is(b, "The blick is a thing.", "Which blick do you mean?");
is(b, "A blick is a thing.", "Learned: A blick is a thing.");
is(b, "The blick is a thing.", "Which blick do you mean?"); // the kind is known, but no one blick
is(b, "The thing is a blick.", "Which thing do you mean?"); // never "every thing is a blick"
check("nothing about every blick or every thing from a the-line", !links(b).includes("thing extends blick") && b.model.links.length === before + 1, links(b).slice(before).join("; "));

log.push("== one blick known: the line is about it");
is(b, "Zorp is a blick.", "Learned: Zorp is a blick.");
is(b, "A wug is a thing.", "Learned: A wug is a thing.");
is(b, "The blick is a wug.", "Learned: The blick is a wug.");
check("stored about zorp, not about every blick", links(b).includes("zorp extends wug") && !links(b).includes("blick extends wug"), links(b).slice(-3).join("; "));
is(b, "Is a blick a wug?", "I don't know. I know that a blick is a thing. I will answer it when I learn it."); // only zorp is a wug

log.push("== two blicks known: which one is not clear, so it asks");
is(b, "Mib is a blick.", "Learned: Mib is a blick.");
const two = b.model.links.length;
is(b, "The blick is a thing.", "Which blick do you mean?");
check("nothing stored with two blicks", b.model.links.length === two);

log.push("== in a chat: the same, on the notepad");
const brain = loadFrozen(); for (const l of PAGE_LESSONS) brain.run(l);
const chat = new Chat(brain);
is(chat, "A fep is a thing.", "OK.");
is(chat, "The fep is a thing.", "Which fep do you mean?");
is(chat, "Tal is a fep.", "OK.");
is(chat, "A dax is a thing.", "OK.");
is(chat, "The fep is a dax.", "OK.");
check("chat: stored about tal, not every fep", links(chat.pad).includes("tal extends dax") && !links(chat.pad).includes("fep extends dax"), links(chat.pad).slice(-2).join("; "));

writeFileSync(new URL("./the-one-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} the-one checks pass`);
if (fail > 0) process.exit(1);
