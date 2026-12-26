/**
 * Action words with needs (R6). Two lesson lines say what an action needs and which word marks a part:
 * "Put needs a person, a thing and a place." and "On comes before a place.". A told sentence ("Anna put the cup on the
 * table.") is read against those needs: the person before the action word, the other parts after it, in the taught
 * order. Every part filled: it is kept as one event. A part missing: one question, and nothing is stored. A part is never
 * guessed and no word is dropped. No action word is named here: which word is one comes only from taught lines.
 */
import { askWord, questionOf, type StepError } from "./errors";
import { ancestors, knowsMeaning, linksFrom, linksOfRel, meansOne, store, words, type Model, type Said } from "./model";
import { readThingPart, type ThingRef } from "./questions";
import { step } from "./steps";
import { ACTION_REL as R, ACTION_SAY as S, ACTION_SHAPE as SH, ACTION_WHEN, MISSING, PLACES, SAY, SAY_STEP, STEP_FN, THING_SHAPE, WORD_KIND, type Missing } from "./words";

/** What an action word needs, in the taught order ("Put needs a person, a thing and a place."). */
export interface Need { readonly asks: string | null; readonly kind: Missing }
export interface Action { readonly word: string; readonly needs: readonly Need[] }
/** One told event: the action and each part, keyed by the taught word that asks for it (who, what, where). */
export interface Event { readonly action: string; readonly parts: Readonly<Record<string, ThingRef>>; readonly when: (typeof ACTION_WHEN)[keyof typeof ACTION_WHEN]; readonly sentence: string }
/** A reading of a told sentence: an event, a missing part (asked), or a step that could not run. */
export type Reading =
  | { readonly k: "event"; readonly event: Event; readonly filled: readonly Filled[] }
  | { readonly k: "missing"; readonly need: Need; readonly ask: string | null; readonly action: string }
  | { readonly k: "error"; readonly error: StepError }
  | { readonly k: "notKind"; readonly said: string; readonly need: Need };
/** A filled part: the need, the thing part, the word that marked it ("on"), as typed. */
interface Filled { readonly need: Need; readonly ref: ThingRef; readonly name: string; readonly marker: string | null; readonly said: string }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const learned = (s: string, extra: Partial<Said> = {}): Said => ({ learned: [SAY.learned.replace("{s}", s)], asks: null, says: [], couldNot: [], steps: 0, ...extra });
const isNeed = (w: string | undefined): w is Missing => w !== undefined && Object.hasOwn(MISSING, w);
/** A thing part as said inside a sentence: a name keeps its capital, an article doesn't ("the cup"). */
const lowArticle = (r: ThingRef) => (r.k === "named" ? r.said : r.said.charAt(0).toLowerCase() + r.said.slice(1));
const isAction = (m: Model, w: string) => ancestors(m, w).includes(PLACES.action);

/** The action a word is, with its needs in order; null when no needs line was taught for it. */
export function actionOf(m: Model, word: string): Action | null {
  const ls = linksFrom(m, word).filter((l) => l.rel === R.needs && l.not !== true && isNeed(l.to)).sort((a, b) => Number(a.prop) - Number(b.prop));
  return ls.length === 0 ? null : { word, needs: ls.map((l) => ({ asks: askWord(m, l.to as Missing), kind: l.to as Missing })) };
}
/** The word taught to come before a part of this kind ("On comes before a place."), if any. */
const markersOf = (m: Model, need: Missing) => linksOfRel(m, R.marks).filter((l) => l.to === need && l.not !== true).map((l) => l.from);
const markedNeed = (m: Model, w: string | undefined): Missing | undefined => (w === undefined ? undefined : linksFrom(m, w.toLowerCase()).find((l) => l.rel === R.marks && l.not !== true && isNeed(l.to))?.to as Missing | undefined);

