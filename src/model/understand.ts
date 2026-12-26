/**
 * Understanding a request: item 2 of every to-do list, "Understand it." (the hand-over on BIGA-83, v2).
 * From the line alone, and only from what Bigger was taught, it says what kind of line it is and what it is about.
 * While Bigger waits on its own question, it also says whether the line is a reply to it. Each of the three is sure or
 * not sure on its own: "The cup." is about the cup, but what kind of line it is, is not sure. It never guesses one.
 * understand() only reads: it writes nothing, to the brain or the list. understood() ticks item 2 with what was read.
 * Whether a reply settles the question, and what to do when the kind is not sure, is the intent step's (Ask's).
 * The words it reads by are taught links: the question lesson's end mark, question parts and number words, the
 * articles of the thing part, and the yes and no words. Nothing here names a word.
 */
import { isAnswer, linked, words, type Model } from "./model";
import { findPart, readThingPart, type ThingRef } from "./questions";
import { comesAfterWord } from "./positions";
import { waitingOf, type Item, type Task } from "./todo";
import { UNDERSTAND as U } from "./words";

export type LineKind = (typeof U.kind)[keyof typeof U.kind];
/** What kind of line it is, from the line alone. */
export type Kind = { readonly sure: true; readonly is: LineKind; readonly why: string } | { readonly sure: false; readonly why: string };
/** While Bigger waits on its own question: is this line a reply to it (whether it settles it is Ask's). */
export interface Reply { readonly to: string; readonly sure: boolean; readonly why: string }
/** What it is about: the thing, and the part asked (what the question part asks for, then any words after the thing). */
export interface About { readonly thing: ThingRef | null; readonly part: readonly string[] | null; readonly sure: boolean; readonly why: string }
export interface Understood {
  readonly kind: Kind;
  /** null when nothing waits */
  readonly reply: Reply | null;
  readonly about: About;
  /** the line as typed */
  readonly core: string;
}
/** The line read on its own, with the question part it starts with, if any. */
interface Reading { readonly kind: Kind; readonly about: About; readonly part: string | null }

const fill = (s: string, v: Readonly<Record<string, string>>) => s.replace(/\{(\w)\}/g, (all, k: string) => v[k] ?? all);

/** The line read on its own: its kind and what it is about, with the question part it starts with, if any. */
function readLine(m: Model, line: string): Reading {
  const t = line.trim(), ws = words(t), lw = ws.map((w) => w.toLowerCase());
  const mark = linked(m, U.question, U.endsWith), ends = mark !== undefined && t.endsWith(mark);
  const found = findPart(m, lw), part = found?.at === 0 ? found : undefined, said = part?.toks.join(" ") ?? null;
  const v = { m: mark ?? "", p: said ?? "" };
  const kind: Kind = mark === undefined ? { sure: false, why: U.why.noQuestion }
    : part !== undefined && ends ? { sure: true, is: U.kind.question, why: fill(U.why.question, v) }
    : part !== undefined ? { sure: false, why: fill(U.why.noMark, v) }
    : ends ? { sure: false, why: fill(U.why.noPart, v) }
    : { sure: false, why: fill(U.why.notTaught, v) };
  if (part === undefined) {
    // no question part: it is about a thing only when the line is a thing part and nothing else ("The cup.")
    const alone = readThingPart(m, ws);
    const sure = alone !== null && alone.rest.length === 0;
    return { kind, part: null, about: { thing: sure ? alone.ref : null, part: null, sure, why: sure ? U.why.alone : U.why.notAlone } };
  }
  // after the question part, the number word where it is taught to sit ("Is and are come after what."), then the thing part
  const end = part.at + part.toks.length, nw = lw[end];
  const number = nw !== undefined && comesAfterWord(m, nw, part.toks.at(-1)!) && linked(m, nw, U.number) !== undefined;
  const thing = readThingPart(m, ws.slice(end + (number ? 1 : 0)));
  if (thing === null) return { kind, part: said, about: { thing: null, part: [part.asks], sure: false, why: U.why.noThing } };
  // the words after the thing part are kept as typed with the part asked ("Is a cup a thing?": true, "a thing")
  const rest = thing.rest.join(" ");
  return { kind, part: said, about: { thing: thing.ref, part: rest === "" ? [part.asks] : [part.asks, rest], sure: true, why: U.why.thing } };
}

type Named = { readonly name?: string; readonly prop?: string; readonly question?: string };
const nameOf = (r: ThingRef) => { const n = r as Named; return (n.name ?? n.prop ?? n.question ?? r.said).toLowerCase(); };
const sameThing = (a: ThingRef | null, b: ThingRef | null) => a !== null && b !== null && nameOf(a) === nameOf(b);

/** Read the line, writing nothing. open: the task still open, if any; the question it waits on comes from its own list. */
export function understand(line: string, model: Model, open: Task | null): Understood {
  const t = line.trim(), r = readLine(model, t), w = waitingOf(open);
  if (w === null || open === null) return { kind: r.kind, about: r.about, reply: null, core: t };
  const q = { q: w.question, p: r.part ?? "", a: r.about.thing === null ? "" : thingSaid(r.about.thing) };
  // what the open request was about is read again from its own line, so nobody keeps a second copy
  const before = readLine(model, open.line).about;
  const reply: Reply =
    isAnswer(t) ? { to: w.question, sure: true, why: fill(U.why.yesNo, q) }
    : r.kind.sure ? { to: w.question, sure: false, why: fill(U.why.newRequest, q) }
    : r.part !== null ? { to: w.question, sure: true, why: fill(U.why.names, q) }
    : r.about.sure && sameThing(r.about.thing, before.thing) ? { to: w.question, sure: true, why: fill(U.why.same, q) }
    : { to: w.question, sure: false, why: fill(U.why.notReply, q) };
  return { kind: r.kind, about: r.about, reply, core: t };
}

/** The thing as it was said, inside a note: "a cup", "the cup", "first", "Bigger". */
const thingSaid = (r: ThingRef) => (U.withArticle.includes(r.k) ? r.said.charAt(0).toLowerCase() + r.said.slice(1) : r.said);
const asksSaid = (part: readonly string[]) => { const s = U.asks[part[0]!]; return s === undefined || (s.includes("{r}") && part[1] === undefined) ? part.join(" ") : fill(s, { r: part[1] ?? "" }); };

/** What item 2 says once ticked: the kind and what it is about, each said as sure or not sure. */
export function noteOf(u: Understood): string {
  const a = u.about.sure && u.about.thing !== null ? thingSaid(u.about.thing) : null;
  if (u.kind.sure && a !== null) return u.kind.is === U.kind.question && u.about.part !== null ? fill(U.note.question, { a, p: asksSaid(u.about.part) }) : fill(U.note.about, { k: U.kindSaid[u.kind.is]!, a });
  if (u.kind.sure) return fill(U.note.kindOnly, { k: u.kind.is });
  return a !== null ? fill(U.note.notSure, { a }) : U.note.nothing;
}

/** Item 2, "Understand it.": the reading ran, so it is ticked with what was read. Not sure is said, never filled in:
 * the intent step reads u and asks its one question there, so the list stops at identifying the intent. */
export function understood(task: Task, item: Item, u: Understood): void { task.tick(item, noteOf(u)); }

/** Grammar's two hands on the list (chat.ts ListHands). */
export const UNDERSTAND_HANDS = { understand, understood } as const;
