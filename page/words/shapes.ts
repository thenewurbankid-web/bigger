// The shapes of the words that have code. The words themselves come from words.json (the word file),
// so this file holds no word: it reads them from w. Every other word gets its meaning from a taught sentence.
import { Effect } from "effect";
import { Clash, DoesNotFit, Missing, type Dictionary, type Kind, type Memory, type Offer, type Sense, type Shape, key, say } from "./kinds";

/** The words the shapes are built from and ask with, as words.json gives them. */
export type Words = {
  thing: string; property: string; what: string; a: string; an: string; anBefore: string; is: string; has: string; meaning: string;
  or: string; the: string; of: string; did: string; that: string; can: string; mean: string; which: string; and: string;
  dictionarySays: string[]; whichStepIsWrong: string[]; ends: string;
};

const baseSense = (kind: Kind): Sense => ({ meaning: {}, kind, told: [], base: true });
/** The meanings of the two base words. Every taught meaning comes from one of them. */
export const baseFor = (w: Words): Record<string, Sense> => ({ [w.thing]: baseSense("thing"), [w.property]: baseSense("property") });

/** What a word becomes when it is told to be this: a kind of thing, a property, or a value of a property. */
const kindFrom = (after: Sense): Kind => after.kind === "property" ? (after.base ? "property" : "value") : after.kind;

/** The dictionary's thing meanings of a word that could be the one: the most used, and any used at least half as much. */
const thingMeanings = (dictionary: Dictionary, word: string): Offer[] => {
  const things = dictionary(key(word))?.senses.filter((s) => s.tag === "thing") ?? [];
  return things.filter((s) => s.uses * 2 >= things[0]!.uses).map((s) => ({ gloss: s.gloss, chain: s.chain ?? [], stepGloss: s.stepGloss }));
};
/** w.a new word whose most used meaning is a thing that reaches thing step by step is offered as a thing, not read as a property. */
const newThing = (dictionary: Dictionary, word: string): Offer[] => {
  const top = dictionary(key(word))?.senses.find((s) => s.tag !== "action");
  return top?.tag === "thing" && top.chain ? thingMeanings(dictionary, word).filter((o) => dictionary(key(word))!.senses.find((s) => s.gloss === o.gloss)?.chain) : [];
};

/** The shapes of the words that have code: what each needs before and after it, and what it does. */
export const shapesFor = (memory: Memory, dictionary: Dictionary, w: Words): Record<string, Shape> => ({
  [w.is]: {
    before: "word", after: "meaning",
    run: (before, after, { sentence }) => {
      if (key(before.letters) === w.what) return Effect.succeed([w.what, w.is, after.letters]);
      const told = memory.get(key(before.letters))?.[0];
      if (told && key(say(told.told)) !== key(say(sentence))) return Effect.fail(new Clash({ told: told.told, now: sentence }));
      const sense = after.senses[0]!;
      if (!told) memory.set(key(before.letters), [{ meaning: Object.create(sense.meaning), kind: kindFrom(sense), told: sentence }]);
      return Effect.succeed(sentence);
    },
  },
  [w.has]: {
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
