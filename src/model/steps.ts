/**
 * Bigger's thinking, shown with every reply: each step that really ran, said as a
 * plain sentence with the function behind it. Steps are recorded while the code runs, never written afterwards.
 */
export interface Step { readonly say: string; readonly fn: string }
let current: Step[] | null = null;
/** Record a step, if a reply is being recorded. */
export const step = (say: string, fn: string): void => { current?.push({ say, fn }); };
/** Run f and keep the steps it records (nested recordings keep their own). */
export function recording<T>(f: () => T): { result: T; steps: Step[] } {
  const outer = current, mine: Step[] = [];
  current = mine;
  try { return { result: f(), steps: mine }; } finally { current = outer; }
}
