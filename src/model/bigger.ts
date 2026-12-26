/**
 * bigger.run(text): one way in for everything a person says.
 *
 * run turns the text into a query (a payload of keys and values). Each thing Bigger can do is an offer with the keys it
 * matches. Every offer whose keys match becomes a branch. Each branch runs on a trial copy (silent bus, thrown away).
 * If exactly one branch can do it, that one runs for real, and only learn's last step stores. If two can and say
 * different things, Bigger asks which was meant and stores nothing. A question it can't answer yet waits on the bus
 * and answers itself when what it needs is learned.
 */
import { ANY, Bus, type BusNode, type Signal } from "./bus";
import { ask, isAnswer, learn, linked, plugIdentify, startModel, trialOf, words, type Model, type Said } from "./model";
import { findAsked, findIn } from "./findin";
import { answerShape, exampleDue, readByShape } from "./shapes";
import { answerQuestion, startsWithQuestionPart } from "./questions";
import { recording, step, type Step } from "./steps";
import { countAllPairs, identify, learnThing, recheckDoubts } from "./learnword";

plugIdentify(identify);

/** "Find the verbs in: Wash the cups.": each word of the kind, by where it sits; sure only of learned ones. Stores nothing. */
export function findByName(m: Model, q: Query): Said {
  const asked = findAsked(m, q.text);
  if (asked === null) return { learned: [], asks: null, says: [], couldNot: [SAY.dontKnow.replace("{w}", words(q.rest).slice(1, 2).join(" "))], steps: 0 };
  const got = findIn(m, asked.kind, asked.line);
  return got.found.length === 0 ? { learned: [], asks: null, says: [], couldNot: [...got.said], steps: 0 } : { learned: [], asks: null, says: [...got.said], couldNot: [], steps: 0 };
}

/** "Learn the word ship." / "Learn the phonic sh with the sound /sh/.": one ("the"), a kind, the thing, and maybe what it
 * has ("with" is used like "has"). Every word is read by its links; anything else goes to learn as a plain line. */
export function learnByName(m: Model, q: Query): Said {
  const ws = words(q.rest);
  const one = (w: string | undefined) => w !== undefined && linked(m, w.toLowerCase(), "means") === "one";
  const has = (w: string | undefined) => w !== undefined && (linked(m, w.toLowerCase(), "like") ?? w.toLowerCase()) === "has";
  const kind = ws[1]?.toLowerCase();
  if (one(ws[0]) && kind !== undefined && m.kinds.has(kind) && ws[2] !== undefined && (ws.length === 3 || (ws.length === 7 && has(ws[3]) && one(ws[4])))) {
    const thing = ws[2]!;
    return learnThing(m, kind, thing, q.text, ws.length === 7 ? { rel: ws[5]!.toLowerCase(), value: ws[6]! } : null);
  }
  return learn(m, q.rest);
}
import { ASK, MARKS, PEOPLE, SAY, SAY_STEP } from "./words";

/** What run reads off a line before anything runs. The keys an offer can match. */
export interface Query {
  readonly text: string;
  readonly mark: (typeof MARKS)[keyof typeof MARKS];
  /** a yes or no while a question waits */
  readonly answer: boolean;
  /** the first word, when it is an action Bigger was taught it can do ("You can learn.") */
  readonly action: string | null;
  /** the line after that action word */
  readonly rest: string;
}
type Keys = { readonly [K in keyof Query]?: Query[K] };

/** One thing Bigger can do: the keys it matches (any one set), and what it does on a model. */
export interface Offer<R extends Said = Said> {
  readonly name: string;
  readonly keys: readonly Keys[];
  readonly go: (m: Model, q: Query) => R;
  /** Did the branch manage it? */
  readonly managed: (r: R) => boolean;
}

/** One branch: an offer tried on a trial copy. */
export interface Branch { readonly offer: string; readonly said: Said; readonly managed: boolean }
export interface Ran extends Said { readonly thinking: readonly Step[]; readonly query: Query; readonly branches: readonly Branch[]; readonly chose: string | null; readonly notes: readonly string[] }

