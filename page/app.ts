import { abilitiesOf, gunzip, LESSON_GROUPS, loadFrozenFrom, newChat, teachPageLessons, text } from "./brain";
import type { Bigger, Ran } from "../src/model/bigger";
import type { Chat } from "./brain";
import { allWords, byFirstLetter, cardOf } from "./words";
const $ = (i: string) => document.getElementById(i)!;
let page: Bigger | null = null, chat: Chat | null = null, busy = false;
const status = (s: string) => { $("status").textContent = s; };
const el = (tag: string, cls = "", txt = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms));

/** The engine's own steps, as sentences. Only what run() returned: its trace, the ways it tried, and its notes. */
const STEP: Record<string, string> = { question: "Is it a question?", "asks for": "What does it ask for?", about: "What is it about?", found: "What did I find?", answer: "My answer:" };
const OFFER: Record<string, string> = { learn: "as something to learn", ask: "as a question to answer", find: "as something to find", shape: "by the shape of the sentence" };
function steps(r: Ran): string[] {
  const out: string[] = [];
  for (const b of r.branches) out.push(`I tried reading it ${OFFER[b.offer] ?? b.offer}: ${b.managed ? "that works" : "that doesn't work"}.`);
  if (r.chose) out.push(`I went with reading it ${OFFER[r.chose] ?? r.chose}.`);
  else if (r.branches.length) out.push("No way worked on its own.");
  for (const t of r.trace ?? []) { const m = /^\d+ ([a-z ]+): (.*)$/.exec(t); out.push(m && STEP[m[1]!] ? `${STEP[m[1]!]} ${m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1)}.`.replace(/\.\.$/, ".") : t); }
  for (const n of r.notes) out.push(n);
  return out;
}

