# Teach Bigger from Harper: trial report

## Round 2: after the reader pieces

**Result: on the 17 rules that convert, Bigger now raises Harper's doubt on 58 of 59 mistake lines, with the same fix every time, and on 0 correct lines.** It learned all 239 word-kind lines as "can be". All Harper lines carry their source and come out together. This is still only a copy; nothing went into the main Bigger.

| Rules | Lines | Both | Only Harper | Only Bigger | Neither |
|---|---|---|---|---|---|
| 17 that convert | 84 (59 with a mistake) | 57 | 1 | 1 | 25 |
| 3 that don't convert | 45 (24 with a mistake) | 0 | 24 | 0 | 21 |

- **Same fix:** 57 of 57 lines where both raised a doubt.
- **Only Harper (1):** "I went to the park w/ my sister." Bigger could not learn `"w/" is a mistake...` because "/" was never taught as a thing. It said "I don't know /" and stored nothing.
- **Only Bigger (1):** "And on the same vein of getting into this..." is one of Harper's own tests that says it should be flagged. Bigger flags it and the npm harper.js doesn't, so Bigger matches Harper's own test here.
- **The 3 rules that don't convert** (DependOf, EnMasse, KindSortOf) need "only when not followed by", references to other expressions and word-kind tags. They're still 0 of 24.
- **On the 40 new lines:** 16 of 20 mistakes caught (the 4 missed are the 3 rules above plus "w/"), 0 of 20 correct lines flagged.
- **Learning asks nothing:** 0 questions in 6 concept lines, 24 rule lines and 239 word lines. A doubt comes only when a line that's sent contains a taught mistake.

What Bigger says, for "She wants an another cookie.":
`I'm not sure about "an another". I know: "an another" is a mistake with the fix "another". Did you mean "another"?`
With two fixes ("The cat hid underneath of the bed."): `... Did you mean "under" or "underneath"?`

Word kinds: "Is water a noun?" gives "I learned: Water can be a noun. The line it is in decides what it is." The same goes for "verb". It never says "is". Finding verbs in a sentence doesn't use "can be" yet: "I water the plants." still finds "water" by where it sits.

Source: 259 word links and 56 rule links are tagged "from Harper ...". `forgetSource` removes them all, and afterwards Bigger answers as it did before teaching.

Old checks in the copy give the same results as an untouched copy of the engine, plus one more pass (run.ts 13 of 13, because of the "Right" fix).

### What changed in the reader (copy only)

New files, one per piece, in `src/model/harper/` (copies in `reader-pieces/`, as a patch in `reader-pieces.diff`):
- `canbe.ts`: "X can be a K." is read by links only. "can" opens an action, "be" is used like "is" (taught line "Be is used like is."), "a" means one and K is a taught kind. It's stored as word -canBe-> kind.
- `quoted.ts`: `"phrase" is a K with the F "value".` The phrase is one thing, its kind is a list of words ("A mistake is a list of words."), "with" is used like "has", and F is a property of the kind ("A mistake has a fix.").
- `check.ts`: the "check" action, switched on by "You can check.". It finds taught phrases in a line and gives a doubt: what it isn't sure of, what it knows, then the question. It stores nothing. The same check also runs on any line sent to learn, before anything is stored. Quoted text is skipped, because it's what a lesson is about.
- `source.ts`: `teachFrom(bigger, line, source)` and `forgetSource(model, source)`. The second also rebuilds the indexes made from links.

Hooks in existing files: one line in `model.ts` learnLine, after the word, list and sentence readers and before readKindLine, as the "Rebuild Bigger on base atoms" thread asked. Also an optional `source` on Link, one check offer appended to OFFERS in `bigger.ts`, a can-be answer in `learnword.ts` identify, one SAY line in `words.ts`, and isAnswer (that thread has its own fix, which wins on merge).

Shared lesson lines the adapter now adds: `Be is used like is.` / `A mistake is a list of words.` / `Mistakes means more than one mistake.` / `A fix is a list of words.` / `A mistake has a fix.` / `You can check.` There's one rule line per phrase and fix: `"an another" is a mistake with the fix "another".`

