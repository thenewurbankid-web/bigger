/** The to-do list itself (src/model/todo.ts), and the chat's notepad that holds it (chat.ts). The parts that word and
 * work the items (Grammar BIGA-91, Ask BIGA-83/85) are not built yet, so the hands here stand in for them, worded as
 * the owner's sample. They check the list's rules, not Bigger's wording: that is test/model/todo.ts (BIGA-86). */
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat, type ListHands } from "../../src/model/chat";
import { ListRule, Notepad, type Item, type Task } from "../../src/model/todo";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
const refused = (f: () => void) => { try { f(); return false; } catch (e) { return e instanceof ListRule && e.message.length > 0; } };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const keys = Object.keys(b.model).join(","), links = b.model.links.length;

// the owner's sample, with stand-in hands: "The cup." is not clear, "Where it is." settles it, then items 4 to 7
const sample: ListHands<string> = {
  understand: (l) => l,
  understood: (t, i, l) => t.tick(i, l.startsWith("The cup") ? "It's about the cup." : "It's about something."),
  intent: (t, i) => { t.mark(i, "Not clear."); t.tick(t.write("Ask.", i), "What do you want to know about the cup?"); t.write("Wait for the reply.", i); t.wait(); },
  goOn: (t, l) => {
    const intent = t.items[2]!, wait = intent.subs.at(-1)!;
    t.carryOn(); t.tick(wait, "The reply came.");
    t.tick(t.write("Read the reply.", intent), `"${l}"`);
    t.tick(t.write("Analyze the reply.", intent), "It answers my question.");
    t.tick(intent, "You want the cup's place.");
    seenBefore4 = t.items.length;
    for (const [say, note] of [["Find who has the cup.", "Sam took it."], ["Find where Sam is.", "Sam went to the kitchen."], ["Check that nothing changed after that.", "Nothing did."], ["Answer.", "The cup is in the kitchen, because Sam has it."]] as const) t.tick(t.write(say), note);
    t.finish();
    return true;
  },
};
let seenBefore4 = 0;
let c = new Chat(b, sample);
c.run("The cup.");
const st = c.tasks[0];
check("sample: a list is made at once, with exactly three items", c.tasks.length === 1 && st?.items.length === 3, show(st));
check("sample: read and understand are ticked, the intent is not", st?.items[0]?.done === true && st.items[0].note === "\"The cup.\"" && st.items[1]?.done === true && st.items[2]?.done === false, show(st));
check("sample: under the intent, the ask is ticked and the wait is open", st?.items[2]?.subs.length === 2 && st.items[2].subs[0]!.done && !st.items[2].subs[1]!.done, show(st));
check("sample: the task waits", st?.state === "waiting", show(st));
check("sample: nothing can be written after the open intent", st !== undefined && refused(() => st.write("Find who has the cup.")) && st.items.length === 3, show(st));
c.run("Where it is.");
check("sample: the reply carries on the same list object", c.tasks.length === 1 && c.tasks[0] === st, show(c.tasks[0]));
check("sample: items 4 to 7 come only after item 3 is ticked", seenBefore4 === 3 && st?.items.length === 7 && st.items[2]!.done, show(st));
check("sample: under item 3, ask, wait, read the reply, analyze the reply", st?.items[2]?.subs.map((s) => s.say).join(" ") === "Ask. Wait for the reply. Read the reply. Analyze the reply.", show(st));
check("sample: the subtasks handed their results up to item 3", st?.items[2]?.heard.join(" / ") === "What do you want to know about the cup? / The reply came. / \"Where it is.\" / It answers my question.", st?.items[2]?.heard.join(" / "));
check("sample: every item ticked, the list done and closed", st?.state === "done" && st.items.every((i) => i.done) && refused(() => st.write("More.")), show(st));
c.run("What is a jug?");
check("sample: the next message opens a new list, the done one stays done", c.tasks.length === 2 && c.tasks[0] === st && st?.state === "done" && c.tasks[1] !== st, show(c.tasks[1]));

