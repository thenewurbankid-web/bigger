# Bigger

**Bigger is a small helper robot that you teach in plain English.**

It knows only what it was taught. There is no AI language model inside it. When it isn't sure, it says so or asks you instead of guessing.

👉 **Try it:** https://thenewurbankid-web.github.io/bigger/

It runs in your browser. Nothing you type leaves your computer, and nothing you say is kept.

## What it says

These are real replies, taken from the checks in this repo:

```
> What is your name?
  My name is Bigger.
> What is a cup?
  A cup is an object. It is in space. It has a place, and it can have a name, a color, a size and a shape.
> Is a jug a thing?
  Yes. A jug is an object, and an object is a thing.
> Is a table a place?
  I don't know. I know that a table is an object, and an object is a thing.
> What is a spoon?
  What does spoon mean?
> A cup, a jug, a plate.
  OK.
> What is first?
  The cup is first.
> Is the towel first?
  I don't know. The towel is not in the list.
```

## What it can do today

- Know its letters, phonics and about 47,000 English words, and spell any of them.
- Learn simple lines like "A bowl is an object."
- Answer what, is and are questions from what it learned.
- Remember a list you say in a chat, and tell you what comes first or last.
- Follow a simple rule, like "What is first is always better."
- Show its thinking: every step its code really ran, in plain sentences.

## What it can't do yet

- Understand "not".
- Read two sentences on one line.
- Know colors, places, people, actions or counting. These come next.

## How it works

1. **It starts with letters.** It is given the keyboard's characters and nothing else. Every word it knows is built from those letters.
2. **It is taught lines of English.** Each line becomes links, like "cup is an object". Before it stores a line, every word in it has to make sense. If one doesn't, it asks.
3. **Part of its brain is frozen.** The letters, phonics, word list and first lessons were taught once and saved with a lock. Nothing you teach can change that part.
4. **It answers in steps.** Is this a question? What does it ask for? About what? It looks up the answer in its links and replies. If the answer isn't there, it says "I don't know" and what it does know.
5. **Chats don't change it.** Each chat gets its own notepad, which is gone when the chat ends.

## The stack

- [TypeScript](https://www.typescriptlang.org), with strict type checks
- [Effect](https://effect.website) for typed steps and messages
- [esbuild](https://esbuild.github.io), which builds the page into one HTML file
- [tsx](https://tsx.is), which runs the checks
- GitHub Actions, which checks every change, and GitHub Pages, which publishes the page

Bigger has no server and no database. It also has no neural network.

## Run it yourself

You need Node 22.

```sh
npm ci
npm run check      # type check, every test, then build the page into page/out/
npx serve page/out # open the page on your computer
```

To use it from code:

```ts
import { loadFrozen } from "./src/model/frozen";
import { PAGE_LESSONS } from "./src/model/lessons";
import { Chat } from "./src/model/chat";

const brain = loadFrozen();                  // the frozen part, about 1.5 s
for (const l of PAGE_LESSONS) brain.run(l);  // the newer lessons, about 3 s
const chat = new Chat(brain);                // one per conversation
chat.run("What is a cup?");
```

HANDOFF.md explains the engine in detail, and CLAUDE.md lists the rules for changing it.

## How changes go live

Every change goes through a pull request. GitHub runs the type check, the tests and safety checks side by side. The checks make sure the frozen brain is unchanged, nothing private is in the repo, there is no language model, and no new English words are hidden in the code. When a change is merged into `main` and everything passes, the page is rebuilt and published by itself.

## Coming next

- Colors, places, people doing things, counting, and words like "it" and "her".
- "not", "and", "or", "if" and "when", taught as lessons.
- Grammar doubts taught from [Harper](https://github.com/Automattic/harper)'s rules (Apache-2.0), so Bigger can ask "Did you mean ...?".
- A "What I know" page and an "All words A to Z" page.

## Made by

Bigger is made by [Shashank](https://github.com/thenewurbankid-web).

## Credits

| What | Used for | Licence |
|---|---|---|
| Wiktionary frequency list (from Project Gutenberg texts) | The order and choice of words in `data/wordlist/` | CC BY-SA 4.0, © Wiktionary contributors |
| [kaikki.org](https://kaikki.org) Wiktionary extracts, [wordfreq](https://github.com/rspeer/wordfreq), [WordNet](https://wordnet.princeton.edu), [UniMorph](https://unimorph.github.io) | Word forms added to the word list | CC BY-SA 4.0 / CC BY-SA / WordNet licence |
| [SCOWL](http://wordlist.aspell.net) size 50, by Kevin Atkinson | Checking that words are real | SCOWL licence, see [`data/SCOWL-Copyright`](data/SCOWL-Copyright) |
| [Effect](https://github.com/Effect-TS/effect) | Typed steps in the engine | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) | Language and type check | Apache-2.0 |
| [esbuild](https://github.com/evanw/esbuild) | Building the page | MIT |
| [tsx](https://github.com/privatenumber/tsx) | Running the checks | MIT |

The letter sounds and all the lessons were written for Bigger. The word list and the frozen brain built from it are shared under CC BY-SA 4.0, as the Wiktionary licence asks. More detail is in [DATA-SOURCES.md](DATA-SOURCES.md).

## Licence

The code is under the [Apache License 2.0](LICENSE). The word list and the frozen brain built from it stay under CC BY-SA 4.0, as [DATA-SOURCES.md](DATA-SOURCES.md) explains.
