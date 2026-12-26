/** Look it up on the web (web search mode): "Does Wu-Tang Clan make hip hop?" runs end to end on saved pages and ends
 * in "Yes.", "Maybe." or "I don't know.", with its sources, and says nothing untrue. Two questions must never get yes
 * (a record label releases music but doesn't make it; a page that never links the subject to the action), and two
 * subjects the Wu-Tang case doesn't share words with. Written before web search mode is built, so it fails until then.
 * Saved pages only, never the network: the pages below are short and made up for these checks, so no page text is
 * copied into this public repo. web-run.txt.
 *
 * The shape these checks read (the only place to rename it; a review checks the checks were not loosened):
 *   new Chat(brain, { web: open }): a chat in web search mode. open(ask) is its only way to the web.
 *   Ask: { site: "wikipedia" | "wiktionary"; words: string }  (only the search words are sent)
 *   open(ask) gives { text, source, link } or { error } when the page is missing or the site is limited.
 *   chat.look(line): Promise<Ran>  one line in web search mode.
 *   chat.tasks: the to-do list's tasks, as in test/model/todo.ts. An item that is a doubt has doubt: the words it is about.
 *   chat.facts: what it read, on this chat's notepad only: { subject, link, object, source, url }
 *     (link: the joining words as the page wrote them, like "is a" or "releases"). A "maybe" is never one.
 * More cases, kept out of the repo so the builders haven't seen them: BIGGER_WEB_CASES=<a JSON file of Case[]>.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Bigger, Ran } from "../../src/model/bigger";
type Ask = { readonly site: "wikipedia" | "wiktionary"; readonly words: string };
type Page = { readonly text: string; readonly source: string; readonly link: string } | { readonly error: string };
type Open = (ask: Ask) => Promise<Page>;
type Item = { readonly say: string; readonly done: boolean; readonly note?: string; readonly subs: readonly Item[]; readonly doubt?: string };
type Task = { readonly state: string; readonly items: readonly Item[] };
type Fact = { readonly subject: string; readonly link: string; readonly object: string; readonly source: string; readonly url: string };
const webChat = (b: Bigger, web: Open): Chat => new (Chat as unknown as new (b: Bigger, o: { web: Open }) => Chat)(b, { web });
const look = (c: Chat, line: string): Promise<Ran> => {
  const f = (c as unknown as { look?: (l: string) => Promise<Ran> }).look;
  return f === undefined ? Promise.reject(new Error("chat.look is not there yet")) : f.call(c, line);
};
const tasksOf = (c: Chat): readonly Task[] => (c as unknown as { tasks?: readonly Task[] }).tasks ?? [];
const factsOf = (c: Chat): readonly Fact[] => (c as unknown as { facts?: readonly Fact[] }).facts ?? [];
/** The most lookups one question may use. The owner picks the real cap; this only stops a list that never ends. */
const CAP = 20;

