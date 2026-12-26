/**
 * A quoted phrase as one thing of a kind made of words, maybe with one property value:
 *   "an another" is a mistake.
 *   "an another" is a mistake with the fix "another".
 * Read by links only: "is" opens a kind, "a"/"an"/"the" mean one, the kind is a list of words ("A mistake is a list of
 * words."), "with" is used like has, the property was put on the kind ("A mistake has a fix."). Learning asks nothing.
 */
import { thingKey } from "../learnword";
import { isProperty, linked, makeKind, store, Thing, type Model, type Said } from "../model";
import { PLACES, SAY, SHAPES, WORD_KIND } from "../words";

const canon = (m: Model, w: string) => linked(m, w, "like") ?? w;
const opens = (m: Model, w: string) => linked(m, canon(m, w), "opens");
const one = (m: Model, w: string | undefined) => w !== undefined && linked(m, w.toLowerCase(), "means") === SHAPES.one;
const said = (learned: string[], couldNot: string[] = []): Said => ({ learned, asks: null, says: [], couldNot, steps: 0 });

/** The line as quoted phrases and plain words, in order; null if a quote is left open. */
function partsOf(line: string): { q: string | null; w: string | null }[] | null {
  const t = line.trim().replace(/[.!]$/, "");
  const out: { q: string | null; w: string | null }[] = [];
  const re = /"([^"]+)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) out.push(m[1] !== undefined ? { q: m[1], w: null } : { q: null, w: m[2]!.toLowerCase() });
  return (t.match(/"/g) ?? []).length % 2 === 0 ? out : null;
}

export function readQuotedLine(m: Model, line: string): Said | null {
  const ps = partsOf(line);
  if (ps === null || ps.length < 4 || ps[0]!.q === null) return null;
  const phrase = ps[0]!.q!.toLowerCase();
  const [is, a, k] = [ps[1]!.w, ps[2]!.w, ps[3]!.w];
  if (is === null || opens(m, is) !== PLACES.kind || !one(m, a ?? undefined) || k === null) return null;
  const kind = k;
  if (linked(m, kind, "madeOf") !== WORD_KIND) return said([], [SAY.dontKnow.replace("{w}", kind)]);
  // the rest: nothing, or "with the <property> "<value>""
  const rest = ps.slice(4);
  let value: { prop: string; to: string } | null = null;
  if (rest.length > 0) {
    const [w, the, prop, v] = rest;
    const ok = rest.length === 4 && w?.w != null && canon(m, w.w) === "has" && one(m, the?.w ?? undefined) && prop?.w != null && isProperty(m, prop.w) && v?.q != null;
    if (!ok) return said([], [SAY.dontKnow.replace("{w}", rest.map((x) => x.w ?? `"${x.q}"`).join(" "))]);
    value = { prop: prop!.w!, to: v!.q!.toLowerCase() };
  }
  // every letter of the phrase must be a thing Bigger has (never drop a part)
  const bad = [...phrase].find((c) => c !== " " && !m.objects.has(c));
  if (bad !== undefined) return said([], [SAY.dontKnow.replace("{w}", bad)]);
  const key = thingKey(kind, phrase);
  if (!m.kinds.has(kind)) m.kinds.set(kind, makeKind(kind, Thing));
  if (!m.objects.has(key)) { m.objects.set(key, new (m.kinds.get(kind)!)({ name: phrase })); const at = m.ofKind.get(kind); if (at === undefined) m.ofKind.set(kind, [phrase]); else at.push(phrase); }
  const s = line.trim();
  store(m, { from: phrase, rel: "isA", to: kind, sentence: s });
  if (value !== null) store(m, { from: phrase, rel: "value", prop: value.prop, to: value.to, sentence: s });
  return said([SAY.learned.replace("{s}", s)]);
}
