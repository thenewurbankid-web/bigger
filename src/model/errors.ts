/**
 * A step that can't run.
 * Every failure is a typed error with what the step needed and what it got; one path (questionOf) makes the question,
 * using the taught asking words (asking.ts). Nothing is stored when a step fails. Bigger never says a line is wrong,
 * only what it couldn't read. Three kinds: a missing or unclear input, no function for it, no way to say it back.
 */
import { linksFrom, type Model } from "./model";
import { newWordQuestion } from "./questions";
import { ERROR_SAY as E, MISSING, type Missing } from "./words";

export type StepError =
  | { readonly _tag: "UnknownWord"; readonly kind: "input"; readonly word: string }
  | { readonly _tag: "UnknownMeaning"; readonly kind: "input"; readonly word: string }
  | { readonly _tag: "UnclearInput"; readonly kind: "input"; readonly word: string; readonly line: string; readonly after: string }
  | { readonly _tag: "NoOpening"; readonly kind: "input"; readonly line: string }
  | { readonly _tag: "MissingInput"; readonly kind: "input"; readonly line: string; readonly missing: Missing; readonly where: "before" | "after" }
  | { readonly _tag: "NotAQuestion"; readonly kind: "input"; readonly line: string }
  | { readonly _tag: "AnswerMissing"; readonly kind: "input"; readonly line: string }
  | { readonly _tag: "NotSureQuestion"; readonly kind: "input"; readonly line: string }
  | { readonly _tag: "LooksLikeQuestion"; readonly kind: "input"; readonly line: string }
  | { readonly _tag: "CannotPlace"; readonly kind: "input"; readonly line: string; readonly what: string }
  | { readonly _tag: "NoFunction"; readonly kind: "function"; readonly action: string }
  | { readonly _tag: "NoWayToSay"; readonly kind: "say"; readonly what: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
/** The taught word that asks for this kind of missing thing ("To ask for a thing, use what."), or null if not taught. */
export const askWord = (m: Model, missing: Missing): string | null => linksFrom(m, MISSING[missing]).find((l) => l.rel === "askWith" && l.not !== true)?.to ?? null;
const bare = (l: string) => l.trim().replace(/[.?!]+$/, "");

/** The one path from an error to what Bigger says. fallback: the old wording, when the asking word is not taught. */
export function questionOf(m: Model, e: StepError, fallback: string): string {
  switch (e._tag) {
    case "UnknownWord": { const q = askWord(m, "thing"); return q === null ? fallback : `${fill(E.unknownWord, { w: e.word })} ${fill(E.whatIs, { Q: cap(q), x: e.word })}`; }
    case "UnknownMeaning": {
      const q = askWord(m, "thing");
      if (!e.word.includes(" ")) return q === null ? fallback : `${fill(E.unknownMeaning, { w: e.word })} ${fill(E.whatIs, { Q: cap(q), x: e.word })}`;
      // a part of more than one word ("is called"): said in quotes, asked with the meaning question when it is taught
      const x = fill(E.part, { w: e.word }), ask = newWordQuestion(m, x) ?? (q === null ? null : fill(E.whatIs, { Q: cap(q), x }));
      return ask === null ? fallback : [fill(E.unknownPart, { w: x }), ask].join(" ");
    }
    case "UnclearInput": return fill(E.unclear, { w: e.word, l: e.line.trim(), after: e.after });
    case "NoOpening": return fill(E.noOpen, { l: e.line.trim() });
    case "MissingInput": {
      const q = askWord(m, e.missing);
      if (q === null) return fallback;
      return e.where === "after" ? fill(E.gapAfter, { l: bare(e.line), q }) : fill(E.gapBefore, { Q: cap(q), l: bare(e.line).charAt(0).toLowerCase() + bare(e.line).slice(1) });
    }
    case "NotSureQuestion": case "NotAQuestion": case "AnswerMissing": return fallback;
    case "LooksLikeQuestion": return fill(E.looksLikeQuestion, { l: e.line.trim() });
    case "CannotPlace": return fill(E.cannotPlace, { l: e.line.trim(), w: `"${e.what}"` });
    case "NoFunction": { const q = askWord(m, "way"); return q === null ? fill(E.noFunctionUntaught, { a: e.action }) : fill(E.noFunction, { Q: cap(q), a: e.action }); }
    case "NoWayToSay": return E.noWayToSay;
  }
}
