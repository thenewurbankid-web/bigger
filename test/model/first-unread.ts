/** A line Bigger can't read: it asks about the first part of the line it can't read, not a word after it. A word taken with
 * no meaning and no "one" word before it is that part; right after an opening word it is asked with it, as one part. Words
 * here are not the task's own. Replies go to test/model/first-unread-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { MEANS_CONCEPT, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (c: Chat, l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); return t; };
const is = (c: Chat, l: string, want: string) => { const t = say(c, l); check(l, t === want, t); };

const b = loadFrozen(); for (const l of [...PAGE_LESSONS, ...MEANS_CONCEPT.lines]) b.run(l);
const c = new Chat(b);
log.push("== a word at the start with no meaning: asked, not the word after it");
is(c, "Some wug is a vowel.", "I know some is a word, but not what it means here. What is some?");
is(c, "Many frobs is a letter.", "I know many is a word, but not what it means here. What is many?");
log.push("== an opening word and the word after it: asked as one part");
is(c, "A cat is known as a pet.", `I don't know what "is known" means here, so I could not read this line. What does "is known" mean?`);
is(c, "A tree is labelled a plant.", `I don't know what "is labelled" means here, so I could not read this line. What does "is labelled" mean?`);
log.push("== nothing new before where it stopped: the same question as before");
is(c, "A cup tralp.", "I don't know the word tralp. What is tralp?");
log.push("== a line it reads is not changed");
is(c, "A cup is a glarb zap.", "OK. What does glarb mean?");
is(c, "A phonic has a sound.", "OK.");
writeFileSync(new URL("./first-unread-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} first-part checks pass`);
if (fail > 0) process.exit(1);
