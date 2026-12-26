/** To-do list: each thing the user wants is one task with one list, made as soon as a message arrives, holding only
 * steps Bigger can know so far, worded from what it understood, kept in this chat's notepad only. Built on what Bigger
 * can do today ("What is a cup?", "Is a cup a thing?", "What is first?", "The cup.", and a thing it can't do). Written
 * before the to-do list is built, so it fails until then. todo-run.txt.
 *
 * The shape these checks read (the only place to rename it; a review checks the checks were not loosened):
 *   Chat.tasks: this chat's tasks, oldest first, the current one last. One object per task, updated in place.
 *   Task: { state: "working" | "waiting" | "done" | "cancelled"; items: Item[] }
 *   Item: { say: string; done: boolean; note?: string; subs: Item[] }  (note: the short result shown after a tick)
 */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
type Item = { readonly say: string; readonly done: boolean; readonly note?: string; readonly subs: readonly Item[] };
type Task = { readonly state: "working" | "waiting" | "done" | "cancelled"; readonly items: readonly Item[] };
const tasksOf = (c: Chat): readonly Task[] => (c as unknown as { tasks?: readonly Task[] }).tasks ?? [];
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const keys = Object.keys(b.model).join(","), links = b.model.links.length, lastLink = b.model.links[links - 1];
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
const say = (l: string) => { const r = c.run(l), t = tasksOf(c).at(-1); log.push(`> ${l}\n  ${said(r)}`, show(t)); return { r, t, text: said(r) }; };
const starts = (i: Item | undefined, p: string) => i !== undefined && i.say.toLowerCase().startsWith(p.toLowerCase());
const has = (t: string | undefined, p: string) => t !== undefined && new RegExp(`\\b${p}\\b`, "i").test(t);
const later = (t: Task | undefined) => t?.items.slice(3) ?? [];
// placeholders and generic steps: never written (the owner's rule), the wording comes from what was understood
const GENERIC = ["work it out", "answer", "answer it", "do it", "check if i can do it", "check how to do it", "get what it needs", "find the answer", "think"];
const generic = (i: Item): boolean => GENERIC.includes(i.say.toLowerCase().replace(/[.!]$/, "").trim()) || i.subs.some(generic);
/** The rules every list keeps, whatever the message. */
const sound = (name: string, t: Task | undefined) => {
  const items = t?.items ?? [], open = items.findIndex((i) => !i.done);
  check(`${name}: the list starts with read, understand, identify the intent`, starts(items[0], "Read the request") && starts(items[1], "Understand") && starts(items[2], "Identify the intent"), show(t));
  check(`${name}: nothing is written after a step that is not done`, items.length > 0 && (open === -1 || open === items.length - 1), show(t));
  check(`${name}: every ticked step says its short result`, items.length > 0 && items.every((i) => !i.done || (i.note ?? "").length > 0), show(t));
  check(`${name}: no placeholder or generic step`, items.length > 0 && !items.some(generic), show(t));
};

// 1 made at once: every message gets its list, starting with the request read back word for word
log.push("== made at once");
const cup = say("What is a cup?");
check("What is a cup?: a list is there after the message", cup.t !== undefined && tasksOf(c).length === 1, show(cup.t));
check("What is a cup?: reading the request quotes it", has(cup.t?.items[0]?.note, "What is a cup"), show(cup.t));
sound("What is a cup?", cup.t);
check("What is a cup?: answered, and the task is done", cup.text.startsWith("A cup is an object.") && cup.t?.state === "done" && cup.t.items.every((i) => i.done), show(cup.t));

// 2 and 3 only what it can know, worded from what it understood: three questions, three differently worded lists
log.push("== worded from what was understood");
const thing = say("Is a cup a thing?");
check("a done task is not cancelled by the next message: it stays done, and a new list opens", tasksOf(c).length === 2 && tasksOf(c)[0] === cup.t && cup.t?.state === "done" && thing.t !== cup.t, show(cup.t));
sound("Is a cup a thing?", thing.t);
const first = say("What is first?");
sound("What is first?", first.t);
check("What is first?: no list was said, so the task ends with I don't know", first.text.startsWith("I don't know.") && first.t?.state === "done", show(first.t));
const three = [cup.t, thing.t, first.t];
check("each list writes steps after the intent", three.every((t) => later(t).length > 0), three.map(show).join("\n"));
const wording = three.map((t) => later(t).map((i) => i.say).join(" | "));
check("the three lists are worded differently after the intent", new Set(wording).size === 3 && wording.every((w) => w.length > 0), wording.join("\n     "));
const intents = three.map((t) => t?.items[2]?.note ?? "");
check("the three intents are understood differently", new Set(intents).size === 3 && intents.every((n) => n.length > 0), intents.join(" / "));
check("the cup's steps name the cup", [cup.t, thing.t].every((t) => later(t).some((i) => has(i.say, "cup"))), wording.join("\n     "));
check("the steps for Is a cup a thing? name the thing", later(thing.t).some((i) => has(i.say, "thing")), wording[1]);
check("the steps for What is first? name first, not the cup", later(first.t).some((i) => has(i.say, "first")) && !later(first.t).some((i) => has(i.say, "cup")), wording[2]);

