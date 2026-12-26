/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 * The notepad also holds the chat's tasks, one to-do list each (todo.ts), made as soon as a message arrives.
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf } from "./model";
import { Notepad, type Item, type Task } from "./todo";
import { CHAT_SAY as C, SAY, SAY_STEP, STEP_FN, TODO_SAY as T } from "./words";

/**
 * The parts that work a task's list, each writing and ticking its own items (the hand-over on BIGA-83).
 * A part that is not plugged in does not run, so its item stays open and nothing is written after it.
 */
export interface ListHands {
  /** Item 2, "Understand it.": tick it with what the line is about, or mark it and stop (Grammar, BIGA-91). */
  readonly understand?: (task: Task, item: Item, line: string) => void;
  /** Item 3, "Identify the intent.", and the items after it (Ask, BIGA-83 and BIGA-85). */
  readonly intent?: (task: Task, item: Item, line: string) => void;
  /** A message while a task is open: true when it stays in the task (a reply, a fact it needs) and was worked on its list (Ask). */
  readonly goOn?: (task: Task, line: string) => boolean;
}

export class Chat {
  readonly pad: Bigger;
  private readonly notes = new Notepad();
  // what it stores is kept on this chat's notepad, and its thinking says so
  constructor(readonly brain: Bigger, readonly hands: ListHands = {}) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers, { none: SAY_STEP.storedNothing, one: C.keptOne, many: C.kept, fn: STEP_FN.chatStore }); }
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
    const open = this.notes.current;
    if (open !== null && this.hands.goOn?.(open, line) === true) return;
    open?.cancel();
    const { task, understand } = this.notes.begin(line);
    this.hands.understand?.(task, understand, line);
    if (understand.done) this.hands.intent?.(task, task.write(T.intent), line);
  }
}
