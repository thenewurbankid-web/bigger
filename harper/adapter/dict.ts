/**
 * Read Harper's dictionary (dictionary.dict) with its code table (annotations.json): what kinds of word each entry CAN be.
 * Only the entry's own codes are read (its base form); forms made by suffixes (cups, watered) are not taught here.
 * "Can be" is all this says: the sentence decides what a word is.
 */
import { readFileSync } from "node:fs";

/** Harper's metadata keys -> the plain kind name Bigger is taught. */
export const KIND_OF: Readonly<Record<string, string>> = {
  noun: "noun", verb: "verb", adjective: "adjective", adverb: "adverb", pronoun: "pronoun",
  determiner: "determiner", preposition: "preposition", conjunction: "conjunction",
};

export interface Code { readonly code: string; readonly note: string; readonly kinds: readonly string[] }

/** Every code: what Harper's own note says it is, and the kinds it puts on the base word. */
export function readCodes(annotationsFile: string): ReadonlyMap<string, Code> {
  const a = JSON.parse(readFileSync(annotationsFile, "utf8")) as {
    affixes: Record<string, { "#": string; base_metadata?: Record<string, unknown> }>;
    properties: Record<string, { "#": string; metadata?: Record<string, unknown> }>;
  };
  const kindsIn = (meta: Record<string, unknown> | undefined) => Object.keys(meta ?? {}).filter((k) => k in KIND_OF).map((k) => KIND_OF[k]!);
  const out = new Map<string, Code>();
  for (const [code, p] of Object.entries(a.properties)) out.set(code, { code, note: p["#"], kinds: kindsIn(p.metadata) });
  // a suffix can say what its base word is ("-ly" is put on adjectives)
  for (const [code, x] of Object.entries(a.affixes)) out.set(code, { code, note: x["#"], kinds: kindsIn(x.base_metadata) });
  return out;
}

export interface Entry { readonly word: string; readonly codes: string; readonly kinds: readonly string[]; readonly unknownCodes: readonly string[] }

/** All entries, joined when a word has more than one line. Case is kept: "May" and "may" are different entries. */
export function readDictionary(dictFile: string, codes: ReadonlyMap<string, Code>): ReadonlyMap<string, Entry> {
  const out = new Map<string, Entry>();
  for (const raw of readFileSync(dictFile, "utf8").split("\n")) {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (line === "" || line.startsWith("#") || /^\d+$/.test(line)) continue;
    const at = line.lastIndexOf("/");
    const word = at < 0 ? line : line.slice(0, at), cs = at < 0 ? "" : line.slice(at + 1);
    const had = out.get(word);
    const all = (had?.codes ?? "") + cs;
    const kinds = [...new Set([...all].flatMap((c) => codes.get(c)?.kinds ?? []))];
    const unknownCodes = [...new Set([...all].filter((c) => !codes.has(c)))];
    out.set(word, { word, codes: all, kinds, unknownCodes });
  }
  return out;
}

const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Water can be a noun.": one line per kind, in the order Harper's codes give them. */
export const kindLines = (e: Entry): string[] => e.kinds.map((k) => `${cap(e.word)} can be ${an(k)} ${k}.`);
