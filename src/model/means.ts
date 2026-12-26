/**
 * Means: a word told with its meaning ("Big means large."), read by the telling shape a lesson teaches
 * ('"A word means a thing." gives its meaning.'). No word is named here: where the word sits, the words after it and where
 * the meaning sits all come from that taught shape. The meaning is kept as it was said, so it may be an action ("to live"),
 * a describing word ("large") or a thing ("a young dog"). A word in the meaning Bigger has never met is kept as an open
 * question and asked once; the line is kept all the same.
 */
import { isWord, knowsMeaning, linksFrom, linksOfRel, store, words, type Model, type Said } from "./model";
import { newWordQuestion, readThingPart } from "./questions";
import { step } from "./steps";
import { MEANING, MEANS, QA_SLOT, SAY, SAY_STEP, STEP_FN } from "./words";

type Tell = { readonly gives: string; readonly mid: readonly string[] };
const low = (ws: readonly string[]) => ws.map((w) => w.toLowerCase());
// a word as it stands, without the marks around it ("one," is "one"); an empty one (a lone mark) is dropped
const bare = (ws: readonly string[]) => low(ws).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ``)).filter(Boolean);
const at = (ws: readonly string[], i: number, part: readonly string[]) => part.every((x, k) => ws[i + k] === x);

/** A quoted telling shape: the word slot first, the meaning slot last, and the words between (null: not that shape). */
export function tellParts(q: string): readonly string[] | null {
  const t = low(words(q)), w = QA_SLOT.word, th = QA_SLOT.thing, mid = t.slice(w.length, t.length - th.length);
  return t.length > w.length + th.length && at(t, 0, w) && at(t, t.length - th.length, th) ? mid : null;
}
const tells = (m: Model): Tell[] => linksOfRel(m, MEANS.tells).filter((l) => l.not !== true).flatMap((l) => { const mid = tellParts(l.to); return mid === null ? [] : [{ gives: l.from, mid }]; });

/** "Living means to live.": the word, the words the shape puts after it, then the meaning. One word, with or without an article. */
export function readMeaningLine(m: Model, line: string): Said | null {
  const raw = words(line.trim().replace(/[.!]$/, "")), ws = low(raw);
  for (const t of tells(m)) {
    const i = ws.findIndex((_, k) => k > 0 && at(ws, k, t.mid)), rest = raw.slice(i + t.mid.length);
    if (i < 0 || rest.length === 0) continue;
    const part = readThingPart(m, raw.slice(0, i));
    const name = part === null || part.rest.length > 0 ? undefined : (part.ref as { readonly name?: string }).name;
    if (name === undefined) continue; // "your name means ...": a property, not a word
    const word = name.toLowerCase(), meaning = rest.join(` `), s = line.trim();
    const said = bare(rest);
    if (said.includes(word)) continue; // a word is not its own meaning
    step(SAY_STEP.reader.replace(`{w}`, SAY_STEP.readers.meaning), STEP_FN.meaning);
    // a word Bigger has never met: kept as an open question, asked once (a later line with it does not ask again)
    const fresh = said.find((w) => w !== word && !isWord(m, w) && !knowsMeaning(m, w) && !linksFrom(m, w).some((l) => l.rel === MEANING.rel));
    const q = fresh === undefined ? null : newWordQuestion(m, fresh);
    store(m, { from: word, rel: MEANS.rel, to: meaning, sentence: s, prop: t.gives });
    if (q !== null) { store(m, { from: fresh!, rel: MEANING.rel, to: MEANING.notKnown, sentence: s }); step(SAY_STEP.meaning.replace(`{x}`, fresh!), STEP_FN.meaning); }
    return { learned: [SAY.learned.replace(`{s}`, s)], asks: q, says: [], couldNot: [], steps: 0 };
  }
  return null;
}

/** "What does big mean?": every meaning told for the word, said back with the telling shape that gives what the question asks for. */
export function meaningsOf(m: Model, asks: string, word: string): string | null {
  const t = tells(m).find((x) => x.gives === asks);
  if (t === undefined) return null;
  // only links this reader kept carry what they give: "A means one." is a word line, not a meaning
  const all = linksFrom(m, word).filter((l) => l.rel === MEANS.rel && l.prop === asks && l.not !== true);
  if (all.length === 0) return null;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return all.map((l) => [cap(word), ...t.mid, l.to].join(` `) + `.`).join(` `);
}
