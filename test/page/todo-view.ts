/** The page's view of the to-do list (page/todo.ts): it shows the list object as it stands, never reworded, as a tree.
 * The items are written by stand-in hands worded as the owner's sample (the real parts are Grammar BIGA-91, Ask BIGA-83/85);
 * this checks what the page shows, not Bigger's wording. */
import { Notepad } from "../../src/model/todo";
import { linesOf, viewOf } from "../../page/todo";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const same = (name: string, got: string[], want: string[]) => check(name, got.join("\n") === want.join("\n"), `got:\n${got.join("\n")}\n     want:\n${want.join("\n")}`);

// the owner's sample: "The cup." stops after the question; "Where it is." carries the same list on to its end
const pad = new Notepad(), { task: t, understand } = pad.begin("The cup.");
t.tick(understand, "It's about the cup.");
const intent = t.write("Identify the intent.");
t.mark(intent, "Not clear.");
t.tick(t.write("Ask.", intent), "What do you want to know about the cup?");
const waitFor = t.write("Wait for the reply.", intent);
t.wait();
const before = viewOf(t);
same("sample: the list stops after the question, nothing after item 3", linesOf(before), [
  "1. [x] Read the request. \"The cup.\"",
  "2. [x] Understand it. It's about the cup.",
  "3. [ ] Identify the intent. Not clear.",
  "  - [x] Ask. What do you want to know about the cup?",
  "  - [ ] Wait for the reply.",
  "(waiting for your reply)",
]);
t.carryOn(); t.tick(waitFor, "The reply came.");
t.tick(t.write("Read the reply.", intent), "\"Where it is.\"");
t.tick(t.write("Analyze the reply.", intent), "It answers my question.");
t.tick(intent, "You want the cup's place.");
for (const [say, note] of [["Find who has the cup.", "Sam took it."], ["Find where Sam is.", "Sam went to the kitchen."], ["Check that nothing changed after that.", "Nothing did."], ["Answer.", "The cup is in the kitchen, because Sam has it."]] as const) t.tick(t.write(say), note);
t.finish();
check("sample: the same list object carries on after the reply", pad.tasks.length === 1 && pad.tasks[0] === t);
same("sample: the same list goes on to its end and shows as done", linesOf(viewOf(t)), [
  "1. [x] Read the request. \"The cup.\"",
  "2. [x] Understand it. It's about the cup.",
  "3. [x] Identify the intent. You want the cup's place.",
  "  - [x] Ask. What do you want to know about the cup?",
  "  - [x] Wait for the reply. The reply came.",
  "  - [x] Read the reply. \"Where it is.\"",
  "  - [x] Analyze the reply. It answers my question.",
  "4. [x] Find who has the cup. Sam took it.",
  "5. [x] Find where Sam is. Sam went to the kitchen.",
  "6. [x] Check that nothing changed after that. Nothing did.",
  "7. [x] Answer. The cup is in the kitchen, because Sam has it.",
  "(done)",
]);
check("sample: the view is a copy, so the first view still shows the stop", linesOf(before).length === 6 && before.state === "waiting");

// a message that leaves the task: the list stays, marked cancelled, and a new one opens
const pad2 = new Notepad(), first = pad2.begin("The cup.").task;
first.cancel();
const second = pad2.begin("What is a cup?").task;
same("cancel: the left list stays, marked cancelled", linesOf(viewOf(first)), ["1. [x] Read the request. \"The cup.\"", "2. [ ] Understand it.", "(cancelled)"]);
check("cancel: a new list opens for the new message", pad2.tasks.length === 2 && pad2.tasks[1] === second && viewOf(second).state === "working");

// a tree of any depth: each subtask sits under the item it serves
const pad3 = new Notepad(), deep = pad3.begin("Deep.");
deep.task.tick(deep.understand, "It's about deep.");
const top = deep.task.write("Top."), mid = deep.task.write("Middle.", top);
deep.task.write("Low.", mid);
same("tree: three levels shown, each under its own item", linesOf(viewOf(deep.task)).slice(2, 5), ["3. [ ] Top.", "  - [ ] Middle.", "    - [ ] Low."]);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