### Still open
- Questions skip the automatic check: "Can I have a couple of more minutes?" is caught only with "Check: ...". That accounts for 5 of the 6 cases where the plain line and "Check:" disagree. The 6th is a line whose mistake is inside quotes.
- The 3 rules that don't convert, and "/" (and other signs) are not taught as things.
- Finding words by kind could use "can be" as a vote. Not done.
- When merging, the couldNot texts should become that thread's StepError (src/model/errors.ts).

---

## Round 1 (before the reader pieces)

**Result: Bigger learned 0 of the 287 Harper lines and raised 0 of Harper's 82 doubts. The adapter works; Bigger's reader can't yet read the two line shapes Harper needs.** Nothing was imported past the trial. This ran in a copy of Bigger; the original folder was not touched.

How it serves the helper robot: Bigger has to know what a word can be, and spot a known mistake, before it can tell a command from information.

Sources: Harper, github.com/Automattic/harper at commit `c0ea0b623b1ce9e9040464eb2b43b243d6abf843` (Apache-2.0, licence in `vendor/LICENSE`). Real Harper: npm `harper.js` 3.2.0 with only the 20 rules switched on. Second source for word kinds: Wiktionary through kaikki.org (CC BY-SA).

## 1. Word kinds: 100 words, 239 lines

The adapter reads Harper's dictionary with its code table and writes one line for each kind:
`Water can be a noun.` `Water can be a verb.` `Open can be an adjective.` `Open can be a verb.` `Open can be a noun.` `Light can be a noun.` `Light can be a verb.` `Light can be an adjective.` `Close can be a verb.` `Close can be a noun.` `Close can be an adjective.`

Checked against Wiktionary (all rows are in `out/words-100.json`):
- **Kinds Harper claims that Wiktionary doesn't have: 1.** "For can be an adverb." That's the only possible wrong kind.
- **Kinds Wiktionary has and Harper leaves out: 48 words.** Some are common, such as *back*, *up*, *down*, *close* as adverbs, *after* as a conjunction, and *what*, *which* as determiners. So Harper's list is not complete. A "can be" line must never be read as "can only be".
- "record" is not in Harper's dictionary. Harper builds it as re- + "cord".

**What Bigger did with the 239 lines:** it learned 0 of them. 238 came back with "I don't know noun, so I could not read this line." (or verb, adjective and so on). That message is misleading, because noun had just been taught as a kind. The real problem is that the reader takes "can" as "an action", so it can't place "be a noun".
The one line that "learned" was a bug: **"Right can be an adjective." was taken as "yes" to a question that was waiting for the teacher**, and it stored "Bigger is the value of Bigger's name." "Right" is in Bigger's list of yes words.

I did not use the workaround "Learn the noun water.". It stores "water **is** a noun", and after "Learn the verb water." Bigger answers "Yes, water is a verb. I learned it." That breaks "can be is not is".

## 2. Rules: 20 Harper rules

I took every 18th rule file from all 365, for a fair spread (`vendor/weir/`).
- **17 convert to plain lessons.** Example (AnAnother):
  `"an another" is a mistake.` / `Say "another" in place of "an another".` / `"a another" is a mistake.` / `Say "another" in place of "a another".`
  Plus one shared concept for all rules: `A mistake is a list of words that is not right.` / `A fix is a list of words to say in place of a mistake.` / `When a line has a mistake, I am not sure the line is right, and I ask if the fix was meant.`
- **3 can't convert:** DependOf, EnMasse ("only fix part of the match, and not before *production*") and KindSortOf (names another expression and uses word-kind tags).
- **Do the lessons still say what Harper says?** Applied as plain text to Harper's own examples, they pass **49 of 50**. The one miss is my check, not the lesson: it writes "back out" where Harper keeps capitals ("BACK OUT"). 4 rules have no examples of their own, so the new lines below cover them.

