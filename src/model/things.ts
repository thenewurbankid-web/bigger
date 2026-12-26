/**
 * The things lesson. Readers for three line shapes, and describe / is-a answers built only from links:
 * the wording is made from the links each time, never stored. "No" comes only from a taught "not" link.
 */
import { can } from "./abilities";
import { ancestors, asWritten, equalsFor, knowsMeaning, linksFrom, makeKind, meansOne, missingThing, opens, singular, store, trialOf, unknownWord, valueOf, words, type Model, type Said, linksOfRel } from "./model";
import { questionOf, type StepError } from "./errors";
import { joins, kept } from "./join";
import { step } from "./steps";
import { JOIN as J, NAME_LINE as N, PEOPLE, PLACES, ROOT, SAY, SAY_STEP, SHAPE_SAY, SLOT_OF, STEP_FN, THING_SAY as S, THING_SHAPE as T } from "./words";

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
  // "A name starts with a capital letter.": a word with no meaning is a name only when it starts with a capital letter
  if (ws.join(" ") === N.line) { store(m, { from: N.from, rel: N.rel, to: N.to, sentence: s }); return learned(s); }
  return null;
}

/** "GZA and RZA are rappers." / "Color, size and shape are properties.": names joined by a word that joins things, then
 * one kind for all of them. Each name is read as its own line ("GZA is a rapper.") on a trial copy first, and all are
 * kept or none. Not kept (a question): a part is missing, the kind is not a taught kind ("blorps"), or a part is a word
 * with no meaning that is not a name ("A name starts with a capital letter."). A part that is only a name is never
 * asked about. null: not this shape (each part one word). */
export function readNamesJoined(m: Model, line: string, read: (t: Model, l: string) => Said): Said | null {
  const raw = words(line), ws = raw.map((w) => w.toLowerCase()), s = line.trim();
  const at = ws.findIndex((w, i) => i > 0 && isOpensKind(m, w));
  if (at < 1 || ws.length !== at + 2) return null;
  const isJoin = (w: string) => w.toLowerCase() === T.and || joins(m, w, J.things);
  // each part with the word it starts at; a joining word right after a comma ("A, B, and C") starts no new part
  const parts: string[][] = [[]], starts = [0];
  let j: string | null = null, comma = false;
  raw.slice(0, at).forEach((w, i) => {
    const bare = w.replace(/,$/, "");
    if (isJoin(bare)) { j ??= bare; if (!comma) { parts.push([]); starts.push(i + 1); } else starts[starts.length - 1] = i + 1; comma = false; return; }
    parts[parts.length - 1]!.push(bare); comma = bare !== w;
    if (comma) { parts.push([]); starts.push(i + 1); }
  });
  if (j === null || parts.some((p) => p.length > 1)) return null;
  const ask = (e: StepError, fallback: string): Said => { step(SAY_STEP.failed.replace("{e}", e._tag), STEP_FN.failed); return { learned: [], asks: questionOf(m, e, fallback), says: [], couldNot: [], steps: 0, error: e }; };
  const unknown = (w: string) => ask(unknownWord(m, w), SAY.dontKnow.replace("{w}", w));
  // "GZA and are rappers.": a part is missing, so it asks for it where it is missing
  const gap = parts.findIndex((p) => p.length === 0);
  if (gap >= 0) {
    const cut = raw.slice(0, starts[gap]).join(" ");
    return ask(gap === 0 ? missingThing(s, false) : missingThing(cut, true), SHAPE_SAY.order.replace("{l}", s));
  }
  const kw = ws[at + 1]!, kind = singular(m, kw);
  if (kind === kw && m.kinds.has(kind)) return null; // "GZA and RZA are rapper.": not one kind for more than one
  if (!m.kinds.has(kind)) return unknown(raw[at + 1]!);
  const names = parts.map((p) => p[0]!);
  const capital = linksFrom(m, N.from).some((l) => l.rel === N.rel && l.to === N.to && l.not !== true);
  const notName = capital ? names.find((w) => !knowsMeaning(m, w.toLowerCase()) && !/^\p{Lu}/u.test(w)) : undefined;
  if (notName !== undefined) return unknown(notName);
  const is = ws[at] === T.are ? T.is : ws[at]!;
  const lines = names.map((n) => T.oneLine.replace("{X}", cap(n)).replace("{v}", is).replace("{a}", an(kind)).replace("{k}", kind));
  step(SAY_STEP.joinedThings.replace("{j}", j).replace("{k}", kind).replace("{l}", lines.map((l) => SAY_STEP.quoted.replace("{w}", l)).join(", ")), STEP_FN.names);
  const trial = trialOf(m);
  for (const l of lines) {
    const r = read(trial, l);
    if (!kept(r)) { step(SAY_STEP.joinedNot.replace("{h}", l), STEP_FN.names); return { ...r, learned: [] }; }
  }
  step(SAY_STEP.joinedOk, STEP_FN.names);
  for (const l of lines) read(m, l);
  return learned(s);
}

