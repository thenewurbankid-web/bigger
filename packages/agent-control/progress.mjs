// Prints each subtask's stubs left (functions still throwing "not built") from the code itself.
import { readFileSync } from "node:fs"
const ledger = JSON.parse(readFileSync(new URL("./ledger.json", import.meta.url), "utf8"))
for (const s of ledger.subtasks) {
  const files = s.files.filter((f) => f.startsWith("src/"))
  const left = files.reduce((n, f) => n + (readFileSync(new URL("./" + f, import.meta.url), "utf8").match(/not built/g) || []).length, 0)
  console.log(s.id.padEnd(8), files.length ? (left === 0 ? "stubs filled" : left + " stubs left") : "-", "|", s.status)
}
