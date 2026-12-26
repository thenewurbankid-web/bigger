import { abilitiesOf, gunzip, LESSON_GROUPS, loadFrozenFrom, newChat, teachPageLessons, text } from "./brain";
import type { Bigger, Ran } from "../src/model/bigger";
import type { Chat } from "./brain";
import type { Task } from "../src/model/todo";
import { STATE_LABEL, viewOf, type Row } from "./todo";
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
  drawTodos(); scroll(); busy = false; syncGo();
}
/** The to-do lists under the chat: one per task, drawn from the list object and redrawn in place; the current one open. */
const boxes = new WeakMap<Task, { box: HTMLDetailsElement; st: HTMLElement; last: string }>();
const rowsEl = (rs: readonly Row[], top: boolean): HTMLElement => {
  const l = el(top ? "ol" : "ul");
  for (const r of rs) {
    const li = el("li", r.done ? "done" : "open"), mark = el("span", "mk", r.done ? "✓" : "○");
    mark.setAttribute("aria-hidden", "true");
    li.append(mark, el("span", "sr", r.done ? "Done: " : "Not done yet: "), el("span", "", r.say));
    if (r.note !== undefined) li.append(" ", el("em", "", r.note));
    if (r.subs.length) li.append(rowsEl(r.subs, false));
    l.append(li);
  }
  return l;
};
function drawTodos() {
  if (!chat) return;
  const host = $("todo"), ts = chat.tasks;
  ts.forEach((t, n) => {
    let b = boxes.get(t);
    if (!b) {
      const box = el("details", "todo") as HTMLDetailsElement, sum = el("summary"), st = el("span", "st");
      sum.append(el("b", "", "To-do list"), " ", st); box.append(sum, el("ol")); host.append(box);
      b = { box, st, last: "" }; boxes.set(t, b);
    }
    const v = viewOf(t), label = STATE_LABEL[v.state];
    b.st.textContent = label; b.st.className = "st " + v.state;
    b.box.lastElementChild!.replaceWith(rowsEl(v.rows, true));
    b.box.open = n === ts.length - 1;
    if (b.last !== label && n === ts.length - 1) $("todoSay").textContent = `To-do list: ${label}.`;
    b.last = label;
  });
  host.hidden = ts.length === 0;
}
const scroll = () => { const v = $("chatView"); v.scrollTop = v.scrollHeight; };
const syncGo = () => { ($("go") as HTMLButtonElement).disabled = busy || !chat || !($("q") as HTMLTextAreaElement).value.trim(); };
function reset() { if (!page) return; chat = newChat(page); $("log").innerHTML = ""; $("todo").replaceChildren(); $("todo").hidden = true; $("todoSay").textContent = ""; $("hero").hidden = false; show("chat"); }
type View = "chat" | "can" | "docs";
const TITLES: Record<View, string> = { chat: "Bigger", can: "What I can do", docs: "Docs" };
function show(v: View) { for (const k of ["chat", "can", "docs"] as View[]) { $(k + "View").hidden = k !== v; $("to" + k[0]!.toUpperCase() + k.slice(1)).classList.toggle("on", k === v); } $("composer").hidden = v !== "chat"; $("title").textContent = TITLES[v]; $("side").classList.remove("open"); if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v); }
const hashView = (): View => (location.hash === "#docs" ? "docs" : location.hash === "#can" ? "can" : "chat");
/** Example questions per ability: chosen by the page, answered live by Bigger when tapped. */
const TRIES: Record<string, string[]> = { describe: ["What is a cup?", "What are plates?"], answer: ["Is a towel an object?", "What is your name?", "Is a table a place?"], ask: ["What is a spoon?", "A cup?"], identify: ["Is ship a word?", "Is hw a word?"] };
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
    renderCan();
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
$("menu").addEventListener("click", () => $("side").classList.toggle("open"));
addEventListener("hashchange", () => show(hashView()));
if (hashView() !== "chat") show(hashView());
boot();
