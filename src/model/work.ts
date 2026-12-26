/**
 * Working a task's list (todo.ts): each item is written only when it is reached, its job runs, and the list is
 * updated in place with what the job found. The list is worked as a tree, not a line: a job may first need subtasks;
 * the worker goes down into them, and when each is ticked its result is handed back up and the item above runs again
 * with what it heard, then goes on. A job that is stuck asks one question under its item, and the task waits, with
 * nothing written after it. Items can be added and dropped while it runs, so the list has no fixed length.
 * Which jobs there are, and how they are worded, comes from the parts that plan them (chat.ts ListHands), not from here.
 */
import type { Item, Task } from "./todo";
import { ListRule } from "./todo";
import { TASK_STATE as S, TODO_RULE as R, TODO_SAY as T } from "./words";

/** The most steps one task's list may hold. A job that keeps going down, or keeps adding itself, would grow the list
 * forever and freeze the page, so the list is refused past this instead of left to each job. */
export const MOST_STEPS = 200;

/** What running one job found. */
export type Found =
  /** Found: the item is ticked with this short result. then: new items next at its level (a doubt it raised).
   * drop: items not written yet that are no longer needed. end: the task has answered, or said "I don't know". */
  | { readonly found: string; readonly then?: readonly Job[]; readonly drop?: readonly Job[]; readonly end?: boolean; readonly under?: never; readonly stuck?: never }
  /** Not yet: these subtasks go under the item first; their results are handed up and the job runs again. */
  | { readonly under: readonly Job[]; readonly found?: never; readonly stuck?: never }
  /** Stuck: how it stands ("The story doesn't say."), and the one question asked under it. The task waits. */
  | { readonly stuck: string; readonly ask: string; readonly found?: never; readonly under?: never };
/** One step that can go on the list: its wording, and the code that really runs it. heard: what its subtasks handed up. */
export interface Job { readonly say: string; readonly run: (heard: readonly string[]) => Found }

/** One task's work: the jobs written on its list, and the ones still to come at each level. Kept with the task, on the notepad. */
export class Work {
  private readonly jobOf = new Map<Item, Job>();
  private readonly next = new Map<Item | null, Job[]>();
  constructor(readonly task: Task) {}

  /** Add jobs to come, at the end of the list or under an item. */
  add(jobs: readonly Job[], under: Item | null = null): void { this.queue(under).push(...jobs); }
  /** Drop jobs not written yet. A written item stays: every line shown is a step that ran. */
  drop(jobs: readonly Job[]): void { for (const q of this.next.values()) q.splice(0, q.length, ...q.filter((j) => !jobs.includes(j))); }

  /** Work the list until it ends (answered or "I don't know") or waits on a question. Run again once the reply is read. */
  go(): void {
    while (this.task.state === S.working) {
      const open = this.task.items.find((i) => !i.done);
      if (open !== undefined) { this.item(open); continue; }
      const job = this.queue(null).shift();
      if (job === undefined) { this.task.finish(); return; }
      this.item(this.put(job, null));
    }
  }

  /** Work one open item: its open subtask first (any depth), then the next subtask to come, then its own job. */
  private item(item: Item): void {
    while (this.task.state === S.working) {
      const sub = item.subs.find((s) => !s.done);
      if (sub !== undefined) { this.item(sub); continue; }
      const job = this.queue(item).shift();
      if (job !== undefined) { this.item(this.put(job, item)); continue; }
      const own = this.jobOf.get(item);
      // an open item with nothing to run is a part's own item (the intent, or a wait): it is not guessed at
      if (own === undefined) throw new ListRule(R.noJob.replace("{a}", () => item.say));
      const f = own.run(item.heard);
      // no subtasks to go down into would run the same job again and again, so it is refused
      if (f.under !== undefined) { if (f.under.length === 0) throw new ListRule(R.noSubs.replace("{a}", () => item.say)); this.add(f.under, item); continue; }
      if (f.stuck !== undefined) { this.task.mark(item, f.stuck); this.task.tick(this.task.write(T.ask, item), f.ask); this.task.write(T.wait, item); this.task.wait(); return; }
      this.task.tick(item, f.found);
      if (f.drop !== undefined) this.drop(f.drop);
      if (f.then !== undefined) this.queue(this.above(item)).unshift(...f.then);
      // answered, or "I don't know": nothing more is to come; the items above it still run with what it handed up
      if (f.end === true) this.next.clear();
      return;
    }
  }
  private put(job: Job, under: Item | null): Item {
    if (this.jobOf.size >= MOST_STEPS) throw new ListRule(R.tooLong.replace("{n}", () => String(MOST_STEPS)).replace("{a}", () => job.say));
    const i = this.task.write(job.say, under); this.jobOf.set(i, job); return i; }
  private queue(under: Item | null): Job[] { let q = this.next.get(under); if (q === undefined) this.next.set(under, q = []); return q; }
  private above(item: Item): Item | null {
    const find = (xs: readonly Item[], up: Item | null): Item | null | undefined => {
      for (const x of xs) { if (x === item) return up; const f = find(x.subs, x); if (f !== undefined) return f; }
      return undefined;
    };
    return find(this.task.items, null) ?? null;
  }
}
