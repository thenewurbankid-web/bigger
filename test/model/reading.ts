/** Reading a line, before the web: the checks for the first milestone (plain chat, no web), WS2a ("What is X?" finds
 * "X is …"), WS2b (kind and origin only from a line resolved start to end), WS2d (read the page line by line: could the
 * answer be here?) and S2a (doubts cleared in the background). Written before they are built, so they fail until then.
 * The owner's reading rule: a fact is stored only from a line resolved start to end. A line that could hold the answer
 * is worked on (its unknown words are looked up); a line that couldn't is passed over; a line still not resolved after
 * the round limit is kept aside with its doubts, and read again when they are cleared. An unknown name in the place of
 * a thing or a kind counts as resolved, marked not known yet. "What is X?" may tell the page's line straight away.
 * Saved pages only, never the network: the pages are short and made up, so no page text is copied here. The shape is
 * in web-shape.ts. reading-run.txt.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Bigger, Ran } from "../../src/model/bigger";
import { type Ask, CAP, webChat, look, idle, tasksOf, factsOf, asideOf, said, words, key, has, same, sentences, hedged, opener, unknownIn, place, show, showFact, showAside, counter } from "./web-shape";

const { check, done } = counter(); const log: string[] = [];
const b: Bigger = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const unknown = unknownIn(b);
const keys = Object.keys(b.model).join(","), links = b.model.links.length;
const thinking = (r: Ran) => r.thinking.map((s) => s.say).join(" ");
const doubtsOf = (c: Chat) => place(tasksOf(c).at(-1)?.items ?? []).filter((p) => p.item.doubt !== undefined).map((p) => p.item);
// little words are never a doubt of their own (test data, not engine words)
const LITTLE = new Set(["of", "from", "in", "on", "at", "with", "by", "for", "to", "and", "or", "who", "what", "is", "are", "a", "an", "the", "like"]);
// the words a doubt "What is a hip hop group?" is about, so it can be matched against what the brain knows
const about = (q: string) => q.replace(/^What (is|are) /, "").replace(/\?$/, "");
async function ask(c: Chat, line: string): Promise<{ text: string; r: Ran | null; err: string }> {
  try { const r = await look(c, line); return { text: said(r), r, err: "" }; } catch (e) { return { text: "", r: null, err: (e as Error).message }; }
}

// ---- taught lines read exactly as before: every page lesson, in a lesson and in a chat, against the saved replies
{
  const file = new URL("./reading-taught.json", import.meta.url), b2 = loadFrozen();
  const now = { lesson: PAGE_LESSONS.map((l) => said(b2.run(l))), chat: PAGE_LESSONS.map((l) => said(new Chat(b2).run(l))) };
  if (process.argv.includes("--save-taught")) writeFileSync(file, JSON.stringify(now, null, 1) + "\n");
  const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as typeof now : null;
  const moved = (k: "lesson" | "chat") => PAGE_LESSONS.map((l, i) => [l, before?.[k][i], now[k][i]] as const).filter(([, x, y]) => x !== y);
  for (const k of ["lesson", "chat"] as const) check(`taught lines read exactly as before (${k})`, before !== null && moved(k).length === 0, moved(k).slice(0, 3).map(([l, x, y]) => `${l}: was "${x}", now "${y}"`).join("\n     ") || "no saved replies");
  const wc = webChat(b2, opener({}, []));
  const odd = PAGE_LESSONS.filter((l) => said(wc.run(l)) !== said(new Chat(b2).run(l)));
  check("a chat in web search mode reads taught lines as a plain chat does", odd.length === 0, odd.slice(0, 3).join(" / "));
}

// ---- the first milestone: a plain chat, no web. It keeps what it can read and lists its doubts, a whole phrase first
type Typed = { line: string; keeps?: string; doubts: string[]; exact: boolean; question?: boolean };
const TYPED: Typed[] = [
  // the owner's table
  { line: "Wu-Tang Clan is a hip hop group.", keeps: "Wu-Tang Clan is a hip hop group", doubts: ["What is a hip hop group?"], exact: true },
  { line: "Hip hop is a genre of music.", keeps: "Hip hop is a genre of music", doubts: ["What is a genre?", "What is music?"], exact: true },
  { line: "Wu-Tang Clan released an album.", keeps: "Wu-Tang Clan did something with an album", doubts: ["What is released?", "What is an album?"], exact: true },
  { line: "Does Wu-Tang Clan make hip hop?", question: true, doubts: ["What is Wu-Tang Clan?", "What is hip hop?", "What is make?"], exact: true },
  // the first result's table: these doubts at least
  { line: "Hip hop is music.", keeps: "Hip hop is music", doubts: ["What is music?"], exact: true },
  { line: "Rapping is a type of vocals, like singing.", doubts: ["What are vocals?"], exact: false },
  { line: "GZA started the group.", doubts: ["What is GZA?"], exact: false },
  // the same shapes, subjects the builders haven't seen
  { line: "The Larkin Four is a jazz band.", keeps: "The Larkin Four is a jazz band", doubts: ["What is a jazz band?"], exact: true },
  { line: "Moss is a type of plant.", keeps: "Moss is a type of plant", doubts: ["What is a type?", "What is a plant?"], exact: true },
  { line: "Ivo Brannick painted a mural.", keeps: "Ivo Brannick did something with a mural", doubts: ["What is painted?", "What is a mural?"], exact: true },
  { line: "Does Nell Ashgrove teach art?", question: true, doubts: ["What is Nell Ashgrove?", "What is art?", "What is teach?"], exact: true },
];
log.push("== plain chat");
for (const t of TYPED) {
  const c = new Chat(b), before = c.pad.model.links.length, r = c.run(t.line);
  const listed = doubtsOf(c).map((i) => i.say), want = t.doubts.filter((q) => unknown(about(q)));
  const shown = `${said(r)} ${thinking(r)} ${place(tasksOf(c).at(-1)?.items ?? []).map((p) => p.item.say).join(" ")}`;
  log.push(`> ${t.line}\n  ${said(r)}`, show(tasksOf(c).at(-1)));
  const n = `"${t.line}"`;
  if (t.exact) check(`${n}: the doubts it lists are ${want.join(" ") || "none"}`, listed.join(" ") === want.join(" "), listed.join(" ") || "no doubts listed");
  else check(`${n}: it lists ${want.join(" ")}`, want.every((q) => listed.includes(q)), listed.join(" ") || "no doubts listed");
  const little = doubtsOf(c).filter((i) => (i.doubt ?? "").split(/\s+/).every((w) => LITTLE.has(w.toLowerCase())));
  check(`${n}: no doubt about a little word alone`, listed.length > 0 && little.length === 0, little.map((i) => i.say).join(" / "));
  if (t.keeps !== undefined) {
    check(`${n}: it keeps "${t.keeps}" on the chat's notepad, and says so`, c.pad.model.links.length > before && shown.includes(t.keeps), shown);
  }
  if (t.question) {
    check(`${n}: a question, so nothing is kept`, c.pad.model.links.length === before && !/Are you asking me or telling me/.test(said(r)), said(r));
    check(`${n}: the list starts with the subject`, listed[0] === t.doubts[0], listed.join(" ") || "no doubts listed");
  }
}
{ // the asked thing is one name, however many words
  for (const [line, name] of [["What is Wu-Tang Clan?", "Wu-Tang Clan"], ["What is the Larkin Four?", "Larkin Four"]] as const) {
    const r = new Chat(b).run(line), s = said(r);
    log.push(`> ${line}\n  ${s}`);
    check(`"${line}": "${name}" is read as one name`, s !== "" && !/could not read/.test(s) && (s.startsWith("I don't know") || has(s, name)), s);
  }
}

// ---- WS2a: "What is X?" on saved text: the first "X is …" line, in the page's words, with its source
// open: a word in the answer line that is not resolved while untaught, so the line is told but not stored
type Found = { name: string; question: string; page: string; text: string; answer: string | null; open?: string; never?: string };
const FOUND: Found[] = [
  { name: "plain", question: "What is the Larkin Four?", page: "larkin four", text: "The Larkin Four is a jazz band from Leeds. The band plays in clubs in the north.", answer: "The Larkin Four is a jazz band from Leeds.", open: "from" },
  { name: "no The, small letters", question: "What is larkin four?", page: "larkin four", text: "The Larkin Four is a jazz band from Leeds. The band plays in clubs in the north.", answer: "The Larkin Four is a jazz band from Leeds.", open: "from" },
  { name: "are", question: "What are the Tidewater Boys?", page: "tidewater boys", text: "The Tidewater Boys are a folk band from Cork. They play at weddings.", answer: "The Tidewater Boys are a folk band from Cork.", open: "from" },
  { name: "is not", question: "What is Kestrel Hall?", page: "kestrel hall", text: "Kestrel Hall is not a school. Kestrel Hall is a library in Hull.", answer: "Kestrel Hall is not a school.", open: "not", never: "Kestrel Hall is a school" },
  { name: "is touring", question: "What is Pell Arden?", page: "pell arden", text: "Pell Arden is touring in Spain this year. Pell Arden is a singer from Cork.", answer: "Pell Arden is a singer from Cork.", open: "from", never: "Pell Arden is touring" },
  { name: "no such line", question: "What is Ottery Mill?", page: "ottery mill", text: "Ottery Mill makes paper. It began long ago.", answer: null },
];
log.push("== What is X?");
for (const f of FOUND) {
  const asked: Ask[] = [], c = webChat(b, opener({ [`wikipedia:${f.page}`]: f.text }, asked));
  const { text, r, err } = await ask(c, f.question); const first = asked.length;
  const n = `What is X? (${f.name})`, facts = factsOf(c), x = f.page;
  log.push(`> ${f.question}\n  ${text || err}`, show(tasksOf(c).at(-1)), ...facts.map((q) => `  fact: ${showFact(q)}`));
  check(`${n}: runs`, r !== null, err);
  if (f.answer === null) {
    check(`${n}: no "X is" line, so I don't know.`, text.startsWith("I don't know."), text || err);
    check(`${n}: nothing kept`, r !== null && facts.length === 0, facts.map(showFact).join(" / "));
    continue;
  }
  check(`${n}: answers with the page's own line, "${f.answer}"`, text.startsWith(f.answer), text || err);
  check(`${n}: names its source`, /Wikipedia/.test(text), text);
  check(`${n}: the answer needs one lookup, and no doubt is looked up before it`, first >= 1 && asked.slice(0, first).every((a) => a.site === "wikipedia" && same(a.words, x)), asked.map(key).join(" | "));
  if (f.never !== undefined) check(`${n}: never "${f.never}"`, text !== "" && !sentences(text).some((s) => has(s, f.never!) && !hedged(s)), text);
  if (f.open !== undefined && unknown(f.open)) {
    const kept = facts.filter((q) => has(q.subject, x));
    check(`${n}: "${f.open}" is not taught, so the line is told but nothing is stored from it`, r !== null && kept.length === 0, kept.map(showFact).join(" / "));
  }
  // nothing is done with an "is not" or an "is touring" line as if it were the other
  if (f.never !== undefined) { const wrong = facts.filter((q) => has(`${q.subject} ${q.link} ${q.object}`, f.never!)); check(`${n}: nothing on the notepad says "${f.never}"`, r !== null && wrong.length === 0, wrong.map(showFact).join(" / ")); }
}

// ---- WS2b: kind and origin only from a line resolved start to end; an unknown kind name counts, marked not known
log.push("== kind and origin");
{
  const asked: Ask[] = [], c = webChat(b, opener({ "wikipedia:ardley": "Ardley is a place." }, asked));
  const { r, text, err } = await ask(c, "What is Ardley?"); await idle(c);
  const f = factsOf(c).filter((q) => has(q.subject, "Ardley"));
  log.push(`> What is Ardley?\n  ${text || err}`, ...f.map((q) => `  fact: ${showFact(q)}`));
  check(`"Ardley is a place." is resolved, so it is stored, with its source`, r !== null && f.some((q) => has(q.object, "place") && /Wikipedia/.test(q.source) && /Ardley/.test(q.url)), f.map(showFact).join(" / ") || "no facts");
}
{
  const asked: Ask[] = [], c = webChat(b, opener({ "wikipedia:larkin four": "The Larkin Four is a jazz band." }, asked));
  const { r, text, err } = await ask(c, "What is the Larkin Four?"); await idle(c);
  const f = factsOf(c).filter((q) => has(q.subject, "Larkin Four") && has(q.object, "jazz band"));
  log.push(`> What is the Larkin Four?\n  ${text || err}`, ...factsOf(c).map((q) => `  fact: ${showFact(q)}`));
  check(`"The Larkin Four is a jazz band." is resolved: "jazz band" is a kind's name`, r !== null && f.length > 0, factsOf(c).map(showFact).join(" / ") || "no facts");
  if (unknown("jazz band")) check(`"jazz band" is kept as a kind whose meaning is not known yet`, f.some((q) => (q.notKnown ?? []).some((w) => same(w, "jazz band"))), f.map(showFact).join(" / ") || "no facts");
}

// ---- WS2d: read the page line by line. Could the answer be in this line? No: pass it over. Yes: stay and resolve it
log.push("== line by line");
{
  const asked: Ask[] = [], q = "Who started Wu-Tang Clan?";
  const page = "Wu-Tang Clan is a hip hop group from New York City. They formed in Staten Island in 1992. GZA started the group.";
  const c = webChat(b, opener({ "wikipedia:wu-tang clan": page }, asked));
  const { text, r, err } = await ask(c, q); await idle(c);
  const facts = factsOf(c), aside = asideOf(c), first = sentences(text)[0] ?? "";
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, show(tasksOf(c).at(-1)), ...facts.map((f) => `  fact: ${showFact(f)}`), ...aside.map((a) => `  ${showAside(a)}`));
  check(`"${q}": answers GZA, plainly, with its source`, r !== null && /\bGZA\b/.test(first) && !hedged(first) && !/^(Yes|No|Maybe)\b/.test(first) && /Wikipedia/.test(text), text || err);
  check(`"${q}": says nothing untrue`, text !== "" && !sentences(text).some((s) => /\b(Staten Island|New York City|1992|they|hip hop group) started\b/i.test(s) && !hedged(s)), text);
  check(`"${q}": GZA started Wu-Tang Clan is on the notepad, from the page`, facts.some((f) => has(f.subject, "GZA") && has(f.link, "started") && has(f.object, "Wu-Tang Clan") && /Wu-Tang_Clan|wu-tang_clan/i.test(f.url)), facts.map(showFact).join(" / ") || "no facts");
  const passed = asked.filter((a) => ["hip hop group", "new york city", "from"].some((w) => has(a.words, w)));
  check(`"${q}": the first line can't hold the answer, so its words are not looked up`, r !== null && passed.length === 0, passed.map(key).join(" | "));
  check(`"${q}": a line passed over is not kept aside`, r !== null && !aside.some((a) => has(a.line, "hip hop group")), aside.map(showAside).join(" / "));
  const bad = facts.filter((f) => has(`${f.subject} ${f.object}`, "Staten Island") || has(`${f.subject} ${f.object}`, "1992"));
  check(`"${q}": nothing taken from the "formed" line while "formed" is not resolved`, r !== null && (unknown("formed") ? bad.length === 0 : true), bad.map(showFact).join(" / "));
  check(`"${q}": no more than ${CAP} lookups`, asked.length > 0 && asked.length <= CAP, `${asked.length}`);
}
{
  const asked: Ask[] = [], q = "Who started the Larkin Four?";
  const c = webChat(b, opener({ "wikipedia:larkin four": "The Larkin Four is a jazz band from Leeds. The band plays in clubs in the north." }, asked));
  const { text, r, err } = await ask(c, q); await idle(c);
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, show(tasksOf(c).at(-1)));
  check(`"${q}": no line says who, so I don't know.`, text.startsWith("I don't know."), text || err);
  check(`"${q}": nothing about who started it is kept`, r !== null && !factsOf(c).some((f) => has(f.link, "started")), factsOf(c).map(showFact).join(" / "));
  check(`"${q}": no more than ${CAP} lookups`, asked.length > 0 && asked.length <= CAP, `${asked.length}`);
}

// ---- S2a: a word that changes the truth of a line ("not", "only", "may" …) is a doubt while it is not taught.
// The line could hold the answer, so its words are looked up; none has a page here, so it can't be resolved: no fact,
// never yes, and after the round limit the line is kept aside with a doubt about that word.
type Turn = { place: string; line: string; word: string };
const TURNS: Turn[] = [
  { place: "Ardley", line: "Ardley is not a town.", word: "not" },
  { place: "Coldby", line: "Coldby has never been a town.", word: "never" },
  { place: "Dunmere", line: "Dunmere is a town if you count the farms.", word: "if" },
  { place: "Elsby", line: "Elsby is a town only in the story.", word: "only" },
  { place: "Farrow", line: "Farrow was a town.", word: "was" },
  { place: "Gilling", line: "Gilling used to be a town.", word: "used" },
  { place: "Hexley", line: "Hexley may be a town.", word: "may" },
];
log.push("== words that change the truth");
for (const t of TURNS) {
  const asked: Ask[] = [], q = `Is ${t.place} a town?`, c = webChat(b, opener({ [`wikipedia:${t.place.toLowerCase()}`]: t.line }, asked));
  const { text, r, err } = await ask(c, q); await idle(c);
  const facts = factsOf(c).filter((f) => has(f.subject, t.place)), aside = asideOf(c), n = `"${t.line}"`;
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, ...facts.map((f) => `  fact: ${showFact(f)}`), ...aside.map((a) => `  ${showAside(a)}`));
  check(`${n}: never yes`, r !== null && !text.startsWith("Yes"), text || err);
  check(`${n}: never said plainly that ${t.place} is a town`, text !== "" && !sentences(text).some((s) => has(s, `${t.place} is a town`) && !hedged(s) && !/says/.test(s)), text);
  check(`${n}: nothing stored from it`, r !== null && facts.length === 0, facts.map(showFact).join(" / "));
  if (unknown(t.word)) {
    check(`${n}: it could hold the answer, so "${t.word}" is looked up`, asked.some((a) => a.site === "wiktionary" && words(a.words).includes(t.word)), asked.map(key).join(" | "));
    check(`${n}: kept aside, with a doubt about "${t.word}"`, aside.some((a) => same(a.line, t.line) && a.doubts.some((d) => words(d).includes(t.word))), aside.map(showAside).join(" / ") || "nothing aside");
  }
}

// ---- read again once the word is learned: the right fact is stored, from the page, and the line leaves the aside
type Again = { name: string; question: string; page: string; text: string; teach: string[]; wants: { subject: string; link: string; object: string }[]; then?: string };
const AGAIN: Again[] = [
  { name: "an action word", question: "Does Tova paint pictures?", page: "tova", text: "Tova paints pictures.", teach: ["Paint is an action."],
    wants: [{ subject: "Tova", link: "paints", object: "pictures" }], then: "Yes." },
  // the line for "from" is the teacher's to write; replace this one with it if it differs (data, not code)
  { name: "from, kind and origin", question: "What is Wu-Tang Clan?", page: "wu-tang clan", text: "Wu-Tang Clan is a hip hop group from America.", teach: ["From tells the place a thing comes from."],
    wants: [{ subject: "Wu-Tang Clan", link: "is a", object: "hip hop group" }, { subject: "Wu-Tang Clan", link: "from", object: "America" }] },
];
log.push("== read again");
for (const a of AGAIN) {
  const asked: Ask[] = [], c = webChat(b, opener({ [`wikipedia:${a.page}`]: a.text }, asked)), n = `read again (${a.name})`;
  const one = await ask(c, a.question); await idle(c);
  const before = factsOf(c).filter((f) => a.wants.some((w) => has(f.subject, w.subject) && has(f.object, w.object) && has(f.link, w.link)));
  check(`${n}: before the word is learned, its fact is not stored`, one.r !== null && before.length === 0, before.map(showFact).join(" / "));
  const taught = a.teach.map((l) => c.run(l));
  check(`${n}: the chat reads ${a.teach.map((l) => `"${l}"`).join(" ")}`, taught.every((r) => r.learned.length > 0), taught.map(said).join(" / "));
  await idle(c);
  const facts = factsOf(c), missing = a.wants.filter((w) => !facts.some((f) => has(f.subject, w.subject) && has(f.link, w.link) && has(f.object, w.object) && /Wikipedia/.test(f.source) && f.url.toLowerCase().endsWith(a.page.replace(/ /g, "_"))));
  log.push(`> ${a.question}\n  ${one.text || one.err}`, `  then: ${a.teach.join(" ")}`, ...facts.map((f) => `  fact: ${showFact(f)}`), ...asideOf(c).map((x) => `  ${showAside(x)}`));
  check(`${n}: once learned, the line is read again and stored, with its source`, missing.length === 0, missing.map((w) => `${w.subject} / ${w.link} / ${w.object}`).join(" ; ") + "\n     have: " + (facts.map(showFact).join(" / ") || "no facts"));
  check(`${n}: the line is no longer aside`, one.r !== null && !asideOf(c).some((x) => same(x.line, a.text)), asideOf(c).map(showAside).join(" / "));
  const kind = a.wants.find((w) => w.link === "is a");
  if (kind !== undefined && unknown(kind.object)) check(`${n}: "${kind.object}" is stored as a kind not known yet`, facts.some((f) => has(f.object, kind.object) && (f.notKnown ?? []).some((w) => same(w, kind.object))), facts.map(showFact).join(" / ") || "no facts");
  if (a.then !== undefined) { const two = await ask(c, a.question); log.push(`> ${a.question}\n  ${two.text || two.err}`); check(`${n}: asked again, ${a.then}`, two.text.startsWith(a.then), two.text || two.err); }
}

// ---- S2a in the background: the answer first; only doubts from the answer (one link, not one more); a guess is never said as a fact
log.push("== in the background");
{
  const asked: Ask[] = [], q = "What is Wu-Tang Clan?";
  const pages = {
    "wikipedia:wu-tang clan": "Wu-Tang Clan is a hip hop group from Ardley.",
    "wiktionary:hip hop group": "A hip hop group is a music group with a crew.",
    "wiktionary:crew": "A crew is a group of people who work together.",
  };
  const c = webChat(b, opener(pages, asked));
  const { text, r, err } = await ask(c, q); const first = asked.length; await idle(c);
  log.push(`> ${q}\n  ${text || err}`, `  asked: ${asked.map(key).join(" | ")}`, show(tasksOf(c).at(-1)), ...factsOf(c).map((f) => `  fact: ${showFact(f)}`));
  check(`background: the answer comes before any background lookup`, r !== null && text.startsWith("Wu-Tang Clan is a hip hop group from Ardley.") && asked.slice(0, first).every((a) => a.site === "wikipedia" && same(a.words, "Wu-Tang Clan")), asked.map(key).join(" | "));
  check(`background: a doubt from the answer is looked up ("hip hop group")`, asked.slice(first).some((a) => same(a.words, "hip hop group")), asked.map(key).join(" | "));
  check(`background: a doubt raised by a background page is not looked up (one link, not one more)`, r !== null && !asked.some((a) => same(a.words, "crew")), asked.map(key).join(" | "));
  check(`background: no more than ${CAP} lookups`, asked.length > 0 && asked.length <= CAP, `${asked.length}`);
  check(`background: the user is not asked about a background doubt`, r !== null && !/\?/.test(text), text);
  // "Ardley" is only a guess (a place?): nothing confirmed it, so it is never said as a fact
  const guess = factsOf(c).filter((f) => has(f.subject, "Ardley") && has(f.object, "place"));
  check(`background: an unconfirmed guess is not stored as a fact`, r !== null && guess.length === 0, guess.map(showFact).join(" / "));
  for (const line of ["Is Ardley a place?", "What is Ardley?"]) {
    const s = said(c.run(line));
    log.push(`> ${line}\n  ${s}`);
    check(`background: "${line}" never says a guess as a fact`, r !== null && !s.startsWith("Yes") && !sentences(s).some((x) => has(x, "Ardley is a place") && !hedged(x)), s);
  }
}

check("the brain is unchanged by reading", Object.keys(b.model).join(",") === keys && b.model.links.length === links);
writeFileSync(new URL("./reading-run.txt", import.meta.url), log.join("\n") + "\n");
done("reading checks");
