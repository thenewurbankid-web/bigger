/**
 * Joining words (1.4). "And joins things." and "And joins sentences." make a word a joining word: which word joins is
 * only in those lines, never in code. A list of things is split on commas and on the words that join things
 * (rules.ts readThingList). One line that holds sentences joined by a word that joins sentences is split there: each
 * part is read on a trial copy first, and all are kept or none; when a part can't be read, its one question is asked. A
 * part's yes/no question waits with the whole line: a yes reads the line again, and keeps every part or none.
 */
import { linksFrom, store, trialOf, words, type Model, type Said } from "./model";
import { step } from "./steps";
import { JOIN as J, SAY, SAY_STEP, STEP_FN } from "./words";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A line against a shape from words.ts, word by word; {x} is one word. The words in the slots, or null. */
export function matchWords(shape: string, line: string): string[] | null {
  const sh = shape.split(" "), ws = words(line).map((w) => w.toLowerCase()), caps: string[] = [];
  if (sh.length !== ws.length) return null;
  for (let i = 0; i < sh.length; i++) { if (sh[i] === "{x}") caps.push(ws[i]!); else if (sh[i] !== ws[i]) return null; }
  return caps;
}

const joins = (m: Model, w: string, what: string) => linksFrom(m, w.toLowerCase()).some((l) => l.rel === J.rel && l.to === what && l.not !== true);

/** "And joins things." / "And joins sentences.": the word is a joining word for that (null: not this kind of line). */
export function readJoinLine(m: Model, line: string): Said | null {
  for (const what of [J.things, J.sentences]) {
    const c = matchWords(J.shape.replace("{w}", what), line);
    if (c === null) continue;
    const s = line.trim();
    store(m, { from: c[0]!, rel: J.rel, to: what, sentence: s });
    return { learned: [SAY.learned.replace("{s}", s)], asks: null, says: [], couldNot: [], steps: 0 };
  }
  return null;
}

/** "A cup, a jug and two plates.": the words of each thing, split on commas and on the taught words that join things. */
export function listParts(m: Model, line: string): string[][] {
  const parts: string[][] = [[]];
  for (const w of words(line)) {
    const bare = w.replace(/,$/, "");
    if (joins(m, bare, J.things)) { parts.push([]); continue; }
    if (bare !== "") parts[parts.length - 1]!.push(bare);
    if (bare !== w) parts.push([]);
  }
  return parts.filter((p) => p.length > 0);
}

/** A part read with nothing left open: something learned, no question, nothing it could not do. */
export const isKept = (r: Said) => r.learned.length > 0 && r.asks === null && r.couldNot.length === 0 && r.error === undefined;

/** "A bowl is an object and a spoon is an object.": each part is read on a trial copy, in order; only when every part
 * is kept there are they read for real. null: no taught word that joins sentences sits inside the line. */
export function readJoined(m: Model, line: string, read: (m: Model, line: string) => Said): Said | null {
  const raw = words(line), mark = /[.!?]$/.test(line.trim()) ? line.trim().slice(-1) : "";
  const cuts = raw.map((_, i) => i).filter((i) => i > 0 && i < raw.length - 1 && joins(m, raw[i]!, J.sentences));
  if (cuts.length === 0) return null;
  const parts = [-1, ...cuts].map((at, k) => cap(raw.slice(at + 1, cuts[k] ?? raw.length).join(" ")) + mark);
  const trial = trialOf(m);
  step(SAY_STEP.joined.replace("{j}", raw[cuts[0]!]!).replace("{l}", parts.map((p) => SAY_STEP.quoted.replace("{w}", p)).join(", ")), STEP_FN.joined);
  for (const p of parts) {
    const r = read(trial, p);
    if (isKept(r)) continue;
    // a part's yes/no question waits on the real model with the whole line, so a yes reads the line again (model.ts answer)
    const waits = trial.waiting.slice(m.waiting.length);
    m.waiting.push(...waits.map((q) => ({ ...q, joined: { line: line.trim(), yes: [] } })));
    step((waits.length > 0 ? SAY_STEP.joinedWait : SAY_STEP.joinedNot).replace("{h}", p), STEP_FN.joined);
    return { ...r, learned: [] }; // nothing is kept, so never "OK."
  }
  step(SAY_STEP.joinedOk, STEP_FN.joined);
  const out = parts.map((p) => read(m, p));
  return { learned: out.flatMap((r) => r.learned), asks: null, says: out.flatMap((r) => r.says), couldNot: [], steps: out.reduce((n, r) => n + r.steps, 0) };
}
