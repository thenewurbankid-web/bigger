/** Typed errors + the asking lessons: each failing line gives one typed error, made into a question
 * with a taught asking word; without the lesson Bigger says the old words; nothing is stored. Writes errors-run.txt. */
import { seeded } from "./seed";
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { ASKING_LINES } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const out: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const text = (r: ReturnType<Bigger["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (b: Bigger, line: string) => { const r = b.run(line), t = text(r); out.push(`> ${line}\n  ${t}${r.error ? `  [${r.error._tag}]` : ""}`); return { out: t, error: r.error }; };
const GAPS = ["You are a", "Is a letter.", "Your name is Bigger blue.", "Your color is.", "Fly.", "A cat."] as const;

const before = loadFrozen(); out.push("== without the asking lessons");
const old = GAPS.map((g) => say(before, g).out);
const b = seeded(loadFrozen()); out.push("== the asking lessons");
for (const l of ASKING_LINES) check(`learns "${l}"`, say(b, l).out.startsWith("Learned"), "");
out.push("== lines with a gap");
const n0 = b.model.links.length;
const now = GAPS.map((g) => say(b, g).out);
check("nothing stored by a failing line", b.model.links.length === n0, `${n0} -> ${b.model.links.length}`);
check("\"You are a\" asks with what, after", now[0] === "You are a what?", now[0]);
check("\"Is a letter.\" starts like a question: not learned, nothing stored", now[1]!.includes("starts like a question"), now[1]);
check("a known word with no meaning: never \"I don't know\" it, asks what it is", now[2] === "I know blue is a word, but not what it means here. What is blue?", now[2]);
check("no word in the line opens a place: a typed NoOpening, asks to say it another way", now[4]!.endsWith("Can you say it another way?"), now[4]);
check("the lines change only through the lesson", GAPS.some((_, i) => old[i] !== now[i]), "");
out.push("== a mark at a word's edge is not part of the word");
const n1 = b.model.links.length;
const ball = say(b, "A ball, is a toy.");
check("\"ball,\" is not kept as a name: the comma is its own piece, said with where it had no place", ball.error?._tag === "UnclearInput" && ball.out.startsWith("I could not read \",\" in \"A ball, is a toy.\": after \"A ball\""), ball.out);
check("a line with a mark it can't place stores nothing", b.model.links.length === n1, `${n1} -> ${b.model.links.length}`);
const robot = say(b, "You are a robot,");
check("a mark is never asked about as a word: \"robot,\" is not a word to ask about", robot.out.startsWith("I could not read \",\" in") && robot.out.includes("after \"You are a robot\"") && !robot.out.includes("robot, mean"), robot.out);
const two = say(b, "A cup is an object, a thing.");
check("\"after\" quotes the line as typed, marks in place", two.out.includes("after \"A cup is an object\" I had no place"), two.out);
out.push("== asking for the truth, a person, a place");
for (const q of ["Is your name Bigger?", "Who are you?", "Where are you?"]) say(b, q);
writeFileSync(new URL("./errors-run.txt", import.meta.url), out.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} error checks pass`);
if (fail > 0) process.exit(1);
