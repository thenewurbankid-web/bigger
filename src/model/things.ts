/**
 * The things lesson. Readers for three line shapes, and describe / is-a answers built only from links:
 * the wording is made from the links each time, never stored. "No" comes only from a taught "not" link.
 */
import { can } from "./abilities";
import { ancestors, equalsFor, isWord, isWordKind, isWordLink, linksFrom, makeKind, meansOne, ofPlaceOf, ofRel, opens, singular, store, valueOf, type Model, type Said, linksOfRel } from "./model";
import { saysNotTrue } from "./questions";
import { GIVES, MEANING, PEOPLE, PLACES, ROOT, SLOT_OF, THING_SAY as S, THING_SHAPE as T } from "./words";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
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
  // "Zog is not a noun.": a word said not to be a kind of word it is by the lines it was told; they disagree, so nothing is stored
  if (ws.length === 5 && isOpensKind(m, ws[1]) && saysNotTrue(m, ws[2]!) && meansOne(m, ws[3]!)) { const d = disagrees(m, ws[0]!, ws[4]!, s); if (d !== null) return d; }
  // "A name is a name of a thing.": each thing of the kind is one of something; kept as a place on the kind (name -nameOf-> thing)
  if (ws.length === 8 && meansOne(m, ws[0]!) && isOpensKind(m, ws[2]) && meansOne(m, ws[3]!) && ws[4] === ws[1] && ws[5] === T.of && meansOne(m, ws[6]!)) {
    const k = ws[1]!, of = ws[7]!, base = m.kinds.get(ROOT);
    if (!m.kinds.has(of) || base === undefined || (!m.kinds.has(k) && !isWord(m, k))) return null;
    // not a kind yet ("Every name is called a noun." comes later): kept as a kind whose meaning is not known yet, the same way a
    // kind line keeps one; the later line fills it. So the line is read in either order
    if (!m.kinds.has(k)) { m.kinds.set(k, makeKind(k, base)); store(m, { from: k, rel: MEANING.rel, to: MEANING.notKnown, sentence: s }); }
    store(m, { from: k, rel: ofRel(k), to: of, sentence: s });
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
/** The kinds from x up to k by any kind above ("A cup is a red thing." beside "A cup is an object."); null: k is not above x. */
export function pathTo(m: Model, x: string, k: string, seen: readonly string[] = []): string[] | null {
  if (x === k) return [x];
  if (seen.includes(x)) return null;
  for (const l of linksFrom(m, x)) if (l.rel === SLOT_OF.kind && l.not !== true && !isWordLink(m, l)) { const up = pathTo(m, l.to, k, [...seen, x]); if (up !== null) return [x, ...up]; }
  return null;
}
/** "A cup is an object, and an object is a thing": the reason, from x up to k. */
function reason(m: Model, x: string, k: string): string {
  const c = pathTo(m, x, k) ?? chainOf(m, x), end = c.indexOf(k), steps: string[] = [];
  for (let i = 0; i < end; i++) steps.push(given(m, c[i]!, c[i + 1]!, i === 0) ?? (i === 0 ? S.isA.replace("{A}", cap(an(c[i]!))).replace("{x}", c[i]!).replace("{a}", an(c[i + 1]!)).replace("{k}", c[i + 1]!) : S.andIs.replace("{a}", an(c[i]!)).replace("{x}", c[i]!).replace("{b}", an(c[i + 1]!)).replace("{k}", c[i + 1]!)));
  return steps.join(", and ");
}

/** "A fruit is called food": a step up that a taught phrase gave ("Every fruit is called food."), said with the phrase. */
function given(m: Model, x: string, k: string, first: boolean): string | null {
  const l = linksFrom(m, x).find((g) => g.rel === GIVES.kept && g.not !== true && g.to.split(" ").pop() === k);
  return l === undefined ? null : S.given.replace("{A}", first ? cap(an(x)) : an(x)).replace("{k}", x).replace("{p}", l.prop!).replace("{v}", l.to).replace(/\.$/, "");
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

/** Is-it-true lookups: "is a X a K" (the chain), "is your P V" (a value with is as equals). null: not a shape it can check. */
export function truthOf(m: Model, lw: readonly string[]): { truth: boolean | null; why: string; know: string | null } | null {
  // "is a X a K", where X and K may each be a phrase kind ("Is a tiger a living thing?"): the second "one" word splits them
  const j = lw.findIndex((w, i) => i > 2 && meansOne(m, w));
  // "Is a pear food?": a kind said with no "one" word before it, when both are kinds
  const plain = j < 0 && lw.length === 4 && meansOne(m, lw[1]!) && m.kinds.has(lw[2]!) && m.kinds.has(lw[3]!);
  const x = plain ? lw[2]! : lw.slice(2, j).join(" "), k = plain ? lw[3]! : lw.slice(j + 1).join(" ");
  // longer than "is a X a K" only when both sides are kinds, so other lines ("Is the cup in the kitchen") go to their lookups
  if (plain || (lw.length >= 5 && meansOne(m, lw[1]!) && j > 2 && j < lw.length - 1 && (lw.length === 5 || (m.kinds.has(x) && m.kinds.has(k))))) {
    const ks = kindsOf(m, x);
    if (!m.kinds.has(x)) return { truth: null, why: "", know: null };
    if (k !== x && pathTo(m, x, k) !== null) return { truth: true, why: reason(m, x, k), know: null };
    const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
    if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return { truth: false, why: `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`, know: null }; }
    const top = ks[ks.length - 1]!;
    return { truth: null, why: "", know: ks.length > 1 ? `I know that ${reason(m, x, top).replace(/^A/, "a")}.` : null };
  }
  // "Is street a noun?": a word told of a kind of word, not a thing ("a" before the kind only)
  if (lw.length === 4 && !meansOne(m, lw[1]!) && meansOne(m, lw[2]!)) { const w = wordTruth(m, lw[1]!, lw[3]!); if (w !== null) return w; }
  // "Is your name Bigger?" / "Is Bigger your name?": only with is as equals for a property (the frozen line)
  const at = lw[1] === PEOPLE.your ? 1 : lw[2] === PEOPLE.your ? 2 : -1;
  if (lw.length === 4 && at > 0 && equalsFor(m, lw[0]!)) {
    const prop = lw[at + 1]!, x = at === 1 ? lw[3]! : lw[1]!, known = valueOf(m, PEOPLE.you, prop);
    if (known === null) return { truth: null, why: "", know: null };
    return { truth: known.value.toLowerCase() === x, why: `My ${prop} is ${known.value}`, know: null };
  }
  return null;
}

/** "Is a cup an object?": yes with the chain; no only from a taught not link on the way up; else I don't know. */
export function isAsked(m: Model, x: string, k: string): string {
  const ks = kindsOf(m, x);
  if (k !== x && pathTo(m, x, k) !== null) return S.yes.replace("{r}", reason(m, x, k));
  const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
  if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return S.no.replace("{r}", `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`); }
  const top = ks[ks.length - 1]!;
  return S.dontKnowIf.replace("{a}", an(x)).replace("{x}", x).replace("{b}", an(k)).replace("{k}", k).replace("{r}", ks.length > 1 ? reason(m, x, top).replace(/^A/, "a") : `${an(x)} ${x} is a word`);
}

