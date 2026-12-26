# Bigger: handoff note for the next builder

Bigger is a small helper robot that you teach in plain English, one line at a time. It is symbolic. Every answer comes from lines it was taught, and when it isn't sure, it asks instead of guessing. This copy (T1) is checked: `npm run test:model` passes all 12 checks. README.md has the API.

## 1. How the model is laid out

**Two parts: the engine (code) and the brain (links).**
- The brain is a list of links `{ from, rel, to, props }` in `Model` (src/model/model.ts).
- `store()` is the only function that writes a link. Read through `linksOfRel(m, rel)` and the `byFrom` index. A rel must be listed in `INDEXED_RELS`, or `linksOfRel` throws.
- **The frozen part** is data/frozen/brain-frozen.json.gz, checked by brain-frozen.LOCK. It is about 1.06 M links: the base lesson plus the word list. `loadFrozen()` marks its links `frozen: true`, and `learn()` refuses a line whose links clash with them. Don't change the frozen part without the owner's yes.
- **The working copy** is everything in src/model/lessons.ts that loads on top of the frozen part. `PAGE_LESSONS` is what the chat page loads. All new lessons go here.

**One way in: `Bigger.run(line)`** (src/model/bigger.ts).
1. `queryOf` reads the end mark and picks the offers that fit: learn or ask.
2. If only learn fits on a told line, it runs for real. Otherwise each offer runs on a trial copy (`trialOf`, about 60 ms), and the branch that is managed wins.
3. The fallback order for unmanaged branches is written out in `runOnce`.
4. `NOT_READ` (the typed errors that mean "this reading didn't work") decides whether a branch counts as managed.

**Reading a lesson line** is `learnLine` in model.ts. Readers are tried in order:
1. a waiting answer;
2. `readQaLine`: the question lesson's shapes, `QA_SHAPES` in words.ts;
3. `readWordLine`;
4. `readAskingLine`;
5. `readNestedRule`, `readStateLine` and `readThingList` (rules.ts);
6. the looks-like-a-question guard;
7. `readThingsLine` (things.ts);
8. the list and kind lines;
9. the chain (`runChain`): about, then the word that opens a place, then what fills it.

**Answering a question** is `answerQuestion` (questions.ts), in five steps:
1. Is it a question? This needs "You can answer.", the taught end mark, and the asksFor links.
2. The question part: `findPart` takes the longest taught part. The number word (is or are) counts only once its line is taught.
3. The thing part: `readThingPart` reads a, the, your, or a name.
4. The lookup, in order: `describe`, `truthOf` (things.ts), `listTruth`, `ruleTruth`, `positionInList` (rules.ts), and last the older `ask()`. Answers from `ask()` are marked "by the older lookup".
5. The answer: the yes, no and "I don't know" words come from taught lines.

**Other pieces:**
- Typed errors live in errors.ts (`StepError`). `questionOf` is the single path from an error to its wording.
- **Use mode** is `Chat` (chat.ts). Each chat gets a notepad, which is a trial copy of the brain with its own bus. Lines said in a chat go to the notepad only, and the reply is "OK.". The brain never changes.
- **Thinking** (steps.ts): `step(say, fn)` records a sentence while the code runs, and `Bigger.run` collects the steps into `Ran.thinking`.
- **Abilities** (abilities.ts): each "You can X." line is tied to one function in `ABILITY_FUNCTIONS`. `can(m, a)` gates the code behind it.
- **Concepts, a dry run only** (concepts.ts, `formGroups`): groups lines by the features they share. Nothing asks about the groups yet.

## 2. Rules every lesson and change must follow

