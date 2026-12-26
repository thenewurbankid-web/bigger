/**
 * The signal bus: every store sends a signal, and every node that listens to one of its keys hears it, so a node waiting
 * on something it could not do yet can try again. Trial copies get a silent bus, so trying a branch never alerts anyone.
 */
import type { Link } from "./model";

/** What changed. Typed: a new link, or a value the person told. */
export type Signal =
  | { readonly type: "linked"; readonly link: Link }
  | { readonly type: "told"; readonly of: string; readonly prop: string; readonly value: string; readonly sentence: string };

/** The keys a signal is sent under, widest last: "you.has.name", "you.has", "you". */
export const keysOf = (s: Signal): readonly string[] =>
  s.type === "linked" ? [`${s.link.from}.${s.link.rel}.${s.link.to}`, `${s.link.from}.${s.link.rel}`, s.link.from] : [`${s.of}.${s.prop}`, s.of];

/** A node on the bus: the keys it listens to, and what it does when it hears one. A note it gives back is said to the person. */
export interface BusNode {
  readonly name: string;
  readonly listens: readonly string[];
  /** Give back a note to say, and whether the node is done (then it leaves the bus). */
  hear(s: Signal): { readonly note: string | null; readonly done: boolean };
}

/** A node that listens to every change. */
export const ANY = "*";

export class Bus {
  private nodes: BusNode[] = [];
  private notes: string[] = [];
  constructor(readonly silent = false) {}
  join(n: BusNode): void { if (!this.silent) this.nodes.push(n); }
  get waiting(): readonly BusNode[] { return this.nodes; }
  emit(s: Signal): void {
    if (this.silent) return;
    const keys = keysOf(s);
    for (const n of [...this.nodes]) {
      if (!n.listens.some((k) => k === ANY || keys.includes(k))) continue;
      const r = n.hear(s);
      if (r.note !== null) this.notes.push(r.note);
      if (r.done) this.nodes = this.nodes.filter((x) => x !== n);
    }
  }
  /** The notes since the last call. */
  take(): string[] { const out = this.notes; this.notes = []; return out; }
}