// ---- everything is a word: "Street is a name." links the word to its kind of word; "A street is a place." says what it is ----
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** The word's link to its kind of word (Street is a name.); undefined: none. */
const wordKindOf = (m: Model, x: string) => linksFrom(m, x).find((l) => isWordLink(m, l))?.to;
/** Its "of" place (A name is a name of a thing.), with the link that fills it; null: none, or filled already. */
function emptyOf(m: Model, x: string): { at: string; rel: string; of: string } | null {
  const kind = wordKindOf(m, x), p = kind === undefined ? null : ofPlaceOf(m, kind);
  return p === null || linksFrom(m, x).some((l) => l.rel === p.rel && l.not !== true) ? null : p;
}
/** The kind up is a kind of thing the place holds ("a place" for "a thing"): by its class, so a kind made under it counts. */
const holds = (m: Model, up: string, of: string) => { const U = m.kinds.get(up), O = m.kinds.get(of); return U !== undefined && O !== undefined && (U === O || U.prototype instanceof O); };
/** Street is a name.: the empty "of" place is filled when what the thing is is known (Cup is a name.: cup -nameOf-> object), else asked. */
export function ofAsked(m: Model, x: string): string | null {
  const p = emptyOf(m, x), up = ancestors(m, x)[0];
  if (p === null) return null;
  if (up !== undefined && holds(m, up, p.of)) { store(m, { from: x, rel: p.rel, to: up, sentence: linksFrom(m, x).find((l) => isWordLink(m, l))!.sentence }); return null; }
  return S.ofAsk.replace("{x}", x).replace("{a}", an(p.at)).replace("{k}", p.at);
}
/** A street is a place.: a word told before, whose "of" place waited, is filled now: street -nameOf-> place. */
export function ofFilled(m: Model, x: string, up: string, s: string): string[] {
  const p = emptyOf(m, x);
  if (p === null || !holds(m, up, p.of)) return [];
  store(m, { from: x, rel: p.rel, to: up, sentence: s });
  return [S.ofNow.replace("{x}", x).replace("{a}", an(p.at)).replace("{k}", p.at).replace("{b}", an(up)).replace("{t}", up)];
}
/** Zog is a name. Every name is a noun. Zog is not a noun.: the lines that say it is, and which one is right is asked (null: none say it is). */
function disagrees(m: Model, x: string, k: string, s: string): Said | null {
  const told = linksFrom(m, x).find((l) => isWordLink(m, l)), kind = told?.to;
  if (told === undefined || kind === undefined) return null;
  const path = pathTo(m, kind, k);
  if (path === null) return null;
  // the two lines that clash: the new one, and the line that reaches k (the word's own line when it is that kind);
  // the steps before that line are the because ("Zog is a name, and a name is called a noun.")
  const n = path.length, last = n === 1 ? told : linksFrom(m, path[n - 2]!).find((l) => l.rel === SLOT_OF.kind && l.to === k && l.not !== true)!;
  const old = S.quoted.replace("{s}", last.sentence);
  const first = S.wordIs.replace("{X}", cap(x)).replace("{a}", an(kind)).replace("{k}", kind), up = path[n - 2];
  const because = n === 1 ? "" : S.because.replace("{r}", up === undefined || up === kind ? first : first + ", " + T.and + " " + low(reason(m, kind, up)));
  return { learned: [], asks: S.disagree.replace("{n}", s).replace("{o}", old).replace("{b}", because), says: [], couldNot: [], steps: 0 };
}
/** Is street a noun? / Is street a name?: about the word (no "a"), so up its link to its kind of word; the reason starts at the word. */
export function wordTruth(m: Model, x: string, k: string): { truth: boolean | null; why: string; know: string | null } | null {
  const kind = wordKindOf(m, x);
  if (kind === undefined) return m.kinds.has(k) && isWordKind(m, k) ? { truth: null, why: "", know: null } : null;
  const first = S.wordIs.replace("{X}", cap(x)).replace("{a}", an(kind)).replace("{k}", kind);
  if (kind === k) return { truth: true, why: first, know: null };
  if (pathTo(m, kind, k) !== null) return { truth: true, why: first + ", " + T.and + " " + low(reason(m, kind, k)), know: null };
  return { truth: null, why: "", know: S.knowThat.replace("{r}", low(first)) };
}
