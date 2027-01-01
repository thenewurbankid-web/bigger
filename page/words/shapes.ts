// The word file for the word-shapes page: the few words that have code, and the words Bigger's questions use.
// Every other word gets its meaning from a taught sentence.
import { Effect } from "effect";
import { Clash, DoesNotFit, Missing, type Dictionary, type Kind, type Memory, type Offer, type Sense, type Shape, key, say } from "./kinds";

/** The two words that start every meaning. They have code, not a definition. */
export const THING = "thing";
export const PROPERTY = "property";
/** The word that asks. */
export const WHAT = "what";
/** The word that waits for the next word and passes it on. */
export const A = "a", AN = "an";
/** The word that tells what a word is; asking uses it too. */
export const IS = "is";
export const HAS = "has";
/** Each word's own property for what it stands for. */
export const MEANING = "meaning";
/** The answers to a yes-or-no question. */
export const YES = ["yes", "y", "yeah", "ok"];
export const NO = ["no", "n", "nope"];
/** Other words Bigger's questions are made of. */
export const OR = "or", THE = "the", OF = "of", DID = "did", THAT = "that", CAN = "can", MEAN = "mean", WHICH = "which", AND = "and";
export const WHICH_STEP_IS_WRONG = ["which", "step", "is", "wrong"];
/** The letters after which "an" is said instead of "a". */
export const AN_BEFORE = "aeiou";
export const DICTIONARY_SAYS = ["a", "dictionary", "says"];
export const IS_THAT_THE = ["is", "that", "the"];

const base = (kind: Kind): Sense => ({ meaning: {}, kind, told: [], base: true });
/** The meanings of the two base words. Every taught meaning comes from one of them. */
export const BASE: Record<string, Sense> = { [THING]: base("thing"), [PROPERTY]: base("property") };

/** What a word becomes when it is told to be this: a kind of thing, a property, or a value of a property. */
const kindFrom = (after: Sense): Kind => after.kind === "property" ? (after.base ? "property" : "value") : after.kind;

/** The dictionary's thing meanings of a word that could be the one: the most used, and any used at least half as much. */
const thingMeanings = (dictionary: Dictionary, word: string): Offer[] => {
  const things = dictionary(key(word))?.senses.filter((s) => s.tag === "thing") ?? [];
  return things.filter((s) => s.uses * 2 >= things[0]!.uses).map((s) => ({ gloss: s.gloss, chain: s.chain ?? [], stepGloss: s.stepGloss }));
};
/** A new word whose most used meaning is a thing that reaches thing step by step is offered as a thing, not read as a property. */
const newThing = (dictionary: Dictionary, word: string): Offer[] => {
  const top = dictionary(key(word))?.senses.find((s) => s.tag !== "action");
  return top?.tag === "thing" && top.chain ? thingMeanings(dictionary, word).filter((o) => dictionary(key(word))!.senses.find((s) => s.gloss === o.gloss)?.chain) : [];
};

/** The shapes of the words that have code: what each needs before and after it, and what it does. */
export const shapesFor = (memory: Memory, dictionary: Dictionary): Record<string, Shape> => ({
  [IS]: {
    before: "word", after: "meaning",
    run: (before, after, { sentence }) => {
      if (key(before.letters) === WHAT) return Effect.succeed([WHAT, IS, after.letters]);
      const told = memory.get(key(before.letters))?.[0];
      if (told && key(say(told.told)) !== key(say(sentence))) return Effect.fail(new Clash({ told: told.told, now: sentence }));
      const sense = after.senses[0]!;
      if (!told) memory.set(key(before.letters), [{ meaning: Object.create(sense.meaning), kind: kindFrom(sense), told: sentence }]);
      return Effect.succeed(sentence);
    },
  },
  [HAS]: {
    before: "meaning", after: "word",
    run: (before, after, { article, sentence }) => {
      const thing = before.senses[0]!.meaning, word = after.letters;
      const fits = after.senses.find((s) => s.kind !== "value");
      if (after.senses.length > 0 && !fits) {
        return Effect.fail(new DoesNotFit({ word, owner: before.letters, offers: article ? thingMeanings(dictionary, word) : [], sentence }));
      }
      if (fits?.kind === "thing") { thing[word] = fits.meaning; return Effect.succeed(sentence); }
      const offers = after.senses.length === 0 && article ? newThing(dictionary, word) : [];
      if (offers.length > 0) return Effect.fail(new DoesNotFit({ word, owner: before.letters, offers, sentence }));
      const entry = after.senses.length === 0 && !article ? dictionary(key(word)) : undefined;
      if (entry?.base) return entry.takesObject ? Effect.fail(new Missing({ gap: { did: entry.base, doer: before.letters } })) : Effect.succeed(sentence);
      if (!(word in thing)) thing[word] = undefined;
      return thing[word] === undefined ? Effect.fail(new Missing({ gap: { property: word, of: before.letters } })) : Effect.succeed(sentence);
    },
  },
});
