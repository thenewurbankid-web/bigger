/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf } from "./model";
import { CHAT_SAY as C, SAY, SAY_STEP, STEP_FN } from "./words";

export class Chat {
  readonly pad: Bigger;
  // what it stores is kept on this chat's notepad, and its thinking says so
  constructor(readonly brain: Bigger) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers, { none: SAY_STEP.storedNothing, one: C.keptOne, many: C.kept, fn: STEP_FN.chatStore }); }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): Ran {
    const r = this.pad.run(line);
    // in a chat Bigger can't learn for good, so no "I will answer it when I learn it."
    const r2 = { ...r, says: r.says.filter((x) => x !== SAY.willWait) };
    return r2.learned.length > 0 ? { ...r2, learned: [C.ok] } : r2;
  }
}
