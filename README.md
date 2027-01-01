# Bigger

Bigger is a small helper robot you teach in plain English. It knows only what it was taught, and when it doesn't know, it says so or asks.

**Try it live:** https://thenewurbankid-web.github.io/bigger/ (it runs in your browser, and nothing you say is kept).

## What is here

| Folder | What it holds |
|---|---|
| `src/model/` | The engine: reading a line, learning it, answering questions, use mode (`chat.ts`). |
| `src/plain/`, `src/*.ts` | Older parts the engine still uses: word checks, concepts, the first lessons. |
| `data/frozen/` | The frozen part of the brain (letters, phonics, the word list, the base lesson) and its lock. |
| `data/wordlist/`, `data/starter-words.json` | The words the frozen part was taught from. Sources and licences: [DATA-SOURCES.md](DATA-SOURCES.md). |
| `page/` | The live chat page. |
| `test/model/` | Checks of what Bigger says. |
| `test/guards/` | Checks that keep the repo safe: the frozen part is unchanged, nothing private, no language model, no new words in code. |

## Run it

Needs Node 22.

```sh
npm ci
npm run check      # type check, all tests, then build the page into page/out/
npm run check:changed   # the same, but skips each test whose files are unchanged since it passed here
```

To try the page on your own computer, build it and serve `page/out/` with any static server, for example `npx serve page/out`.

## Use it in code

```ts
import { loadFrozen } from "./src/model/frozen";
import { PAGE_LESSONS } from "./src/model/lessons";
import { Chat } from "./src/model/chat";

const b = loadFrozen();                  // the frozen part, about 1.5 s
for (const l of PAGE_LESSONS) b.run(l);  // the working lessons, about 3 s
const chat = new Chat(b);                // one per conversation; nothing it hears changes the brain
chat.run("What is a cup?");
```

## How changes go live

Every pull request runs the checks. When a change is merged into `main` and the checks pass, the page is built and published by itself.

## Licence

Bigger's own code is under the [Apache License 2.0](LICENSE). If you pass it on, or something built from it, keep the
[NOTICE](NOTICE) file with it ("This product includes Bigger").

The Apache licence covers the code: `src/` (apart from the lessons), `page/`, `test/` and the scripts in `tools/`.
It does not cover:

- **The lessons**, the taught lines in `src/lessons.ts` and `src/model/lessons.ts`. They have no licence yet.
- **The word lists, the dictionary and the frozen brain** in `data/`, and the word lists and run outputs in
  `tools/tagger/`. Each keeps its own licence, listed in [DATA-SOURCES.md](DATA-SOURCES.md).
- **Other people's code** that Bigger uses, such as the npm packages in `package.json`. Each keeps its own licence.
