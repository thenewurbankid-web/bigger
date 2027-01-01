/** The test files a script runs, read from package.json: "npm run x" is followed, "tsx file.ts" is a test file. */
export type Scripts = Record<string, string>;

export const testFilesOf = (scripts: Scripts, name: string): string[] =>
  (scripts[name] ?? "").split("&&").map((part) => part.trim().split(/\s+/)).flatMap((words) => {
    if (words[0] === "npm" && words[1] === "run") return testFilesOf(scripts, words[2] ?? "");
    if (words[0] === "tsx" && words[1] !== undefined) return [words[1]];
    return [];
  });
