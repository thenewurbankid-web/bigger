/**
 * The answer in web search mode, from the chat's notepad only (WS5):
 *   sure, the facts prove it step by step: "Yes." and each step's line with its source;
 *   the lines point that way but don't prove it: "Maybe. I'm not sure, but this is what I learned: … So I think …";
 *   nothing points that way: "I don't know.".
 * A word it still doesn't know is passed on in the source's own words: "<site> says \"<line>\". I don't know what <w> is yet."
 * It only builds the reply. It stores nothing, so a maybe is never kept as a fact. No word is special here: the words
 * come from the question, the notepad and WEB_SAY, and which links say what kind a thing is comes from the caller.
 */
import { WEB_SAY } from "./words";

/** A fact on the notepad: read from a line resolved start to end. */
export type Fact = { readonly subject: string; readonly link: string; readonly object: string; readonly source: string; readonly url: string };
/** A line it read, fact or not. about: the line's naming part, as the reader resolved it. */
export type Line = { readonly about: string; readonly line: string; readonly source: string; readonly url: string };
/** A doubt still open, with the line it came from. doubt: the words as the page wrote them ("a hip-hop group"). */
export type Open = { readonly doubt: string; readonly line: string; readonly source: string };
/** "Does X make Y?": subject X, every form of the action, object Y; claim: the told form, "X makes Y", when the reader has it. */
export type Question = { readonly subject: string; readonly acts: readonly string[]; readonly object: string; readonly claim?: string };
export type Notepad = { readonly facts: readonly Fact[]; readonly lines: readonly Line[]; readonly open: readonly Open[] };
/** opens: how the answer starts, WEB_SAY.yes, .maybe or .dontKnow. */
export type Answer = { readonly opens: typeof WEB_SAY.yes | typeof WEB_SAY.maybe | typeof WEB_SAY.dontKnow; readonly text: string; readonly sources: readonly string[] };

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9'\- ]/g, " ").split(/\s+/).filter((w) => w !== "");
const spaced = (...xs: string[]) => xs.join(" ");
const same = (a: string, z: string) => words(a).join(" ") === words(z).join(" ");
const has = (t: string, p: string) => words(p).length > 0 && spaced("", ...words(t), "").includes(spaced("", ...words(p), ""));
const acted = (t: string, q: Question) => q.acts.some((a) => words(t).includes(a.toLowerCase()));
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const bare = (s: string) => s.trim().replace(/[.!?]+$/, "");

/** The line a fact came from, or the fact's own words when that line is not on the notepad. */
const lineOf = (f: Fact, n: Notepad) => n.lines.find((l) => l.url === f.url && words(spaced(f.subject, f.link, f.object)).every((w) => words(l.line).includes(w)))?.line ?? spaced(f.subject, f.link, f.object);
const says = (source: string, line: string) => fill(WEB_SAY.says, { site: source, s: bare(line) });

/** The facts that prove it: kind steps from the subject, then one fact that does the action to the object. */
function proof(q: Question, facts: readonly Fact[], isKind: (link: string) => boolean): Fact[] | null {
  const seen = new Set<string>(), queue: { node: string; path: Fact[] }[] = [{ node: q.subject, path: [] }];
  while (queue.length > 0) {
    const { node, path } = queue.shift()!;
    if (seen.has(words(node).join(" "))) continue;
    seen.add(words(node).join(" "));
    const from = facts.filter((f) => same(f.subject, node));
    const end = from.find((f) => acted(spaced(f.link, f.object), q) && has(spaced(f.link, f.object), q.object));
    if (end !== undefined) return [...path, end];
    for (const f of from.filter((x) => isKind(x.link))) queue.push({ node: f.object, path: [...path, f] });
  }
  return null;
}

/** What the subject is, as far as the notepad goes: the subject and every kind reached from it. */
function kindsOf(q: Question, facts: readonly Fact[], isKind: (link: string) => boolean): string[] {
  const out = [q.subject];
  for (let i = 0; i < out.length; i++) for (const f of facts) if (same(f.subject, out[i]!) && isKind(f.link) && !out.some((o) => same(o, f.object))) out.push(f.object);
  return out;
}

/** Points that way: a line about the subject (or its kind) names the object, and a line about either says the action. */
function pointers(q: Question, n: Notepad, isKind: (link: string) => boolean): Line[] | null {
  const kinds = kindsOf(q, n.facts, isKind);
  const about = (l: Line) => kinds.some((k) => same(l.about, k));
  const names = n.lines.filter((l) => about(l) && has(l.line, q.object));
  if (names.length === 0) return null;
  const act = names.find((l) => acted(l.line, q)) ?? n.lines.find((l) => (about(l) || has(l.about, q.object)) && acted(l.line, q));
  if (act === undefined) return null;
  return [...new Set([names[0]!, act])];
}

/** The words still not known, each passed on in its source's own words. */
const notYet = (open: readonly Open[], said: readonly string[]) => open.flatMap((o) => [...(said.includes(o.line) ? [] : [says(o.source, o.line)]), fill(WEB_SAY.notYet, { w: o.doubt })]);

export function answerFrom(q: Question, n: Notepad, isKind: (link: string) => boolean): Answer {
  const steps = proof(q, n.facts, isKind);
  if (steps !== null) {
    const lines = steps.map((f) => lineOf(f, n));
    return { opens: WEB_SAY.yes, text: [WEB_SAY.yes, ...steps.map((f, i) => says(f.source, lines[i]!))].join(" "), sources: [...new Set(steps.map((f) => f.url))] };
  }
  const point = pointers(q, n, isKind);
  if (point !== null) {
    const said = point.map((l) => l.line);
    const think = q.claim === undefined ? WEB_SAY.thinkYes : fill(WEB_SAY.think, { s: bare(q.claim) });
    return { opens: WEB_SAY.maybe, text: [WEB_SAY.maybe, ...point.map((l) => says(l.source, l.line)), ...notYet(n.open.filter((o) => said.includes(o.line)), said), think].join(" "), sources: [...new Set(point.map((l) => l.url))] };
  }
  return { opens: WEB_SAY.dontKnow, text: [WEB_SAY.dontKnow, ...notYet(n.open, [])].join(" "), sources: [] };
}
