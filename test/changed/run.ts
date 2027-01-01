/**
 * Runs only the checks whose inputs changed since they passed here, the way Blood skips tests
 * whose results can't have changed. Type check, guards and build always run (they take about a second).
 * A test is skipped only when every file it reads is byte for byte the same as at its last pass.
 * GitHub still runs everything on every pull request. Run all with: npm run check:changed -- --all
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { testFilesOf, type Scripts } from "./checks";
import { markOf } from "./mark";
import { readsOf, repoFiles } from "./reads";

/** How many passing states to remember per test, so going back to an earlier state skips too. */
const KEEP = 20;
const PASSED = "node_modules/.cache/bigger-checks/passed.json";
const scripts: Scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
const passed: Record<string, string[]> = existsSync(PASSED) && !process.argv.includes("--all") ? JSON.parse(readFileSync(PASSED, "utf8")) : {};
const save = () => { mkdirSync("node_modules/.cache/bigger-checks", { recursive: true }); writeFileSync(PASSED, JSON.stringify(passed, null, 1) + "\n"); };

const npm = (name: string) => { console.log(`run  npm run ${name}`); execFileSync("npm", ["run", "-s", name], { stdio: "inherit" }); };
const tsx = (file: string) => new Promise<{ ok: boolean; out: string }>((done) => {
  const child = spawn("npx", ["tsx", file], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  child.on("close", (code) => done({ ok: code === 0, out }));
});

npm("typecheck");
const files = repoFiles();
const tests = [...new Set(testFilesOf(scripts, "test"))];
const marks = new Map(await Promise.all(tests.map(async (t) => [t, markOf(await readsOf(t, files))] as const)));
const toRun = tests.filter((t) => !(passed[t] ?? []).includes(marks.get(t)!));
for (const t of tests) if (!toRun.includes(t)) console.log(`skip ${t} (nothing it reads changed since it passed)`);

let failed = 0;
const queue = [...toRun];
const worker = async () => {
  for (let t = queue.shift(); t !== undefined; t = queue.shift()) {
    const { ok, out } = await tsx(t);
    console.log(`${ok ? "pass" : "FAIL"} ${t}`);
    if (!ok) { failed++; process.stdout.write(out); } else passed[t] = [marks.get(t)!, ...(passed[t] ?? []).filter((m) => m !== marks.get(t))].slice(0, KEEP);
    save();
  }
};
await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, worker));
if (failed > 0) { console.log(`FAIL ${failed} of ${toRun.length} checks that ran`); process.exit(1); }
npm("build");
console.log(`ok   ${toRun.length} ran, ${tests.length - toRun.length} skipped, all passed`);
