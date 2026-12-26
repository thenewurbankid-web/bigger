/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { doubtsOfLine, type Doubt } from "./doubtlist";
import { trialOf } from "./model";
import { recording } from "./steps";
import { CHAT_SAY as C, DOUBT_FN, DOUBT_SAY, SAY, SAY_STEP, STEP_FN } from "./words";

/** A chat reply, with the doubts the line left open (doubtlist.ts). */
export interface ChatRan extends Ran { readonly doubts: readonly Doubt[] }

export class Chat {
  readonly pad: Bigger;
  /** lines kept as far as their shape reads, and the doubts they left: this chat only, never links in the brain */
  readonly kept: string[] = [];
  readonly doubts: Doubt[] = [];
  // what it stores is kept on this chat's notepad, and its thinking says so
  constructor(readonly brain: Bigger) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers, { none: SAY_STEP.storedNothing, one: C.keptOne, many: C.kept, fn: STEP_FN.chatStore }); }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): ChatRan {
    const r = this.pad.run(line);
    // in a chat Bigger can't learn for good, so no "I will answer it when I learn it."
    const r2 = { ...r, says: r.says.filter((x) => x !== SAY.willWait), doubts: [] };
    if (r2.learned.length > 0) return { ...r2, learned: [C.ok] };
    if (r2.says.length > 0) return r2;
    // not learned and not answered: keep what the line's shape reads, and list what it left open, a whole phrase first
    const { result: d, steps } = recording(() => doubtsOfLine(this.pad.model, line));
    if (d.kept === null && d.doubts.length === 0) return r2;
    if (d.kept !== null) this.kept.push(d.kept);
    this.doubts.push(...d.doubts);
    const thinking = [...r2.thinking, ...steps, ...(d.kept === null ? [] : [{ say: DOUBT_SAY.kept.replace("{l}", d.kept), fn: DOUBT_FN.kept }])];
    return { ...r2, thinking, learned: d.kept === null ? [] : [C.ok], couldNot: [], asks: d.doubts[0]?.ask ?? null, error: undefined, doubts: d.doubts };
  }
}