// a tree of any depth: a subtask opens its own subtasks; each ticked one hands its result up
const pad = new Notepad(), { task: t, understand } = pad.begin("Deep.");
t.tick(understand, "It's about deep.");
const top = t.write("Top."), mid = t.write("Middle.", top), low = t.write("Low.", mid), lower = t.write("Lower.", low);
check("tree: four levels deep", t.items[2]?.subs[0]?.subs[0]?.subs[0] === lower, show(t));
check("tree: an item with an open subtask can't be ticked", refused(() => t.tick(low, "x")) && refused(() => t.tick(top, "x")), show(t));
t.tick(lower, "found it"); t.tick(low, "low done"); t.tick(mid, "mid done");
check("tree: each result is handed to the item above", low.heard[0] === "found it" && mid.heard[0] === "low done" && top.heard[0] === "mid done", show(t));
check("tree: the task is not done until every item under it is", refused(() => t.finish()) && t.state === "working", show(t));
t.tick(top, "all found"); t.finish();
check("tree: then it finishes", t.state === "done", show(t));

// rules the list keeps itself
const { task: r, understand: u } = new Notepad().begin("Rules.");
check("rules: no tick without its short result", refused(() => r.tick(u, " ")) && !u.done, show(r));
check("rules: a stuck item keeps its note, open, and nothing after it", (r.mark(u, "Not clear."), u.note === "Not clear." && !u.done) && refused(() => r.write("Next.")), show(r));
const doubt = r.write("A doubt.", u);
check("rules: an item can be added while the list runs (a doubt under the open item)", u.subs[0] === doubt && r.items.length === 2, show(r));
check("rules: an item from another list is refused", refused(() => r.tick(t.items[0]!, "x")), show(r));
r.cancel();
check("rules: a cancelled list stays, marked cancelled, and takes nothing more", r.state === "cancelled" && r.items.length === 2 && refused(() => r.write("More.")), show(r));
const { task: w, understand: wu } = new Notepad().begin("Waits.");
w.tick(wu, "It's about waiting."); w.wait();
check("rules: a waiting task can't finish or wait again, a working one can't carry on", refused(() => w.finish()) && refused(() => w.wait()) && (w.carryOn(), refused(() => w.carryOn())), show(w));
const odd = "I have $& coins, $$5 and $' and $`.";
check("rules: the request is read back word for word, even with $ in it", new Notepad().begin(odd).task.items[0]?.note === `"${odd}"`, new Notepad().begin(odd).task.items[0]?.note);
check("rules: one task at a time on a notepad", refused(() => { const p = new Notepad(); p.begin("One."); p.begin("Two."); }));

// leaving a task: no part keeps the line in it, so the open task is cancelled, kept on screen, and a new list opens
c = new Chat(b, { ...sample, goOn: () => false });
c.run("The cup."); c.run("What is first?");
check("leaving: the waiting task is cancelled and kept, a new list opened", c.tasks.length === 2 && c.tasks[0]?.state === "cancelled" && c.tasks[0].items.length === 3 && c.tasks[1]?.items[0]?.note === "\"What is first?\"", c.tasks.map(show).join("\n"));

// nothing plugged in yet: the list is made and stops at "Understand it.", and the replies are what they were
c = new Chat(b);
const plain = new Chat(b), a = c.run("What is a cup?"), a0 = plain.run("What is a cup?");
check("no parts yet: read is ticked, understand is open, nothing after it", c.tasks[0]?.items.length === 2 && c.tasks[0].items[0]!.done && !c.tasks[0].items[1]!.done, show(c.tasks[0]));
check("no parts yet: the cup is still answered, the same with and without a list (r3.ts and thinking.ts check every reply)", JSON.stringify(a.says) === JSON.stringify(a0.says) && a.says[0]?.startsWith("A cup is an object.") === true, a.says.join(" "));

// the notepad only: the brain is unchanged, and each chat has its own tasks
check("the brain is unchanged by the tasks", Object.keys(b.model).join(",") === keys && b.model.links.length === links);
check("each chat has its own tasks, a new chat none", new Chat(b).tasks.length === 0 && !c.tasks.includes(st as Task));
console.log(`${pass} of ${pass + fail} to-do list engine checks pass`);
if (fail > 0) process.exit(1);