// 4 stuck: the list stops at the intent with one ask under it, and no answer
log.push("== stuck, a new chat"); c = new Chat(b);
const stuck = say("The cup.");
const st = stuck.t, intent = st?.items[2];
check("The cup.: exactly three items", st?.items.length === 3, show(st));
check("The cup.: understanding it is about the cup", st?.items[1]?.done === true && has(st.items[1].note, "cup"), show(st));
check("The cup.: the intent is not ticked", intent !== undefined && !intent.done, show(st));
check("The cup.: under the intent, one ask and then wait", intent?.subs.length === 2 && starts(intent.subs[0], "Ask") && starts(intent.subs[1], "Wait"), show(st));
check("The cup.: the ask shown is the question Bigger asked", stuck.r.asks !== null && intent !== undefined && `${intent.subs[0]?.say} ${intent.subs[0]?.note ?? ""}`.includes(stuck.r.asks) && has(stuck.r.asks, "cup"), `${stuck.text}\n${show(st)}`);
check("The cup.: one question and no answer", stuck.r.says.length === 0 && stuck.r.couldNot.length === 0 && (stuck.r.asks?.split("?").length ?? 0) === 2, stuck.text);
check("The cup.: the task waits for the reply", st?.state === "waiting", show(st));

// 5 the reply carries on the same list: read the reply, analyze the reply, then the next steps, no new list
const reply = say("What it is.");
check("the reply: no new list, the same one carries on", tasksOf(c).length === 1 && reply.t === st, show(reply.t));
const subs = reply.t?.items[2]?.subs ?? [];
check("the reply: the ask is kept, then read the reply and analyze the reply", starts(subs[0], "Ask") && starts(subs.at(-2), "Read the reply") && starts(subs.at(-1), "Analyze the reply"), show(reply.t));
check("the reply: reading the reply quotes it", has(subs.at(-2)?.note, "What it is"), show(reply.t));
check("the reply: the intent is ticked now", reply.t?.items[2]?.done === true, show(reply.t));
sound("the reply", reply.t);
check("the reply: the cup is described, and the task is done", reply.text.startsWith("A cup is an object.") && reply.t?.state === "done", `${reply.text}\n${show(reply.t)}`);

// 6 something it can't do: the intent is clear, the ability is not taught, so it says so and the task ends
log.push("== can't do, a new chat"); c = new Chat(b);
const cant = say("Draw a cup.");
const ct = cant.t, end = ct?.items.at(-1);
check("Draw a cup.: the intent is ticked, it is to draw", ct?.items[2]?.done === true && has(ct.items[2].note, "draw"), show(ct));
check("Draw a cup.: the last step checks if it can draw, and ends with I can't do that yet", end !== undefined && has(end.say, "draw") && end.done && (end.note ?? "").startsWith("I can't do that yet"), show(ct));
check("Draw a cup.: Bigger says I can't do that yet, and the task is done", cant.text.startsWith("I can't do that yet") && ct?.state === "done", `${cant.text}\n${show(ct)}`);
sound("Draw a cup.", ct);

// 7 one task at a time: a message that leaves the task cancels it, kept on screen, and opens a new list
log.push("== leaving a task, a new chat"); c = new Chat(b);
say("A plate, a towel, a bowl."); // said in the chat, so it stays on the notepad after a cancel
const left = say("The cup.");
const next = say("What is first?");
const all = tasksOf(c);
check("leaving: the waiting task is cancelled, still shown, its three items kept", all.length === 3 && all[1] === left.t && left.t?.state === "cancelled" && left.t.items.length === 3, all.map(show).join("\n"));
check("leaving: a new list is opened for the new message", next.t !== left.t && next.t === all[2] && has(next.t?.items[0]?.note, "What is first"), show(next.t));
check("leaving: what was said in the chat is still there", next.text === "The plate is first." && next.t?.state === "done", `${next.text}\n${show(next.t)}`);
check("leaving: the cancelled task asks nothing more", next.r.asks === null, next.text);

// 8 no brain change: tasks live in the chat's notepad only
check("the brain is unchanged by the tasks", Object.keys(b.model).join(",") === keys && b.model.links.length === links && b.model.links[links - 1] === lastLink);
check("a new chat starts with no tasks", tasksOf(new Chat(b)).length === 0);
check("each chat has its own tasks", tasksOf(c).length === 3 && !tasksOf(c).includes(cup.t as Task));
writeFileSync(new URL("./todo-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} to-do list checks pass`);
if (fail > 0) process.exit(1);
