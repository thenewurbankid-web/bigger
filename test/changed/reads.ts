/**
 * What a test file reads: every file it imports (found by esbuild, like a bundler would),
 * plus every data file (word files, settings, the lock file, everything under data/), since a test may load those at run time.
 * Code and markup that a test doesn't import (page scripts, .html, tools) and notes (.md outside data/) are not data.
 * A test that walks whole folders reads every file; it is listed in READS_EVERY_FILE.
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";

export const READS_EVERY_FILE = new Set(["test/guards/public.ts", "test/guards/no-llm.ts", "test/guards/words-in-code.ts"]);

const gitFiles = (...args: string[]) => execFileSync("git", ["ls-files", ...args], { encoding: "utf8" }).split("\n").filter((f) => f !== "");
export const repoFiles = (): string[] => [...new Set([...gitFiles(), ...gitFiles("--others", "--exclude-standard")])].sort();
const NOT_DATA = [".ts", ".tsx", ".js", ".mjs", ".cjs", ".html", ".css", ".py", ".sh"];
const isData = (f: string) => f.startsWith("data/") || !(NOT_DATA.some((end) => f.endsWith(end)) || f.endsWith(".md"));

export const importsOf = async (testFile: string): Promise<string[]> => {
  const out = await build({ entryPoints: [testFile], bundle: true, write: false, metafile: true, platform: "node", format: "esm", packages: "external", logLevel: "silent" });
  return Object.keys(out.metafile.inputs);
};

export const readsOf = async (testFile: string, files: string[]): Promise<string[]> =>
  READS_EVERY_FILE.has(testFile) ? files : [...new Set([...(await importsOf(testFile)), ...files.filter(isData), "test/changed/run.ts"])].sort();
