/** Working the list (src/model/work.ts): each item is written when it is reached, its job runs, and the item is ticked
 * with what the job found, or asks one question under it and waits. Worked as a tree: down into subtasks, and each
 * result handed back up to the item above, which then goes on. The parts that plan the jobs (Ask, BIGA-83/85) and the
 * places ("Where is the cup?") are not built yet, so the hands and the story here stand in for them, worded as the
 * owner's sample. They check the working, not Bigger's wording: that is test/model/todo.ts (BIGA-86). */
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat, type ListHands } from "../../src/model/chat";
import { ListRule, Notepad, waitingOf, type Item, type Task } from "../../src/model/todo";
import { MOST_STEPS, Work, type Found, type Job } from "../../src/model/work";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
const refused = (f: () => void) => { try { f(); return false; } catch (e) { return e instanceof ListRule && e.message.length > 0; } };
const all = (xs: readonly Item[]): Item[] => xs.flatMap((x) => [x, ...all(x.subs)]);
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const keys = Object.keys(b.model).join(","), links = b.model.links.length;

// every job that ran, with what it found: a tick must match one of these, so no line is ticked without its step running.
// A job that runs far too often stops the check with a plain error, so a list that never ends fails rather than hangs.
let ran: string[] = [];
const job = (say: string, f: (heard: readonly string[]) => Found): Job => ({ say, run: (h) => { if (ran.length > MOST_STEPS * 4) throw new Error("never stopped"); const r = f(h); ran.push(`${say} => ${r.found ?? r.stuck ?? "under"}`); return r; } });
// the asking subtasks are the asking part's own steps, not jobs
const ASKING = ["Ask.", "Wait for the reply.", "Read the reply.", "Analyze the reply."];
const ticksAfter3 = (t: Task) => all(t.items.slice(3)).filter((i) => i.done && !ASKING.includes(i.say)).map((i) => `${i.say} => ${i.note}`);
const backed = (t: Task) => ticksAfter3(t).every((x) => ran.includes(x));

// the stand-in story: who has the cup, and where they went (the place may be missing)
const story = { who: "Sam", place: null as string | null };
const plan = (): Job[] => [
  job("Find who has the cup.", () => ({ found: `${story.who} took it.` })),
  job(`Find where ${story.who} is.`, () => story.place === null ? { stuck: "The story doesn't say.", ask: `Where did ${story.who} go?` } : { found: `${story.who} went to the ${story.place}.` }),
  job("Check that nothing changed after that.", () => ({ found: "Nothing did." })),
  job("Answer.", () => ({ found: `The cup is in the ${story.place}, because ${story.who} has it.`, end: true })),
];
// Ask's part, stood in: the intent is clear for "Where is the cup?", not for "The cup."; a reply is read and analyzed
const hands: ListHands<string> = {
  understand: (l) => l,
  understood: (t, i) => t.tick(i, "It's about the cup."),
  intent: (t, i, l) => {
    if (l.startsWith("Where")) { t.tick(i, "You want the cup's place."); return; }
    t.mark(i, "Not clear."); t.tick(t.write("Ask.", i), "What do you want to know about the cup?"); t.write("Wait for the reply.", i); t.wait();
  },
  goOn: (t, l) => {
    const w = waitingOf(t);
    if (w === null) return false;
    t.carryOn(); t.tick(w.item.subs.at(-1)!, "The reply came.");
    t.tick(t.write("Read the reply.", w.item), `"${l}"`);
    const place = /went to the (\w+)/.exec(l)?.[1];
    if (place !== undefined) story.place = place;
    t.tick(t.write("Analyze the reply.", w.item), "It answers my question.");
    if (w.item === t.items[2]) t.tick(w.item, "You want the cup's place.");
    return true;
  },
  plan,
};