/** The kinds above x, in order, with the sentence that links each step. */
const chainOf = (m: Model, x: string) => [x, ...ancestors(m, x)];
const kindsOf = (m: Model, x: string) => chainOf(m, x);
/** The kinds from x up to k by any kind above ("A cup is a red thing." beside "A cup is an object."); null: k is not above x. */
export function pathTo(m: Model, x: string, k: string, seen: readonly string[] = []): string[] | null {
  if (x === k) return [x];
  if (seen.includes(x)) return null;
  for (const l of linksFrom(m, x)) if (l.rel === SLOT_OF.kind && l.not !== true) { const up = pathTo(m, l.to, k, [...seen, x]); if (up !== null) return [x, ...up]; }
  return null;
}
/** "A cup is an object, and an object is a thing": the reason, from x up to k. */
function reason(m: Model, x: string, k: string): string {
  const c = pathTo(m, x, k) ?? chainOf(m, x), end = c.indexOf(k), steps: string[] = [];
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

/** Is-it-true lookups: "is a X a K" (the chain), "is your P V" (a value with is as equals). null: not a shape it can check. */
export function truthOf(m: Model, lw: readonly string[]): { truth: boolean | null; why: string; know: string | null } | null {
  // "is a X a K", where X and K may each be a phrase kind ("Is a tiger a living thing?"): the second "one" word splits them
  const j = lw.findIndex((w, i) => i > 2 && meansOne(m, w));
  const x = lw.slice(2, j).join(" "), k = lw.slice(j + 1).join(" ");
  // longer than "is a X a K" only when both sides are kinds, so other lines ("Is the cup in the kitchen") go to their lookups
  if (lw.length >= 5 && meansOne(m, lw[1]!) && j > 2 && j < lw.length - 1 && (lw.length === 5 || (m.kinds.has(x) && m.kinds.has(k)))) {
    const ks = kindsOf(m, x);
    if (!m.kinds.has(x)) return { truth: null, why: "", know: null };
    if (k !== x && pathTo(m, x, k) !== null) return { truth: true, why: reason(m, x, k), know: null };
    const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
    if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return { truth: false, why: `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`, know: null }; }
    const top = ks[ks.length - 1]!;
    return { truth: null, why: "", know: ks.length > 1 ? `I know that ${reason(m, x, top).replace(/^A/, "a")}.` : null };
  }
  // "Is Ben a person?": one thing told by name ("Ben is a person."), up the kinds it was told; a name not told: null
  if (lw.length === 4 && meansOne(m, lw[2]!) && m.objects.has(lw[1]!) && !m.kinds.has(lw[1]!)) {
    const x = lw[1]!, k = lw[3]!, up = ancestors(m, x), X = asWritten(m, x);
    if (up.length === 0) return null;
    const why = (end: number) => [S.namedIs.replace("{X}", X).replace("{a}", an(up[0]!)).replace("{k}", up[0]!), ...up.slice(0, end).map((u, i) => S.andIs.replace("{a}", an(u)).replace("{x}", u).replace("{b}", an(up[i + 1]!)).replace("{k}", up[i + 1]!))].join(S.andSo);
    const at = up.indexOf(k);
    return at >= 0 ? { truth: true, why: why(at), know: null } : { truth: null, why: "", know: S.knowThat.replace("{r}", why(up.length - 1)) };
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

/** "Is a cup an object?": yes with the chain; no only from a taught not link on the way up; else I don't know. */
export function isAsked(m: Model, x: string, k: string): string {
  const ks = kindsOf(m, x);
  if (k !== x && pathTo(m, x, k) !== null) return S.yes.replace("{r}", reason(m, x, k));
  const not = ks.map((at) => ({ at, l: linksFrom(m, at).find((l) => l.rel === "extends" && l.not === true && l.to === k) })).find((n) => n.l !== undefined);
  if (not !== undefined) { const r = not.at === x ? "" : `${reason(m, x, not.at)}, and `; return S.no.replace("{r}", `${r}${r === "" ? cap(an(not.at)) : an(not.at)} ${not.at} is not ${an(k)} ${k}`); }
  const top = ks[ks.length - 1]!;
  return S.dontKnowIf.replace("{a}", an(x)).replace("{x}", x).replace("{b}", an(k)).replace("{k}", k).replace("{r}", ks.length > 1 ? reason(m, x, top).replace(/^A/, "a") : `${an(x)} ${x} is a word`);
}