const asSaid = (text: string): Said => ({ learned: [], asks: null, says: [text], couldNot: [], steps: 0 });
/** Managed: it learned, asked, or gave a real answer (a doubt, "7 is not a letter"); not when it could not read the line. */
const NOT_READ = new Set(["UnknownWord", "UnknownMeaning", "UnclearInput", "NoOpening", "LooksLikeQuestion"]);
const learned = (r: Said) => !(r.error !== undefined && NOT_READ.has(r.error._tag)) && !r.couldNot.some((c) => c.startsWith(SAY.notKnown)) && (r.learned.length > 0 || r.asks !== null || r.says.length > 0 || r.couldNot.length > 0);
const answered = (r: Said) => r.says.length > 0 && !r.says[0]!.startsWith(SAY.notKnown);

/** What Bigger offers. Learning and asking are the two; "learn ..." by name runs learn on the rest. */
export const OFFERS: readonly Offer[] = [
  { name: "learn", keys: [{ mark: MARKS.told }, { mark: MARKS.none }, { answer: true }], go: (m, q) => learn(m, q.text), managed: learned },
  { name: "ask", keys: [{ mark: MARKS.asked, answer: false }, { mark: MARKS.none, answer: false }], go: (m, q) => answerQuestion(m, q.text), managed: (r) => r.error?._tag === "AnswerMissing" || (r.error?._tag !== "NotSureQuestion" && (r.asks !== null || answered(r))) },
  { name: "learn", keys: [{ action: "learn" }], go: learnByName, managed: learned },
  { name: "find", keys: [{ action: "find" }], go: findByName, managed: (r) => r.says.length > 0 || r.couldNot.length > 0 },
];

export function queryOf(m: Model, text: string): Query {
  const t = text.trim();
  const mark = t.endsWith(MARKS.asked) ? MARKS.asked : t.endsWith(MARKS.told) ? MARKS.told : MARKS.none;
  const first = words(t)[0]?.toLowerCase().replace(/[:,]$/, "") ?? "";
  // an action word counts only once taught: "You can learn." links you -can-> learn
  const can = (m.byFrom.get(PEOPLE.you) ?? []).some((l) => l.rel === "can" && l.to === first && l.not !== true);
  const after = t.slice(t.indexOf(" ") + 1).trim();
  const rest = can ? after.charAt(0).toUpperCase() + after.slice(1) : t;
  return { text: t, mark, answer: m.waiting.length > 0 && isAnswer(t), action: can ? first : null, rest };
}

const matches = (q: Query, k: Keys) => (Object.keys(k) as (keyof Query)[]).every((key) => k[key] === q[key]);
const outcome = (r: Said) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks !== null ? [r.asks] : [])].join(" ");

/** A question that waits on the bus: it listens for what it is about, tries again, and leaves once it can answer. */
function waitingQuestion(m: Model, text: string): BusNode {
  const ws = words(text).map((w) => w.toLowerCase());
  const about = ws.includes(PEOPLE.your) || ws.includes(PEOPLE.you) ? PEOPLE.you : ws[ws.length - 1]!;
  const prop = ws[0] === ASK.what && ws[2] === PEOPLE.your ? ws[3] : undefined;
  return {
    name: `waiting: ${text}`,
    listens: prop !== undefined ? [`${about}.${prop}`, `${about}.value`] : [about],
    hear: (_s: Signal) => { const a = ask(m, text); return a.startsWith(SAY.notKnown) ? { note: null, done: false } : { note: SAY.nowKnow.replace("{q}", text).replace("{a}", a), done: true }; },
  };
}

const STORE_FN = "model.ts store";

/** "A cup, a jug, a plate. Which is better?": the sentences of a line, split after an end mark that is followed by a
 * space and a capital letter, never inside quotes. One sentence: the line as it is. */
export function sentencesOf(text: string): string[] {
  const t = text.trim(), ends = new Set<string>([MARKS.told, MARKS.asked]), out: string[] = [];
  let from = 0, quoted = false;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '"') quoted = !quoted;
    if (!quoted && ends.has(t[i]!) && t[i + 1] === " " && /[A-Z]/.test(t[i + 2] ?? "")) { out.push(t.slice(from, i + 1)); from = i + 2; }
  }
  return [...out, t.slice(from)].filter((x) => x.trim() !== "");
}

