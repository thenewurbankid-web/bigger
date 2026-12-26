/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 */
import { Bigger, sentencesOf, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf } from "./model";
import { CHAT_SAY as C, SAY, SAY_STEP } from "./words";

export class Chat {
  readonly pad: Bigger;
  constructor(readonly brain: Bigger) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers); }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): Ran {
    const r = this.pad.run(line);
    // in a chat Bigger can't learn for good, so no "I will answer it when I learn it."
    const thinking = r.thinking.map((x) => x.fn === "model.ts store" ? { say: x.say === SAY_STEP.storedNothing ? x.say : x.say.replace(/^I stored/, C.keptHere), fn: "chat.ts Chat.run (this chat's notepad)" } : x);
    const r2 = { ...r, thinking, says: r.says.filter((x) => x !== SAY.willWait) };
    // "A cup, a jug, a plate. Which is better?": the facts are kept, and the reply is the answer alone
    if (r2.learned.length > 0 && r2.says.length > 0 && sentencesOf(line).length > 1) return { ...r2, learned: [] };
    return r2.learned.length > 0 ? { ...r2, learned: [C.ok] } : r2;
  }
}