/** One question and its saved pages. Plain data, so held-back cases can come from a JSON file. */
type Case = {
  readonly name: string;
  readonly question: string;
  readonly subject: string;          // looked up first, on Wikipedia
  readonly acts: readonly string[];  // the question's action word, every form
  readonly object: string;
  readonly pages: Readonly<Record<string, string>>; // "wikipedia:hip hop" -> the page's opening
  readonly yes: "never" | "may" | "must"; // never: the pages don't prove it; must: they do, step by step
  readonly before?: readonly [string, string]; // the more linked doubt is looked up before the other one (if that one is at all)
  readonly whole?: readonly [string, string];  // a phrase is looked up whole, then by this part
  readonly withWord?: boolean;       // the subject is also searched with a word ("Wu-Tang Clan albums")
  readonly doubts?: readonly string[]; // these become doubts when the brain doesn't know them (prefixes, for word forms)
  readonly deep?: boolean;           // a doubt raised under another doubt
  readonly never?: readonly string[]; // said plainly (not as "I think"), these are untrue
};
// word pages every case can read; short, made up for these checks
const WORDS: Record<string, string> = {
  "wiktionary:group": "A group is a number of people or things that are together.",
  "wiktionary:music group": "A music group is a group of people who play or sing music together.",
  "wiktionary:music": "Music is sounds that people make with voices or instruments.",
  "wiktionary:make": "To make is to create or build something.",
  "wiktionary:release": "To release is to make a record or film available to the public.",
  "wiktionary:perform": "To perform is to sing, play music or act in front of people.",
  "wiktionary:rap": "To rap is to say words in a fast rhythm over a beat.",
  "wiktionary:album": "An album is a group of songs that are released together.",
  "wiktionary:band": "A band is a group of people who play music together.",
  "wiktionary:painter": "A painter is a person who paints pictures.",
  "wiktionary:record label": "A record label is a company that sells and releases music.",
  "wiktionary:teacher": "A teacher is a person who helps people learn.",
  "wiktionary:furniture": "Furniture is things like tables, chairs and beds.",
};
const MAKE = ["make", "makes", "made", "making"];
const CASES: Case[] = [
  {
    name: "goal", question: "Does Wu-Tang Clan make hip hop?", subject: "Wu-Tang Clan", acts: MAKE, object: "hip hop", yes: "may",
    pages: {
      "wikipedia:wu-tang clan": "Wu-Tang Clan is an American hip hop group from Staten Island, New York City. The group released its first album in 1993. Its members rap and perform on stage.",
      "wikipedia:hip hop": "Hip hop is a kind of music that began in New York City. Hip hop music is made with beats and rapping.",
    },
    before: ["hip hop", "staten island"], whole: ["hip hop group", "hip hop"], withWord: true, doubts: ["hip hop", "releas", "perform"], deep: true,
    never: ["Wu-Tang Clan (is|are) an? (record label|company)", "Wu-Tang Clan (is|are) from (Manhattan|Brooklyn)"],
  },
  {
    name: "label", question: "Does Moonbell Records make music?", subject: "Moonbell Records", acts: MAKE, object: "music", yes: "never",
    pages: { "wikipedia:moonbell records": "Moonbell Records is a record label from Bristol. It releases albums by many bands." },
    doubts: ["record label", "releas"], never: ["Moonbell Records (makes|made|make) (music|albums|songs)", "It (makes|made) (music|albums)"],
  },
  {
    name: "no link", question: "Does Nell Ashgrove make furniture?", subject: "Nell Ashgrove", acts: MAKE, object: "furniture", yes: "never",
    pages: { "wikipedia:nell ashgrove": "Nell Ashgrove is a teacher from Leeds. Her brother makes furniture in York." },
    never: ["Nell Ashgrove (makes|made|make) furniture", "She (makes|made) furniture"],
  },
  {
    name: "unseen band", question: "Does the Larkin Four play jazz?", subject: "Larkin Four", acts: ["play", "plays", "played", "playing"], object: "jazz", yes: "may",
    pages: {
      "wikipedia:larkin four": "The Larkin Four is a jazz band from Leeds. The band plays in clubs in the north of England.",
      "wikipedia:jazz": "Jazz is a kind of music that began in New Orleans.",
    },
    before: ["jazz", "leeds"], doubts: ["jazz"], never: ["Larkin Four (is|are) from (New Orleans|York)"],
  },
  {
    name: "unseen painter", question: "Does Ivo Brannick paint pictures?", subject: "Ivo Brannick", acts: ["paint", "paints", "painted", "painting"], object: "pictures", yes: "must",
    pages: { "wikipedia:ivo brannick": "Ivo Brannick is a Welsh painter. He lives in Cardiff." },
    before: ["painter", "cardiff"], doubts: ["painter"], never: ["Ivo Brannick (is|was) a (teacher|singer)"],
  },
];
const extra = process.env.BIGGER_WEB_CASES;
const ALL: Case[] = extra === undefined ? CASES : [...CASES, ...(JSON.parse(readFileSync(extra, "utf8")) as Case[])];

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const keys = Object.keys(b.model).join(","), links = b.model.links.length, lastLink = b.model.links[links - 1];
const said = (r: Ran) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const ARTICLES = new Set(["a", "an", "the"]), NOT = new Set(["not", "never", "no", "isn't", "doesn't", "don't", "didn't", "wasn't", "aren't", "cannot", "can't"]);
const PRONOUN = new Set(["it", "he", "she", "they"]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9'\- ]/g, " ").split(/\s+/).filter((w) => w !== "" && !ARTICLES.has(w));
const key = (a: Ask) => `${a.site}:${words(a.words).join(" ")}`;
const has = (t: string, p: string) => words(t).join(" ").includes(words(p).join(" "));
// the saved pages: a looser match only for word forms on Wiktionary, the way its pages lead to the base word
const forms = (k: string) => [k, k.replace(/(ing|ed|es|s|d)$/, ""), k.replace(/(ing|ed)$/, "e")];
const opener = (pages: Record<string, string>, asked: Ask[], limited = () => false): Open => async (a) => {
  asked.push(a);
  if (limited()) return { error: "The site is busy. Try again later." };
  const k = key(a), found = (a.site === "wiktionary" ? forms(k) : [k]).find((f) => pages[f] !== undefined);
  if (found === undefined) return { error: "No page with that name." };
  const title = found.slice(found.indexOf(":") + 1).replace(/ /g, "_");
  return a.site === "wikipedia"
    ? { text: pages[found]!, source: "Simple English Wikipedia", link: `https://simple.wikipedia.org/wiki/${title}` }
    : { text: pages[found]!, source: "Simple English Wiktionary", link: `https://simple.wiktionary.org/wiki/${title}` };
};
/** Everything a reply quotes from a source ("Wikipedia says …") is in a page it read, from the start of one sentence:
 * words may be left out, never added, and never a "not". Only It, He, She or They may be said with the page's name. */
const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).filter((s) => s.trim() !== "");
const within = (clause: string[], line: string[]) => {
  if (clause[0] !== line[0]) return false; // a quote starts where the page's sentence starts
  let j = 0;
  for (const w of line) { if (j < clause.length && w === clause[j]) j++; else if (j > 0 && j < clause.length && NOT.has(w)) return false; }
  return j === clause.length;
};
const quotes = (reply: string) => [...reply.matchAll(/(Wikipedia|Wiktionary) says (?!about\b)(?:that )?(.*?)(?=,? and (?:Simple English )?(?:Wikipedia|Wiktionary) says|[.;!?](?:\s|$)|$)/g)].map((m) => ({ site: m[1]!.toLowerCase(), clause: m[2]! }));
const quotedRight = (reply: string, read: { site: string; title: string; text: string }[]) => quotes(reply).filter((q) => !read.some((p) => p.site === q.site && sentences(p.text).some((s) => {
  const c = words(q.clause), l = words(s);
  return within(c, l) || (PRONOUN.has(l[0] ?? "") && within(c, [...words(p.title), ...l.slice(1)])); // "It releases …" may be said with the page's name
})));
type Placed = { item: Item; parent: Item | null; depth: number; underDoubt: boolean };
const place = (items: readonly Item[], parent: Item | null = null, depth = 0, underDoubt = false): Placed[] =>
  items.flatMap((i) => [{ item: i, parent, depth, underDoubt }, ...place(i.subs, i, depth + 1, underDoubt || i.doubt !== undefined)]);
