/**
 * "Check: She wants an another cookie.": look for taught phrases (things of a kind made of words) inside a line. For each
 * one found, a doubt in Bigger's own words: what it is not sure of, what it knows (the taught lines), and the question,
 * offering the phrase's property values. Switched on by "You can check." Stores nothing.
 */
import { linksFrom, type Model, type Said } from "../model";
import { WORD_KIND } from "../words";

export const CHECK_SAY = {
  doubt: "I'm not sure about \"{t}\". I know: {known}. Did you mean {fixes}?",
  doubtNoFix: "I'm not sure about \"{t}\". I know: {known}.",
  nothing: "I found nothing I was taught in this line.",
} as const;

const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
const inLine = (line: string, phrase: string) => {
  const esc = phrase.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}'])${esc}(?![\\p{L}\\p{N}])`, "u").test(line);
};

/** A line the person sends that holds a taught phrase (outside quotes): the doubt comes before anything else runs, since
 * Bigger needs the answer to go on. Quoted text is what a lesson is about, not a use of it. Null when there is none. */
export function doubtBeforeRun(m: Model, text: string): Said | null {
  const r = checkLine(m, text.replace(/"[^"]*"/g, " "));
  return r.asks === null ? null : r;
}

export function checkLine(m: Model, text: string): Said {
  const line = norm(text);
  const kinds = [...m.kinds.keys()].filter((k) => linksFrom(m, k).some((l) => l.rel === "madeOf" && l.to === WORD_KIND));
  const found = kinds.flatMap((k) => (m.ofKind.get(k) ?? []).filter((t) => inLine(line, t)).map((t) => ({ k, t })));
  // a longer phrase found covers a shorter one inside it
  const kept = found.filter((f) => !found.some((g) => g !== f && g.t.length > f.t.length && g.t.includes(f.t)));
  if (kept.length === 0) return { learned: [], asks: null, says: [CHECK_SAY.nothing], couldNot: [], steps: 0 };
  const doubts = kept.map(({ t }) => {
    const ls = linksFrom(m, t);
    const known = [...new Set(ls.map((l) => l.sentence.replace(/[.]$/, "")))].join("; ");
    const fixes = ls.filter((l) => l.rel === "value" && l.not !== true).map((l) => `"${l.to}"`);
    return fixes.length > 0 ? CHECK_SAY.doubt.replace("{t}", t).replace("{known}", known).replace("{fixes}", fixes.join(" or ")) : CHECK_SAY.doubtNoFix.replace("{t}", t).replace("{known}", known);
  });
  return { learned: [], asks: doubts.join(" "), says: [], couldNot: [], steps: 0 };
}