/** "Put needs a person, a thing and a place.": the action's needs, in order. "On comes before a place.": a part's word. */
export function readActionLine(m: Model, ws: readonly string[], line: string): Said | null {
  const s = line.trim();
  if (ws.length === 5 && SH.before.every((x, k) => ws[1 + k] === x) && meansOne(m, ws[3]!) && isNeed(ws[4])) {
    store(m, { from: ws[0]!, rel: R.marks, to: ws[4]!, sentence: s });
    step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.marks), STEP_FN.action.line);
    return learned(s);
  }
  if (ws.length < 4 || ws[1] !== SH.needs || !isAction(m, ws[0]!)) return null;
  // the list after "needs": one-words and kinds of part, joined by commas and "and"
  const toks = ws.slice(2).map((w) => w.replace(/,$/, "")).filter((w) => w !== THING_SHAPE.and), needs: Missing[] = [];
  for (let i = 0; i < toks.length; i += 2) { const k = toks[i + 1]; if (!meansOne(m, toks[i]!) || !isNeed(k) || needs.includes(k)) return null; needs.push(k); }
  needs.forEach((k, i) => store(m, { from: ws[0]!, rel: R.needs, to: k, prop: String(i), sentence: s }));
  step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.needs), STEP_FN.action.line);
  return learned(s);
}

/** Is the thing part known, and (when no word marks the part) of the kind the need asks for? */
function fits(m: Model, ref: ThingRef, need: Need, marked: boolean): { name: string; known: boolean; ok: boolean } | null {
  if (ref.k !== "any" && ref.k !== "known" && ref.k !== "one" && ref.k !== "named") return null;
  const name = ref.name.toLowerCase(), known = m.kinds.has(name) || m.objects.has(name);
  return { name, known, ok: known && (marked || [name, ...ancestors(m, name)].includes(need.kind)) };
}

/** "Anna put the cup on the table." read against the needs of its action word. null: no action word in it (not this reader's line). */
export function readSentence(m: Model, line: string): Reading | null {
  const raw = words(line), lw = raw.map((w) => w.toLowerCase());
  const at = lw.findIndex((w) => actionOf(m, w) !== null);
  // first, with nobody named: a request ("Put the cup on the table."), not a told event; left to the other readers
  if (at <= 0) return null;
  const act = actionOf(m, lw[at]!)!, said = raw[at]!;
  // a word it doesn't know: the last word of the thing part ("the cup" -> cup); a word from the word list is known as a word only
  const unknown = (ref: ThingRef): Reading => { const w = ref.said.split(" ").at(-1)!; return { k: "error", error: { _tag: m.objects.has(`${WORD_KIND} ${w.toLowerCase()}`) ? "UnknownMeaning" : "UnknownWord", kind: "input", word: w } }; };
  // a word left over: one it doesn't know the meaning of is asked about; one it knows had no place in the reading
  const leftOver = (i: number): Reading => { const w = raw[i]!, low = w.toLowerCase(); return { k: "error", error: !knowsMeaning(m, low) ? { _tag: m.objects.has(`${WORD_KIND} ${low}`) ? "UnknownMeaning" : "UnknownWord", kind: "input", word: w } : { _tag: "UnclearInput", kind: "input", word: w, line: line.trim(), after: raw.slice(0, i).join(" ") } }; };
  const filled: Filled[] = [];
  // the part before the action word: the first need, read whole
  const first = act.needs[0]!, before = readThingPart(m, raw.slice(0, at));
  if (before === null) return leftOver(0);
  if (before.rest.length > 0) return leftOver(at - before.rest.length);
  const f0 = fits(m, before.ref, first, false);
  if (f0 === null || !f0.known) return unknown(before.ref);
  if (!f0.ok) return { k: "notKind", said: lowArticle(before.ref), need: first };
  filled.push({ need: first, ref: before.ref, name: f0.name, marker: null, said: before.ref.said });
  // the parts after it, in the taught order; a part with a taught word before it is read only after that word
  let i = at + 1;
  const missing: Need[] = [];
  for (const need of act.needs.slice(1)) {
    const mark = markedNeed(m, raw[i]);
    if (mark === need.kind) {
      const part = readThingPart(m, raw.slice(i + 1));
      if (part === null) { missing.push(need); continue; }
      const f = fits(m, part.ref, need, true);
      if (f === null || !f.known) return unknown(part.ref);
      filled.push({ need, ref: part.ref, name: f.name, marker: raw[i]!, said: part.ref.said });
      i = raw.length - part.rest.length;
      continue;
    }
    // nothing left, a word that marks another part, or a part that needs its word first: this part is missing
    if (i >= raw.length || mark !== undefined || markersOf(m, need.kind).length > 0) { missing.push(need); continue; }
    const part = readThingPart(m, raw.slice(i));
    if (part === null) { missing.push(need); continue; }
    const f = fits(m, part.ref, need, false);
    if (f === null || !f.known) return unknown(part.ref);
    if (!f.ok) return { k: "notKind", said: lowArticle(part.ref), need };
    filled.push({ need, ref: part.ref, name: f.name, marker: null, said: part.ref.said });
    i = raw.length - part.rest.length;
  }
  if (i < raw.length) return leftOver(i);
  if (missing.length > 0) return { k: "missing", need: missing[0]!, ask: askFor(m, missing[0]!, said, filled), action: said };
  const parts = Object.fromEntries(filled.map((p) => [p.need.asks ?? p.need.kind, p.ref]));
  // a told story line says what happened: kept as before (the tense of the action word is not read yet)
  return { k: "event", event: { action: lw[at]!, parts, when: ACTION_WHEN.before, sentence: line.trim() }, filled };
}

