/**
 * The things lesson. Readers for three line shapes, and describe / is-a answers built only from links:
 * the wording is made from the links each time, never stored. "No" comes only from a taught "not" link.
 */
import { can } from "./abilities";
import { ancestors, equalsFor, linked, linksFrom, makeKind, meansOne, opens, singular, store, valueOf, type Model, type Said, linksOfRel } from "./model";
import { GOES_WITH, HAS, PEOPLE, PLACES, ROOT, THING_SAY as S, THING_SHAPE as T } from "./words";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const list = (xs: readonly string[], and: string) => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`;
const learned = (s: string): Said => ({ learned: [`Learned: ${s}`], asks: null, says: [], couldNot: [], steps: 0 });
const isOpensKind = (m: Model, w: string | undefined) => w !== undefined && opens(m, w) === PLACES.kind;

/** "Every object is in space." / "A place is a part of space." / "Color, size and shape are properties." (null: not one) */
export function readThingsLine(m: Model, ws: readonly string[], raw: readonly string[], line: string, learnOne: (l: string) => Said): Said | null {
  const s = line.trim();
  // "A thing is anything you can talk about.": what the root kind is, kept as its sentence
  if (ws.length === 8 && meansOne(m, ws[0]!) && ws[1] === ROOT && isOpensKind(m, ws[2]) && ws.slice(3).join(" ") === T.anything) {
    store(m, { from: ROOT, rel: "isAnything", to: ws.slice(3).join(" "), sentence: s });
    return learned(s);
  }
  // "Every K is in X.": every thing of the kind is in X
  if (ws.length === 5 && ws[0] === T.every && isOpensKind(m, ws[2]) && ws[3] === T.in) {
    const k = singular(m, ws[1]!);
    if (!m.kinds.has(k)) return null;
    store(m, { from: k, rel: "in", to: ws[4]!, sentence: s });
    return learned(s);
  }
  // "A K is a part of X.": a new kind (a class, so things can be of it), linked as a part of X
  if (ws.length === 7 && meansOne(m, ws[0]!) && isOpensKind(m, ws[2]) && meansOne(m, ws[3]!) && ws[4] === T.part && ws[5] === T.of) {
    const k = ws[1]!, base = m.kinds.get(ROOT);
    if (!m.kinds.has(k) && base !== undefined) m.kinds.set(k, makeKind(k, base));
    store(m, { from: k, rel: "partOf", to: ws[6]!, sentence: s });
    return learned(s);
  }
  // "A, B and C are Ps.": each name is one P, learned as its own line ("Color is a property."), kept with this sentence
  const at = ws.findIndex((w, i) => i > 0 && isOpensKind(m, w));
  if (at > 2 && ws.length === at + 2 && ws[at - 2] === T.and) {
    const kind = singular(m, ws[at + 1]!);
    if (kind === ws[at + 1] || !m.kinds.has(kind)) return null;
    const names = raw.slice(0, at).map((w) => w.replace(/,$/, "")).filter((w) => w.toLowerCase() !== T.and);
    const said = names.map((n) => learnOne(`${cap(n)} ${raw[at]!.toLowerCase() === "are" ? "is" : raw[at]!.toLowerCase()} ${an(kind)} ${kind}.`));
    const bad = said.find((r) => r.learned.length === 0);
    return bad ?? learned(s);
  }
  return null;
}

/** The kinds above x, in order, with the sentence that links each step. */
const chainOf = (m: Model, x: string) => [x, ...ancestors(m, x)];
const kindsOf = (m: Model, x: string) => chainOf(m, x);
/** "A cup is an object, and an object is a thing": the reason, from x up to k. */
function reason(m: Model, x: string, k: string): string {
  const c = chainOf(m, x), end = c.indexOf(k), steps: string[] = [];
  for (let i = 0; i < end; i++) steps.push(i === 0 ? S.isA.replace("{A}", cap(an(c[i]!))).replace("{x}", c[i]!).replace("{a}", an(c[i + 1]!)).replace("{k}", c[i + 1]!) : S.andIs.replace("{a}", an(c[i]!)).replace("{x}", c[i]!).replace("{b}", an(c[i + 1]!)).replace("{k}", c[i + 1]!));
  return steps.join(", and ");
}

/** "What is a cup?": what it is, where it is, what it has and can have, all from the links of it and its kinds. */
export function describe(m: Model, x: string, many: string | null = null): string {
  if (!can(m, "describe")) return S.cantDescribe;
  const ks = kindsOf(m, x), up = ks[1];
  // the root: "A thing is anything you can talk about." says what it is, then what it has and can have
  const root = up === undefined ? linksFrom(m, x).find((l) => l.rel === "isAnything" && l.not !== true) : undefined;
  if (root !== undefined) return [root.sentence, ...describeRest(m, ks, many)].join(" ");
  if (up === undefined || !m.kinds.has(x)) return S.dontKnowThing.replace("{a}", an(x)).replace("{x}", x);
  // many: said about more than one ("What are cups?"), with the taught plural of each kind, else "each"
  const pl = (k: string) => linksOfRel(m, "plural").find((l) => l.rel === "plural" && l.to === k && l.not !== true)?.from;
  const P = many === null ? null : { ...S, isIn: S.areIn, partOf: S.arePartOf, has: S.haveMany, canHave: S.canHaveMany, can: S.canMany };
  const out = [many === null ? `${reason(m, x, up)}.` : pl(up) !== undefined ? S.areKinds.replace("{X}", cap(many)).replace("{k}", pl(up)!) : S.areEach.replace("{X}", cap(many)).replace("{a}", an(up)).replace("{k}", up)];
  void P;
  return [...out, ...describeRest(m, ks, many)].join(" ");
}
/** What the kinds of a thing say about it: where it is, what it has and can have, what it can do. */
function describeRest(m: Model, ks: readonly string[], many: string | null): string[] {
  const out: string[] = [];
  const T = many === null ? S : { ...S, isIn: S.areIn, partOf: S.arePartOf, has: S.haveMany, canHave: S.canHaveMany, can: S.canMany };
  const from = ks.flatMap((k) => linksFrom(m, k)).filter((l) => l.not !== true);
  const ins = [...new Set(from.filter((l) => l.rel === "in").map((l) => l.to))];
  if (ins.length > 0) out.push(T.isIn.replace("{p}", list(ins, "and")));
  const partOf = [...new Set(from.filter((l) => l.rel === "partOf").map((l) => l.to))];
  if (partOf.length > 0) out.push(T.partOf.replace("{p}", list(partOf, "and")));
  const has = [...new Set(from.filter((l) => l.rel === "has" && !l.many && !l.optional).map((l) => l.to))];
  // a kind that has properties (many) can have each property taught ("Color is a property."); a "can have" link names one
  const anyProp = from.some((l) => l.rel === "has" && l.many && l.to === PLACES.property);
  const taught = anyProp ? linksOfRel(m, "extends").filter((l) => l.rel === "extends" && l.to === PLACES.property && l.not !== true).map((l) => l.from) : [];
  const canHave = [...new Set([...from.filter((l) => l.rel === "has" && l.optional && !l.many).map((l) => l.to), ...taught])].filter((p) => !has.includes(p));
  const can = [...new Set(from.filter((l) => l.rel === "can" && !l.many && !l.optional && l.to !== PLACES.action).map((l) => l.to))];
  const parts = [has.length > 0 ? T.has.replace("{l}", list(has.map((h) => `${an(h)} ${h}`), "and")) : "", canHave.length > 0 ? T.canHave.replace("{l}", list(canHave.map((h) => `${an(h)} ${h}`), "and")) : "", can.length > 0 ? T.can.replace("{l}", list(can, "and")) : ""].filter(Boolean);
  if (parts.length > 0) out.push(`${cap(parts.join(", and "))}.`);
  return out;
}

/** Is-it-true lookups: "is a X a K" (the chain), "does a X have Y" (the has lines), "is your P V" (a value with is as equals).
 * lw[0] is the asking word as said; each shape answers only when it fits: it opens a kind ("Is opens a kind."), or the
 * property word goes with it ("Have goes with does."). null: not a shape it can check. */
export function truthOf(m: Model, lw: readonly string[]): { truth: boolean | null; why: string; know: string | null } | null {
  if (lw.length === 5 && opens(m, lw[0]!) === PLACES.kind && meansOne(m, lw[1]!) && meansOne(m, lw[3]!)) {
    const x = lw[2]!, k = lw[4]!, ks = kindsOf(m, x);
    if (!m.kinds.has(x)) return { truth: null, why: "", know: null };
    if (ks.includes(k) && k !== x) return { truth: true, why: reason(m, x, k), know: null };
    const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
    if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return { truth: false, why: `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`, know: null }; }
    return { truth: null, why: "", know: knowAbove(m, x, ks) };
  }
  // does a bus have wheels: the word after the thing opens a property (have is used like has) and goes with the asking word; yes from a has line of it or its kinds
  if ((lw.length === 5 || (lw.length === 6 && meansOne(m, lw[4]!))) && meansOne(m, lw[1]!) && opens(m, lw[3]!) === PLACES.property && linked(m, lw[3]!, GOES_WITH) === lw[0]) {
    const x = lw[2]!, y = singular(m, lw[lw.length - 1]!), ks = kindsOf(m, x);
    if (!m.kinds.has(x)) return { truth: null, why: "", know: null };
    // the has line as taught, after the kinds that lead to it: "A cup is an object, and an object has a place"
    const said = (at: string, sentence: string) => { const t = sentence.replace(/\.$/, ""); return at === x ? t : S.andHas.replace("{r}", reason(m, x, at)).replace("{s}", t.charAt(0).toLowerCase() + t.slice(1)); };
    const found = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === HAS && l.to === y) })).find((f) => f.l !== undefined);
    if (found !== undefined) return { truth: found.l!.not !== true, why: said(found.at, found.l!.sentence), know: null };
    return { truth: null, why: "", know: knowAbove(m, x, ks) };
  }
  // "Is your name Bigger?" / "Is Bigger your name?": only with is as equals for a property (the frozen line)
  const at = lw[1] === PEOPLE.your ? 1 : lw[2] === PEOPLE.your ? 2 : -1;
  if (lw.length === 4 && at > 0 && equalsFor(m, lw[0]!)) {
    const prop = lw[at + 1]!, x = at === 1 ? lw[3]! : lw[1]!, known = valueOf(m, PEOPLE.you, prop);
    if (known === null) return { truth: null, why: "", know: null };
    return { truth: known.value.toLowerCase() === x, why: `My ${prop} is ${known.value}`, know: null };
  }
  return null;
}

/** What it knows above x, for the second part of "I don't know": "I know that a cup is an object, and an object is a thing." */
const knowAbove = (m: Model, x: string, ks: readonly string[]) => ks.length > 1 ? S.knowThat.replace("{r}", reason(m, x, ks[ks.length - 1]!).replace(/^A/, "a")) : null;

/** "Is a cup an object?": yes with the chain; no only from a taught not link on the way up; else I don't know. */
export function isAsked(m: Model, x: string, k: string): string {
  const ks = kindsOf(m, x);
  if (ks.includes(k) && k !== x) return S.yes.replace("{r}", reason(m, x, k));
  const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
  if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return S.no.replace("{r}", `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`); }
  const top = ks[ks.length - 1]!;
  return S.dontKnowIf.replace("{a}", an(x)).replace("{x}", x).replace("{b}", an(k)).replace("{k}", k).replace("{r}", ks.length > 1 ? reason(m, x, top).replace(/^A/, "a") : `${an(x)} ${x} is a word`);
}
