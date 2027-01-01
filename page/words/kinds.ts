// The kinds the word-shapes walk uses: a word, its senses, a sentence, a gap, and the ways a sentence can fail.
import { Data, type Effect } from "effect";

export type Thing = { [property: string]: unknown };
/** What a meaning is: a thing, a property (like a name), or a value of a property (like a feeling). */
export type Kind = "thing" | "property" | "value";
/** One meaning of a word, the sentence that gave it, and a dictionary label if a yes came from one. */
export type Sense = { meaning: Thing; kind: Kind; told: Sentence; base?: true; label?: string };
/** A word, and its senses once somebody has told them. */
export type Item = { letters: string; senses: Sense[] };
export type Sentence = string[];
/** What a shape needs on one side: any word, or a word with a meaning. */
export type Needs = "word" | "meaning";

/** What is missing: a property of a word (its meaning is one too), what someone did, or a word in the sentence. */
export type Gap = { property: string; of: string } | { did: string; doer: string } | { sentence: Sentence };
export class Missing extends Data.TaggedError("Missing")<{ gap: Gap }> {}
/** The word was already told something else. */
export class Clash extends Data.TaggedError("Clash")<{ told: Sentence; now: Sentence }> {}
/** The word's known meanings don't fit here, or it is new and a dictionary says it is a thing: the dictionary offers meanings. */
export class DoesNotFit extends Data.TaggedError("DoesNotFit")<{ word: string; owner: string; offers: Offer[]; sentence: Sentence }> {}
export type Told = Effect.Effect<Sentence, Missing | Clash | DoesNotFit>;

/** What the walk tells a shape besides the words on each side. */
export type Around = { article: boolean; sentence: Sentence };
export type Shape = { before: Needs; after: Needs; run: (before: Item, after: Item, around: Around) => Told };

/** A dictionary entry: each sense's tag, gloss and how often it is used (most used first),
 * a verb form's base ("finished" -> "finish"), and whether that verb takes something after it. */
export type Entry = { senses: { tag: Kind | "action"; gloss: string; uses: number; chain?: string[]; stepGloss?: string }[]; base?: string; takesObject?: boolean };
/** A thing meaning a dictionary offers: its text, to read, and its plain steps up to thing. */
export type Offer = { gloss: string; chain: string[]; stepGloss?: string };
export type Dictionary = (word: string) => Entry | undefined;
/** What Bigger was told, word by word. The page keeps it in a Map while it is open; a host such as the wiki
 * can pass its own store with the same two calls. */
export type Memory = { get(word: string): Sense[] | undefined; set(word: string, senses: Sense[]): unknown; entries(): Iterable<[string, Sense[]]> };

export const key = (w: string) => w.toLowerCase();
export const say = (s: Sentence) => s.join(" ");
