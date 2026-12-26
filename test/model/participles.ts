/** BRC2 Present participles: verb + -ing before a kind is the kind that does it. "A living thing is a thing that lives.",
 * "A flying bird is a bird that flies.". Worked out for verbs no line pairs with -ing ("a sleeping cat", "a singing bird",
 * "a running dog"). An -ing word that is not a taught verb + -ing ("thing", "something", "morning", "ring", "king") is
 * never read this way, and an -ing word from a verb not taught ("dancing") gets no made-up meaning.
 * "A living thing is a thing that lives." is the first line about living things in the page lessons.
 * Builds on BRC1 (relative clauses) and can + basic verbs (BIGA-174); if BIGA-174 teaches verbs another way, change only
 * SETUP. Written before BRC2 is built, so it fails until then. participles-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
type Run = ReturnType<Chat["run"]>;
const said = (r: Run) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
/** The verbs and kinds these checks need. "dance" is left out on purpose. Each line must be read: learned, or already known. */
const SETUP = ["Live is an action.", "Fly is an action.", "Sleep is an action.", "Sing is an action.", "Run is an action.",
  "An animal is a thing.", "A bird is an animal.", "A cat is an animal.", "A dog is an animal.", "A ring is an object."];
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
for (const l of SETUP) { const r = b.run(l); check(`setup: ${l}`, r.couldNot.length === 0 && !r.asks, said(r)); }

// 1 the lesson line is read
const LINE = "A living thing is a thing that lives.";
const r1 = b.run(LINE); log.push(`lesson> ${LINE}\n  ${said(r1)}`);
check(`${LINE} (read, nothing asked)`, r1.couldNot.length === 0 && !r1.asks, said(r1));
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
let c = new Chat(b);
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t === a, t); };
/** "What is ...?" replies may go on after the first sentence, as "What is a cup?" does. */
const startsWith = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t.startsWith(a) && c.pad.model.links.length === k, t);
};
/** No reply may read the word as verb + -ing: no "that <stem>" from it. */
const notVerb = (l: string, stem: string) => { const t = say(l); check(`${l} (not read as "${stem}" + -ing)`, !t.toLowerCase().includes(`that ${stem}`), t); };

// 2 taught and unseen verbs: the rule, not a line per word; spelling as said ("lives", "flies", "runs")
log.push("== participles, a new chat");
startsWith("What is a living thing?", "A living thing is a thing that lives.");
ask("Does a living thing live?", "Yes. A living thing lives.");
startsWith("What is a flying bird?", "A flying bird is a bird that flies.");
startsWith("What is a sleeping cat?", "A sleeping cat is a cat that sleeps.");
startsWith("What is a singing bird?", "A singing bird is a bird that sings.");
startsWith("What is a running dog?", "A running dog is a dog that runs.");
{ const t = say("Is a sleeping cat a cat?"); check("Is a sleeping cat a cat? (yes)", t.startsWith("Yes."), t); }
// a told one agrees with the rule
ask("A flying bird is a bird that flies.", "OK.");

// 3 must not: -ing words that are not a taught verb + -ing
log.push("== must not, a new chat"); c = new Chat(b);
notVerb("What is a thing?", "th");
notVerb("What is something?", "someth");
notVerb("What is a ring?", "r");
startsWith("What is a ring?", "A ring is an object.");
notVerb("What is a king?", "k");
notVerb("What is a morning?", "morn");
notVerb("What is a morning cat?", "morn");
// a verb not taught: asked about or not known, never a made-up meaning
{ const t = say("What is a dancing cat?"); check("What is a dancing cat? (no made-up meaning)", !t.toLowerCase().includes("that danc") && (t.includes("I don't know") || t.endsWith("?")), t); }

// 4 the Living things lesson starts with the line
const first = (PAGE_LESSONS as readonly string[]).find((l) => l.toLowerCase().includes("living thing"));
check(`the first page line about living things is "${LINE}"`, first === LINE, first ?? "no line about living things");

// 5 use mode leaves the brain alone
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./participles-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Present participles checks pass`);
if (fail > 0) process.exit(1);
