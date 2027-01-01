# Working on Bigger

Bigger is a helper robot, not a superhuman. Before you start a task, say in one line how it helps the helper robot. If it doesn't, say so instead of building it.

## Run the checks

```sh
npm ci
npm run typecheck      # tsc --strict
npm run test:model     # the 12 model checks: replies, questions, lessons
npm run test:words     # the word-shapes draft page: its test plan
npm run test:frozen    # the frozen part matches its lock, and rebuilding it from code gives the same lock
npm run test:guards    # nothing private, no language model, no new words in code
npm run build          # the page, into page/out/
npm run check          # all of the above
npm run check:changed  # all of the above, but skips a test when no file it reads changed since it passed on this computer
```

The full run takes about a minute; `check:changed` runs tests side by side and often takes a few seconds. GitHub runs the same parts side by side on every pull request.

## Layout

HANDOFF.md explains how the engine works, its known gaps, and what the next releases (R4 to R10) need.


- `src/model/` is the engine. `bigger.ts` runs a line; `model.ts` holds kinds, things and links; `questions.ts` answers; `chat.ts` is use mode; `steps.ts` records the thinking; `frozen.ts` builds, saves and loads the frozen part; `lessons.ts` holds the taught lines.
- `src/plain/` and `src/*.ts` are older parts the engine still uses.
- `data/frozen/` is the frozen brain and its lock. `data/wordlist/` and `data/starter-words.json` are what it was taught from.
- `page/` is the live chat page (`app.ts`, `brain.ts`, `index.src.html`, `build.mjs`).
- `page/words/` is the word-shapes draft page (also built as a module, `page/out/words/shapes.js`, that other pages on the site such as the wiki can import; its words live in `page/words/words.json`, it uses no regular expressions, and it leaves `effect` to the host page) (each word checks what it needs; a gap becomes a question). It is built to `page/out/words/` with its dictionary (`data/dictionary/`, made by `tools/dictionary/build.py`) and is not loaded into Bigger. `test/words/page.cjs` checks the built page in a browser (needs Playwright, not in `npm run check`).
- `test/model/` checks replies. `test/guards/` keeps the rules below.

## Rules

1. **Nothing reaches `main` without the checks passing and a review by someone other than the author.** Work on a branch and open a pull request. Merging into `main` publishes the page by itself.
2. **The frozen part changes only with the teacher's yes.** That covers `data/frozen/` and anything that changes what `buildFrozen()` builds. `test/frozen` fails if the file, the lock or the rebuilt lock moves. To change it on purpose: get the yes, rebuild, change `FROZEN_PIN` in `test/guards/frozen.ts`, and say so in the pull request.
3. **No language model in Bigger.** No model library, no network calls in `src/`. Bigger answers only from what it was taught.
4. **No word-specific code.** Words come from taught lines and word files (`lessons.ts`, `words.ts`), never from logic. `test/guards/words-in-code.ts` fails if a file gains quoted words. When you remove some, lower the counts with `npx tsx test/guards/words-in-code.ts --update`.
5. **Teach, don't code.** A new ability is a lesson made of lines. Code changes are only for what can't be taught, and each one is small and named in plain words.
6. **Replies are exactly what Bigger says.** The page never rewrites or invents a reply, and its thinking shows only the steps the code really ran.
7. **This repo is public, and Bigger is for children.** No locked or held-back test papers, no private notes, no local paths, no names or e-mails, no chat quotes. `test/guards/public.ts` checks this. Keep test papers that must stay unseen out of the repo.
8. **The page sends nothing out.** No accounts, tracking, web fonts or CDNs. It only fetches its own brain files.
9. Keep pieces small and reusable, composed into larger ones, with plain names.
