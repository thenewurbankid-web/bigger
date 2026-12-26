/** "Find the verbs in: The dog barks.": the finder (find.ts) run on what the model was taught. Stores nothing. */
import { findInLine, type FindContext, type FoundInLine } from "./find";
import { thingKey } from "./learnword";
import { linked, type Model } from "./model";
import { ASKING } from "../plain/words";
import { FIND_ASK, PEOPLE } from "./words";

export function findContext(m: Model, kind: string): FindContext {
  const endings = m.places.get(kind)?.endings ?? [];
  const isOne = (w: string) => m.objects.has(thingKey(kind, w));
  return {
    helping: m.signs.helpingWords,
    leaveOut: new Set([...m.signs.leaveOut, ...[...m.signs.start.keys()].filter((k) => !k.includes(" "))]),
    questionWords: m.signs.questionWords,
    be: ASKING.be, placeWords: ASKING.places,
    standsAlone: new Set([...m.usage.stands.keys(), ...m.naming, PEOPLE.i.toLowerCase(), PEOPLE.you]),
    isWord: (w) => m.objects.has(thingKey("word", w)),
    learned: (w, k) => { if (k !== kind) return null; if (isOne(w)) return w; for (const e of endings) if (w.endsWith(e) && w.length > e.length + 1 && isOne(w.slice(0, -e.length))) return w.slice(0, -e.length); return null; },
    isThingWord: (w) => w.length > 1 && (m.kinds.has(w) || linked(m, w, "plural") !== undefined || m.properties.has(w)),
  };
}

/** The kind and the line, when the text asks to find a kind in a line; else null. */
export function findAsked(m: Model, text: string): { kind: string; line: string } | null {
  for (const shape of [FIND_ASK.findIn, FIND_ASK.whichIn]) {
    const [before, after] = shape.split("{K}") as [string, string];
    const r = new RegExp(`^${before.replace(/ /g, "\\s+")}(.+?)${after.replace(/ /g, "\\s+")}[:,]?\\s+(.+)$`, "iu").exec(text.trim());
    if (r === null) continue;
    const said = r[1]!.toLowerCase(), kind = m.places.has(said) ? said : linked(m, said, "plural") ?? null;
    if (kind === null || !m.places.has(kind)) continue;
    return { kind, line: r[2]!.trim().replace(/^["“]|["”]\??$/g, "").replace(/["”]$/, "") };
  }
  return null;
}

export const findIn = (m: Model, kind: string, line: string): FoundInLine => findInLine(line, kind, m.places.get(kind)!, findContext(m, kind));
