// w.a sentence runs word by word. Each word has a shape: what it needs before it and after it.
// w.a gap is Missing. Missing calls what. What calls is, and the question comes back.
// The walk knows no word; it only reads shapes and words from the word file.
import { Effect } from "effect";
import { DoesNotFit, Missing, type Offer, type Sense, type Dictionary, type Gap, type Item, type Memory, type Needs, type Sentence, type Shape, type Told, key, say } from "./kinds";
import { baseFor, shapesFor, type Words } from "./shapes";

/** What one line gave back: ok, or the gap it found and the question Bigger asks, with a dictionary note. */
export type Reply = { ok: true; note?: string; kept?: string[] } | { ok: false; missing?: string; question: string; note?: string; waiting?: true };

/** w.a fresh Bigger that knows only the words thing and property. The dictionary only offers; a yes stores. */
export const makeBigger = (w: Words, dictionary: Dictionary = () => undefined, memory: Memory = new Map()) => {
  const shapes = shapesFor(memory, dictionary, w), base = baseFor(w);
  const item = (letters: string): Item => ({ letters, senses: base[key(letters)] ? [base[key(letters)]!] : memory.get(key(letters)) ?? [] });
  const is = shapes[w.is]!;
  let waiting: DoesNotFit | undefined;

  const ask = (after: string) => is.run({ letters: w.what, senses: [] }, { letters: after, senses: [] }, { article: false, sentence: [] });
  const what = (gap: Gap): Told =>
    "did" in gap ? Effect.succeed([w.what, w.did, gap.doer, gap.did])
    : "property" in gap ? ask(gap.property === w.meaning ? gap.of : say([w.the, gap.property, w.of, gap.of]))
    : Effect.succeed(gap.sentence);

  const fits = (needs: Needs, it: Item): Effect.Effect<Item, Missing> =>
    needs === "word" || it.senses.length > 0 ? Effect.succeed(it) : Effect.fail(new Missing({ gap: { property: w.meaning, of: it.letters } }));
  const gapIn = (sentence: Sentence): Effect.Effect<never, Missing> => Effect.fail(new Missing({ gap: { sentence } }));

  const walk = (sentence: Sentence): Told => Effect.gen(function* () {
    let before: Item | undefined, shape: Shape | undefined, a = false;
    for (const [at, letters] of sentence.entries()) {
      const next = Object.hasOwn(shapes, key(letters)) ? shapes[key(letters)] : undefined;
      if (key(letters) === w.a || key(letters) === w.an) { a = true; continue; }
      if (next) {
        if (!before) return yield* gapIn([w.what, ...sentence.slice(at)]);
        if (shape || a) return yield* gapIn([...sentence.slice(0, at), w.what]);
        yield* fits(next.before, before);
        shape = next;
        continue;
      }
      const it = item(letters), article = a;
      a = false;
      if (shape) {
        const done = yield* shape.run(before!, yield* fits(shape.after, it), { article, sentence: sentence.slice(0, at + 1) });
        if (at === sentence.length - 1) return done;
        before = shape = undefined;
      } else if (before) return yield* fits("meaning", before).pipe(Effect.flatMap(() => gapIn([before!.letters, w.what, ...sentence.slice(at)])));
      else before = it;
    }
    if (shape || a) return yield* gapIn([...sentence, w.what]);
    if (before) yield* fits("meaning", before);
    return sentence;
  });

  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const asked = (s: Sentence) => capital(say(s)) + "?";
  const told = (s: Sentence) => capital(say(s)) + ".";
  const gapName = (gap: Gap) => ("property" in gap ? say([gap.property, w.of, gap.of]) : "did" in gap ? say([w.what, gap.doer, w.did]) : undefined);
  /** The first word of a line is asked both ways: what it is, and which of the two base words it comes from. */
  const alsoAsk = (gap: Gap, sentence: Sentence) =>
    "property" in gap && gap.property === w.meaning && key(sentence[0] ?? "") === key(gap.of) ? " " + asked([w.is, gap.of, w.a, w.thing, w.or, w.a, w.property]) : "";
  /** w.a word later in the line gets what a dictionary says it can mean, as a label to read. Nothing is stored from it. */
  const dictionaryNote = (gap: Gap, sentence: Sentence) => {
    if (!("property" in gap) || gap.property !== w.meaning || key(sentence[0] ?? "") === key(gap.of)) return undefined;
    const glosses = dictionary(key(gap.of))?.senses.slice(0, 3).map((s) => s.gloss);
    return glosses?.length ? `${told([...w.dictionarySays, gap.of, w.can, w.mean]).slice(0, -1)}: ${glosses.join("; ")}.` : undefined;
  };

  function run(sentence: Sentence): Reply {
    return Effect.runSync(
    walk(sentence).pipe(
      Effect.map((): Reply => ({ ok: true })),
      Effect.catchTag("Missing", (e) => what(e.gap).pipe(Effect.map((q): Reply => ({ ok: false, missing: gapName(e.gap), question: asked(q) + alsoAsk(e.gap, sentence), note: dictionaryNote(e.gap, sentence) })))),
      Effect.catchTag("Clash", (e) => Effect.succeed<Reply>({ ok: false, question: asked([...e.told, w.or, ...e.now]) })),
      Effect.catchTag("DoesNotFit", (e) => {
        const open = asked([w.what, w.is, w.the, e.word, w.that, e.owner, w.has]);
        return Effect.succeed(offer(e) ?? { ok: false, missing: say([w.meaning, w.of, e.word]), question: open });
      }),
      Effect.catchTag("Missing", () => Effect.succeed<Reply>({ ok: false, question: asked([w.what]) })),
    ));
  }

  const a = (word: string) => [w.anBefore.includes(word[0]!.toLowerCase()) ? w.an : w.a, word];
  /** "X, Y and Z": the steps of a chain as one list. */
  const list = (steps: string[][]) => steps.length < 2 ? steps.flat() : [...steps.slice(0, -1).flatMap((s, i) => i < steps.length - 2 ? [...s.slice(0, -1), s[s.length - 1] + ","] : s), w.and, ...steps[steps.length - 1]!];
  /** The links a yes would keep, one line each: a well is an excavation, an excavation is a thing. */
  const links = (word: string, o: Offer) => [word, ...o.chain, w.thing].slice(0, -1).map((step, i, all) => [...a(step), w.is, ...a(all[i + 1] ?? w.thing)]);

  /** Offer the dictionary's next thing meaning, with its whole chain in one question, and wait for yes or no. */
  function offer(e: DoesNotFit): Reply | undefined {
    const o = e.offers[0];
    if (!o) return undefined;
    waiting = e;
    const chain = o.chain.length ? [w.which, w.is, ...list(o.chain.map(a))] : [];
    const subject = chain.length ? [...a(e.word).slice(0, -1), e.word + ",", ...chain.slice(0, -1), chain[chain.length - 1] + ","] : a(e.word);
    const step = o.stepGloss ? ` ${told([...a(o.chain[0]!), w.is, o.stepGloss])}` : "";
    return { ok: false, missing: say([w.meaning, w.of, e.word]), question: `${told([...w.dictionarySays, ...a(e.word), w.is, o.gloss])}${step} ${asked([w.is, ...subject, ...a(w.thing), e.owner, w.has])}`, waiting: true };
  }

  /** Keep one link: the word's meaning comes from the next step's (a step already known as a thing is used as it is). */
  const keep = (line: string[], word: string, next: Sense, label?: string): Sense => {
    const had = memory.get(key(word)) ?? [];
    const sense: Sense = { meaning: Object.create(next.meaning), kind: "thing", told: line, label };
    memory.set(key(word), [...had, sense]);
    return sense;
  };

  /** On yes, keep every link in the question as its own line, so each step becomes a known word. The dictionary text stays a label.
   * On no, offer the next meaning used about as much, if there is one; else keep nothing and ask which step is wrong. */
  const answer = (e: DoesNotFit, yes: boolean): Reply => {
    const o = e.offers[0]!, lines = links(e.word, o), steps = [e.word, ...o.chain];
    if (!yes) {
      const next = offer(new DoesNotFit({ ...e, offers: e.offers.slice(1) }));
      if (next) return next;
      if (lines.length < 2) return { ok: false, question: asked([w.what, w.is, w.the, e.word, w.that, e.owner, w.has]) };
      const said = lines.map(say);
      return { ok: false, question: `${told(w.whichStepIsWrong).slice(0, -1)}: ${said.slice(0, -1).join(", ")} ${w.or} ${said[said.length - 1]}?` };
    }
    let next: Sense = base[w.thing]!;
    const kept: string[][] = [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const known = i > 0 ? memory.get(key(steps[i]!))?.find((s) => s.kind === "thing") : undefined;
      if (known) { next = known; continue; }
      next = keep(lines[i]!, steps[i]!, next, i === 0 ? o.gloss : undefined);
      kept.unshift(lines[i]!);
    }
    const again = run(e.sentence);
    return again.ok ? { ok: true, note: kept.map(told).join(" "), kept: kept.map(told) } : again;
  };

  /** Run one line and say what is missing, as a question made from Bigger's own words. */
  const reply = (text: string): Reply => {
    waiting = undefined;
    return run(wordsOf(text));
  };
  /** Answer Bigger's waiting question: a press of Yes or No. Nothing is kept without a yes. */
  const answerWaiting = (yes: boolean): Reply | undefined => {
    const offer = waiting;
    waiting = undefined;
    return offer ? answer(offer, yes) : undefined;
  };
  /** The words of a line: split at spaces, without the mark that ends it. */
  const wordsOf = (text: string): Sentence => {
    const line = text.trim();
    const bare = w.ends.includes(line.slice(-1)) ? line.slice(0, -1) : line;
    return bare.split(" ").map((p) => p.trim()).filter((p) => p.length > 0);
  };
  /** What Bigger knows now, word by word, for the page to show. */
  const known = () => [...memory.entries()].map(([word, senses]) => ({ word, senses: senses.map((s) => ({ kind: s.kind, told: told(s.told), label: s.label })) }));
  return { reply, answer: answerWaiting, known };
};
