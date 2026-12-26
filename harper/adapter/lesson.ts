/**
 * One Harper rule -> plain lesson lines Bigger is taught. Each line carries its source, so all of Harper's lines can be
 * found and taken out together. The shared lines (what a mistake and a fix are, and what Bigger does about one) are one
 * concept for every rule, not one per rule.
 */
import { phrasesOf } from "./phrases";
import type { WeirRule } from "./weir";

export interface SourcedLine { readonly line: string; readonly source: string }
export type RuleLesson =
  | { readonly rule: string; readonly ok: true; readonly lines: readonly SourcedLine[]; readonly why: string }
  | { readonly rule: string; readonly ok: false; readonly cannot: string };

/** Shared by every rule: what a mistake and its fix are, and the check action. Shapes Bigger already reads. */
export const MISTAKE_CONCEPT: readonly string[] = [
  "Be is used like is.",
  "A mistake is a list of words.",
  "Mistakes means more than one mistake.",
  "A fix is a list of words.",
  "A mistake has a fix.",
  "You can check.",
];

const plainQuotes = (s: string) => s.replace(/`([^`]+)`/g, '"$1"');

export function ruleLesson(rule: WeirRule, commit: string): RuleLesson {
  const main = rule.exprs.get("main");
  if (main === undefined) return { rule: rule.name, ok: false, cannot: "it has no main expression" };
  const p = phrasesOf(main);
  if (!p.ok) return { rule: rule.name, ok: false, cannot: p.why };
  if (rule.becomes.length === 0) return { rule: rule.name, ok: false, cannot: "it gives no fix" };
  const source = `from Harper ${commit.slice(0, 7)} ${rule.name}.weir`;
  const lines = p.phrases.flatMap((ph) => rule.becomes.map((fix) => ({ line: `"${ph}" is a mistake with the fix "${fix}".`, source })));
  return { rule: rule.name, ok: true, lines, why: plainQuotes(rule.message) };
}
