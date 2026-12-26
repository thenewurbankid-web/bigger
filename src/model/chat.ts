/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf } from "./model";
import { CHAT_SAY as C } from "./words";

export class Chat {
  readonly pad: Bigger;
  constructor(readonly brain: Bigger) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers); }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): Ran {
    const r = this.pad.run(line);
    return r.learned.length > 0 ? { ...r, learned: [C.ok] } : r;
  }
}
