// A sentence runs word by word. Each word has a shape: what it needs before it and after it.
// A gap is Missing. Missing calls what. What calls is, and the question comes back.
// The walk knows no word; it only reads shapes from the word file.
import { Effect } from "effect";
import { Missing, type Gap, type Item, type Memory, type Needs, type Sentence, type Shape, type Told, key, say } from "./kinds";
import { A, IS, MEANING, OF, OR, THE, THING, WHAT, shapesFor } from "./shapes";

/** What one sentence gave back: ok, or the gap it found and the question Bigger asks. */
export type Reply = { ok: true } | { ok: false; missing?: string; question: string };

/** A fresh Bigger that knows only the word thing. */
export const makeBigger = () => {
  const memory: Memory = new Map();
  const shapes = shapesFor(memory);
  const item = (letters: string): Item => ({ letters, meaning: key(letters) === THING ? {} : memory.get(key(letters))?.meaning });
  const is = shapes[IS]!;

  const what = (gap: Gap): Told =>
    "property" in gap
      ? is.run({ letters: WHAT }, { letters: gap.property === MEANING ? gap.of : say([THE, gap.property, OF, gap.of]) }, [])
      : Effect.succeed(gap.sentence);

  const fits = (needs: Needs, it: Item): Effect.Effect<Item, Missing> =>
    needs === "word" || it.meaning ? Effect.succeed(it) : Effect.fail(new Missing({ gap: { property: MEANING, of: it.letters } }));
  const gapIn = (sentence: Sentence): Effect.Effect<never, Missing> => Effect.fail(new Missing({ gap: { sentence } }));

  const walk = (sentence: Sentence): Told => Effect.gen(function* () {
    let before: Item | undefined, waiting: Shape | undefined, a = false;
    for (const [at, letters] of sentence.entries()) {
      const shape = Object.hasOwn(shapes, key(letters)) ? shapes[key(letters)] : undefined;
      if (key(letters) === A) { a = true; continue; }
      if (shape) {
        if (!before) return yield* gapIn([WHAT, ...sentence.slice(at)]);
        if (waiting || a) return yield* gapIn([...sentence.slice(0, at), WHAT]);
        yield* fits(shape.before, before);
        waiting = shape;
        continue;
      }
      const next = item(letters);
      a = false;
      if (waiting) {
        const done = yield* waiting.run(before!, yield* fits(waiting.after, next), sentence.slice(0, at + 1));
        if (at === sentence.length - 1) return done;
        before = waiting = undefined;
      } else if (before) return yield* fits(MEANING, before).pipe(Effect.flatMap(() => gapIn([before!.letters, WHAT, ...sentence.slice(at)])));
      else before = next;
    }
    if (waiting || a) return yield* gapIn([...sentence, WHAT]);
    if (before) yield* fits(MEANING, before);
    return sentence;
  });

  const asked = (s: Sentence) => say(s).replace(/^./, (c) => c.toUpperCase()) + "?";
  const gapName = (gap: Gap) => ("property" in gap ? say([gap.property, OF, gap.of]) : undefined);

  /** Run one line and say what is missing, as a question made from Bigger's own words. */
  const reply = (text: string): Reply => Effect.runSync(
    walk(text.trim().replace(/[.?]$/, "").split(/\s+/)).pipe(
      Effect.map((): Reply => ({ ok: true })),
      Effect.catchTag("Missing", (e) => what(e.gap).pipe(Effect.map((q): Reply => ({ ok: false, missing: gapName(e.gap), question: asked(q) })))),
      Effect.catchTag("Clash", (e) => Effect.succeed<Reply>({ ok: false, question: asked([...e.told, OR, ...e.now]) })),
      Effect.catchTag("Missing", () => Effect.succeed<Reply>({ ok: false, question: asked([WHAT]) })),
    ));
  return { reply };
};
