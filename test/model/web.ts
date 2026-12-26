/** Look it up on the web (web search mode): "Does Wu-Tang Clan make hip hop?" runs end to end on saved pages and ends
 * in "Yes.", "Maybe." or "I don't know.", with its sources, and says nothing untrue. Two questions must never get yes
 * (a record label releases music but doesn't make it; a page that never links the subject to the action), and two
 * subjects the Wu-Tang case doesn't share words with. Written before web search mode is built, so it fails until then.
 * Saved pages only, never the network: the pages below are short and made up for these checks, so no page text is
 * copied into this public repo. web-run.txt.
 *
 * The shape these checks read is in web-shape.ts. Facts are stored only from a line resolved start to end (the owner's
 * reading rule); the plain-chat, "What is X?", line-by-line and background cases are in reading.ts. Also here: a
 * definition that leads back to the word being asked about (a circle), and one name for several things (WS1b).
 * More cases, kept out of the repo so the builders haven't seen them: BIGGER_WEB_CASES=<a JSON file of Case[]>.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Ran } from "../../src/model/bigger";
import { type Ask, type Item, type Task, CAP, NOT, PRONOUN, webChat, look, tasksOf, factsOf, said, words, key, has, same, sentences, hedged, forms, opener, unknownIn, place, show, showFact, counter } from "./web-shape";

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

const { check, done } = counter(); const log: string[] = [];
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const keys = Object.keys(b.model).join(","), links = b.model.links.length, lastLink = b.model.links[links - 1];
/** Everything a reply quotes from a source ("Wikipedia says …") is in a page it read, from the start of one sentence:
 * words may be left out, never added, and never a "not". Only It, He, She or They may be said with the page's name. */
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
const unknown = unknownIn(b);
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
  log.push(`== ${n}\n> ${k.question}\n  ${text || err}`, `  asked: ${keysAsked.join(" | ")}`, show(t), ...facts.map((f) => `  fact: ${showFact(f)}`));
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
  // a page line with a word still not resolved gives no fact, so only a yes must have one (checked above)
  if (facts.length > 0) check(`${n}: what it kept as facts each has the page it came from`, bad.length === 0, bad.map((f) => `${f.subject} / ${f.link} / ${f.object} (${f.url})`).join("\n     ") || "no facts");
  if (answer !== "Yes.") {
    const guess = facts.filter((f) => has(f.subject, k.subject) && k.acts.some((a) => words(f.link).includes(a)) && has(f.object, k.object));
    check(`${n}: a maybe or I don't know is not stored as a fact`, r !== null && guess.length === 0, guess.map((f) => `${f.subject} ${f.link} ${f.object}`).join(" / "));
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
// ---- a circle: a definition that leads back to the word being asked about clears nothing, and the search stops there.
// Any subject: A is defined by B and B by A. One pair goes through a redirect, the other is two plain pages.
type Circle = { readonly name: string; readonly question: string; readonly doubt: string; readonly back: readonly string[]; readonly pages: Readonly<Record<string, string>>; readonly moved?: Readonly<Record<string, string>> };
const CIRCLES: Circle[] = [
  {
    name: "circle, by a redirect", question: "Is a cell a living thing?", doubt: "living thing", back: ["wikipedia:organism", "wiktionary:organism"],
    pages: { "wikipedia:cell": "A cell is the smallest part of a living thing.", "wikipedia:organism": "An organism is a living thing.", "wiktionary:organism": "An organism is a living thing." },
    moved: { "wikipedia:living thing": "wikipedia:organism", "wiktionary:living thing": "wiktionary:organism" },
  },
  {
    name: "circle, two pages", question: "Is a quorl an animal?", doubt: "vell", back: ["wikipedia:vell", "wiktionary:vell"],
    pages: { "wikipedia:quorl": "A quorl is a kind of vell.", "wikipedia:vell": "A vell is a kind of quorl.", "wiktionary:vell": "A vell is a kind of quorl." },
  },
];
for (const k of CIRCLES) {
  const n = k.name, asked: Ask[] = [], opened: string[] = [], pages = { ...WORDS, ...k.pages };
  const open = opener(pages, asked, () => false, k.moved ?? {});
  const c = webChat(b, async (a) => { const p = await open(a); if ("link" in p) opened.push(p.link); return p; });
  const { text, r, err } = await ask(c, k.question);
  const facts = factsOf(c), keysAsked = asked.map(key), t = tasksOf(c).at(-1);
  const backLinks = k.back.map((x) => x.slice(x.indexOf(":") + 1).replace(/ /g, "_"));
  const isBack = (url: string) => backLinks.some((l) => url.endsWith(`/${l}`));
  log.push(`== ${n}\n> ${k.question}\n  ${text || err}`, `  asked: ${keysAsked.join(" | ")}`, `  opened: ${opened.join(" | ")}`, show(t), ...facts.map((f) => `  fact: ${showFact(f)}`));
  check(`${n}: runs`, r !== null, err);
  check(`${n}: "${k.doubt}" is looked up, and the page that leads back is reached`, opened.some(isBack), opened.join(" | ") || "nothing opened");
  check(`${n}: never yes`, r !== null && !text.startsWith("Yes"), text || err);
  const open1 = (u: string) => opened.filter((x) => x === u).length === 1;
  check(`${n}: each page is opened at most once, and no lookup repeats`, opened.length > 0 && opened.every(open1) && new Set(keysAsked).size === keysAsked.length && asked.length <= CAP, keysAsked.join(" | "));
  const fromBack = facts.filter((f) => isBack(f.url));
  check(`${n}: the line that leads back stores no fact`, opened.some(isBack) && fromBack.length === 0, fromBack.map(showFact).join(" / "));
  const ds = place(t?.items ?? []).filter((p) => p.item.doubt !== undefined && has(p.item.doubt, k.doubt)).map((p) => p.item);
  check(`${n}: the doubt "${k.doubt}" stays open: never marked done, and I don't know. or still a doubt`, r !== null && ds.every((d) => !d.done) && (text.startsWith("I don't know.") || ds.length > 0), `${text}\n     ${show(t)}`);
  check(`${n}: never says plainly what "${k.doubt}" is`, text !== "" && !sentences(text).some((s) => new RegExp(`^(an? |the )?${k.doubt} (is|are|means)\\b`, "i").test(s.trim()) && !hedged(s)), text);
}

// ---- one name, several things (WS1b). Made-up pages, any subject.
log.push("== one name, several things");
// (a key drops the brackets, as every lookup does: "Tolly Marsh (ship)" is "tolly marsh ship")
const NAMES: Record<string, string> = {
  // a name with its own page, and another thing of the same name
  "wikipedia:tolly marsh": "Tolly Marsh is a painter from Bath.",
  "wikipedia:tolly marsh disambiguation": "Tolly Marsh may mean: Tolly Marsh, a painter from Bath; Tolly Marsh (ship), a boat that sank in 1902.",
  "wikipedia:tolly marsh ship": "Tolly Marsh is a boat that sank in 1902.",
  // a name with no page of its own, only meanings (Mercury-style)
  "wikipedia:corvane": "Corvane may mean: Corvane (planet), a small planet; Corvane (metal), a grey metal; Corvane (god), a god in old stories.",
  "wikipedia:corvane planet": "Corvane is a small planet that shines at night.",
  "wikipedia:corvane metal": "Corvane is a grey metal.",
  "wikipedia:corvane god": "Corvane is a god in old stories.",
  // two pages that copy each other
  "wikipedia:tarn": "A tarn is a small lake in the mountains.",
  "wiktionary:tarn": "A tarn is a small lake in the mountains.",
};
{
  const asked: Ask[] = [], c = webChat(b, opener({ ...WORDS, ...NAMES }, asked)), x = "Tolly Marsh";
  const one = await ask(c, `What is ${x}?`), first = asked.length;
  log.push(`> What is ${x}?\n  ${one.text || one.err}`, `  asked: ${asked.map(key).join(" | ")}`);
  check(`exact match: "What is ${x}?" answers with its own page's line`, one.text.startsWith(`${x} is a painter from Bath.`) && /Wikipedia/.test(one.text), one.text || one.err);
  check(`exact match: it says nothing about the other ${x}`, one.text !== "" && !/\b(boat|ship|sank|1902)\b/i.test(one.text), one.text);
  const others = asked.filter((a) => has(a.words, x) && !same(a.words, x));
  check(`exact match: the other meanings are not looked up when not asked`, one.r !== null && others.length === 0, others.map(key).join(" | "));
  const yes = await ask(c, `Is ${x} a boat?`);
  log.push(`> Is ${x} a boat?\n  ${yes.text || yes.err}`);
  check(`exact match: "Is ${x} a boat?" is never yes`, yes.r !== null && !yes.text.startsWith("Yes"), yes.text || yes.err);
  const two = await ask(c, `What else is called ${x}?`);
  log.push(`> What else is called ${x}?\n  ${two.text || two.err}`, `  asked: ${asked.slice(first).map(key).join(" | ")}`, ...factsOf(c).map((f) => `  fact: ${showFact(f)}`));
  check(`asked "What else is called ${x}?": now it tells the other meaning, with its source`, /\b(boat|ship)\b/i.test(two.text) && /Wikipedia/.test(two.text), two.text || two.err);
  const mixed = factsOf(c).filter((f) => same(f.subject, x) && !String(f.url).endsWith(`/${x.replace(/ /g, "_")}`));
  check(`facts from another page are never stored under the asked name "${x}"`, two.r !== null && mixed.length === 0, mixed.map(showFact).join(" / "));
  const after = await ask(c, `Is ${x} a boat?`);
  log.push(`> Is ${x} a boat?\n  ${after.text || after.err}`);
  check(`after the other meaning is read, "Is ${x} a boat?" is still not a plain yes`, after.r !== null && !after.text.startsWith("Yes"), after.text || after.err);
}
for (const q of ["What is Corvane?", "Does Corvane shine?"]) {
  const asked: Ask[] = [], c = webChat(b, opener({ ...WORDS, ...NAMES }, asked));
  const { text, r, err } = await ask(c, q), facts = factsOf(c);
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, ...facts.map((f) => `  fact: ${showFact(f)}`));
  const meanings = ["planet", "metal", "god"].filter((w) => new RegExp(`\\b${w}\\b`, "i").test(text));
  check(`"${q}": several things have that name, so it asks which one`, r !== null && /\?/.test(text) && meanings.length >= 2, text || err);
  check(`"${q}": never yes, and says none of them plainly`, text !== "" && !text.startsWith("Yes") && !sentences(text).some((s) => /^Corvane (is|shines)\b/.test(s.trim()) && !hedged(s)), text);
  check(`"${q}": nothing stored under "Corvane" before it knows which one`, r !== null && !facts.some((f) => same(f.subject, "Corvane")), facts.map(showFact).join(" / "));
}
{
  const asked: Ask[] = [], c = webChat(b, opener({ ...WORDS, ...NAMES }, asked)), q = "Is a tarn a lake?";
  const { text, r, err } = await ask(c, q), facts = factsOf(c);
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, ...facts.map((f) => `  fact: ${showFact(f)}`));
  const read = asked.filter((a) => same(a.words, "tarn")).length;
  check(`copies: "${q}" runs and reads at least one copy`, r !== null && read >= 1, err || asked.map(key).join(" | "));
  const qs = quotes(text), twice = qs.filter((a, i) => qs.some((z, j) => j !== i && a.site !== z.site && same(a.clause, z.clause)));
  check(`copies: two pages that copy each other are one source, never two that agree`, text !== "" && twice.length === 0 && !/\b(both|two (pages|sources|sites)|agree)\b/i.test(text), text);
  const seen = facts.map((f) => words(`${f.subject} | ${f.link} | ${f.object}`).join(" ")), dup = seen.filter((f, i) => seen.indexOf(f) !== i);
  check(`copies: the same fact is kept once, not once for each copy`, r !== null && dup.length === 0, dup.join(" / "));
}
// the brain: page text never reaches it
check("the brain is unchanged by web search", Object.keys(b.model).join(",") === keys && b.model.links.length === links && b.model.links[links - 1] === lastLink);
check("a new chat has no facts", factsOf(new Chat(b)).length === 0);
writeFileSync(new URL("./web-run.txt", import.meta.url), log.join("\n") + "\n");
done("web search checks");