- **Every word counts.** A line with a word Bigger can't account for isn't stored. Bigger asks about that word.
- **Use only what is 100% certain.** Otherwise Bigger asks, and it never stores a reading it isn't sure of.
- **No taught word in code.** Taught words and lines live in words.ts (what Bigger says, and the shapes) and lessons.ts (what it is taught). No action word's name appears in code, and there is no verb list.
- **One way of filling parts.** Code stays general. A new skill is a new atom or reader tied to taught lines, not a special case.
- **Answers have two parts.** First what it doesn't know ("I don't know …"), then what it knows. Write "is a" plainly ("A cup is an object.").
- **Corrections are offered, never applied.**
- **Name test lines with other words than the example**, so the skill is general (a bowl and a spoon where the lesson says cup).
- **Say "proved" only when every case was covered.** Otherwise say "tested".
- **Blind test sets run once.** Lock them before teaching, and never tune on them.
- **Steps are about 15 minutes each.** Each step makes one more sentence or question work, adds a check file under test/model/, and hands over only when every check passes.
- **Frozen and working copy stay apart.** New lessons are working copy, and the frozen part changes only with the owner's yes.
- **No neural networks.**

## 3. How to run the checks

You need Node 22. From the repo root:

```sh
npm ci
npm run test:model                      # all 12 model checks; each prints "N of N ... checks pass"
npx tsx test/model/thinking.ts          # one check; its replies go to test/model/thinking-run.txt
npm run check                           # type check, every test and guard, then the page
```

Each check prints `FAIL <name>` with what it got and exits with an error. `test/model/seed.ts` loads the question lesson for checks that ask questions. Loading takes about 1.5 s for the frozen part and about 3 s for `PAGE_LESSONS`.

## 4. Known gaps

- "not" in "is not" lines isn't read at all yet.
- Two sentences on one line are split by code (`sentencesOf` in bigger.ts: an end mark, a space, a capital, not inside quotes), not by a taught line. A sentence that asks or can't be read stops the rest.
- "Which is better?" names a thing only when exactly one thing meets the rule's condition; two things said to be first get "I don't know.".
- The "?" routing in `queryOf` is still in code, not taught.
- Some answers still come from the older `ask()` lookup ("What can you do?", "Is ship a word?"). They are marked in the thinking.
- A line that fails the learn-only fast path runs again on a trial copy. The thinking shows both runs, which is true but long.
- The shape-swap guesser (shapes.ts) is parked, and its check crashes.
- Concept groups are a dry run: 61 lines make 20 groups, and nothing asks about them yet.

## 5. What R4 to R9 need

Each one is its own release with its own check file. Use the decided rules below, and teach before you test.

- **R4 Colors.** "The cup is red." then "What color is the cup?" should say "The cup is red.".
  - Color is already a property from "Color, size and shape are properties.". What's missing is values: lines like "Red is a color.", and a reader for "The X is V." when V is a value of a known property.
  - Store it as a state of the thing. In a chat it is kept in the notepad only.
  - The question shape "What P is the X?" is P (a property) after the question part. Bigger should ask about a value it doesn't know.
- **Concept asking (after R4).**
  - Bigger forms the groups itself from what lines share. A concept is a stored thing with links to its lines.
  - Ask at most one group question per line taught, broad first. The rest wait in a list you can see.
  - One shared rare word (not a little word) is enough to raise a group as a guess, so "question" and "answer" group by "missing". Show how the count changes.
  - Lines about home things are members of a concept, not what it is made of.
- **R5 Places.**
  - Place is a property ("An object has a place."), and "To move a thing is to change its place.".
  - move(thing, to) is a named function. "Move the cup." asks "Where do I move the cup?".
  - Position and size are engine types. Answer "Where is the cup?" from the stored place.
- **R6 People doing things.**
  - An action word is a function with needs. "Anna put a red cup on the table." becomes put(Anna, a red cup, on the table), kept as an event.
  - A missing part gives one question. Never decide he or she from a name.
- **R7 Counting.** Lists joined with "and". "How many cups are there?" counts the things of a kind in the chat.
- **R8 Her and it.**
  - Past words, and pointing words (this, that, it, he, she, they, "the other one"), resolved by the notepad's order of mention.
  - "Who has it now?" follows the events in order.
- **R9 Not and better.**
  - "not" read in lines and questions.
  - "Which is better?" picks the first item of the last list, using the taught rule "What is first is always better." with both reasons said.
  - After this: not, and, or, if and when as taught words, and the operators > and < linked by taught lines. "When" lines use the same condition-and-result rule form.
- **R10 A whole story.** A few lines in a chat, then questions about who, what, where, how many and who did what.
