/** Understanding a request (src/model/understand.ts, BIGA-91): item 2 of the to-do list. From the line, and only from
 * what Bigger was taught, it says what kind of line it is and what it is about; while Bigger waits on its own question,
 * whether the line is a reply. Not sure is said, never filled in. Ask's intent step (BIGA-83) is not built yet, so a
 * stand-in here asks the one question the way Bigger already does ("What do you want to know about the cup?"). */
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { startModel } from "../../src/model/model";
import { Chat, type ListHands } from "../../src/model/chat";
import { Notepad, type Item, type Task } from "../../src/model/todo";
import { UNDERSTAND_HANDS, understand, type Understood } from "../../src/model/understand";
import { QA_SAY, TODO_SAY } from "../../src/model/words";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got: unknown = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${typeof got === "string" ? got : JSON.stringify(got)}`}`); };
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const m = b.model, links = m.links.length, keys = Object.keys(m).join(",");
const nameOf = (u: Understood) => { const t = u.about.thing as { name?: string } | null; return t?.name?.toLowerCase(); };

// 1 three questions: each is a question, about its own thing and part, read from the taught question lesson
const cup = understand("What is a cup?", m, null), thing = understand("Is a cup a thing?", m, null), first = understand("What is first?", m, null);
check("What is a cup?: a question", cup.kind.sure && cup.kind.is === "question", cup.kind);
check("What is a cup?: about a cup, asking what it is", cup.about.sure && nameOf(cup) === "cup" && cup.about.thing?.k === "any" && cup.about.part?.join("|") === "thing", cup.about);
check("Is a cup a thing?: a question", thing.kind.sure && thing.kind.is === "question", thing.kind);
check("Is a cup a thing?: about a cup, asking if it is a thing", thing.about.sure && nameOf(thing) === "cup" && thing.about.part?.join("|") === "true|a thing", thing.about);
check("What is first?: a question", first.kind.sure && first.kind.is === "question", first.kind);
check("What is first?: about first, asking what it is", first.about.sure && nameOf(first) === "first" && first.about.part?.join("|") === "thing", first.about);
check("nothing waits, so none of them is a reply", [cup, thing, first].every((u) => u.reply === null));
// only from taught lines: a brain that was never taught the question lesson can't tell it is a question
const bare = startModel();
check("untaught: What is a cup? is not sure, and says why", ["What is a cup?", "Is a cup a thing?", "What is first?"].every((l) => { const u = understand(l, bare, null); return !u.kind.sure && u.kind.why.length > 0; }));

// on the list: item 2 is ticked with what was read, worded from it, so the three notes differ
const notes = ["What is a cup?", "Is a cup a thing?", "What is first?"].map((l) => { const c = new Chat(b, UNDERSTAND_HANDS); c.run(l); return c.tasks[0]!; });
check("each list ticks Understand it. with a note", notes.every((t) => t.items[1]?.say === TODO_SAY.understand && t.items[1].done && (t.items[1].note ?? "") !== ""), notes.map(show).join("\n"));
check("the three notes differ, and name their thing", new Set(notes.map((t) => t.items[1]?.note)).size === 3 && /cup/.test(notes[0]!.items[1]!.note!) && /cup/.test(notes[1]!.items[1]!.note!) && /first/.test(notes[2]!.items[1]!.note!), notes.map((t) => t.items[1]?.note).join(" / "));

// 2 "The cup.": about the cup, but not sure what kind of line; the list stops at the intent with one question
const tc = understand("The cup.", m, null);
check("The cup.: not sure what kind of line, and says why", !tc.kind.sure && tc.kind.why.length > 0, tc.kind);
check("The cup.: about the cup", tc.about.sure && nameOf(tc) === "cup" && tc.about.part === null, tc.about);
const grammarOnly = new Chat(b, UNDERSTAND_HANDS); grammarOnly.run("The cup.");
const g = grammarOnly.tasks[0];
check("The cup.: item 2 is ticked and says the cup and not sure", g?.items[1]?.done === true && /cup/.test(g.items[1].note ?? "") && /not sure/i.test(g.items[1].note ?? ""), show(g));
check("The cup.: with only Grammar's hands, nothing is written past Understand it.", g?.items.length === 2 && g.state === "working", show(g));
// a stand-in for Ask's intent step: when the kind is not sure, one question under the intent, then wait
const asks: ListHands<Understood> = {
  ...UNDERSTAND_HANDS,
  intent: (t, i, _l, u) => { if (u.kind.sure) return; const a = u.about.thing?.said ?? ""; t.mark(i, u.kind.why); t.tick(t.write(TODO_SAY.ask, i), QA_SAY.whatAbout.replace("{x}", a.charAt(0).toLowerCase() + a.slice(1))); t.write(TODO_SAY.wait, i); t.wait(); },
  goOn: (_t, _l, u) => u.reply?.sure === true,
};
const c = new Chat(b, asks); c.run("The cup.");
const st = c.tasks[0]!;
check("The cup.: the list stops at the intent, with one ask and a wait under it", st.state === "waiting" && st.items.length === 3 && st.items[2]!.subs.length === 2 && st.items[2]!.subs[0]!.say === TODO_SAY.ask && st.items[2]!.subs[1]!.say === TODO_SAY.wait, show(st));

// 3 a reply to Bigger's own question is known as a reply; a question of its own is not sure
const reply = understand("What it is.", m, st);
check("What it is.: a reply to Bigger's question", reply.reply?.sure === true && reply.reply.to === QA_SAY.whatAbout.replace("{x}", "the cup"), reply.reply);
check("What it is.: on its own, not sure what kind of line", !reply.kind.sure, reply.kind);
check("Yes.: a reply", understand("Yes.", m, st).reply?.sure === true);
check("The cup.: a reply, about the same thing as the request", understand("The cup.", m, st).reply?.sure === true);
const jug = understand("What is a jug?", m, st);
check("What is a jug?: a question of its own, so not sure it is a reply", jug.kind.sure && jug.reply?.sure === false, jug);
check("Draw a cup.: nothing in it answers, so not sure", understand("Draw a cup.", m, st).reply?.sure === false);
check("a list that does not wait has no reply", understand("What it is.", m, notes[0]!).reply === null);
c.run("What it is.");
check("the reply goes on with the same list", c.tasks.length === 1, c.tasks.map(show).join("\n"));

// 4 it only reads: nothing in the brain or on the list changes
const pad = new Notepad(), { task } = pad.begin("The cup."), before = show(task);
understand("What is a cup?", m, task); understand("The cup.", m, st);
check("understand writes nothing: not the brain, not the list", m.links.length === links && Object.keys(m).join(",") === keys && show(task) === before && st.state === "waiting");
console.log(`${pass} of ${pass + fail} understanding checks pass`);
if (fail > 0) process.exit(1);
