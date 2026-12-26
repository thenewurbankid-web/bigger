/**
 * Bigger's thinking, shown with every reply: each step that really ran, said as a
 * plain sentence with the function behind it. Steps are recorded while the code runs, never written afterwards.
 */
/** n and l: for the step that stores, how many links and which, so use mode can say it its own way. */
export interface Step { readonly say: string; readonly fn: string; readonly n?: number; readonly l?: string }
let current: Step[] | null = null;
/** Record a step, if a reply is being recorded. */
export const step = (say: string, fn: string): void => { current?.push({ say, fn }); };
/** Run f and keep the steps it records (nested recordings keep their own). */
export function recording<T>(f: () => T): { result: T; steps: Step[] } {
  const outer = current, mine: Step[] = [];
  current = mine;
  try { return { result: f(), steps: mine }; } finally { current = outer; }
}