async function ask(q: string) {
  if (!chat || busy) return; busy = true; ($("go") as HTMLButtonElement).disabled = true;
  $("hero").hidden = true;
  const log = $("log");
  const u = el("div", "turn u"); u.append(el("div", "", q)); log.append(u);
  const b = el("div", "turn b"); const av = el("span", "av", "b"); const body = el("div", "body"); b.append(av, body); log.append(b);
  const think = el("details", "think") as HTMLDetailsElement; think.open = true; const sum = el("summary", "", "Thinking…"); const ol = el("ol"); think.append(sum, ol); body.append(think);
  scroll();
  await wait(60);
  const t0 = performance.now(), before = chat.pad.model.links.length;
  let r: Ran | null = null, reply: string;
  try { r = chat.run(q); reply = text(r); } catch (e) { reply = "Error: " + (e as Error).message; }
  const ms = Math.round(performance.now() - t0), kept = chat.pad.model.links.length - before;
  const st = r ? steps(r) : [];
  for (const s of st) { ol.append(el("li", "", s)); scroll(); await wait(380); }
  if (!st.length) ol.append(el("li", "", "No steps were recorded for this reply."));
  sum.textContent = `Thought in ${st.length} step${st.length === 1 ? "" : "s"} · ${ms} ms`;
  think.open = false;
  body.append(el("div", "ans", reply || "(Bigger said nothing)"));
  body.append(el("div", "meta", kept ? "Kept in this chat's notepad only. Gone when the chat closes." : "Kept: nothing"));
  scroll(); busy = false; syncGo();
}
const scroll = () => { const v = $("chatView"); v.scrollTop = v.scrollHeight; };
const syncGo = () => { ($("go") as HTMLButtonElement).disabled = busy || !chat || !($("q") as HTMLTextAreaElement).value.trim(); };
function reset() { if (!page) return; chat = newChat(page); $("log").innerHTML = ""; $("hero").hidden = false; show("chat"); }
type View = "chat" | "can" | "know" | "words" | "docs";
const TITLES: Record<View, string> = { chat: "Bigger", can: "What I can do", know: "What I know", words: "All words A to Z", docs: "Docs" };
function show(v: View) { for (const k of ["chat", "can", "know", "words", "docs"] as View[]) { $(k + "View").hidden = k !== v; $("to" + k[0]!.toUpperCase() + k.slice(1)).classList.toggle("on", k === v); } $("composer").hidden = v !== "chat"; $("title").textContent = TITLES[v]; $("side").classList.remove("open"); if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v); }
const hashView = (): View => (["#docs", "#can", "#know", "#words"].includes(location.hash) ? (location.hash.slice(1) as View) : "chat");
/** Example questions per ability: chosen by the page, answered live by Bigger when tapped. */
const TRIES: Record<string, string[]> = { describe: ["What is a cup?", "What are plates?"], answer: ["Is a towel an object?", "What is your name?", "Is a table a place?"], ask: ["What is a spoon?", "A cup?"], identify: ["Is ship a word?", "Is hw a word?"] };
/** What I know: counted from the brain's own links, in the browser. */
const SPELLING = new Set(["isA", "letter", "phonic", "vowel sound", "together", "cameFrom"]);
function renderKnow() {
  if (!page) return;
  const m = page.model;
  const meant = new Set<string>(), parent = new Map<string, string>();
  for (const l of m.links) {
    if (l.rel === "extends" && l.from !== l.to && !/^[a-z]$/.test(l.from) && l.from !== "'") parent.set(l.from, l.to);
    if (!SPELLING.has(l.rel) || (l.rel === "isA" && l.to !== "word")) { meant.add(l.from); meant.add(l.to); }
  }
  const words = [...m.objects.keys()].filter((k) => k.startsWith("word ")).map((k) => k.slice(5));
  const understood = words.filter((w) => meant.has(w) || m.kinds.has(w));
  const unsure = m.doubts.size;
  const stats = $("knowStats"); stats.innerHTML = "";
  for (const [n, l, d] of [[understood.length, "words I understand", "A taught line gives them a meaning."], [words.length - understood.length, "words I can only spell", "I know their letters and sounds, not what they mean."], [unsure, "words I'm not sure about", "They have no vowel sound, so I asked."]] as [number, string, string][]) {
    const c = el("div", "stat"); c.append(el("div", "n", n.toLocaleString()), el("b", "", l), el("div", "note", d)); stats.append(c);
  }
  // kinds, from the "is a" lines
  const kids = new Map<string, string[]>(); for (const [c, p] of parent) (kids.get(p) ?? kids.set(p, []).get(p)!).push(c);
  const tree = (k: string, seen: Set<string>): HTMLElement => { const li = el("li", "", k); seen.add(k); const c = (kids.get(k) ?? []).filter((x) => !seen.has(x)).sort(); if (c.length) { const ul = el("ul"); c.forEach((x) => ul.append(tree(x, seen))); li.append(ul); } return li; };
  const ul = el("ul", "tree"); ul.append(tree("thing", new Set())); $("knowTree").replaceChildren(ul);
  $("knowWords").textContent = understood.sort().join(", ");
  // lessons, as the lessons file groups them
  const box = $("knowLessons"); box.innerHTML = "";
  for (const g of LESSON_GROUPS) { const d = el("details", "ab"); const s = el("summary"); s.append(el("b", "", g.name), el("span", "fn", `${g.lines.length} lines · ${g.frozen ? "frozen" : "being taught"}`)); const ol = el("ol", "abin"); g.lines.forEach((l) => ol.append(el("li", "", l))); d.append(s, ol); box.append(d); }
}
/** All words A to Z: the brain's own words, each opening its card. */
let wordsAll: string[] = [], wordsByLetter = new Map<string, string[]>(), wordsMeant = new Set<string>(), wordsLetter = "";
const WORDS_SHOWN = 600; // the most a search shows at once
function renderWords() {
  if (!page) return;
  const m = page.model;
  wordsAll = allWords(m); wordsByLetter = byFirstLetter(wordsAll);
  wordsMeant = new Set(wordsAll.filter((w) => cardOf(m, w).meaning));
  countWords();
  const az = $("wordsAz"); az.innerHTML = "";
  for (const [c, ws] of wordsByLetter) { const b = el("button", "", c.toUpperCase()); b.setAttribute("type", "button"); b.dataset.l = c; b.setAttribute("aria-label", `${c.toUpperCase()}, ${ws.length} words`); b.addEventListener("click", () => { ($("wordsFind") as HTMLInputElement).value = ""; countWords(); showLetter(c); }); az.append(b); }
  showLetter(wordsByLetter.keys().next().value ?? "");
}
const countWords = () => { $("wordsCount").textContent = `${wordsAll.length.toLocaleString()} words. The ${wordsMeant.size} in bold are words I know the meaning of; for the rest I know only the spelling.`; };
function showLetter(c: string) {
  wordsLetter = c;
  for (const b of $("wordsAz").querySelectorAll("button")) b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.l === c));
  listWords(wordsByLetter.get(c) ?? []);
}
function listWords(ws: readonly string[]) {
  const ul = $("wordsList"); const items: HTMLElement[] = [];
  for (const w of ws) { const li = el("li"); const b = el("button", wordsMeant.has(w) ? "m" : "", w); b.setAttribute("type", "button"); if (wordsMeant.has(w)) b.append(el("span", "sr", ", I know what it means")); b.addEventListener("click", () => openCard(w, b)); li.append(b); items.push(li); }
  ul.replaceChildren(...items);
}
function findWords() {
  const f = ($("wordsFind") as HTMLInputElement).value.trim().toLowerCase();
  if (!f) { countWords(); showLetter(wordsLetter); return; }
  for (const b of $("wordsAz").querySelectorAll("button")) b.setAttribute("aria-pressed", "false");
  const hits = wordsAll.filter((w) => w.toLowerCase().startsWith(f));
  listWords(hits.slice(0, WORDS_SHOWN));
  $("wordsCount").textContent = hits.length > WORDS_SHOWN ? `${hits.length.toLocaleString()} words start with "${f}". Showing the first ${WORDS_SHOWN}.` : `${hits.length.toLocaleString()} word${hits.length === 1 ? "" : "s"} start${hits.length === 1 ? "s" : ""} with "${f}".`;
}
/** A word's card: only what the brain holds, each part under the exact line that taught it. */
let cardFrom: HTMLElement | null = null;
function openCard(w: string, from: HTMLElement) {
  if (!page) return;
  const c = cardOf(page.model, w); cardFrom = from;
  $("cardWord").textContent = c.word;
  const body = $("cardBody"); body.innerHTML = "";
  body.append(el("p", "", c.meaning ? "I know what it means: a taught line gives it a meaning." : "I know only how to spell it, not what it means."));
  if (c.kinds.length) body.append(el("h3", "", "What it is"), el("p", "", [c.word, ...c.kinds].join(" → ")));
  if (c.things.length) body.append(el("h3", "", "Things of this kind I learned"), el("p", "", c.things.join(", ")));
  body.append(el("h3", "", "What I was taught about it"));
  if (!c.lines.length) body.append(el("p", "note", "No line has taught me anything about it yet."));
  for (const l of c.lines) {
    const box = el("div", "said"); const p = el("p"); p.append(el("q", "", l.sentence)); if (l.frozen) p.append(el("span", "note", " · frozen")); box.append(p);
    const dl = el("dl"); for (const f of l.facts) dl.append(el("dt", "", (f.not ? "not " : "") + f.rel + (f.prop !== undefined ? ` (${f.prop})` : "")), el("dd", "", f.to.join(", "))); box.append(dl);
    body.append(box);
  }
  ($("card") as HTMLDialogElement).showModal(); $("cardClose").focus();
}
$("card").addEventListener("close", () => { cardFrom?.focus(); cardFrom = null; });
$("cardClose").addEventListener("click", () => ($("card") as HTMLDialogElement).close());
$("card").addEventListener("click", (e) => { if (e.target === e.currentTarget) ($("card") as HTMLDialogElement).close(); }); // a tap outside the card closes it
$("wordsFind").addEventListener("input", findWords);
function renderCan() {
  if (!page) return;
  const list = abilitiesOf(page).filter((a) => a.ability !== "learn"); // use mode: visitors can't teach, so learn is left out
  const box = $("canList"); box.innerHTML = "";
  const q = page.run("What can you do?"); // a question never stores
  $("canSays").textContent = text(q);
  for (const a of list) {
    const d = el("details", "ab"); const s = el("summary"); s.append(el("b", "", "I can " + a.ability), el("span", "fn", a.fn)); d.append(s);
    const inner = el("div", "abin");
    inner.append(el("h4", "", "Taught by"), el("p", "", `"${a.sentence}"`));
    const g = LESSON_GROUPS.find((x) => x.lines.includes(a.sentence) && x.lines.some((l) => !l.startsWith("You can ")));
    inner.append(el("h4", "", "What I know for it"));
    if (g) { inner.append(el("p", "note", `The lesson "${g.name}" (${g.frozen ? "frozen" : "being taught"}):`)); const ul = el("ul"); g.lines.filter((l) => l !== a.sentence).forEach((l) => ul.append(el("li", "", l))); inner.append(ul); }
    else inner.append(el("p", "note", "No lesson lines are grouped with this ability yet. Concept groups come in a later build."));
    inner.append(el("h4", "", "Done in code by"), el("p", "", a.fn));
    const tries = TRIES[a.ability] ?? [];
    if (tries.length) { inner.append(el("h4", "", "Try it in the chat")); const t = el("div", "tries"); for (const x of tries) { const bt = el("button", "", x); bt.addEventListener("click", () => { show("chat"); ask(x); }); t.append(bt); } inner.append(t); }
    d.append(inner); box.append(d);
  }
}

