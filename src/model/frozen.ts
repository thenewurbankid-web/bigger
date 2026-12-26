import { fileURLToPath } from "node:url";
/**
 * The frozen part of Bigger's brain: what is finished is taught once, saved as one
 * checked set, and every new Bigger starts from it. Ordinary teaching can't change it (learn() in model.ts turns a line that
 * goes against a frozen link into a doubt that names the frozen line). Only the teacher unfreezes: by building a new set.
 *
 * Frozen now: the base lesson, letters, phonics and their sounds, and the word list with its rules. Not verbs.
 * The file is the knowledge only (links with their sentences, kinds, things); the engine reads it and holds none.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { Bigger } from "./bigger";
import { Bus } from "./bus";
import { contextOf, learnThing } from "./learnword";
import { BASE_LESSON, WORD_LESSON_LINES, WORD_LINES } from "./lessons";
import { makeKind, startModel, store, Thing, type Link, type Model } from "./model";
import { learnSentenceLine, readSentenceLine } from "./places";
import { SAY } from "./words";
import { applyEach, relatedConcepts } from "../plain/concepts";
import type { CheckContext, Where } from "../plain/kindcheck";
import { LEARN_PHONICS_INPUTS } from "../lessons";

/** The folder that holds src/ and data/, worked out from this file so a copy runs anywhere. */
const D = fileURLToPath(new URL("../../", import.meta.url));
export const FROZEN_FILE = D + "data/frozen/brain-frozen.json.gz";
export const FROZEN_LOCK = D + "data/frozen/brain-frozen.LOCK";
export const WORD_LIST = "the word list";
const FIRST = 20000;
const SOUNDS_LINE = "Sounds means more than one sound.";
const TOGETHER_LINE = "In a word, sounds next to each other can go together.";
const listOf = (file: string) => readFileSync(D + file, "utf8").split("\n").filter((x) => x !== "" && !x.startsWith("#"));

/** The teacher's own answers to Bigger's questions in the base lesson, in order. Only the teacher adds to this. */
export const OWNER_ANSWERS: readonly string[] = ["Yes.", "Yes."];

/** Teach everything that is frozen, in the order it was taught and tested (test/model/learn-list.ts). */
export function buildFrozen(): Bigger {
  const b = new Bigger();
  for (const l of [...WORD_LINES, ...BASE_LESSON]) b.run(l);

  OWNER_ANSWERS.forEach((a) => b.run(a));
  for (const l of WORD_LESSON_LINES) b.run(l);
  for (const p of LEARN_PHONICS_INPUTS) { const [l, s] = p.split(" "); b.run(`Learn the phonic ${l} with the sound ${s}.`); }
  const m = b.model, list = listOf("data/wordlist/words.txt");
  for (const w of list.slice(0, FIRST)) learnThing(m, "word", w, `Learn the word ${w}.`, null, WORD_LIST);
  b.run(SOUNDS_LINE);
  b.run(TOGETHER_LINE);
  markFirstPart(m, list.slice(0, FIRST));
  for (const w of list.slice(FIRST)) learnThing(m, "word", w, `Learn the word ${w}.`, null, WORD_LIST);
  for (const w of listOf("data/wordlist/contractions.txt")) learnThing(m, "word", w, `Learn the word ${w}.`, null, WORD_LIST);
  return b;
}

/** The first words were learned before the together line: a word whose sound pairs only it has came from the list unconfirmed. */
function markFirstPart(m: Model, first: readonly string[]) {
  const base = contextOf(m), rel = () => relatedConcepts("word", m.rules, m.plurals);
  for (const w of first) {
    if (!m.objects.has(`word ${w}`)) continue;
    const split = applyEach(rel().concepts, w, base, m.rules).find((f) => f.parts !== null && f.outcome._tag === "Fits");
    const seq = split?.parts?.map((p) => base.valuesOf(p).find(([r]) => r === "sound")?.[1]);
    if (seq == null || seq.some((x) => x === undefined)) continue;
    const own = new Map<string, number>();
    seq.slice(0, -1).forEach((a, i) => { const k = `${i === 0 ? "first" : i + 2 === seq.length ? "last" : "inside"}|${a}|${seq[i + 1]}`; own.set(k, (own.get(k) ?? 0) + 1); });
    const ctx: CheckContext = { ...base, together: (k, a, c, where: Where) => base.together!(k, a, c, where) - (own.get(`${where}|${a}|${c}`) ?? 0) };
    if (applyEach(rel().concepts, w, ctx, m.rules).some((f) => f.outcome._tag === "DoesNotFit" && f.line === TOGETHER_LINE))
      store(m, { from: w, rel: "cameFrom", to: WORD_LIST, sentence: SAY.fromList.replace(/\{x\}/g, w).replace("{a}", "a").replace("{k}", "word") });
  }
}

