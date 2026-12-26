/** Load Bigger's frozen part in the browser: the same steps as loadFrozen in src/model/frozen.ts, reading bytes the page
 * fetched instead of a file on disk. Refuses a set whose hash is not the locked one. */
import { Bigger } from "../src/model/bigger";
import { Bus } from "../src/model/bus";
import { makeKind, startModel, store, Thing, trialOf, type Link, type Model } from "../src/model/model";
import { learnSentenceLine, readSentenceLine } from "../src/model/places";
import { PAGE_LESSONS } from "../src/model/lessons";

const NOT = 1, OPTIONAL = 2, MANY = 4;

async function sha16(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

export async function gunzip(bytes: ArrayBuffer): Promise<string> {
  const h = new Uint8Array(bytes, 0, 2);
  if (!(h[0] === 0x1f && h[1] === 0x8b)) return new TextDecoder().decode(bytes); // the server already unzipped it
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(s).text();
}

export async function loadFrozenFrom(json: string, lock: string): Promise<Bigger> {
  if ((await sha16(json)) !== lock.trim()) throw new Error(`the frozen brain does not match its lock (${lock.trim()}): not loaded`);
  const set = JSON.parse(json);
  const m: Model = { ...startModel(), bus: new Bus(true) };
  for (const [n, parent] of set.kinds) if (!m.kinds.has(n)) m.kinds.set(n, makeKind(n, parent === null ? Thing : m.kinds.get(parent)!));
  const make = (kind: string, name: string | null) => new (m.kinds.get(kind)!)(name === null ? {} : { name });
  for (const [k, kind, name] of set.objects) m.objects.set(k, make(kind, name));
  for (const [k, kind, name] of set.values) m.values.set(k, make(kind, name));
  for (const [from, rel, to, s, flags, prop, kindLine] of set.links) {
    const sentence = set.sentences[s];
    const l: Link = { from, rel, to, sentence, frozen: true, ...(flags & NOT ? { not: true } : {}), ...(flags & OPTIONAL ? { optional: true } : {}), ...(flags & MANY ? { many: true } : {}), ...(prop != null ? { prop } : {}), ...(kindLine !== undefined ? { kindLine } : {}) } as Link;
    store(m, l);
    if (rel === "sentenceRule") { const sl = readSentenceLine(sentence); if (sl !== null) learnSentenceLine(m, sl); }
  }
  for (const [k, v] of set.ofKind) m.ofKind.set(k, [...v]);
  m.told.push(...set.told); m.waiting.push(...set.waiting); for (const u of set.unsure) m.unsure.add(u);
  for (const [k, d] of set.doubts) m.doubts.set(k, d);
  for (const [k, v] of set.pairs) m.pairs.set(k, new Map(v));
  m.pairMode = set.pairMode;
  return new Bigger({ ...m, bus: new Bus(), hasFrozen: true });
}

export const text = (r: { learned: readonly string[]; couldNot: readonly string[]; says: readonly string[]; asks: string | null }) =>
  [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");

/** The page's brain: frozen part + the page lessons. Returns the lesson results so the page can show any line not read. */
export function teachPageLessons(b: Bigger) {
  return PAGE_LESSONS.map((line) => ({ line, reply: text(b.run(line)) }));
}
/** A fresh chat: a throwaway copy of the page brain. Whatever a visitor says lives only in this copy. */
import { Chat } from "../src/model/chat";
export const newChat = (pageBrain: Bigger) => new Chat(pageBrain);
export type { Chat };
export { PAGE_LESSONS };
import { abilities as taughtAbilities } from "../src/model/abilities";
import * as LS from "../src/model/lessons";
export const abilitiesOf = (b: Bigger) => taughtAbilities(b.model);
/** The lesson each line sits in, as the lessons file groups them (concept groups replace this when the lesson shape lands). */
export const LESSON_GROUPS: { name: string; lines: readonly string[]; frozen: boolean }[] = [
  { name: "Questions and answers", lines: LS.QA_SEED, frozen: false },
  { name: "First and last", lines: LS.QA_POSITIONS, frozen: false },
  { name: "A question inside a sentence", lines: LS.QA_NESTED, frozen: false },
  { name: "Which is better", lines: LS.QA_WHICH, frozen: false },
  { name: "Objects, space and properties", lines: LS.THINGS_PART_ONE, frozen: false },
  { name: "Abilities", lines: LS.ABILITY_LINES, frozen: false },
  { name: "Home things", lines: LS.HOME_THINGS, frozen: false },
  { name: "Letters, phonics and words", lines: LS.WORD_LESSON_LINES, frozen: true },
];
