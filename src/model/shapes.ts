/**
 * Shapes: reading a line whose words Bigger knows, in an order it can't read yet.
 * - No shape fits: the two sides of the line's opening word ("is") are swapped; if exactly one way reads, Bigger asks
 *   in the exact words it would store. Yes stores that line (first question). Then Bigger makes its own example of the same
 *   shape from other words it knows and asks if it means the same; only that second yes stores the shape, as a taught line
 *   with open places of a kind: "[value] is [whose] [property]." means "[whose] [property] is [value].". The example is
 *   never stored as a fact. No to the first stores nothing; no to the second keeps the line and drops the shape.
 * - A learned shape is used only when every open place gets a word of its kind ("friend" is not a property).
 * - Nothing fits: it says it couldn't read the order, never that it doesn't know a word it knows.
 */
import { isAnswer, knowsMeaning, learn, linked, linksFrom, store, trialOf, words, type Model, type Said } from "./model";
import { thingKey } from "./learnword";
import { ASK, PEOPLE, SHAPE_SAY as S } from "./words";

type Slot = keyof typeof S.slot;
export interface Shape { readonly from: readonly string[]; readonly to: readonly string[]; readonly line: string }
export type ShapeWait =
  | { readonly stage: "line"; readonly typed: string; readonly to: string; readonly shape: Shape }
  | { readonly stage: "later" | "example"; readonly to: string; readonly shape: Shape };

const said = (x: Partial<Said>): Said => ({ learned: [], asks: null, says: [], couldNot: [], steps: 0, ...x });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = (ws: readonly string[]) => cap(ws.join(" ")) + ".";
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const SLOTS = Object.entries(S.slot) as [Slot, string][];

/** Fixed words do a job in reading (they open a place, mean one, are used like another); the rest are open places. */
const fixed = (m: Model, w: string) => ["opens", "means", "like"].some((r) => linked(m, w, r) !== undefined);
const kindOf = (m: Model, w: string): Slot | null => (w === PEOPLE.your || w === PEOPLE.my ? "whose" : m.properties.has(w) ? "property" : fixed(m, w) ? null : "value");
const known = (m: Model, w: string) => m.objects.has(thingKey("word", w)) || m.kinds.has(w) || m.properties.has(w) || linksFrom(m, w).length > 0 || [...m.values.keys()].some((v) => v.toLowerCase() === w);
const reads = (m: Model, line: string) => { const r = learn(trialOf(m), line); return !r.couldNot.some((c) => c.startsWith("I don't know")) && (r.learned.length > 0 || r.asks !== null || r.says.length > 0); };

/** The shape of a line and what it was read as: each open place named by its kind, the fixed words kept. */
function shapeOf(m: Model, typed: readonly string[], to: readonly string[]): Shape | null {
  const slot = new Map<string, Slot>();
  for (const w of typed) { const k = kindOf(m, w.toLowerCase()); if (k !== null) { if ([...slot.values()].includes(k) && !slot.has(w.toLowerCase())) return null; slot.set(w.toLowerCase(), k); } }
  const as = (ws: readonly string[]) => ws.map((w) => (slot.has(w.toLowerCase()) ? S.slot[slot.get(w.toLowerCase())!] : w.toLowerCase()));
  const from = as(typed), into = as(to);
  return { from, to: into, line: fill(S.line, { from: sentence(from), to: sentence(into) }) };
}
/** The shapes Bigger was taught, from their links. */
export const shapesOf = (m: Model): Shape[] => {
  const all = linksFrom(m, "shape").filter((l) => l.rel === "shape");
  const gone = new Set(all.filter((l) => l.not === true).map((l) => l.to));
  return all.filter((l) => l.not !== true && !gone.has(l.to)).map((l) => { const [, a, b] = /^"(.+)\." means "(.+)\."\.$/.exec(l.to)!; return { from: words(a!.toLowerCase()), to: words(b!.toLowerCase()), line: l.to }; });
};
/** Fill a shape from a line; null when a word is not of its place's kind. */
function apply(m: Model, sh: Shape, ws: readonly string[]): string | null {
  if (ws.length !== sh.from.length) return null;
  const got = new Map<string, string>();
  for (let i = 0; i < ws.length; i++) {
    const t = sh.from[i]!, w = ws[i]!.toLowerCase(), slot = SLOTS.find(([, s]) => s === t)?.[0];
    if (slot === undefined) { if (t !== w) return null; continue; }
    if (kindOf(m, w) !== slot) return null;
    got.set(t, ws[i]!);
  }
  return sentence(sh.to.map((t) => got.get(t) ?? t));
}