// ---- the file ----
type LinkRow = [from: string, rel: string, to: string, sentence: number, flags: number, prop?: string | null, kindLine?: unknown];
interface FrozenSet {
  readonly what: string;
  readonly kinds: [name: string, parent: string | null][];
  readonly objects: [key: string, kind: string, name: string | null][];
  readonly values: [key: string, kind: string, name: string | null][];
  readonly sentences: string[];
  readonly links: LinkRow[];
  readonly ofKind: [string, string[]][];
  readonly told: Model["told"];
  readonly waiting: Model["waiting"];
  readonly unsure: string[];
  readonly doubts: [string, unknown][];
  readonly pairs: [string, [string, number][]][];
  readonly pairMode: Model["pairMode"];
}
const NOT = 1, OPTIONAL = 2, MANY = 4;
const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");

function kindNameOf(m: Model): (o: Thing) => string {
  const byClass = new Map([...m.kinds].map(([n, K]) => [K, n] as const));
  return (o) => { const n = byClass.get(o.constructor as never); if (n === undefined) throw new Error(`no kind for ${o.constructor.name}`); return n; };
}

/** Save the model as one set: data/frozen/brain-frozen.json.gz, and its hash in brain-frozen.LOCK. */
export function saveFrozen(m: Model, path = FROZEN_FILE): { bytes: number; hash: string } {
  const kindOf = kindNameOf(m);
  const byClass = new Map([...m.kinds].map(([n, K]) => [K, n] as const));
  const sentences: string[] = [], at = new Map<string, number>();
  const sid = (s: string) => { let i = at.get(s); if (i === undefined) { i = sentences.length; sentences.push(s); at.set(s, i); } return i; };
  const set: FrozenSet = {
    what: "Bigger's frozen brain: base lesson, letters, phonics, words",
    kinds: [...m.kinds].map(([n, K]) => [n, K === Thing ? null : byClass.get(Object.getPrototypeOf(K)) ?? null]),
    objects: [...m.objects].map(([k, o]) => [k, kindOf(o), o.name ?? null]),
    values: [...m.values].map(([k, o]) => [k, kindOf(o), o.name ?? null]),
    sentences,
    links: m.links.map((l) => {
      const row: LinkRow = [l.from, l.rel, l.to, sid(l.sentence), (l.not === true ? NOT : 0) | (l.optional === true ? OPTIONAL : 0) | (l.many === true ? MANY : 0)];
      if (l.prop !== undefined || l.kindLine !== undefined) row.push(l.prop ?? null);
      if (l.kindLine !== undefined) row.push(l.kindLine);
      return row;
    }),
    ofKind: [...m.ofKind].map(([k, v]) => [k, [...v]]),
    told: [...m.told], waiting: [...m.waiting], unsure: [...m.unsure],
    doubts: [...m.doubts],
    pairs: [...m.pairs].map(([k, v]) => [k, [...v]]),
    pairMode: m.pairMode,
  };
  const json = JSON.stringify(set), hash = sha(json).slice(0, 16), gz = gzipSync(json);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, gz);
  writeFileSync(path.replace(/\.json\.gz$/, ".LOCK"), hash + "\n");
  return { bytes: gz.length, hash };
}

/** A new Bigger that starts from the frozen set. Refuses a file whose hash is not the locked one. */
export function loadFrozen(path = FROZEN_FILE): Bigger {
  const json = gunzipSync(readFileSync(path)).toString("utf8");
  const lock = readFileSync(path.replace(/\.json\.gz$/, ".LOCK"), "utf8").trim();
  if (sha(json).slice(0, 16) !== lock) throw new Error(`the frozen brain does not match its lock (${lock}): not loaded`);
  const set = JSON.parse(json) as FrozenSet;
  const m: Model = { ...startModel(), bus: new Bus(true) }; // silent while loading: the links are already worked out
  for (const [n, parent] of set.kinds) if (!m.kinds.has(n)) m.kinds.set(n, makeKind(n, parent === null ? Thing : m.kinds.get(parent)!));
  const make = (kind: string, name: string | null) => new (m.kinds.get(kind)!)(name === null ? {} : { name });
  for (const [k, kind, name] of set.objects) m.objects.set(k, make(kind, name));
  for (const [k, kind, name] of set.values) m.values.set(k, make(kind, name));
  for (const [from, rel, to, s, flags, prop, kindLine] of set.links) {
    const sentence = set.sentences[s]!;
    const l: Link = { from, rel, to, sentence, frozen: true, ...(flags & NOT ? { not: true } : {}), ...(flags & OPTIONAL ? { optional: true } : {}), ...(flags & MANY ? { many: true } : {}), ...(prop != null ? { prop } : {}), ...(kindLine !== undefined ? { kindLine: kindLine as Link["kindLine"] } : {}) };
    store(m, l);
    if (rel === "sentenceRule") { const sl = readSentenceLine(sentence); if (sl !== null) learnSentenceLine(m, sl); }
  }
  for (const [k, v] of set.ofKind) m.ofKind.set(k, [...v]);
  m.told.push(...set.told); m.waiting.push(...set.waiting); for (const u of set.unsure) m.unsure.add(u);
  for (const [k, d] of set.doubts) m.doubts.set(k, d as never);
  for (const [k, v] of set.pairs) m.pairs.set(k, new Map(v));
  m.pairMode = set.pairMode;
  return new Bigger({ ...m, bus: new Bus(), hasFrozen: true });
}

/** How many links are frozen (for the report). */
export const frozenCount = (m: Model) => m.links.filter((l) => l.frozen === true).length;