async function boot() {
  try {
    status("Downloading Bigger's brain…");
    const [buf, lock] = await Promise.all([
      fetch("brain-frozen.json.gz").then(async (r) => { if (!r.ok) throw new Error("brain file " + r.status); const rd = r.body!.getReader(); const parts: BlobPart[] = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; status(`Downloading Bigger's brain… ${(got / 1e6).toFixed(1)} MB`); } return await new Blob(parts).arrayBuffer(); }),
      fetch("brain-frozen.LOCK").then((r) => r.text()),
    ]);
    status("Opening its brain…"); await wait(30);
    const t0 = performance.now();
    const b = await loadFrozenFrom(await gunzip(buf), lock);
    status("Teaching the page lessons…"); await wait(30);
    const lessons = teachPageLessons(b);
    page = b;
    const notRead = lessons.filter((l) => !l.reply.startsWith("Learned"));
    (window as any).__lessons = lessons;
    status(`Ready · ${((performance.now() - t0) / 1000).toFixed(1)} s · frozen part ${lock.trim()} + ${lessons.length} lesson lines${notRead.length ? `, ${notRead.length} not read` : ""}`);
    renderCan(); renderKnow(); renderWords();
    const v0 = hashView(); reset(); if (v0 !== "chat") show(v0);
    const q = $("q") as HTMLTextAreaElement; q.disabled = false; q.focus();
  } catch (e) { status("Could not start Bigger: " + (e as Error).message); }
}
const q = $("q") as HTMLTextAreaElement;
q.addEventListener("input", () => { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 200) + "px"; syncGo(); });
q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("askf").dispatchEvent(new Event("submit", { cancelable: true })); } });
$("askf").addEventListener("submit", (e) => { e.preventDefault(); const v = q.value.trim(); if (v && !busy && chat) { q.value = ""; q.style.height = "auto"; ask(v); } });
$("sugg").addEventListener("click", async (e) => { const b = (e.target as HTMLElement).closest("button"); if (b && chat) for (const x of b.dataset.q!.split("|")) await ask(x); });
$("new").addEventListener("click", reset);
$("toChat").addEventListener("click", () => show("chat"));
$("toDocs").addEventListener("click", () => show("docs"));
$("toCan").addEventListener("click", () => show("can"));
$("toKnow").addEventListener("click", () => show("know"));
$("toWords").addEventListener("click", () => show("words"));
$("menu").addEventListener("click", () => $("side").classList.toggle("open"));
addEventListener("hashchange", () => show(hashView()));
if (hashView() !== "chat") show(hashView());
boot();
