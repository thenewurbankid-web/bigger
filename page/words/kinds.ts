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
/** The word's known meanings don't fit here; a dictionary offers one that might. */
export class DoesNotFit extends Data.TaggedError("DoesNotFit")<{ word: string; owner: string; gloss?: string; sentence: Sentence }> {}
export type Told = Effect.Effect<Sentence, Missing | Clash | DoesNotFit>;

/** What the walk tells a shape besides the words on each side. */
export type Around = { article: boolean; sentence: Sentence };
export type Shape = { before: Needs; after: Needs; run: (before: Item, after: Item, around: Around) => Told };

/** A dictionary entry: each sense's tag and gloss, and a verb form's base ("finished" -> "finish"). */
export type Entry = { senses: { tag: Kind | "action"; gloss: string }[]; base?: string };
export type Dictionary = (word: string) => Entry | undefined;
/** What Bigger was told, word by word. Kept only while the page is open. */
export type Memory = Map<string, Sense[]>;

export const key = (w: string) => w.toLowerCase();
export const say = (s: Sentence) => s.join(" ");
