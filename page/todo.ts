/**
 * The task's to-do list, as the page shows it: read straight from the list object (src/model/todo.ts), never reworded.
 * Each line is an item the engine really wrote; its note is the engine's own short result, or how it stands while stuck.
 * The list is a tree of any depth, so each subtask sits under the item it serves. No DOM here, so a check can read it.
 */
import type { Item, Task, TaskState } from "../src/model/todo";
import { TASK_STATE as S } from "../src/model/words";

export interface Row { readonly done: boolean; readonly say: string; readonly note?: string; readonly subs: readonly Row[] }
export interface ListView { readonly state: TaskState; readonly rows: readonly Row[] }

/** How the page names a list's state: page words, not Bigger's. */
export const STATE_LABEL: Record<TaskState, string> = { [S.working]: "working", [S.waiting]: "waiting for your reply", [S.done]: "done", [S.cancelled]: "cancelled" };

const rowOf = (i: Item): Row => ({ done: i.done, say: i.say, ...(i.note !== undefined ? { note: i.note } : {}), subs: i.subs.map(rowOf) });
export const viewOf = (t: Task): ListView => ({ state: t.state, rows: t.items.map(rowOf) });

/** The list as plain lines: top items numbered, subtasks indented under the item they serve, ticks as [x]. */
export function linesOf(v: ListView): string[] {
  const out: string[] = [];
  const walk = (rs: readonly Row[], depth: number) => rs.forEach((r, n) => {
    out.push(`${"  ".repeat(depth)}${depth === 0 ? `${n + 1}.` : "-"} [${r.done ? "x" : " "}] ${r.say}${r.note !== undefined ? ` ${r.note}` : ""}`);
    walk(r.subs, depth + 1);
  });
  walk(v.rows, 0);
  out.push(`(${STATE_LABEL[v.state]})`);
  return out;
}
