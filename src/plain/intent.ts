/**
 * What a person wants from a line, read before anything is stored or answered: to tell something, to ask something,
 * or to have something done. Two kinds of evidence are weighed, and both are taught lines:
 * - signs: words at the start or the end ("I want to know", "remember that", "right", "please", "?");
 * - the shape of the sentence: a question word or a helping word before the naming part asks, a lesson with no
 *   naming part wants it done, a naming part and a telling part tell, a piece with only one part is unsure.
 * The inner request wins over its polite wrapper: after "I" or "you" ("can you", "I want you to", "do you remember"),
 * the request is the part after "that", "to", "if" or a question word. When the evidence still disagrees, it is unsure.
 * Nothing here names a sign or a question word: each comes from a taught line.
 */
import { ASKING, INTENT, MARK, WORD } from "./words";

export type Want = "inquire" | "inform" | "perform";
type ShapeKey = "interrogative" | "imperative" | "declarative" | "fragment" | "wrapper";

/** What was taught about intent. */
export interface Signs {
  readonly on: boolean;
  readonly start: ReadonlyMap<string, Want>; // "i want to know" -> question; a start sign also counts at the end
  readonly end: ReadonlyMap<string, Want>; // "right" -> question, "?" -> question
  readonly leaveOut: ReadonlySet<string>; // "hey", "so", "for me"
  readonly same: ReadonlyMap<string, string>; // "pls" -> "please"
  readonly questionWords: ReadonlySet<string>;
  readonly helpingWords: ReadonlySet<string>;
  readonly shapes: ReadonlySet<ShapeKey>; // which shape lines were taught
  readonly lessonFirst: boolean;
}
export const NO_SIGNS: Signs = { on: false, start: new Map(), end: new Map(), leaveOut: new Set(), same: new Map(), questionWords: new Set(), helpingWords: new Set(), shapes: new Set(), lessonFirst: false };

/** A taught line about intent. */
export type SignLine =
  | { readonly k: "on" } | { readonly k: "lessonFirst" }
  | { readonly k: "front" | "back"; readonly words: string; readonly want: Want }
  | { readonly k: "leaveOut"; readonly words: readonly string[] } | { readonly k: "same"; readonly word: string; readonly as: string }
  | { readonly k: "questionWords" | "helpingWords"; readonly words: readonly string[] }
  | { readonly k: "shape"; readonly shape: ShapeKey };

const low = (s: string) => s.toLowerCase().replace(/[.!]$/, "").trim();
const MEANS = "means";
const wantOf = (s: string): Want | null => (s === ASKING.asks ? "inquire" : s === ASKING.tells ? "inform" : s === ASKING.done ? "perform" : null);
/** The fixed words of a shape, its slots and quoted parts taken out. */
const fixedOf = (shape: string) => shape.replace(/"\.\.\."/g, "").replace(/\{[A-Z]\}/g, "").replace(/\s+/g, " ").trim();
const noCommas = (s: string) => s.replace(/,/g, "").replace(/\s+/g, " ").trim();
/** The quoted words at the start of a line ("Hey", "so" and "no" ...) and what follows them. */
function quotedList(t: string): { words: string[]; rest: string } | null {
  const words: string[] = [];
  let at = 0;
  for (;;) {
    const m = /^\s*(?:,|and)?\s*"([^"]+)"/.exec(t.slice(at));
    if (m === null) break;
    words.push(m[1]!.toLowerCase()); at += m[0].length;
  }
  return words.length === 0 ? null : { words, rest: t.slice(at).trim() };
}

