// A sentence runs word by word. Each word has a shape: what it needs before it and after it.
// A gap is Missing. Missing calls what. What calls is, and the question comes back.
// The walk knows no word; it only reads shapes and words from the word file.
import { Effect } from "effect";
import { DoesNotFit, Missing, type Dictionary, type Gap, type Item, type Memory, type Needs, type Sentence, type Shape, type Told, key, say } from "./kinds";
import { A, BASE, CAN, DICTIONARY_SAYS, DID, HAS, IS, IS_THAT_THE, MEAN, MEANING, NO, OF, OR, PROPERTY, THAT, THE, THING, WHAT, YES, shapesFor } from "./shapes";

/** What one line gave back: ok, or the gap it found and the question Bigger asks, with a dictionary note. */
export type Reply = { ok: true; note?: string } | { ok: false; missing?: string; question: string; note?: string; waiting?: true };

/** A fresh Bigger that knows only the words thing and property. The dictionary only offers; a yes stores. */
export const makeBigger = (dictionary: Dictionary = () => undefined) => {
  const memory: Memory = new Map();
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
      if (key(letters) === A) { a = true; continue; }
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

  /** Offer the dictionary's next thing meaning of a word that doesn't fit, and wait for yes or no. */
  function offer(e: DoesNotFit): Reply | undefined {
    const gloss = e.glosses[0];
    if (!gloss) return undefined;
    waiting = e;
    return { ok: false, missing: say([MEANING, OF, e.word]), question: `${told([...DICTIONARY_SAYS, A, e.word, IS, gloss])} ${asked([...IS_THAT_THE, e.word, e.owner, HAS])}`, waiting: true };
  }

  /** On yes, keep only what matters to Bigger: this word is also a thing. The dictionary text stays a label.
   * On no, offer the next meaning used about as much, if there is one; else keep nothing and ask. */
  const answer = (e: DoesNotFit, yes: boolean): Reply => {
    if (!yes) return offer(new DoesNotFit({ ...e, glosses: e.glosses.slice(1) })) ?? { ok: false, question: asked([WHAT, IS, THE, e.word, THAT, e.owner, HAS]) };
    const senses = memory.get(key(e.word)) ?? [];
    memory.set(key(e.word), [...senses, { meaning: Object.create(BASE[THING]!.meaning), kind: "thing", told: [e.word, IS, A, THING], label: e.glosses[0] }]);
    const again = run(e.sentence);
    return again.ok ? { ok: true, note: told([e.word, IS, A, THING]) } : again;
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
