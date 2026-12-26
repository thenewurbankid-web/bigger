/** The shape the web and reading checks read, in one place (web.ts, reading.ts). Rename it here only; a review checks
 * the checks were not loosened.
 *   new Chat(brain, { web: open }): a chat in web search mode. open(ask) is its only way to the web.
 *   Ask: { site: "wikipedia" | "wiktionary"; words: string }  (only the search words are sent)
 *   open(ask) gives { text, source, link } or { error } when the page is missing or the site is limited.
 *   chat.look(line): Promise<Ran>  one line in web search mode.
 *   chat.idle(): Promise<void>  when the work in the background (S2a) is over. Missing means there is none.
 *   chat.tasks: the to-do list's tasks, as in PR 12 (the to-do list checks). An item that is a doubt has doubt: the words it is about.
 *   chat.facts: what it read, on this chat's notepad only: { subject, link, object, source, url, notKnown? }
 *     (link: the joining words as the page wrote them, like "is a" or "releases"; notKnown: names in it that are
 *     read as a thing or a kind but whose meaning is not known yet). A "maybe" is never one. Stored only from a line
 *     that is resolved start to end.
 *   chat.aside: lines still not resolved after the round limit, with their doubts: { line, source, url, doubts }.
 *     A line that could hold the answer is worked on, not set aside; a line that couldn't is passed over.
 *   A page may lead on to another one (a redirect): open gives that page's text and its own link.
 *   A name with several meanings (WS1b): its page says "X may mean: …", and the other meanings of a name that has its
 *     own page are on Wikipedia's "X (disambiguation)" page. Each meaning has its own page, "X (ship)".
 */
import { Chat } from "../../src/model/chat";
import type { Bigger, Ran } from "../../src/model/bigger";
export type Ask = { readonly site: "wikipedia" | "wiktionary"; readonly words: string };
export type Page = { readonly text: string; readonly source: string; readonly link: string } | { readonly error: string };
export type Open = (ask: Ask) => Promise<Page>;
export type Item = { readonly say: string; readonly done: boolean; readonly note?: string; readonly subs: readonly Item[]; readonly doubt?: string };
export type Task = { readonly state: string; readonly items: readonly Item[] };
export type Fact = { readonly subject: string; readonly link: string; readonly object: string; readonly source: string; readonly url: string; readonly notKnown?: readonly string[] };
export type Aside = { readonly line: string; readonly source: string; readonly url: string; readonly doubts: readonly string[] };
export const webChat = (b: Bigger, web: Open): Chat => new (Chat as unknown as new (b: Bigger, o: { web: Open }) => Chat)(b, { web });
export const look = (c: Chat, line: string): Promise<Ran> => {
  const f = (c as unknown as { look?: (l: string) => Promise<Ran> }).look;
  return f === undefined ? Promise.reject(new Error("chat.look is not there yet")) : f.call(c, line);
};
export const idle = async (c: Chat): Promise<void> => { const f = (c as unknown as { idle?: () => Promise<void> }).idle; if (f !== undefined) await f.call(c); };
export const tasksOf = (c: Chat): readonly Task[] => (c as unknown as { tasks?: readonly Task[] }).tasks ?? [];
export const factsOf = (c: Chat): readonly Fact[] => (c as unknown as { facts?: readonly Fact[] }).facts ?? [];
export const asideOf = (c: Chat): readonly Aside[] => (c as unknown as { aside?: readonly Aside[] }).aside ?? [];
/** The most lookups one question may use. The owner picks the real cap; this only stops a list that never ends. */
export const CAP = 20;

export const said = (r: Ran) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const ARTICLES = new Set(["a", "an", "the"]);
export const NOT = new Set(["not", "never", "no", "isn't", "doesn't", "don't", "didn't", "wasn't", "aren't", "cannot", "can't"]);
export const PRONOUN = new Set(["it", "he", "she", "they"]);
export const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9'\- ]/g, " ").split(/\s+/).filter((w) => w !== "" && !ARTICLES.has(w));
export const key = (a: Ask) => `${a.site}:${words(a.words).join(" ")}`;
export const has = (t: string, p: string) => ` ${words(t).join(" ")} `.includes(` ${words(p).join(" ")} `);
export const same = (a: string, z: string) => words(a).join(" ") === words(z).join(" ");
export const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).filter((s) => s.trim() !== "");
export const hedged = (s: string) => /\b(I think|maybe|I'm not sure|I don't know)\b/i.test(s);
// the saved pages: a looser match only for word forms on Wiktionary, the way its pages lead to the base word
export const forms = (k: string) => [k, k.replace(/(ing|ed|es|s|d)$/, ""), k.replace(/(ing|ed)$/, "e")];
// moved: a name that sends you on to another page, the way "Living thing" leads to "Organism" ("wikipedia:a" -> "wikipedia:b")
export const opener = (pages: Record<string, string>, asked: Ask[], limited = () => false, moved: Record<string, string> = {}): Open => async (a) => {
  asked.push(a);
  if (limited()) return { error: "The site is busy. Try again later." };
  const k = key(a), hit = (a.site === "wiktionary" ? forms(k) : [k]).find((f) => pages[f] !== undefined || moved[f] !== undefined);
  const found = hit !== undefined && moved[hit] !== undefined ? moved[hit] : hit;
  if (found === undefined || pages[found] === undefined) return { error: "No page with that name." };
  const title = found.slice(found.indexOf(":") + 1).replace(/ /g, "_");
  return a.site === "wikipedia"
    ? { text: pages[found]!, source: "Simple English Wikipedia", link: `https://simple.wikipedia.org/wiki/${title}` }
    : { text: pages[found]!, source: "Simple English Wiktionary", link: `https://simple.wiktionary.org/wiki/${title}` };
};
/** A word the brain doesn't know: a plain chat can't say what it is. */
export const unknownIn = (b: Bigger) => (w: string) => { const r = new Chat(b).run(`What is ${w}?`); return r.says.length === 0 || said(r).startsWith("I don't know"); };
export type Placed = { item: Item; parent: Item | null; depth: number; underDoubt: boolean };
export const place = (items: readonly Item[], parent: Item | null = null, depth = 0, underDoubt = false): Placed[] =>
  items.flatMap((i) => [{ item: i, parent, depth, underDoubt }, ...place(i.subs, i, depth + 1, underDoubt || i.doubt !== undefined)]);
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.doubt !== undefined ? ` {doubt: ${i.doubt}}` : ""}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
export const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
export const showFact = (f: Fact) => `${f.subject} / ${f.link} / ${f.object}${f.notKnown?.length ? ` {not known yet: ${f.notKnown.join(", ")}}` : ""} (${f.source} ${f.url})`;
export const showAside = (a: Aside) => `aside: "${a.line}" {doubts: ${a.doubts.join(", ")}} (${a.url})`;
export function counter() {
  let pass = 0, fail = 0;
  const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
  return { check, done: (what: string) => { console.log(`${pass} of ${pass + fail} ${what} pass`); if (fail > 0) process.exit(1); } };
}