export class Bigger {
  readonly model: Model;
  constructor(model: Model = startModel(), readonly offers: readonly Offer[] = OFFERS) {
    this.model = model;
    // a new rule (of any kind: a rule about vowel sounds bears on words): every held doubt is tried again
    const m = model;
    // a rule about values two by two: count them in every thing of the kind learned so far
    model.bus.join({ name: "pairs", listens: [ANY], hear: (s: Signal) => { if (s.type === "linked" && s.link.kindLine?.k === "rule" && s.link.kindLine.rule.k === "together") countAllPairs(m, s.link.kindLine.rule.kind); return { note: null, done: false }; } });
    model.bus.join({ name: "doubts", listens: [ANY], hear: (s: Signal) => (s.type === "linked" && s.link.rel === "rule" && m.doubts.size > 0 ? { note: [...new Set([...m.doubts.values()].map((d) => d.kind))].flatMap((k) => recheckDoubts(m, k)).join(" ") || null, done: false } : { note: null, done: false }) });
  }

  run(text: string): Ran {
    const parts = sentencesOf(text);
    return parts.length > 1 ? this.runEach(parts) : this.runOne(text);
  }

  /** Each sentence in order, as if said one after another. A sentence that asks or can't be read stops the rest. */
  private runEach(parts: readonly string[]): Ran {
    const rs: Ran[] = [];
    for (const [i, p] of parts.entries()) {
      const r = this.runOne(p);
      rs.push({ ...r, thinking: [{ say: SAY_STEP.sentence.replace("{l}", p), fn: "bigger.ts sentencesOf" }, ...r.thinking] });
      if (i < parts.length - 1 && (r.asks !== null || r.couldNot.length > 0)) break;
    }
    const last = rs[rs.length - 1]!;
    return {
      ...last, learned: rs.flatMap((r) => r.learned), says: rs.flatMap((r) => r.says), couldNot: rs.flatMap((r) => r.couldNot),
      steps: rs.reduce((a, r) => a + r.steps, 0), thinking: rs.flatMap((r) => r.thinking), branches: rs.flatMap((r) => r.branches), notes: rs.flatMap((r) => r.notes),
    };
  }

  private runOne(text: string): Ran {
    const n = this.model.links.length;
    const { result: r0, steps } = recording(() => this.runOnce(text));
    const added = this.model.links.slice(n);
    const stored: Step[] = added.length === 0 ? [{ say: SAY_STEP.storedNothing, fn: STORE_FN }] : [{ say: (added.length === 1 ? SAY_STEP.storedOne : SAY_STEP.stored).replace("{n}", String(added.length)).replace("{l}", added.slice(0, 3).map((l) => [l.from, l.rel, l.to].map((w) => w.includes(" ") ? `"${w.replace(/\.$/, "")}"` : w).join(" ")).join("; ")), fn: STORE_FN }];
    const all = [...steps, ...stored].filter((x, i, xs) => i === 0 || x.say !== xs[i - 1]!.say); // a step said once
    const r: Ran = { ...r0, thinking: all };
    const later = exampleDue(this.model); // a shape example waiting behind a question just answered
    return later === null ? r : { ...r, asks: [r.asks, later].filter((x) => x !== null).join(" ") };
  }