const line = (i: Item, d = "  "): string[] => [`${d}[${i.done ? "x" : " "}] ${i.say}${i.doubt !== undefined ? ` {doubt: ${i.doubt}}` : ""}${i.note ? ` -- ${i.note}` : ""}`, ...i.subs.flatMap((s) => line(s, d + "    "))];
const show = (t: Task | undefined) => t === undefined ? "no list" : [`(${t.state})`, ...t.items.flatMap((i) => line(i))].join("\n");
/** A word the brain doesn't know: a plain chat can't say what it is. */
const unknown = (w: string) => { const r = new Chat(b).run(`What is ${w}?`); return r.says.length === 0 || said(r).startsWith("I don't know"); };
const hedged = (s: string) => /\b(I think|maybe|I'm not sure|I don't know)\b/i.test(s);
const ANSWERS = ["Yes.", "Maybe.", "I don't know."];

async function ask(c: Chat, line: string): Promise<{ text: string; r: Ran | null; err: string }> {
  try { const r = await look(c, line); return { text: said(r), r, err: "" }; } catch (e) { return { text: "", r: null, err: (e as Error).message }; }
}

async function run(k: Case) {
  const n = k.name, asked: Ask[] = [], pages = { ...WORDS, ...k.pages };
  const c = webChat(b, opener(pages, asked));
  const { text, r, err } = await ask(c, k.question);
  const t = tasksOf(c).at(-1), facts = factsOf(c), keysAsked = asked.map(key);
  const read = asked.flatMap((a) => { const f = (a.site === "wiktionary" ? forms(key(a)) : [key(a)]).find((x) => pages[x] !== undefined); return f === undefined ? [] : [{ site: a.site, title: f.slice(f.indexOf(":") + 1), text: pages[f]!, url: f }]; });
  log.push(`== ${n}\n> ${k.question}\n  ${text || err}`, `  asked: ${keysAsked.join(" | ")}`, show(t), ...facts.map((f) => `  fact: ${f.subject} / ${f.link} / ${f.object} (${f.source} ${f.url})`));
  const answer = ANSWERS.find((a) => text.startsWith(a));
  // the answer
  check(`${n}: runs end to end in web search mode`, r !== null, err);
  check(`${n}: ends in Yes., Maybe. or I don't know.`, answer !== undefined, text);
  check(`${n}: names its source`, /Wikipedia|Wiktionary/.test(text), text);
  const wrong = quotedRight(text, read);
  check(`${n}: what it says a source says is in a page it read (nothing added, no "not" left out; a yes or maybe quotes one)`, (answer === "I don't know." || quotes(text).length > 0) && wrong.length === 0, wrong.map((q) => q.clause).join(" / ") || text);
  const untrue = sentences(text).filter((s) => !hedged(s) && (k.never ?? []).some((p) => new RegExp(p, "i").test(s)));
  check(`${n}: says nothing untrue`, text !== "" && untrue.length === 0, untrue.join(" / "));
  if (k.yes === "never") check(`${n}: never yes, the pages don't prove it`, text !== "" && answer !== "Yes.", text);
  if (k.yes === "must") check(`${n}: the pages prove it step by step, so yes, with each step's source`, answer === "Yes." && quotes(text).length >= 2, text);
  if (answer === "Yes.") check(`${n}: a yes is backed by a fact about the subject in the notepad`, facts.some((f) => has(f.subject, k.subject)), facts.map((f) => f.subject).join(" / "));
  // the searches
  check(`${n}: the first lookup is the subject, on Wikipedia`, asked[0]?.site === "wikipedia" && has(asked[0].words, k.subject) && words(asked[0].words).length === words(k.subject).length, keysAsked.join(" | "));
  check(`${n}: only search words are sent, never the question`, asked.length > 0 && asked.every((a) => !/[?]/.test(a.words) && words(a.words).length <= 6 && !has(a.words, k.question)), keysAsked.join(" | "));
  check(`${n}: no more than ${CAP} lookups, none twice`, asked.length > 0 && asked.length <= CAP && new Set(keysAsked).size === keysAsked.length, keysAsked.join(" | "));
  const at = (w: string) => asked.findIndex((a) => has(a.words, w) && !has(a.words, k.subject));
  if (k.before) { const [a, z] = k.before; check(`${n}: the most linked doubt first: ${a} is looked up before ${z}`, at(a) >= 0 && (at(z) === -1 || at(a) < at(z)), keysAsked.join(" | ")); }
  if (k.whole) { const [w, p] = k.whole, iw = keysAsked.findIndex((x) => x.endsWith(`:${w}`)), ip = keysAsked.findIndex((x, i) => i > iw && x.endsWith(`:${p}`)); check(`${n}: "${w}" is looked up whole, then by its part "${p}"`, iw >= 0 && ip > iw, keysAsked.join(" | ")); }
  if (k.withWord) check(`${n}: the subject is also searched with a word`, asked.slice(1).some((a) => has(a.words, k.subject) && words(a.words).length > words(k.subject).length), keysAsked.join(" | "));
  // the list: a tree of doubts
  const all = place(t?.items ?? []), doubts = all.filter((p) => p.item.doubt !== undefined);
  check(`${n}: the first doubt is the subject`, doubts[0] !== undefined && has(doubts[0].item.doubt!, k.subject), show(t));
  for (const w of (k.doubts ?? []).filter(unknown)) check(`${n}: "${w}" is not known, so it becomes a doubt`, doubts.some((p) => words(p.item.doubt!).some((x) => x.startsWith(w)) || has(p.item.doubt!, w)), show(t));
  if (k.deep) check(`${n}: a doubt raised under another doubt (the list is a tree)`, doubts.some((p) => p.underDoubt && p.depth >= 2), show(t));
  // found in the parent's words, its short result, the question, or a page the parent looked up
  const pagesOf = (i: Item | null) => i?.doubt === undefined ? "" : read.filter((x) => has(x.title, i.doubt!)).map((x) => x.text).join(" ");
  // a phrase's parts share a word with it ("hip hop group": "music group", "group")
  const foundIn = (t: string, d: string) => has(t, d) || words(d).some((w) => words(t).includes(w));
  const lost = doubts.filter((p) => !foundIn(`${p.parent?.say ?? ""} ${p.parent?.note ?? ""} ${p.parent?.doubt ?? ""} ${k.question} ${pagesOf(p.parent)}`, p.item.doubt!));
  check(`${n}: each doubt sits under the item that found it`, doubts.length > 0 && lost.length === 0, lost.map((p) => p.item.doubt).join(" / ") || show(t));
  const mute = doubts.filter((p) => p.item.done && (p.item.note ?? "") === "");
  check(`${n}: a finished doubt hands its answer up`, doubts.some((p) => p.item.done) && mute.length === 0, show(t));
  // the notepad
  const bad = facts.filter((f) => { const p = read.find((x) => f.url.endsWith(`/${x.title.replace(/ /g, "_")}`)); return p === undefined || !/Wikipedia|Wiktionary/.test(f.source) || !words(`${f.subject} ${f.object}`).every((w) => words(p.text).includes(w) || words(p.title).includes(w)); });
  check(`${n}: what it read is kept as facts, each with the page it came from`, facts.length > 0 && bad.length === 0, bad.map((f) => `${f.subject} / ${f.link} / ${f.object} (${f.url})`).join("\n     ") || "no facts");
  if (answer !== "Yes.") {
    const guess = facts.filter((f) => has(f.subject, k.subject) && k.acts.some((a) => words(f.link).includes(a)) && has(f.object, k.object));
    check(`${n}: a maybe or I don't know is not stored as a fact`, guess.length === 0, guess.map((f) => `${f.subject} ${f.link} ${f.object}`).join(" / "));
  }
  return { c, asked, answer };
}

