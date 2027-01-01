// The kinds the word-shapes walk uses: a word, a sentence, a gap, and the two ways a sentence can fail.
import { Data, type Effect } from "effect";

export type Thing = { [property: string]: unknown };
/** A word, and its meaning once somebody has told it. */
export type Item = { letters: string; meaning?: Thing };
export type Sentence = string[];
/** What a shape needs on one side: any word, or a word with a meaning. */
export type Needs = "word" | "meaning";

/** What is missing: a property of a word (its meaning is one too), or a word in the sentence. */
export type Gap = { property: string; of: string } | { sentence: Sentence };
export class Missing extends Data.TaggedError("Missing")<{ gap: Gap }> {}
/** The word was already told something else. */
export class Clash extends Data.TaggedError("Clash")<{ told: Sentence; now: Sentence }> {}
export type Told = Effect.Effect<Sentence, Missing | Clash>;

export type Shape = { before: Needs; after: Needs; run: (before: Item, after: Item, sentence: Sentence) => Told };
/** What Bigger was told: each word's meaning and the sentence that gave it. Kept only while the page is open. */
export type Memory = Map<string, { meaning: Thing; told: Sentence }>;

export const key = (w: string) => w.toLowerCase();
export const say = (s: Sentence) => s.join(" ");
