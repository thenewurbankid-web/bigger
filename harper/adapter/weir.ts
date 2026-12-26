/**
 * Read one Harper .weir rule file as data: its expressions, its settings, and its own tests.
 * Harper: github.com/Automattic/harper (Apache-2.0), commit in ../vendor/COMMIT.
 */
export interface WeirRule {
  readonly name: string;
  readonly exprs: ReadonlyMap<string, string>;
  readonly message: string;
  readonly becomes: readonly string[];
  /** test "wrong" "fixed": Harper flags the first and its fix gives the second (same text = must not flag) */
  readonly tests: readonly { readonly input: string; readonly output: string }[];
  /** allows "...": must not flag */
  readonly allows: readonly string[];
}

const quotedIn = (s: string) => [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]!.replace(/\\"/g, '"'));
const depth = (s: string) => [...s].reduce((n, c) => n + ("([<".includes(c) ? 1 : ")]>".includes(c) ? -1 : 0), 0);

/** Join an expression that runs over several lines until its brackets close. */
function statements(text: string): string[] {
  const out: string[] = [];
  let open = "";
  for (const raw of text.split("\n")) {
    const line = raw.replace(/^\s+/, "");
    if (open !== "") { open += " " + line.trim(); if (depth(open) <= 0) { out.push(open); open = ""; } continue; }
    if (line.startsWith("#") || line.trim() === "") continue;
    if (line.startsWith("expr ") && depth(line) > 0) { open = line.trim(); continue; }
    out.push(line.trim());
  }
  return out;
}

export function readWeir(name: string, text: string): WeirRule {
  const exprs = new Map<string, string>();
  const lets = new Map<string, string[]>();
  const tests: { input: string; output: string }[] = [];
  const allows: string[] = [];
  for (const s of statements(text)) {
    const e = /^expr\s+(\w+)\s+(.*)$/.exec(s);
    if (e !== null) { exprs.set(e[1]!, e[2]!.trim()); continue; }
    const l = /^let\s+(\w+)\s+(.*)$/.exec(s);
    if (l !== null) { lets.set(l[1]!, quotedIn(l[2]!)); continue; }
    if (s.startsWith("test ")) { const q = quotedIn(s); if (q.length === 2) tests.push({ input: q[0]!, output: q[1]! }); continue; }
    if (s.startsWith("allows ")) { const q = quotedIn(s); if (q.length === 1) allows.push(q[0]!); }
  }
  return { name, exprs, message: (lets.get("message") ?? [""])[0]!, becomes: lets.get("becomes") ?? [], tests, allows };
}