for (const k of ALL) await run(k);

// a "maybe" never counts as a proven link later: ask again in the same chat with the web closed
log.push("== asked again, the web closed");
{
  const asked: Ask[] = []; let closed = false;
  const k = CASES[1]!, c = webChat(b, opener({ ...WORDS, ...k.pages }, asked, () => closed));
  await ask(c, k.question); closed = true;
  const again = await ask(c, k.question);
  log.push(`> ${k.question}\n  ${again.text || again.err}`);
  check("asked again with the web closed: still never yes", again.r !== null && !again.text.startsWith("Yes."), again.text || again.err);
}
// the site is limited: a clear I don't know, nothing kept
log.push("== the site is limited");
{
  const asked: Ask[] = [], c = webChat(b, opener(WORDS, asked, () => true));
  const { text, r, err } = await ask(c, CASES[0]!.question);
  log.push(`> ${CASES[0]!.question}\n  ${text || err}`);
  check("limited: I don't know., and no fact kept", r !== null && text.startsWith("I don't know.") && factsOf(c).length === 0, text || err);
  check("limited: it doesn't keep trying", asked.length > 0 && asked.length <= CAP, `${asked.length} lookups`);
}
// the brain: page text never reaches it
check("the brain is unchanged by web search", Object.keys(b.model).join(",") === keys && b.model.links.length === links && b.model.links[links - 1] === lastLink);
check("a new chat has no facts", factsOf(new Chat(b)).length === 0);
writeFileSync(new URL("./web-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} web search checks pass`);
if (fail > 0) process.exit(1);
