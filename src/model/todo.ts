/**
 * The to-do list: each thing the user wants is one task with one list, kept on the chat's notepad, never in the brain.
 * The list is a tree of any depth: an item may open subtasks, a subtask its own, and a ticked subtask hands its short
 * result up to the item above. The same objects are updated in place, so the list grows on screen; it has no fixed length.
 * The list keeps its rules itself and refuses a change that breaks one (ListRule), rather than guessing:
 * - an item is written only after the one before it is ticked: if one is stuck, nothing is written after it;
 * - an item is ticked only with its short result, and only after every subtask under it;
 * - a task waits only while working, carries on only while waiting, and finishes only while working, not while it waits;
 * - a finished or cancelled list takes nothing more. A cancelled list stays, marked cancelled.
 * Which items are written, and how they are worded, comes from the parts that work the list (chat.ts ListHands), not from here.
 */
import { TASK_STATE as S, TODO_RULE as R, TODO_SAY as T } from "./words";

export type TaskState = (typeof S)[keyof typeof S];
/** One step on the list. note: its short result once ticked, or how it stands while stuck. heard: what its ticked subtasks handed up. */
export interface Item { readonly say: string; readonly done: boolean; readonly note?: string; readonly subs: readonly Item[]; readonly heard: readonly string[] }

/** A change the list refused: which rule it breaks, said in plain words. */
export class ListRule extends Error {}

class Step implements Item {
  done = false;
  note?: string;
  readonly subs: Step[] = [];
  readonly heard: string[] = [];
  constructor(readonly say: string, readonly above: Step | null) {}
}
// a function as the replacement, so "$&" or "$$" in the user's line is kept as typed
const fill = (s: string, a: string, b = "") => s.replace("{a}", () => a).replace("{b}", () => b).replace("{s}", () => a);

export class Task {
  private state_: TaskState = S.working;
  private readonly steps: Step[] = [];
  constructor(readonly line: string) {}
  get state(): TaskState { return this.state_; }
  get items(): readonly Item[] { return this.steps; }
  get open(): boolean { return this.state_ === S.working || this.state_ === S.waiting; }

  /** Write the next item: at the end of the list, or under an item as its next subtask (any depth). */
  write(say: string, under: Item | null = null): Item {
    this.mustBeOpen();
    const above = under === null ? null : this.own(under);
    if (above?.done === true) throw new ListRule(fill(R.ticked, above.say));
    const row = above === null ? this.steps : above.subs, last = row.at(-1);
    if (last !== undefined && !last.done) throw new ListRule(fill(R.afterOpen, last.say));
    const s = new Step(say, above);
    row.push(s);
    return s;
  }
  /** Tick an item: its step really ran, and note is its short result, handed up to the item above. */
  tick(item: Item, note: string): void {
    this.mustBeOpen();
    const s = this.own(item);
    if (s.done) throw new ListRule(fill(R.ticked, s.say));
    if (note.trim() === "") throw new ListRule(fill(R.noNote, s.say));
    const sub = s.subs.find((x) => !x.done);
    if (sub !== undefined) throw new ListRule(fill(R.subsOpen, s.say, sub.say));
    s.done = true; s.note = note;
    s.above?.heard.push(note);
  }
  /** Say how an open item stands, without ticking it ("Not clear.", "The story doesn't say."). */
  mark(item: Item, note: string): void {
    this.mustBeOpen();
    const s = this.own(item);
    if (s.done) throw new ListRule(fill(R.ticked, s.say));
    s.note = note;
  }
  /** Bigger asked and waits for the reply; carryOn when the reply is read. */
  wait(): void { this.mustBe(S.working); this.state_ = S.waiting; }
  carryOn(): void { this.mustBe(S.waiting); this.state_ = S.working; }
  /** Every item is ticked: the task is done and the list closes. Refused while an item is still open. */
  finish(): void {
    this.mustBe(S.working);
    const left = this.steps.find((x) => !x.done);
    if (left !== undefined) throw new ListRule(fill(R.afterOpen, left.say));
    this.state_ = S.done;
  }
  /** The user left the task: it stops where it is and stays on screen, marked cancelled. */
  cancel(): void { this.mustBeOpen(); this.state_ = S.cancelled; }

  private mustBe(state: TaskState) { this.mustBeOpen(); if (this.state_ !== state) throw new ListRule(fill(R.notState, this.state_, state)); }
  private mustBeOpen() { if (!this.open) throw new ListRule(fill(R.closed, this.state_)); }
  private own(item: Item): Step {
    const all = (xs: readonly Step[]): Step[] => xs.flatMap((x) => [x, ...all(x.subs)]);
    const s = all(this.steps).find((x) => x === item);
    if (s === undefined) throw new ListRule(fill(R.notOnList, item.say));
    return s;
  }
}

/** The chat's tasks, oldest first, the current one last. One task at a time; a new list opens only when none is open. */
export class Notepad {
  private readonly all: Task[] = [];
  get tasks(): readonly Task[] { return this.all; }
  get current(): Task | null { const t = this.all.at(-1); return t !== undefined && t.open ? t : null; }
  /** A message opens a task: its list starts with the request read back word for word, then "Understand it." to work on. */
  begin(line: string): { task: Task; understand: Item } {
    if (this.current !== null) throw new ListRule(fill(R.afterOpen, this.current.items.at(-1)?.say ?? this.current.line));
    const task = new Task(line);
    this.all.push(task);
    task.tick(task.write(T.read), T.quoted.replace("{w}", () => line.trim()));
    return { task, understand: task.write(T.understand) };
  }
}

/** The question the task waits on: the ticked "Ask." and the open wait after it, under the item that is stuck. */
export function waitingOf(task: Task | null): { question: string; item: Item } | null {
  if (task === null || task.state !== S.waiting) return null;
  const find = (xs: readonly Item[]): { question: string; item: Item } | null => {
    for (const x of xs) {
      if (x.done) continue;
      const [ask, wait] = x.subs.slice(-2);
      if (ask?.say === T.ask && ask.done && ask.note !== undefined && wait?.say === T.wait && !wait.done) return { question: ask.note, item: x };
      return find(x.subs);
    }
    return null;
  };
  return find(task.items);
}
