/**
 * Positions as a concept. The engine knows only an item's index in a
 * list; first, last, before and after are taught words linked to these atoms ("First means nothing comes before it."),
 * and word-order rules are taught lines that use them ("In a question, what comes first."). Works on any list.
 */
import { linksFrom, type Model } from "./model";

/** The atoms: a list and an index. No word in them. */
export const nothingBefore = (_list: readonly unknown[], i: number) => i === 0;
export const nothingAfter = (list: readonly unknown[], i: number) => i === list.length - 1;
export const comesBefore = (list: readonly unknown[], a: number, b: number) => a >= 0 && b >= 0 && a < b;
export const rightAfter = (_list: readonly unknown[], a: number, b: number) => a >= 0 && b === a + 1;

export type PositionAtom = "nothingBefore" | "nothingAfter";
/** The atom a taught position word links to ("first" -> nothingBefore), or undefined if not taught. */
export const positionAtom = (m: Model, word: string): PositionAtom | undefined => linksFrom(m, word.toLowerCase()).find((l) => l.rel === "position" && l.not !== true)?.to as PositionAtom | undefined;
/** Does a taught position word hold for item i of the list? null when the word is not taught. */
export function holds(m: Model, word: string, list: readonly unknown[], i: number): boolean | null {
  const a = positionAtom(m, word);
  return a === undefined ? null : a === "nothingBefore" ? nothingBefore(list, i) : nothingAfter(list, i);
}
/** The items of a list that a taught position word picks ("first" in a, b, c -> a). */
export const pick = <T>(m: Model, word: string, list: readonly T[]): T[] => list.filter((_, i) => holds(m, word, list, i) === true);
/** "In a question, what comes first.": the taught position of a word in a kind of line, or undefined. */
export const placeIn = (m: Model, word: string, kind: string): string | undefined => linksFrom(m, word).find((l) => l.rel === "comesIn" && l.to === kind && l.not !== true)?.prop;
/** "Is and are come after what.": is the word taught to come right after the other one? */
export const comesAfterWord = (m: Model, word: string, other: string) => linksFrom(m, word).some((l) => l.rel === "comesAfter" && l.to === other && l.not !== true);
