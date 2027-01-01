// A sentence runs word by word. Each word has a shape: what it needs before it and after it.
// A gap is Missing. Missing calls what. What calls is, and the question comes back.
// The walk knows no word; it only reads shapes and words from the word file.
import { Effect } from "effect";
import { DoesNotFit, Missing, type Offer, type Sense, type Dictionary, type Gap, type Item, type Memory, type Needs, type Sentence, type Shape, type Told, key, say } from "./kinds";
import { A, AN, AN_BEFORE, AND, BASE, CAN, DICTIONARY_SAYS, DID, HAS, IS, IS_THAT_THE, MEAN, MEANING, NO, OF, OR, PROPERTY, THAT, THE, THING, WHAT, WHICH, WHICH_STEP_IS_WRONG, YES, shapesFor } from "./shapes";

/** What one line gave back: ok, or the gap it found and the question Bigger asks, with a dictionary note. */
export type Reply = { ok: true; note?: string; kept?: string[] } | { ok: false; missing?: string; question: string; note?: string; waiting?: true };

/** A fresh Bigger that knows only the words thing and property. The dictionary only offers; a yes stores. */
export const makeBigger = (dictionary: Dictionary = () => undefined, memory: Memory = new Map()) => {
  const shapes = shapesFor(memory, dictionary);
  const item = (letters: string): Item => ({ letters, senses: BASE[key(letters)] ? [BASE[key(letters)]!] : memory.get(key(letters)) ?? [] });
  const is = shapes[IS]!;
  let waiting: DoesNotFit | undefined;

  const ask = (after: string) => is.run({ letters: WHAT, senses: [] }, { letters: after, senses: [] }, { article: false, sentence: [] });
  const what = (gap: Gap): Told =>
    "did" in gap ? Effect.succeed([WHAT, DID, gap.doer, gap.did])
    : "property" in gap ? ask(gap.property === MEANING ? gap.of : say([THE, gap.property, OF, gap.of]))
    : Effect.succeed(gap.sentence);

  const fits = (needs: Needs, it: Item): Effect.Effect<Item, Missing> =>
    needs === "word" || it.senses.length > 0 ? Effect.succeed(it) : Effect.fail(new Missing({ gap: { property: MEANING, of: it.letters } }));
  const gapIn = (sentence: Sentence): Effect.Effect<never, Missing> => Effect.fail(new Missing({ gap: { sentence } }));

  const walk = (sentence: Sentence): Told => Effect.gen(function* () {
    let before: Item | undefined, shape: Shape | undefined, a = false;
    for (const [at, letters] of sentence.entries()) {
      const next = Object.hasOwn(shapes, key(letters)) ? shapes[key(letters)] : undefined;
      if (key(letters) === A || key(letters) === AN) { a = true; continue; }
      if (next) {
        if (!before) return yield* gapIn([WHAT, ...sentence.slice(at)]);
        if (shape || a) return yield* gapIn([...sentence.slice(0, at), WHAT]);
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
      } else if (before) return yield* fits(MEANING, before).pipe(Effect.flatMap(() => gapIn([before!.letters, WHAT, ...sentence.slice(at)])));
      else before = it;
    }
    if (shape || a) return yield* gapIn([...sentence, WHAT]);
    if (before) yield* fits(MEANING, before);
    return sentence;
  });

  const asked = (s: Sentence) => say(s).replace(/^./, (c) => c.toUpperCase()) + "?";
  const told = (s: Sentence) => say(s).replace(/^./, (c) => c.toUpperCase()) + ".";
  const gapName = (gap: Gap) => ("property" in gap ? say([gap.property, OF, gap.of]) : "did" in gap ? say([WHAT, gap.doer, DID]) : undefined);
  /** The first word of a line is asked both ways: what it is, and which of the two base words it comes from. */
  const alsoAsk = (gap: Gap, sentence: Sentence) =>
    "property" in gap && gap.property === MEANING && key(sentence[0] ?? "") === key(gap.of) ? " " + asked([IS, gap.of, A, THING, OR, A, PROPERTY]) : "";
  /** A word later in the line gets what a dictionary says it can mean, as a label to read. Nothing is stored from it. */
  const dictionaryNote = (gap: Gap, sentence: Sentence) => {
    if (!("property" in gap) || gap.property !== MEANING || key(sentence[0] ?? "") === key(gap.of)) return undefined;
    const glosses = dictionary(key(gap.of))?.senses.slice(0, 3).map((s) => s.gloss);
    return glosses?.length ? `${told([...DICTIONARY_SAYS, gap.of, CAN, MEAN]).slice(0, -1)}: ${glosses.join("; ")}.` : undefined;
  };

  function run(sentence: Sentence): Reply {
    return Effect.runSync(
    walk(sentence).pipe(
      Effect.map((): Reply => ({ ok: true })),
      Effect.catchTag("Missing", (e) => what(e.gap).pipe(Effect.map((q): Reply => ({ ok: false, missing: gapName(e.gap), question: asked(q) + alsoAsk(e.gap, sentence), note: dictionaryNote(e.gap, sentence) })))),
      Effect.catchTag("Clash", (e) => Effect.succeed<Reply>({ ok: false, question: asked([...e.told, OR, ...e.now]) })),
      Effect.catchTag("DoesNotFit", (e) => {
        const open = asked([WHAT, IS, THE, e.word, THAT, e.owner, HAS]);
        return Effect.succeed(offer(e) ?? { ok: false, missing: say([MEANING, OF, e.word]), question: open });
      }),
      Effect.catchTag("Missing", () => Effect.succeed<Reply>({ ok: false, question: asked([WHAT]) })),
    ));
  }

  const a = (word: string) => [AN_BEFORE.includes(word[0]!.toLowerCase()) ? AN : A, word];
  /** "X, Y and Z": the steps of a chain as one list. */
  const list = (steps: string[][]) => steps.length < 2 ? steps.flat() : [...steps.slice(0, -1).flatMap((s, i) => i < steps.length - 2 ? [...s.slice(0, -1), s[s.length - 1] + ","] : s), AND, ...steps[steps.length - 1]!];
  /** The links a yes would keep, one line each: a well is an excavation, an excavation is a thing. */
  const links = (word: string, o: Offer) => [word, ...o.chain, THING].slice(0, -1).map((w, i, all) => [...a(w), IS, ...a(all[i + 1] ?? THING)]);

  /** Offer the dictionary's next thing meaning, with its whole chain in one question, and wait for yes or no. */
  function offer(e: DoesNotFit): Reply | undefined {
    const o = e.offers[0];
    if (!o) return undefined;
    waiting = e;
    const chain = o.chain.length ? [WHICH, IS, ...list(o.chain.map(a))] : [];
    const subject = chain.length ? [...a(e.word).slice(0, -1), e.word + ",", ...chain.slice(0, -1), chain[chain.length - 1] + ","] : a(e.word);
    const step = o.stepGloss ? ` ${told([...a(o.chain[0]!), IS, o.stepGloss])}` : "";
    return { ok: false, missing: say([MEANING, OF, e.word]), question: `${told([...DICTIONARY_SAYS, ...a(e.word), IS, o.gloss])}${step} ${asked([IS, ...subject, ...a(THING), e.owner, HAS])}`, waiting: true };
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
      if (lines.length < 2) return { ok: false, question: asked([WHAT, IS, THE, e.word, THAT, e.owner, HAS]) };
      const said = lines.map(say);
      return { ok: false, question: `${told(WHICH_STEP_IS_WRONG).slice(0, -1)}: ${said.slice(0, -1).join(", ")} ${OR} ${said[said.length - 1]}?` };
    }
    let next: Sense = BASE[THING]!;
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
    const words = text.trim().replace(/[.?!]$/, "").split(/\s+/);
    const offer = waiting;
    waiting = undefined;
    if (offer && words.length === 1 && [...YES, ...NO].includes(key(words[0]!))) return answer(offer, YES.includes(key(words[0]!)));
    return run(words);
  };
  /** What Bigger knows now, word by word, for the page to show. */
  const known = () => [...memory.entries()].map(([word, senses]) => ({ word, senses: senses.map((s) => ({ kind: s.kind, told: told(s.told), label: s.label })) }));
  return { reply, known };
};