export function readSignLine(text: string): SignLine | null {
  const t = low(text);
  if (noCommas(t) === noCommas(INTENT.on.shape.replace("{K}", t.split(" ")[1] ?? ""))) return { k: "on" };
  if (t === INTENT.lesson.shape) return { k: "lessonFirst" };
  for (const [shape, key] of [[INTENT.shapeAsk, "interrogative"], [INTENT.shapeDo, "imperative"], [INTENT.shapeTell, "declarative"], [INTENT.shapeOne, "fragment"], [INTENT.wrapper, "wrapper"]] as const) if (noCommas(t) === noCommas(shape.shape)) return { k: "shape", shape: key };
  const q = quotedList(t);
  if (q === null) return null;
  const { words: said, rest } = q;
  if (rest === fixedOf(INTENT.leaveOut.shape)) return { k: "leaveOut", words: said };
  if (rest === fixedOf(INTENT.questionWords.shape)) return { k: "questionWords", words: said };
  if (rest === fixedOf(INTENT.helpingWords.shape)) return { k: "helpingWords", words: said };
  const same = new RegExp(`^${MEANS} "([^"]+)"$`).exec(rest);
  if (same !== null && said.length === 1) return { k: "same", word: said[0]!, as: same[1]!.toLowerCase() };
  if (said.length !== 1) return null;
  for (const [k, shape] of [["back", INTENT.end.shape], ["front", INTENT.sign.shape]] as const) {
    const plain = fixedOf(shape);
    const at = plain.indexOf(MEANS);
    const before = plain.slice(0, at).trim(); // "" or "at the end"
    const lead = (before === "" ? "" : before + " ") + plain.slice(at).split(" ").slice(0, 3).join(" ") + " "; // "... means the person "
    if (!rest.startsWith(lead)) continue;
    const want = wantOf(rest.slice(lead.length).trim());
    if (want !== null) return { k, words: said[0]!, want };
  }
  return null;
}

const inFull = (s: Signs, words: string): string => words.split(" ").map((w) => (w.includes("'") ? s.same.get(w.toLowerCase()) ?? w : w)).join(" ");

export function learnSign(s: Signs, line: SignLine): Signs {
  switch (line.k) {
    case "on": return { ...s, on: true };
    case "lessonFirst": return { ...s, lessonFirst: true };
    // a sign with a short form is also known said in full ("don't forget that" and "do not forget that")
    case "front": return { ...s, start: new Map(s.start).set(line.words, line.want).set(inFull(s, line.words), line.want) };
    case "back": return { ...s, end: new Map(s.end).set(line.words, line.want) };
    case "leaveOut": return { ...s, leaveOut: new Set([...s.leaveOut, ...line.words]) };
    case "same": return { ...s, same: new Map(s.same).set(line.word, line.as) };
    case "questionWords": return { ...s, questionWords: new Set([...s.questionWords, ...line.words]) };
    case "helpingWords": return { ...s, helpingWords: new Set([...s.helpingWords, ...line.words]) };
    case "shape": return { ...s, shapes: new Set([...s.shapes, line.shape]) };
  }
}

/** What the reader needs from the rest of Bigger. */
export interface IntentContext {
  readonly isLesson: (w: string) => boolean;
  /** clause: a naming part and a telling part; fragment: only one part; none: it could not tell. */
  readonly shapeOf: (text: string) => "clause" | "fragment" | "none";
  /** a property or a kind: "size", "word" ("what size is ...", "which word is ..." ask straight out) */
  readonly isSort: (w: string) => boolean;
}

