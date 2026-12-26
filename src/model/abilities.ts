/**
 * Bigger's own abilities: each is a taught line, "You can
 * describe.", tied here to the function that does it. An ability is on only when its line is taught; "What can you do?"
 * and the page list both come from the links, never from this table alone.
 */
import { linksFrom, type Model } from "./model";
import { PEOPLE } from "./words";

/** The ability word in the lesson line -> the function in code that does it (file and name, for the page and the trace). */
export const ABILITY_FUNCTIONS = {
  learn: "model.ts learn",
  describe: "things.ts describe",
  answer: "questions.ts answerQuestion",
  ask: "errors.ts questionOf",
  identify: "learnword.ts identify",
} as const;
export type Ability = keyof typeof ABILITY_FUNCTIONS;
/** Is the ability taught ("You can describe.")? */
export const can = (m: Model, a: Ability) => linksFrom(m, PEOPLE.you).some((l) => l.rel === "can" && l.to === a && l.not !== true);
/** The taught abilities, in the order taught, with the function behind each. */
export const abilities = (m: Model) => linksFrom(m, PEOPLE.you).filter((l) => l.rel === "can" && l.not !== true && l.to in ABILITY_FUNCTIONS).map((l) => ({ ability: l.to as Ability, fn: ABILITY_FUNCTIONS[l.to as Ability], sentence: l.sentence }));
