/**
 * This repo is public. Fail if a file holds something that must stay private:
 * locked or held-back test papers, local paths, e-mail addresses, keys, names of private projects,
 * or notes that quote chat messages with their times.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter((f) => f !== "");
// SCOWL-Copyright is a licence notice that must be kept whole, with its authors' addresses.
const SKIP = new Set(["data/frozen/brain-frozen.json.gz", "data/frozen/brain-frozen.LOCK", "package-lock.json", "test/guards/public.ts", "data/SCOWL-Copyright"]);
const BAD_NAMES: [RegExp, string][] = [
  [/(^|\/)[^/]*\.LOCK$/i, "a locked test paper"],
  [/held|heldout|hold-out/i, "a held-back test paper"],
];
const BAD_TEXT: [RegExp, string][] = [
  [/HELD_?OUT|HELD_BACK/, "held-back test inputs"],
  [/\/mnt\/|\/Users\/|\/home\/[a-z]|C:\\Users/, "a local path"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/, "an e-mail address"],
  [/\b(ghp_|gho_|github_pat_|sk-ant-|sk-[A-Za-z0-9]{20}|AKIA[0-9A-Z]{12})/, "a key or token"],
  [/max-v2|max-ai-ui|maxai/i, "a private project's name"],
  [/\b(owner|coordinator)\b[^\n]{0,40}\b\d{1,2}:\d{2}/i, "a quoted chat message with its time"],
  [/\b(Nov|Dec) \d{1,2}\b[^\n]{0,20}\d{1,2}:\d{2}/, "a quoted chat message with its time"],
];
// GitHub's no-reply addresses name only a public login, so they are fine.
const noReply = (line: string) => line.replace(/[A-Za-z0-9.+<>-]*@users\.noreply\.github\.com|noreply@(github|anthropic)\.com/g, "");
const found: string[] = [];
for (const f of files) {
  if (SKIP.has(f)) continue;
  for (const [re, what] of BAD_NAMES) if (re.test(f)) found.push(`${f}: ${what}`);
  let text: string;
  try { text = readFileSync(f, "utf8"); } catch { continue; }
  if (text.includes("\u0000")) continue;
  text.split("\n").forEach((line, i) => { for (const [re, what] of BAD_TEXT) if (re.test(noReply(line))) found.push(`${f}:${i + 1}: ${what}`); });
}
for (const x of found) console.log("FAIL " + x);
console.log(`${files.length} files scanned, ${found.length} problems`);
if (found.length > 0) process.exit(1);
