/**
 * Commits in a public repo show their author and committer. Every commit not yet on main must use a GitHub
 * no-reply address (login@users.noreply.github.com), and its name must be that login, so no real name or
 * e-mail goes public. GitHub's own merge commits (noreply@github.com) are fine.
 * Fix a machine with: git config user.name <login> && git config user.email <id>+<login>@users.noreply.github.com
 */
import { execFileSync } from "node:child_process";
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).trim();
const hasMain = (() => { try { git("rev-parse", "--verify", "-q", "origin/main"); return true; } catch { return false; } })();
// On a pull request, GitHub checks out a merge commit it made itself; the PR's own commits are its second parent.
const head = process.env.GITHUB_EVENT_NAME === "pull_request" ? "HEAD^2" : "HEAD";
const range = hasMain ? [`origin/main..${head}`] : [head];
const rows = git("log", "--format=%h%x09%an%x09%ae%x09%cn%x09%ce", ...range).split("\n").filter((x) => x !== "");
const ok = (name: string, email: string) => {
  if (email === "noreply@github.com") return true;
  const m = /^(?:\d+\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/.exec(email);
  return m !== null && name === m[1];
};
// Made before this guard, with the owner's ok to keep them as they are.
const KEPT = new Set(["b42908d", "6425e4e", "0737242"]);
const bad = rows.filter((r) => { if ([...KEPT].some((k) => r.startsWith(k))) return false; const [, an, ae, cn, ce] = r.split("\t") as [string, string, string, string, string]; return !ok(an, ae) || !ok(cn, ce); });
for (const r of bad) console.log(`FAIL commit ${r.split("\t")[0]}: author or committer is not a GitHub no-reply login (see the fix in this file)`);
console.log(`${bad.length === 0 ? "ok  " : "FAIL"} ${rows.length} commits checked for private names and e-mails`);
if (bad.length > 0) process.exit(1);
