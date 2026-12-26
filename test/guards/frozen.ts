/**
 * The frozen part of the brain is changed only with the teacher's yes.
 * 1. The saved file matches its lock, and the lock is the pinned one below.
 * 2. Building the frozen part again from the code gives the same lock, so no code change has moved it.
 * To change the frozen part on purpose: get the teacher's yes, rebuild it, and change FROZEN_PIN in the same pull request.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { buildFrozen, FROZEN_FILE, FROZEN_LOCK, saveFrozen } from "../../src/model/frozen";

export const FROZEN_PIN = "fadb54dd7245734b";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };

const json = gunzipSync(readFileSync(FROZEN_FILE)).toString("utf8");
const fileHash = createHash("sha256").update(json).digest("hex").slice(0, 16);
const lock = readFileSync(FROZEN_LOCK, "utf8").trim();
check("the frozen file matches its lock", fileHash === lock, `file ${fileHash}, lock ${lock}`);
check("the lock is the pinned one", lock === FROZEN_PIN, `lock ${lock}, pin ${FROZEN_PIN}`);

const rebuilt = saveFrozen(buildFrozen().model, join(mkdtempSync(join(tmpdir(), "frozen-")), "brain-frozen.json.gz"));
check("building the frozen part from the code gives the same lock", rebuilt.hash === FROZEN_PIN, `rebuilt ${rebuilt.hash}, pin ${FROZEN_PIN}`);

console.log(`${pass} of ${pass + fail} frozen checks pass`);
if (fail > 0) process.exit(1);
