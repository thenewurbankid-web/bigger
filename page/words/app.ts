// The word-shapes page: type a sentence, Bigger runs it word by word and asks about what is missing.
import { makeBigger } from "./walk";

const bigger = makeBigger();
const form = document.querySelector<HTMLFormElement>("#say")!;
const input = document.querySelector<HTMLInputElement>("#line")!;
const log = document.querySelector<HTMLOListElement>("#log")!;

const add = (who: "you" | "bigger", text: string, note?: string) => {
  const li = document.createElement("li");
  li.className = who;
  li.textContent = text;
  if (note) { const small = document.createElement("small"); small.textContent = note; li.append(small); }
  log.append(li);
  li.scrollIntoView({ block: "end" });
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const line = input.value.trim();
  if (!line) return;
  add("you", line);
  const answer = bigger.reply(line);
  if (answer.ok) add("bigger", "ok");
  else add("bigger", answer.question, answer.missing ? `missing: ${answer.missing}` : undefined);
  input.value = "";
  input.focus();
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-line]")) {
  button.addEventListener("click", () => { input.value = button.dataset.line ?? ""; form.requestSubmit(); });
}