**What Bigger did with the 48 rule lines:** it learned 0. All 3 concept lines failed too. The reader doesn't know what these words do in a line: of, to, say, in place of, words, not, right, line, sure, ask, if, meant.

## 3. Does Bigger ask the same doubt as Harper?

129 lines: Harper's own tests and allowed lines, plus 40 new ones (20 with the mistake, 20 correct look-alikes such as "He came back and called his mom."). Every line went to Bigger on its own trial copy, both as it is and as "Find the mistakes in: ...".

| | Lines |
|---|---|
| Both raise a doubt | 0 |
| Only Harper | 82 |
| Only Bigger | 0 |
| Neither | 47 |

- **Real Harper:** flagged 82 of 83 lines with a mistake, and 0 of 46 correct lines. On the 40 new lines it was right on all 40, and its fixes match the lessons. Its one miss was one of its own tests ("on the same vein"). The npm build may be older than the repo commit.
- **Bigger:** a plain sentence goes to *learn* (it tries to store it) and fails on unknown words. "Find the mistakes in:" gives "I don't know mistakes", because find only works for a kind with taught places, such as verb.
- The doubt Bigger should give, in its own format, for "She wants an another cookie.":
  `I'm not sure "an another" is right. I know: "an another" is a mistake; say "another" in place of "an another". Did you mean "another"?`

## 4. Clash check

Since Bigger learned none of the lines, nothing could clash in practice. A check by hand of Bigger's taught lines against Harper's kinds found no clash: "will", "has" and "have" are helping words, so verbs, and Harper agrees. Bigger calls "me" and "us" naming words, and Harper calls them pronouns. That's a missing name, not a clash. Bigger's frozen-clash gate only catches a link that says the opposite of a frozen one, so it would not catch a "can be" against an "is".

## 5. What it would take (each one is a change to the reader, so it needs your go)

1. **A "can be" line shape.** It would store word -canBe-> kind as one vote, never as "is". Find and identify would use it as a guess with its reason, never as a sure answer. Without it, none of the 55,000 entries can go in.
2. **A quoted phrase as one thing.** "an another" should be read as one thing, with a kind made of words ("A mistake is a list of words." is accepted today, but learning checks each character as a letter).
3. **The small words the lessons use:** of, to, say, in place of, not, right, if, ask, meant. Most could be taught as lines once 1 and 2 exist.
4. **A check action** ("You can check."). It would look for learned mistakes inside a line and give the doubt in the format above. It would store nothing, so checking a line doesn't try to learn it.
5. **A source on each link** ("from Harper c0ea0b6 AnAnother.weir"), so all Harper lines can be removed together. Links only keep their sentence today. The adapter already attaches the source to every line it writes.
6. **Bug fix:** a line that starts with "Right" should not count as yes unless a question is waiting *and* the line is only an answer.

With 1 to 5 in place, the same scripts re-run unchanged: `harper/run-words.ts`, `harper/teach-words.ts`, `harper/run-rules.ts`.

## Files

- `adapter/`: weir.ts (reads a rule), phrases.ts (a rule to its phrases, or why not), lesson.ts (a rule to lesson lines with their source), dict.ts (dictionary and codes to "can be" lines), second-source.py (Wiktionary kinds)
- `out/words-100.json` (every word: codes, Harper kinds, Wiktionary kinds, lines), `out/teach-words.json` (what Bigger said to each line), `out/run-rules.json` (lessons, own-test check, Bigger's answer to every rule line, all 129 comparison rows), `out/harper-said.json` (real Harper's output)
- `new-lines.json` (the 40 new lines), `words-100.txt`, `vendor/` (pinned Harper files, its licence and commit)

To re-run: copy `adapter/` and `reader-pieces/` next to the engine, install the packages with `npm ci`, run each script with tsx, and point the Harper runner at an install of `harper.js@3.2.0`. The trial copy of the engine, its outputs and the pinned Harper files are not in this branch.
- `trial-hooks/`: the four engine files of the trial copy that call the reader pieces (model.ts, bigger.ts, learnword.ts), for reference. Search them for "harper".