/** What a line wants, and the request inside it once signs and wrappers are taken off. */
export interface Intent {
  readonly want: Want | "undecided";
  readonly core: string; // the request, as typed, ending with its mark
  readonly embedded: boolean; // said the way a question is said inside a line: "where Anna lives", "if Tom is a parent"
  readonly why: string; // which evidence decided
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function readIntent(text: string, signs: Signs, ctx: IntentContext): Intent {
  const asked = text.trim().endsWith(MARK.ask);
  let body = text.trim().replace(/[.!?]$/, "").trim();
  for (const [w, as] of signs.same) body = body.replace(new RegExp(`\\b${escape(w)}\\b`, "gi"), as);
  const votes: Want[] = [];
  // signs and words to leave out, at either end, until none is left
  const startSigns = [...signs.start].sort((a, b) => b[0].length - a[0].length);
  const endSigns = [...signs.end, ...signs.start].filter(([w]) => w !== MARK.ask).sort((a, b) => b[0].length - a[0].length);
  for (let changed = true; changed;) {
    changed = false;
    // signs first, longest first, so a leave-out word inside a sign ("so" in "isn't that so") does not break it
    for (const [w, want] of endSigns) { const back = new RegExp(`[,\\s]+${escape(w)}$`, "i"); if (back.test(body)) { body = body.replace(back, ""); votes.push(want); changed = true; } }
    if (changed) continue;
    for (const w of signs.leaveOut) {
      const front = new RegExp(`^${escape(w)}(?![\\p{L}])[,:\\s]*`, "iu"), back = new RegExp(`[,\\s]+${escape(w)}$`, "i");
      if (front.test(body) && body.length > w.length) { body = body.replace(front, ""); changed = true; }
      if (back.test(body)) { body = body.replace(back, ""); changed = true; }
    }
    // a wrapper with I or you is read before the start signs, so its inner request is found
    const lead = body.split(/\s+/), at0 = signs.helpingWords.has((lead[0] ?? "").toLowerCase()) ? 1 : 0;
    if (signs.shapes.has("wrapper") && [ASKING.speaker, ASKING.listener].includes((lead[at0] ?? "").toLowerCase() as never)) break;
    for (const [w, want] of startSigns) { const front = new RegExp(`^${escape(w)}\\b[,\\s]*`, "i"); if (front.test(body) && body.length > w.length) { body = body.replace(front, ""); votes.push(want); changed = true; } }
  }
  const done = (want: Want | "undecided", embedded: boolean, why: string): Intent => {
    const mark = want === "inquire" && !embedded ? MARK.ask : MARK.stop;
    return { want, core: cap(body) + mark, embedded, why };
  };
  // the inner request wins over its wrapper: "can you remember that ...", "I was wondering which ...", "I want you to learn ..."
  if (signs.shapes.has("wrapper")) {
    const words = body.split(/\s+/);
    const at = signs.helpingWords.has(words[0]!.toLowerCase()) ? 1 : 0;
    const who = (words[at] ?? "").toLowerCase();
    if (who === ASKING.speaker || who === ASKING.listener) {
      for (let i = at + 1; i < words.length; i++) {
        const w = words[i]!.toLowerCase(), rest = words.slice(i + 1).join(" ");
        if (rest === "") break;
        if (w === ASKING.that && (ctx.shapeOf(rest) === "clause" || rest.split(" ").length >= 3)) { body = rest; return done("inform", false, w); }
        if ((ASKING.whether as readonly string[]).includes(w) || signs.questionWords.has(w)) { body = words.slice(i).join(" "); return done("inquire", true, w); }
        if (w === ASKING.to && ctx.isLesson(words[i + 1]!.toLowerCase())) { body = rest; return done("perform", false, w); }
      }
      // "can you split ...": a helping word and you, then a lesson
      if (at === 1 && who === ASKING.listener && words[at + 1] !== undefined && ctx.isLesson(words[at + 1]!.toLowerCase())) { body = words.slice(at + 1).join(" "); return done("perform", false, words[0]!.toLowerCase()); }
    }
  }
  for (let changed = true; changed;) { changed = false; for (const [w, want] of startSigns) { const front = new RegExp(`^${escape(w)}\\b[,\\s]*`, "i"); if (front.test(body) && body.length > w.length) { body = body.replace(front, ""); votes.push(want); changed = true; } } }
  const parts = body.split(/\s+/);
  const first = parts[0]!.toLowerCase(), second = (parts[1] ?? "").toLowerCase();
  // a lesson's name first, and the rest something it can take: not a line told after a colon ("Learn this: Priya feeds Ziggy.")
  const taken = parts.slice(1).join(" ");
  const lesson = signs.lessonFirst && ctx.isLesson(first) && !taken.includes(MARK.colon.trim());
  // a question word with a naming part right after it and no helping word is a question said inside a line: "where Anna lives"
  const asksWord = signs.questionWords.has(first) || (ASKING.whether as readonly string[]).includes(first);
  // a helping word that is not a form of "is" ("does", "can") makes it a plain question; a comma makes "If ..., ..." a rule
  const doHelper = parts.slice(1).some((w) => signs.helpingWords.has(w.toLowerCase()) && !(ASKING.be as readonly string[]).includes(w.toLowerCase()));
  // "what size is the lantern": a property or kind, then "is", asks straight out, with or without "?"
  // "how many crabs are there": a count, then "is" or "are", asks straight out too
  // "what kind of thing is a loaf": "kind of" and a kind, then "is", asks straight out too
  const kindOf = second === WORD.kind && (parts[2] ?? "").toLowerCase() === ASKING.of && ctx.isSort((parts[3] ?? "").toLowerCase()) && (ASKING.be as readonly string[]).includes((parts[4] ?? "").toLowerCase());
  const straight = asksWord && (kindOf || (ctx.isSort(second) && (ASKING.be as readonly string[]).includes((parts[2] ?? "").toLowerCase())) || (first === ASKING.how && second === ASKING.many && (ASKING.be as readonly string[]).includes((parts[3] ?? "").toLowerCase())));
  const embedded = asksWord && !straight && !doHelper && !signs.helpingWords.has(second) && !asked && !body.includes(MARK.comma) && ctx.shapeOf(parts.slice(1).join(" ")) === "clause";
  const qFirst = signs.shapes.has("interrogative") && (signs.questionWords.has(first) || signs.helpingWords.has(first) || straight);
  const shape = ctx.shapeOf(body);
  // "a lesson with no naming part": "Say is a relationship." has a naming part, so it tells
  const shapeWant: Want | "undecided" | null = lesson && shape !== "clause" && signs.shapes.has("imperative") ? "perform" : qFirst && !embedded ? "inquire" : shape === "clause" && signs.shapes.has("declarative") ? "inform" : shape === "fragment" && signs.shapes.has("fragment") ? "undecided" : null;
  if (asked && signs.end.get(MARK.ask) !== undefined) votes.push(signs.end.get(MARK.ask)!);
  const said = [...new Set(votes)];
  // an embedded question with no sign and no question mark is unsure
  if (embedded) return said.includes("inquire") ? done("inquire", true, "sign") : done("undecided", true, "embedded");
  if (said.length === 0) return shapeWant === null ? done("inform", false, "nothing") : done(shapeWant, false, "shape");
  if (said.length > 1) return shapeWant !== null && shapeWant !== "undecided" && said.includes(shapeWant) ? done(shapeWant, false, "shape") : done("undecided", false, "signs disagree");
  const sign = said[0]!;
  if (shapeWant === null || shapeWant === sign) return done(sign, false, "sign");
  // a tag on a statement asks whether it is true: "Lena lives in Europe, right?"
  if (sign === "inquire" && shapeWant === "inform") { body = body.replace(/[?]$/, ""); return { want: "inquire", core: cap(body) + MARK.stop, embedded: false, why: "tag" }; }
  // a tag ("right", "?") on a statement asks about it; "tell me" with one part asks about that part
  if (sign === "inquire" && (shapeWant === "inform" || shapeWant === "undecided")) return done("inquire", false, "sign");
  if (shapeWant === "undecided") return done("undecided", false, "sign and shape disagree");
  return done(shapeWant, false, "shape");
}

const said = (s: string) => s.toLowerCase().replace(/[.!?,:;]+$/, "").trim();
const strip = (body: string, w: string): string | null => {
  const front = new RegExp(`^${escape(w)}(?![\\p{L}])[,:;\\s]*`, "iu"), back = new RegExp(`(?:^|[,\\s]+)${escape(w)}$`, "i");
  if (front.test(body)) return body.replace(front, "").trim();
  if (back.test(body)) return body.replace(back, "").trim();
  return null;
};
/** A piece made only of words that can be left out: "Thanks", "Hello!". */
export function onlyLeftOut(text: string, signs: Signs): boolean {
  let body = said(text);
  for (let changed = true; changed && body !== "";) { changed = false; for (const w of [...signs.leaveOut].sort((a, b) => b.length - a.length)) { const r = strip(body, said(w)); if (r !== null && r !== body) { body = r.replace(/[.!?,:;]+$/, "").trim(); changed = true; } } }
  return body === "";
}
/** Words around a request that Bigger knows: taught signs, words to leave out, or the I/you wrapper shape. */
export function wrapperKnown(text: string, signs: Signs): boolean {
  let body = said(text);
  for (const [w, as] of signs.same) body = body.replace(new RegExp(`\\b${escape(w)}\\b`, "gi"), as);
  const lead = body.split(/\s+/), at0 = signs.helpingWords.has(lead[0] ?? "") ? 1 : 0;
  if (signs.shapes.has("wrapper") && [ASKING.speaker, ASKING.listener].includes((lead[at0] ?? "") as never)) return true;
  const all = [...signs.leaveOut, ...signs.start.keys(), ...signs.end.keys()].map(said).filter((w) => w !== "" && w !== MARK.ask).sort((a, b) => b.length - a.length);
  for (let changed = true; changed && body !== "";) { changed = false; for (const w of all) { const r = strip(body, w); if (r !== null && r !== body) { body = r; changed = true; } } }
  return body === "";
}

/** "a" or "an" before a word. */
export const an = (w: string) => (/^[aeiou]/i.test(w) ? WORD.an : WORD.a);
