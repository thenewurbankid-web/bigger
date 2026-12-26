/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 * The notepad also holds the chat's tasks, one to-do list each (todo.ts), made as soon as a message arrives.
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf, type Model } from "./model";
import { Notepad, type Item, type Task } from "./todo";
import { Work, type Job } from "./work";
import { CHAT_SAY as C, SAY, SAY_STEP, STEP_FN, TASK_STATE as S, TODO_SAY as T } from "./words";

/**
 * The parts that work a task's list, each writing and ticking only its own items (the hand-over on BIGA-83).
 * The line is read once per message (understand), before anything else, and that reading is passed to the rest.
 * A part that is not plugged in does not run, so its item stays open and nothing is written after it.
 * U is Grammar's reading (Understood); Engine passes it on and never reads it.
 */
export interface ListHands<U = unknown> {
  /** Read the line, writing nothing. open: the task still open, if any; its question is waitingOf(open) in todo.ts (Grammar). */
  readonly understand?: (line: string, model: Model, open: Task | null) => U;
  /** A message while a task is open: true when it stays in the task (a reply, a fact it needs) and was worked on its list (Ask). */
  readonly goOn?: (task: Task, line: string, u: U) => boolean;
  /** Item 2, "Understand it.": tick it from the reading, or mark it and stop (Grammar). */
  readonly understood?: (task: Task, item: Item, u: U) => void;
  /** Item 3, "Identify the intent.": tick it, or ask under it and wait (Ask). */
  readonly intent?: (task: Task, item: Item, line: string, u: U) => void;
  /** Once item 3 is ticked: the jobs after it, which Engine then works (Ask, the abilities). */
  readonly plan?: (task: Task, u: U) => readonly Job[];
}

export class Chat<U = unknown> {
  readonly pad: Bigger;
  private readonly notes = new Notepad();
  private readonly works = new Map<Task, Work>();
  // what it stores is kept on this chat's notepad, and its thinking says so
  constructor(readonly brain: Bigger, readonly hands: ListHands<U> = {}) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers, { none: SAY_STEP.storedNothing, one: C.keptOne, many: C.kept, fn: STEP_FN.chatStore }); }
  /** This chat's tasks, oldest first, the current one last. */
  get tasks(): readonly Task[] { return this.notes.tasks; }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): Ran {
    this.list(line);
    const r = this.pad.run(line);
    // in a chat Bigger can't learn for good, so no "I will answer it when I learn it."
    const r2 = { ...r, says: r.says.filter((x) => x !== SAY.willWait) };
    return r2.learned.length > 0 ? { ...r2, learned: [C.ok] } : r2;
  }
  /** The list first: the line goes on with the open task, or leaves it (cancelled, kept on screen) and opens a new list. */
  private list(line: string): void {
    const h = this.hands, open = this.notes.current, u = h.understand?.(line, this.pad.model, open) as U;
    if (open !== null && h.goOn?.(open, line, u) === true) { this.work(open, u); return; }
    open?.cancel();
    const { task, understand } = this.notes.begin(line);
    h.understood?.(task, understand, u);
    if (understand.done) h.intent?.(task, task.write(T.intent), line, u);
    this.work(task, u);
  }
  /** Once the intent is ticked, its jobs are planned once and worked until the task ends or waits on a question. */
  private work(task: Task, u: U): void {
    const intent = task.items[2], plan = this.hands.plan;
    if (plan === undefined || intent?.done !== true || task.state !== S.working) return;
    let w = this.works.get(task);
    if (w === undefined) { this.works.set(task, w = new Work(task)); w.add(plan(task, u)); }
    w.go();
  }
}