// the owner's sample: "The cup." is not clear, "Where it is." settles it, then items 4 to 7 are worked at once
story.place = "kitchen"; ran = [];
let c = new Chat(b, hands);
c.run("The cup.");
const st = c.tasks[0]!;
check("sample: stops at the intent, nothing planned or run yet", st.state === "waiting" && st.items.length === 3 && ran.length === 0, show(st));
c.run("Where it is.");
check("sample: the same list goes on, items 4 to 7 worked in order", c.tasks.length === 1 && c.tasks[0] === st && st.items.map((i) => i.say).slice(3).join(" | ") === "Find who has the cup. | Find where Sam is. | Check that nothing changed after that. | Answer.", show(st));
check("sample: each item ticked with what its step found", st.items.slice(3).map((i) => i.note).join(" | ") === "Sam took it. | Sam went to the kitchen. | Nothing did. | The cup is in the kitchen, because Sam has it.", show(st));
check("sample: every tick backed by a step that ran, each step once", backed(st) && ran.length === 4, ran.join("\n"));
check("sample: answered, the list done", st.state === "done" && st.items.every((i) => i.done), show(st));

// clear the first time: item 3 has no subtasks and items 4 to 7 follow at once
ran = []; c = new Chat(b, hands);
c.run("Where is the cup?");
const clear = c.tasks[0]!;
check("clear intent: no subtasks under item 3, seven items, done", clear.items[2]!.subs.length === 0 && clear.items.length === 7 && clear.state === "done" && backed(clear), show(clear));

// the missing place: item 5 says the story doesn't say, asks one question under it, and nothing after it is written
story.place = null; ran = []; c = new Chat(b, hands);
c.run("Where is the cup?");
const miss = c.tasks[0]!, five = miss.items[4];
check("missing place: item 5 is stuck with its note, the task waits", miss.state === "waiting" && five?.done === false && five.note === "The story doesn't say.", show(miss));
check("missing place: one question under item 5, then the wait", five?.subs.map((s) => `${s.say}${s.done ? "+" : "-"}`).join(" ") === "Ask.+ Wait for the reply.-" && five.subs[0]!.note === "Where did Sam go?", show(miss));
check("missing place: nothing after item 5 is written yet, and items 6 and 7 did not run", miss.items.length === 5 && ran.length === 2, show(miss));
check("missing place: the question is the one the task waits on", waitingOf(miss)?.question === "Where did Sam go?" && waitingOf(miss)?.item === five);
c.run("Sam went to the garden.");
check("missing place: the reply goes on in the same list, item 5 runs again and is ticked", c.tasks.length === 1 && five?.done === true && five.note === "Sam went to the garden." && five.subs.length === 4, show(miss));
check("missing place: then 6 and 7, answered, every tick backed", miss.state === "done" && miss.items.length === 7 && miss.items[6]!.note === "The cup is in the garden, because Sam has it." && backed(miss), show(miss));

// a tree, not a line: an item goes down into its subtasks (any depth); each result comes back up, then it goes on
ran = [];
const { task: tr, understand: tu } = new Notepad().begin("Tree.");
tr.tick(tu, "It's about a tree."); tr.tick(tr.write("Identify the intent."), "You want the cup's place.");
const deep = job("Find who has the box.", () => ({ found: "Kim took it." }));
const mid = job("Find where the box is.", (h) => h.length === 0 ? { under: [deep] } : { found: `${h[0]} So the box is with Kim.` });
const top = job("Find where the cup is.", (h) => h.length === 0 ? { under: [mid] } : { found: `The cup is in the box. ${h[0]}`, end: true });
const wt = new Work(tr); wt.add([top]); wt.go();
const t4 = tr.items[3];
check("tree: three levels, worked down and handed back up", t4?.subs[0]?.subs[0]?.note === "Kim took it." && t4.subs[0]!.note === "Kim took it. So the box is with Kim." && t4.note === "The cup is in the box. Kim took it. So the box is with Kim.", show(tr));
check("tree: each parent ran before and after its subtasks", ran.join(" / ") === "Find where the cup is. => under / Find where the box is. => under / Find who has the box. => Kim took it. / Find where the box is. => Kim took it. So the box is with Kim. / Find where the cup is. => The cup is in the box. Kim took it. So the box is with Kim.", ran.join("\n"));
check("tree: done once the top item is ticked", tr.state === "done", show(tr));