  private runOnce(text: string): Omit<Ran, "thinking"> {
    const m = this.model;
    const shaped = answerShape(m, text);
    if (shaped !== null) return { ...shaped, query: queryOf(m, text), branches: [], chose: "shape", notes: m.bus.take() };
    const query = queryOf(m, text);
    const matched = this.offers.filter((o) => o.keys.some((k) => matches(query, k)));
    step(SAY_STEP.ways.replace("{l}", matched.map((o) => o.name).join(SAY_STEP.or) || SAY_STEP.noWay), "bigger.ts queryOf, OFFERS");
    // every match is a branch, tried on its own trial copy
    // one way in, by learning: no other reading to compare, so it runs for real (a failing line stores nothing); saves a copy
    if (matched.length === 1 && matched[0]!.name === "learn" && matched[0]!.keys.some((k) => k.mark === MARKS.told)) {
      const o = matched[0]!; step(SAY_STEP.oneWay.replace("{o}", o.name), "bigger.ts runOnce");
      const said = o.go(m, query), b: Branch = { offer: o.name, said, managed: o.managed(said) };
      if (b.managed) return { ...said, query, branches: [b], chose: o.name, notes: m.bus.take() };
    }
    const branches: (Branch & { steps: Step[] })[] = matched.map((o) => { const { result: r, steps } = recording(() => o.go(trialOf(m), query)); return { offer: o.name, said: r, managed: o.managed(r), steps }; });
    for (const b of branches) step(SAY_STEP.tried.replace("{o}", b.offer).replace("{r}", b.managed ? SAY_STEP.worked : SAY_STEP.didNot), "bigger.ts runOnce (a trial copy)");
    const ok = branches.map((b, i) => ({ b, o: matched[i]! })).filter((x) => x.b.managed);
    const distinct = [...new Map(ok.map((x) => [outcome(x.b.said), x])).values()];
    const done = (said: Said, chose: string | null): Omit<Ran, "thinking"> => ({ ...said, query, branches, chose, notes: m.bus.take() });
    if (distinct.length === 1) {
      const { o } = distinct[0]!;
      const said = o.go(m, query); // for real: only learn stores
      if (o.name === "ask" && (!o.managed(said) || said.error?._tag === "AnswerMissing")) { m.bus.join(waitingQuestion(m, query.text)); return done({ ...said, says: [...said.says, SAY.willWait] }, o.name); }
      return done(said, o.name);
    }
    if (distinct.length > 1) {
      const ways = distinct.map(({ b }) => SAY.way.replace("{a}", outcome(b.said)).replace("{o}", b.offer)).join(` ${SAY.or} `);
      return done({ learned: [], asks: SAY.which.replace("{l}", ways), says: [], couldNot: [], steps: 0 }, null);
    }
    // no branch managed it: say what the best try said; a question waits for what it needs
    const best = branches.find((b) => b.offer === "ask" && query.mark === MARKS.asked) ?? branches[0];
    if (best !== undefined) for (const x of best.steps) step(x.say, x.fn);
    if (best === undefined) return done({ learned: [], asks: null, says: [], couldNot: [SAY.dontKnow.replace("{w}", query.text)], steps: 0 }, null);
    // a word with no meaning: no order of the words can help, so its typed error asks (errors.ts questionOf)
    const unknown = branches.find((b) => b.said.error?._tag === "UnknownMeaning" || b.said.error?._tag === "UnknownWord");
    if (unknown !== undefined) return done(unknown.said, null);
    // "What is first is always better." with a full stop: the same reading as without it
    const looks = branches.find((b) => b.said.error?._tag === "LooksLikeQuestion");
    if (looks !== undefined) { const bare = query.text.trim().replace(/\.$/, ""), r = answerQuestion(trialOf(m), bare); if (r.error?._tag === "NotAQuestion") return done({ ...r, couldNot: r.couldNot.map((c) => c.replace(`"${bare}"`, `"${query.text.trim()}"`)) }, null); }
    const notQ = branches.find((b) => b.said.error?._tag === "NotAQuestion"); // "What is first is always better": not a question, not read as telling
    if (notQ !== undefined) return done(notQ.said, null);
    if (query.mark !== MARKS.asked && !startsWithQuestionPart(m, query.text)) { const sh = readByShape(m, query.text); if (sh !== null) return done(sh, "shape"); }
    if (best.said.error?._tag === "NotSureQuestion") return done(best.said, null);
    if (best.offer === "ask") { m.bus.join(waitingQuestion(m, query.text)); return done({ ...best.said, says: [...best.said.says, SAY.willWait] }, null); }
    return done(best.said, null);
  }
}

export { Bus };
