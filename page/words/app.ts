// The word-shapes page: type a sentence, Bigger runs it word by word and asks about what is missing.
// It reads only its own dictionary file, next to the page. Nothing is sent anywhere.
import type { Entry } from "./kinds";
import type { Words } from "./shapes";
import { makeBigger, type Reply } from "./walk";

const form = document.querySelector<HTMLFormElement>("#say")!;
const input = document.querySelector<HTMLInputElement>("#line")!;
const log = document.querySelector<HTMLOListElement>("#log")!;
const knows = document.querySelector<HTMLUListElement>("#knows")!;
const status = document.querySelector<HTMLParagraphElement>("#dictionary")!;

// Nothing is sent before both files are in, so a line typed early is never lost.
form.addEventListener("submit", (event) => event.preventDefault());
const wordFile: Words = await fetch("words.json").then((r) => r.json());
const words: Record<string, Entry> = await fetch("dictionary.json").then((r) => r.json()).then((d) => d.words).catch(() => ({}));
const count = Object.keys(words).length;
status.textContent = count
  ? `The dictionary has ${count.toLocaleString()} common words (WordNet 3.0). It only offers; Bigger keeps nothing from it without your yes.`
  : "The dictionary did not load, so Bigger asks without it.";
const bigger = makeBigger(wordFile, (w) => words[w]);

const bubble = (who: "you" | "bigger", text: string, small?: string) => {
  const li = document.createElement("li");
  li.className = who;
  li.textContent = text;
  if (small) { const s = document.createElement("small"); s.textContent = small; li.append(s); }
  log.append(li);
  return li;
};

const showKnown = () => {
  knows.replaceChildren(...bigger.known().map(({ senses }) => {
    const li = document.createElement("li");
    li.textContent = senses.map((s) => `${s.told} (${s.kind})`).join("  ·  ");
    const label = senses.find((s) => s.label)?.label;
    if (label) { const s = document.createElement("small"); s.textContent = `From a dictionary, to read: ${label}`; li.append(s); }
    return li;
  }));
};

const answerButtons = (li: HTMLLIElement) => {
  const row = document.createElement("span");
  row.className = "answers";
  for (const [label, yes] of [["Yes", true], ["No", false]] as const) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => { row.remove(); press(label, yes); });
    row.append(b);
  }
  li.append(row);
};

const show = (answer: Reply) => {
  const li = answer.ok ? bubble("bigger", "ok") : bubble("bigger", answer.question, answer.missing ? `missing: ${answer.missing}` : undefined);
  if (answer.note) { const s = document.createElement("small"); s.textContent = answer.note; li.append(s); }
  if (!answer.ok && answer.waiting) answerButtons(li);
  li.scrollIntoView({ block: "end" });
};

/** Only a press answers Bigger's question. */
const press = (label: string, yes: boolean) => {
  bubble("you", label);
  const answer = bigger.answer(yes);
  if (answer) show(answer);
  showKnown();
};

const send = (line: string) => {
  if (!line.trim()) return;
  for (const row of log.querySelectorAll(".answers")) row.remove();
  bubble("you", line.trim());
  show(bigger.reply(line));
  showKnown();
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  send(input.value);
  input.value = "";
  input.focus();
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-line]")) {
  button.addEventListener("click", () => send(button.dataset.line ?? ""));
}
