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
import { listParts } from "./join";
import { countedItem } from "./count";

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
  store(m, { from: inner.ref.name.toLowerCase(), rel: "then", to: result, prop: rest[0]!, sentence: s });
  return learned(s);
}

/** "The cup is first.": a state of one thing, when the word is a taught position or a rule's condition. */
export function readStateLine(m: Model, line: string): Said | null {
  const lw = words(line).map((w) => w.toLowerCase());
  if (lw.length !== 4 || !meansOne(m, lw[0]!) || opens(m, lw[2]!) === undefined) return null;
  const w = lw[3]!;
  if (positionAtom(m, w) === undefined && !linksFrom(m, w).some((l) => l.rel === "then")) return null;
  store(m, { from: lw[1]!, rel: "state", to: w, sentence: line.trim() });
  return learned(line.trim());
}

/** "Is the cup better?": true from a rule whose condition holds for the thing; unknown when the condition isn't known. */
export function ruleTruth(m: Model, lw: readonly string[], yes: string, dont: string): string | null {
  if (lw.length !== 4 || !meansOne(m, lw[1]!)) return null;
  const x = lw[2]!, w = lw[3]!, art = lw[1]!;
  const rules = linksOfRel(m, "then").filter((l) => l.rel === "then" && l.to === w && l.not !== true);
  if (rules.length === 0) return null;
  const r = (s: string) => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, "");
  for (const rule of rules) {
    if (linksFrom(m, x).some((l) => l.rel === "state" && l.to === rule.from && l.not !== true))
      return R.yes.replace("{Y}", cap(yes)).replace("{T}", cap(art)).replace("{x}", x).replace("{c}", rule.from).replace("{r}", r(rule.sentence));
  }
  const rule = rules[0]!;
  return R.dontKnow.replace("{D}", dont).replace("{r}", r(rule.sentence)).replace("{t}", art).replace("{x}", x).replace("{c}", rule.from);
}

/** "A cup, a jug, a plate.": a list of things, kept in order (once "A list is things one after another." is taught).
 * The things are split on commas and on the taught words that join things ("And joins things."); a thing may have a
 * taught number ("two plates"), kept as how many of the kind the list holds. */
export function readThingList(m: Model, line: string): Said | null {
  if (!linksFrom(m, "list").some((l) => l.rel === "is" && l.not !== true)) return null;
  const parts = listParts(m, line);
  if (parts.length < 2) return null;
  const items: { name: string; n: number }[] = [];
  for (const p of parts) {
    const t = readThingPart(m, p);
    if (t !== null && t.rest.length === 0 && (t.ref.k === "any" || t.ref.k === "one" || t.ref.k === "known")) { items.push({ name: t.ref.name, n: 1 }); continue; }
    const c = countedItem(m, p);
    if (c === null) return null;
    items.push(c);
  }
  const s = line.trim();
  items.forEach((x, i) => store(m, { from: x.name, rel: "item", to: s, prop: String(i), count: x.n, sentence: s }));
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
