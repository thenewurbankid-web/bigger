/**
 * "Water can be a noun.": what a word MAY be, kept as one vote (word -canBe-> kind), never as "is". The sentence a word
 * sits in decides what it is. Read only by links: the second word opens an action ("Can opens an action."), the third is
 * used like a word that opens a kind ("Be is used like is."), the fourth means one, the fifth is a taught kind.
 * Learning it asks nothing.
 */
import { linked, store, words, type Model, type Said } from "../model";
import { PLACES, SAY, SHAPES } from "../words";

const canon = (m: Model, w: string) => linked(m, w, "like") ?? w;
const opens = (m: Model, w: string) => linked(m, canon(m, w), "opens");
const said = (learned: string[], couldNot: string[] = []): Said => ({ learned, asks: null, says: [], couldNot, steps: 0 });

export function readCanBeLine(m: Model, line: string): Said | null {
  const ws = words(line).map((w) => w.toLowerCase());
  if (ws.length !== 5) return null;
  const [word, can, be, one, kind] = ws as [string, string, string, string, string];
  if (opens(m, can) !== PLACES.action || opens(m, be) !== PLACES.kind || linked(m, one, "means") !== SHAPES.one) return null;
  if (!m.kinds.has(kind)) return said([], [SAY.dontKnow.replace("{w}", kind)]);
  store(m, { from: word, rel: "canBe", to: kind, sentence: line.trim() });
  return said([SAY.learned.replace("{s}", line.trim())]);
}

/** The kinds a word may be, with the lines that said so. */
export const canBeOf = (m: Model, word: string) => m.links.filter((l) => l.from === word.toLowerCase() && l.rel === "canBe" && l.not !== true);
