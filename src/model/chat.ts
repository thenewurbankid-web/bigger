/**
 * Use mode: a chat gets a notepad, a copy
 * of the brain that this chat alone writes to. Lookups see the notepad and the brain; the brain never changes; the
 * notepad is dropped with the chat. Use mode says "OK." where a lesson says "Learned: ...".
 */
import { Bigger, type Ran } from "./bigger";
import { Bus } from "./bus";
import { trialOf } from "./model";
import { CHAT_SAY as C, SAY } from "./words";

export class Chat {
  readonly pad: Bigger;
  constructor(readonly brain: Bigger) { this.pad = new Bigger({ ...trialOf(brain.model), bus: new Bus() }, brain.offers); }
  /** One line in use mode: read and answered on the notepad; what it learns lasts for this chat only. */
  run(line: string): Ran {
    const r = this.pad.run(line);
    // in a chat Bigger can't learn for good, so the engine leaves out SAY.willWait ("I will answer it when I learn it.")
    const kept = (n: number, l: string) => (n === 1 ? C.keptOne : C.kept).replace("{n}", String(n)).replace("{l}", l);
    const thinking = r.thinking.map((x) => x.fn === "model.ts store" ? { say: x.n === undefined || x.l === undefined ? x.say : kept(x.n, x.l), fn: "chat.ts Chat.run (this chat's notepad)" } : x);
    const r2 = { ...r, thinking, says: r.says.filter((x) => x !== SAY.willWait) };
    return r2.learned.length > 0 ? { ...r2, learned: [C.ok] } : r2;
  }
}