/** The word that stands for one thing named before ("It" ... "stand for one thing named before."), for a thing that is not a person. */
function standsFor(m: Model, p: Filled): string | null {
  const chain = [p.name, ...ancestors(m, p.name)];
  if (chain.includes(MISSING.person)) return null; // never decide he or she
  for (const [w, s] of m.usage.stands) if (!s.many && chain.includes(s.kind)) return w;
  return null;
}
/** "Where did Anna put it?": the taught asking word, who did it, the action, and the parts after it as said. */
function askFor(m: Model, need: Need, action: string, filled: readonly Filled[]): string | null {
  if (need.asks === null) return null;
  const said = (p: Filled) => lowArticle(p.ref);
  const [who, ...after] = filled;
  const rest = after.map((p) => ` ${p.marker !== null ? `${p.marker} ${said(p)}` : standsFor(m, p) ?? said(p)}`).join("");
  return S.askAfter.replace("{Q}", cap(need.asks)).replace("{who}", said(who!)).replace("{a}", action).replace("{rest}", rest);
}

/** A told action sentence, read and kept as one event, or asked about. null: not an action sentence. */
export function learnSentence(m: Model, line: string): Said | null {
  const r = readSentence(m, line);
  if (r === null) return null;
  const s = line.trim(), none: Said = { learned: [], asks: null, says: [], couldNot: [], steps: 0 };
  step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.action), STEP_FN.action.sentence);
  switch (r.k) {
    case "error": { step(SAY_STEP.failed.replace("{e}", r.error._tag), STEP_FN.failed); const q = questionOf(m, r.error, SAY.dontKnow.replace("{w}", s)); return r.error._tag === "UnclearInput" ? { ...none, couldNot: [q], error: r.error } : { ...none, asks: q, error: r.error }; }
    case "notKind": return { ...none, couldNot: [S.notKind.replace("{x}", r.said).replace("{a}", an(r.need.kind)).replace("{k}", r.need.kind).replace("{l}", s.replace(/[.!?]$/, ""))] };
    case "missing": {
      step(SAY_STEP.failed.replace("{e}", "MissingInput"), STEP_FN.action.askFor);
      if (r.ask === null) return { ...none, couldNot: [S.cantAsk.replace("{l}", s).replace(/\{n\}/g, r.need.kind).replace("{a}", an(r.need.kind))] };
      return { ...none, asks: r.ask, error: { _tag: "MissingInput", kind: "input", line: s, missing: r.need.kind, where: "after" } };
    }
    case "event": {
      step(S.parts.replace("{a}", r.event.action).replace("{l}", r.filled.map((p) => S.part.replace("{q}", p.need.asks ?? p.need.kind).replace("{x}", p.marker !== null ? `${p.marker} ${p.said}` : p.said)).join("")), STEP_FN.action.sentence);
      const id = `${R.event} ${linksOfRel(m, R.does).length + 1}`;
      store(m, { from: id, rel: R.does, to: r.event.action, sentence: s });
      for (const p of r.filled) {
        store(m, { from: id, rel: R.part, to: p.name, prop: p.need.kind, sentence: s });
        if (p.marker !== null) store(m, { from: id, rel: R.markedBy, to: p.marker.toLowerCase(), prop: p.need.kind, sentence: s });
        // "a red cup": the taught value is kept with the event, for its part, not dropped
        const { values = [] } = p.ref as { values?: readonly string[] }; // only "a", "the" and "one" parts have values
        for (const v of values) store(m, { from: id, rel: R.value, to: v.toLowerCase(), prop: p.need.kind, sentence: s });
      }
      return learned(s);
    }
  }
}
