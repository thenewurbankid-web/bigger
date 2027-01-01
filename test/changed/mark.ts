/** One mark for a set of files: a hash of each path and its bytes, and the Node version. Same files, same mark. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

export const markOf = (files: string[]): string => {
  const hash = createHash("sha256").update(process.version);
  for (const f of files) hash.update(f).update("\0").update(existsSync(f) ? readFileSync(f) : "gone").update("\0");
  return hash.digest("hex");
};