/** A line that could not be read: by a taught shape, or a question about a new one; null when this is not about shapes. */
export function readByShape(m: Model, text: string): Said | null {
  const ws = words(text);
  // a word with only a spelling and no meaning yet: no order can help, so this is not about shapes
  if (ws.length < 3 || !ws.every((w) => known(m, w.toLowerCase()) && knowsMeaning(m, w.toLowerCase()))) return null;
  // a taught shape
  const by = [...new Map(shapesOf(m).map((sh) => [apply(m, sh, ws), sh] as const).filter(([c]) => c !== null && reads(m, c))).entries()];
  if (by.length > 1) return said({ asks: fill(S.which, { l: text.trim(), cs: by.map(([c]) => `"${c}"`).join(" or ") }) });
  if (by.length === 1) { const [c, sh] = by[0]!; const r = learn(m, c!); return { ...r, says: [fill(S.readAs, { l: text.trim(), c: c!, shape: sh.line }), ...r.says] }; }
  // a new shape: the two sides of an opening word, swapped
  const keep = (x: string) => (m.values.has(x) ? x : x.toLowerCase()); // a told value ("Bigger") keeps its capital
  const cands = ws.flatMap((w, i) => (i > 0 && i < ws.length - 1 && linked(m, w.toLowerCase(), "opens") !== undefined ? [[...ws.slice(i + 1), w, ...ws.slice(0, i)].map(keep)] : []))
    .map((c) => ({ c, line: sentence(c) })).filter((x) => reads(m, x.line));
  if (cands.length === 0) return said({ couldNot: [fill(S.order, { l: text.trim() })] });
  if (cands.length > 1) return said({ asks: fill(S.which, { l: text.trim(), cs: cands.map((x) => `"${x.line}"`).join(" or ") }) });
  const { c, line } = cands[0]!;
  const shape = shapeOf(m, ws, c);
  if (shape === null) return said({ couldNot: [fill(S.order, { l: text.trim() })] });
  m.shapeWait = { stage: "line", typed: text.trim(), to: line, shape };
  const know = m.links.some((l) => l.sentence === line) ? fill(S.know, { c: line }) : "";
  return said({ asks: fill(S.guess, { l: text.trim(), know, c: line }) });
}

/** Bigger's own example of a shape, from other words it knows of each place's kind. */
function exampleOf(m: Model, sh: Shape, avoid: readonly string[]): { ex: string; exTo: string } | null {
  const skip = new Set(avoid.map((w) => w.toLowerCase()));
  const pick: Record<Slot, string | undefined> = {
    whose: [PEOPLE.your, PEOPLE.my].find((w) => !skip.has(w)) ?? PEOPLE.your,
    property: [...m.properties].sort().find((p) => !skip.has(p) && p !== "property"),
    value: (m.ofKind.get("word") ?? []).find((w) => w.length > 3 && !skip.has(w) && !m.properties.has(w) && !m.kinds.has(w) && linksFrom(m, w).every((l) => ["isA", "letter", "phonic", "vowel sound", "together", "cameFrom"].includes(l.rel))),
  };
  const fillIn = (ts: readonly string[]) => ts.map((t) => { const s = SLOTS.find(([, x]) => x === t)?.[0]; return s === undefined ? t : pick[s]; });
  const a = fillIn(sh.from), b = fillIn(sh.to);
  return a.some((x) => x === undefined) ? null : { ex: sentence(a as string[]), exTo: sentence(b as string[]) };
}
const askExample = (m: Model, w: Extract<ShapeWait, { stage: "later" | "example" }>): string | null => {
  const e = exampleOf(m, w.shape, words(w.to));
  if (e === null) { m.shapeWait = null; return null; }
  m.shapeWait = { ...w, stage: "example" };
  return fill(S.example, { ...e, shape: w.shape.line });
};

/** A yes or no to a shape question; null when no shape question waits. */
export function answerShape(m: Model, text: string): Said | null {
  const w = m.shapeWait;
  if (w === null || w.stage === "later" || !isAnswer(text)) return null;
  const yes = (ASK.yes as readonly string[]).includes(words(text)[0]!.toLowerCase().replace(/,$/, ""));
  if (w.stage === "line") {
    if (!yes) { m.shapeWait = null; return said({ says: [S.notLearned] }); }
    const r = learn(m, w.to); // the first yes: only the line
    const next = { stage: "later" as const, to: w.to, shape: w.shape };
    m.shapeWait = next;
    if (m.waiting.length > 0) return r; // the line's own question first; the example is asked after it
    const q = askExample(m, next);
    return { ...r, asks: [r.asks, q].filter((x) => x !== null).join(" ") || null };
  }
  m.shapeWait = null;
  if (!yes) return said({ says: [fill(S.dropped, { c: w.to })] });
  store(m, { from: "shape", rel: "shape", to: w.shape.line, sentence: w.shape.line }); // the second yes: the shape, never the example
  return said({ learned: [fill(S.learned, { shape: w.shape.line })] });
}
/** After a run: an example waiting behind another question is asked once that one is answered. */
export function exampleDue(m: Model): string | null { const w = m.shapeWait; return w !== null && w.stage === "later" && m.waiting.length === 0 ? askExample(m, w) : null; }
/** Take a taught shape away: a "not" link, so it is seen in the links and no longer used. */
export const forgetShape = (m: Model, line: string) => store(m, { from: "shape", rel: "shape", to: line, sentence: line, not: true });
