/**
 * A question inside a sentence.
 * "What is first is always better.": the inner question ("what is first") is resolved by whatever answers it each time,
 * so the line is kept as one rule, condition -> result (x is first -> x is better), with the typed sentence as its source.
 * The same form is meant for if/when lines later. Facts like "The cup is first." are states the rule looks up.
 */
import { linksFrom, meansOne, opens, store, words, type Model, type Said, linksOfRel } from "./model";
import { findPart, readThingPart } from "./questions";
import { positionAtom } from "./positions";
import { CHAT_SAY as C, RULE_SAY as R } from "./words";
import { pick } from "./positions";

const THEN = "then", STATE = "state";
const gate = (m: Model) => ["nested", "resolved"].every((f) => linksFrom(m, f).some((l) => l.rel === "when")) && linksFrom(m, "rest").some((l) => l.rel === "says");
const learned = (s: string): Said => ({ learned: [`Learned: ${s}`], asks: null, says: [], couldNot: [], steps: 0 });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "What is first is always better.": a rule, kept with its sentence (null: not this kind of line). */
export function readNestedRule(m: Model, line: string): Said | null {
  if (!gate(m)) return null;
  const raw = words(line), lw = raw.map((w) => w.toLowerCase()), part = findPart(m, lw);
  if (part === undefined || part.at !== 0 || part.asks !== "thing") return null;
  let at = part.toks.length;
  if (lw[at] !== undefined && opens(m, lw[at]!) !== undefined) at++; // the number word ("is")
  const inner = readThingPart(m, raw.slice(at));
  if (inner === null || inner.ref.k !== "named" || inner.rest.length < 2) return null;
  // the rest: an opening word, taught "always"-words, then the result
  const rest = inner.rest.map((w) => w.toLowerCase());
  if (opens(m, rest[0]!) === undefined) return null;
  const mods = rest.slice(1, -1), result = rest[rest.length - 1]!;
  if (!mods.every((w) => linksFrom(m, w).some((l) => l.rel === "always"))) return null;
  const s = line.trim();
  store(m, { from: inner.ref.name.toLowerCase(), rel: THEN, to: result, prop: rest[0]!, sentence: s });
  return learned(s);
}

/** "The cup is first.": a state of one thing, when the word is a taught position or a rule's condition. */
export function readStateLine(m: Model, line: string): Said | null {
  const lw = words(line).map((w) => w.toLowerCase());
  if (lw.length !== 4 || !meansOne(m, lw[0]!) || opens(m, lw[2]!) === undefined) return null;
  const w = lw[3]!;
  if (positionAtom(m, w) === undefined && !linksFrom(m, w).some((l) => l.rel === THEN)) return null;
  store(m, { from: lw[1]!, rel: STATE, to: w, sentence: line.trim() });
  return learned(line.trim());
}

/** "Is the cup better?": true from a rule whose condition holds for the thing; unknown when the condition isn't known. */
export function ruleTruth(m: Model, lw: readonly string[], yes: string, dont: string): string | null {
  if (lw.length !== 4 || !meansOne(m, lw[1]!)) return null;
  const x = lw[2]!, w = lw[3]!, art = lw[1]!;
  const rules = rulesFor(m, w);
  if (rules.length === 0) return null;
  for (const rule of rules) {
    if (meets(m, rule.from).includes(x))
      return R.yes.replace("{Y}", cap(yes)).replace("{T}", cap(art)).replace("{x}", x).replace("{c}", rule.from).replace("{r}", clause(rule.sentence));
  }
  const rule = rules[0]!;
  return R.dontKnow.replace("{D}", dont).replace("{r}", clause(rule.sentence)).replace("{t}", art).replace("{x}", x).replace("{c}", rule.from);
}

/** The rules whose result is the word ("what is first is always better" for "better"). */
const rulesFor = (m: Model, w: string) => linksOfRel(m, THEN).filter((l) => l.to === w && l.not !== true);
/** A rule's sentence as part of a reply: "what is first is always better". */
const clause = (s: string) => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, "");
/** The things a rule's condition holds for: a taught position picks in the list said last, and the stated states. */
const meets = (m: Model, c: string) => [...new Set([...(positionAtom(m, c) === undefined ? [] : pick(m, c, lastList(m))), ...linksOfRel(m, STATE).filter((l) => l.to === c && l.not !== true).map((l) => l.from)])];
/** Is the word the result of a taught rule? Then it is not a new word. */
export const givenByRule = (m: Model, w: string) => rulesFor(m, w).length > 0;
/** "Which is better?": the one thing the rules' conditions pick, with both reasons. Null when nothing or more than one
 * thing meets them, over all the rules for the word: not sure, so it is not said. */
export function thingByRule(m: Model, w: string): string | null {
  const got = rulesFor(m, w).flatMap((rule) => meets(m, rule.from).map((x) => ({ x, rule })));
  if (new Set(got.map((g) => g.x)).size !== 1) return null;
  const { x, rule } = got[0]!;
  return R.which.replace("{x}", x).replace("{c}", rule.from).replace("{r}", clause(rule.sentence));
}

/** "A cup, a jug, a plate.": a list of things, kept in order (once "A list is things one after another." is taught). */
export function readThingList(m: Model, line: string): Said | null {
  if (!linksFrom(m, "list").some((l) => l.rel === "is" && l.not !== true)) return null;
  const parts = line.trim().replace(/\.$/, "").split(/,\s*|\s+and\s+/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const items: string[] = [];
  for (const p of parts) { const t = readThingPart(m, p.split(/\s+/)); if (t === null || t.rest.length > 0 || (t.ref.k !== "any" && t.ref.k !== "one" && t.ref.k !== "known")) return null; items.push(t.ref.name); }
  const s = line.trim();
  items.forEach((x, i) => store(m, { from: x, rel: "item", to: s, prop: String(i), sentence: s }));
  return learned(s);
}
/** The items of the list said last, in order. */
export function lastList(m: Model): string[] {
  const its = m.byFrom.get("\u0001item") ?? [];
  const last = its[its.length - 1]?.to;
  return last === undefined ? [] : its.filter((l) => l.to === last).sort((a, b) => Number(a.prop) - Number(b.prop)).map((l) => l.from);
}
/** "What is first?": the item a taught position word picks in the list said last. */
export function positionInList(m: Model, word: string): string {
  const list = lastList(m);
  if (list.length === 0) return C.notInList;
  const got = pick(m, word, list);
  return got.length === 0 ? C.none.replace("{p}", word) : got.map((x) => C.isPos.replace("{T}", "The").replace("{x}", x).replace("{p}", word)).join(" ");
}

/** "Is the cup first?": checked against the list said last; not in the list: I don't know. */
export function listTruth(m: Model, lw: readonly string[], yes: string, no: string, dont: string): string | null {
  if (lw.length !== 4 || !meansOne(m, lw[1]!) || positionAtom(m, lw[3]!) === undefined) return null;
  const x = lw[2]!, w = lw[3]!, list = lastList(m);
  if (!list.includes(x)) return `${dont}. ${list.length === 0 ? C.notInList.replace(/^I don't know\. /, "") : C.notListed.replace("{x}", x)}`;
  const got = pick(m, w, list);
  return got.includes(x) ? `${cap(yes)}. ${C.isPos.replace("{T}", "The").replace("{x}", x).replace("{p}", w)}` : `${cap(no)}. ${C.isPos.replace("{T}", "The").replace("{x}", got[0] ?? "").replace("{p}", w)}`;
}