// items added and dropped while it runs: no fixed length; a learned fact adds a doubt, a dropped job is never written
ran = [];
const { task: ad, understand: au } = new Notepad().begin("Add.");
ad.tick(au, "It's about adding."); ad.tick(ad.write("Identify the intent."), "You want the cup's place.");
const unneeded = job("Ask who else was there.", () => ({ found: "No one." }));
const doubt = job("Check that Sam still has the cup.", () => ({ found: "Sam does.", drop: [unneeded] }));
const wa = new Work(ad);
wa.add([job("Find who has the cup.", () => ({ found: "Sam took it.", then: [doubt] })), unneeded, job("Answer.", () => ({ found: "Sam has the cup.", end: true }))]);
wa.go();
check("add and drop: the doubt is written next, the dropped job never", ad.items.slice(3).map((i) => i.say).join(" | ") === "Find who has the cup. | Check that Sam still has the cup. | Answer." && !ran.some((r) => r.startsWith("Ask who else")), show(ad));
const { task: lt, understand: lu } = new Notepad().begin("Late.");
lt.tick(lu, "It's about late."); lt.tick(lt.write("Identify the intent."), "You want three things.");
const late = new Work(lt);
late.add([job("First.", () => ({ found: "One." }))]);
let added = false;
late.add([job("Then.", () => { if (!added) { added = true; late.add([job("Added while running.", () => ({ found: "Three." }))]); } return { found: "Two." }; })]);
late.go();
check("add: a job added while the list runs is worked too", late.task.items.slice(3).map((i) => i.note).join(" ") === "One. Two. Three." && late.task.state === "done", show(late.task));

// "I don't know" ends the task too: nothing after it is written
ran = [];
const { task: dk, understand: du } = new Notepad().begin("Dunno.");
dk.tick(du, "It's about a list."); dk.tick(dk.write("Identify the intent."), "You want what is first.");
const wd = new Work(dk);
wd.add([job("Find the list.", () => ({ found: "I don't know. No list was said.", end: true })), job("Answer.", () => ({ found: "never" }))]);
wd.go();
check("I don't know: the task ends there, the rest never written or run", dk.state === "done" && dk.items.length === 4 && ran.length === 1, show(dk));

// what it refuses rather than guesses
const { task: nj, understand: nu } = new Notepad().begin("No job.");
const { task: ns, understand: nsu } = new Notepad().begin("No subs.");
ns.tick(nsu, "It's about nothing."); ns.tick(ns.write("Identify the intent."), "You want nothing.");
const wn = new Work(ns); wn.add([job("Go down.", () => ({ under: [] }))]);
check("refused: a job that goes down into no subtasks (it would run forever)", refused(() => wn.go()), show(ns));
// a job that always goes down, or always adds itself again, would never end: the list is refused at its most steps
const loop = (name: string, j: (self: () => Job) => Job) => {
  const { task, understand } = new Notepad().begin(name);
  task.tick(understand, "It's about going round."); task.tick(task.write("Identify the intent."), "You want nothing.");
  ran = []; const self = (): Job => j(self);
  const w = new Work(task); w.add([self()]);
  return refused(() => w.go()) && all(task.items).length <= MOST_STEPS + 3;
};
check("refused: a job that always goes down (it would run forever)", loop("Down.", () => job("Go down again.", () => ({ under: [job("Leaf.", () => ({ found: "Done." }))] }))));
check("refused: a job that adds itself again (it would run forever)", loop("Again.", (self) => job("Do it again.", () => ({ found: "Once more.", then: [self()] }))));
check("refused: an open item with nothing to run it is not ticked", refused(() => new Work(nj).go()) && !nu.done, show(nj));

// the list lives on the notepad: the brain is unchanged
check("the brain is unchanged by working the lists", Object.keys(b.model).join(",") === keys && b.model.links.length === links);
console.log(`${pass} of ${pass + fail} working-the-list checks pass`);
if (fail > 0) process.exit(1);
