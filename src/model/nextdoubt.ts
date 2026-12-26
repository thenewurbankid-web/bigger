/**
 * Which open doubt to look up next (WS4). A doubt is a phrase Bigger can't read yet ("hip hop", "staten island").
 * The next one is the doubt linked to most of what the chat's notepad holds and to the question: a doubt in the question
 * and in a kept line ("hip hop") goes before one only in a kept line ("staten island"). A tie keeps the order the doubts
 * were raised in. A doubt already looked up is never looked up again, and nothing is picked once the lookups reach the cap.
 * When the question's action is a general one (taught as doing something, like "make"), the subject's other actions on
 * the notepad are what it checks, so each one Bigger doesn't know becomes a doubt too ("perform", "release").
 * No words live here: what counts as an action, what is general and what is known all come from the brain, through the caller.
 */

/** One line on the notepad: a kept fact, or a line kept aside with its doubts. link is the joining word as written. */
export interface Note { readonly subject: string; readonly link: string; readonly object: string }

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9'-]+/).filter((w) => w !== "");
const join = (s: string) => " " + words(s).join(" ") + " ";
/** The phrase is in the text as whole words, so "hop" is not found in "shop". */
export const holds = (text: string, phrase: string) => words(phrase).length > 0 && join(text).includes(join(phrase));
const say = (n: Note) => [n.subject, n.link, n.object].join(" ");

/** How linked a doubt is: one for the question, one for each notepad line it is in. */
export const linksOf = (doubt: string, notes: readonly Note[], question: string): number =>
  (holds(question, doubt) ? 1 : 0) + notes.filter((n) => holds(say(n), doubt)).length;

/** The next doubt to look up, or null: none open, or the lookups used have reached the cap. */
export function nextDoubt(open: readonly string[], notes: readonly Note[], question: string, used: number, cap: number, asked: readonly string[] = []): string | null {
  if (used >= cap) return null;
  const done = new Set(asked.map((a) => join(a)));
  let best: string | null = null, most = -1;
  for (const d of open) {
    if (done.has(join(d))) continue;
    const n = linksOf(d, notes, question);
    if (n > most) { best = d; most = n; } // strictly more, so a tie keeps the earlier doubt
  }
  return best;
}

/** The brain's answers the picker needs, so no word is decided here. */
export interface Knows {
  /** the link is an action, not a kind or a property ("releases", not "is a") */
  readonly action: (link: string) => boolean;
  /** the action is a general one, taught as doing something ("make") */
  readonly general: (action: string) => boolean;
  /** Bigger can already read the word */
  readonly known: (word: string) => boolean;
}

/** For "Does X <act> Y?" with a general act: the subject's other actions on the notepad it doesn't know become doubts,
 * in the order they were kept, each once. A specific act gets none: it is checked as itself. */
export function actionDoubts(subject: string, act: string, notes: readonly Note[], knows: Knows): string[] {
  if (!knows.general(act)) return [];
  const out: string[] = [];
  for (const n of notes) {
    if (!holds(n.subject, subject) || !knows.action(n.link) || holds(n.link, act) || knows.known(n.link)) continue;
    if (!out.some((o) => join(o) === join(n.link))) out.push(n.link);
  }
  return out;
}
