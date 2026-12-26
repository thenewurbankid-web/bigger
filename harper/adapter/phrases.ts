/**
 * Turn a Weir expression into the plain word phrases it matches, when it is only words, ( ) for "in a row" and [ , ]
 * for "one of". Anything else (a reference @x, "not" !x, a <match, part to fix>, a word-kind tag) can't be said as a
 * plain phrase list yet, and the reason is returned instead.
 */
export type Phrases = { readonly ok: true; readonly phrases: readonly string[] } | { readonly ok: false; readonly why: string };

const tokens = (s: string) => s.match(/[()[\],]|[^\s()[\],]+/g) ?? [];
const plainWord = /^[a-z'\/-]+$/;

export function phrasesOf(expr: string): Phrases {
  const ts = tokens(expr);
  let i = 0;
  const fail = (why: string): never => { throw new Error(why); };
  // seq: items until a closing ) ] or ,
  const seq = (): string[] => {
    let out = [""];
    while (i < ts.length && ![")", "]", ","].includes(ts[i]!)) {
      const part = item();
      out = out.flatMap((a) => part.map((b) => (a === "" ? b : `${a} ${b}`)));
    }
    return out;
  };
  const item = (): string[] => {
    const t = ts[i++]!;
    if (t === "(") { const s = seq(); if (ts[i++] !== ")") fail("unclosed ("); return s; }
    if (t === "[") {
      const all: string[] = [];
      for (;;) { all.push(...seq()); const c = ts[i++]; if (c === "]") return all; if (c !== ",") fail("unclosed ["); }
    }
    if (t.startsWith("@")) fail(`it names another expression (${t})`);
    if (t.startsWith("!")) fail(`it says what must NOT come next (${t})`);
    if (t.startsWith("<") || t.includes(">")) fail("it marks only part of the match to fix (< >)");
    if (/^[A-Z]+$/.test(t)) fail(`it uses a word-kind tag (${t})`);
    if (!plainWord.test(t)) fail(`it has a sign Weir reads specially (${t})`);
    return [t];
  };
  try {
    if (/[<>!@]/.test(expr)) {
      // say the first special part, in order
      const m = /(<|@\w+|!\S+)/.exec(expr)!;
      return { ok: false, why: m[1] === "<" ? "it marks only part of the match to fix (< >)" : m[1]!.startsWith("@") ? `it names another expression (${m[1]})` : `it says what must NOT come next (${m[1]})` };
    }
    const all = seq();
    if (i !== ts.length) fail("extra text after the expression");
    return { ok: true, phrases: [...new Set(all)] };
  } catch (e) {
    return { ok: false, why: (e as Error).message };
  }
}
