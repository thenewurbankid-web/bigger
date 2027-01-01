// The word file for the word-shapes page: the few words that have code, and the words the walk looks for.
// Every other word gets its meaning from a taught sentence.
import { Effect } from "effect";
import { Clash, Missing, type Memory, type Shape, key, say } from "./kinds";

/** The word that starts every meaning. It has code, not a definition. */
export const THING = "thing";
/** The word that asks. */
export const WHAT = "what";
/** The word that waits for the next word and passes it on. */
export const A = "a";
/** Joins two sentences that disagree into one question. */
export const OR = "or";
/** The words of the question about a property. */
export const THE = "the";
export const OF = "of";
/** Each word's own property for what it stands for. */
export const MEANING = "meaning";
/** The word that tells what a word is; asking uses it too. */
export const IS = "is";

/** The shapes of the words that have code: what each needs before and after it, and what it does. */
export const shapesFor = (memory: Memory): Record<string, Shape> => ({
  [IS]: {
    before: "word", after: "meaning",
    run: (before, after, sentence) => {
      if (key(before.letters) === WHAT) return Effect.succeed([WHAT, IS, after.letters]);
      const old = memory.get(key(before.letters));
      if (old && key(say(old.told)) !== key(say(sentence))) return Effect.fail(new Clash({ told: old.told, now: sentence }));
      if (!old) memory.set(key(before.letters), { meaning: Object.create(after.meaning!), told: sentence });
      return Effect.succeed(sentence);
    },
  },
  has: {
    before: "meaning", after: "word",
    run: (before, after, sentence) => {
      const thing = before.meaning!, property = after.letters;
      if (!(property in thing)) thing[property] = undefined;
      return thing[property] === undefined ? Effect.fail(new Missing({ gap: { property, of: before.letters } })) : Effect.succeed(sentence);
    },
  },
});
