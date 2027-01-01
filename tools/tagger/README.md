# Word tagger

**How it serves the helper robot:** Bigger asks one narrow doubt that fits its shape (thing, has, property, value) instead of a blind "What is X?".

A side tool, outside Bigger: nothing here is loaded by `src/` or `page/`, and its guesses are never stored without the user's yes.

`tag.py` tags each word of a line as **thing**, **attribute**, **value** or **action** from four sources, then writes the question Bigger should ask:

| Source | What it gives |
|---|---|
| spaCy `en_core_web_sm` 3.8.0 | the word's job in this sentence; it picks among the tags the books allow |
| WordNet 3.0 (NLTK) | word class, `noun.attribute`, the adjective-to-attribute link (tall -> stature) |
| Wiktionary (kaikki.org, per word, cached in `.cache/`) | word class of each sense; a noun is an attribute when its definition is built on an attribute word |
| Moby thesaurus (npm `moby`) | what the word's synonyms are tagged as |

Words Bigger was already told win over every book: `--known=Bigger:thing`. Without it, all four sources read "Bigger" as "more big".

## Run
```sh
sh setup.sh                                   # once: spaCy, WordNet, Moby into .cache/
python3 tag.py --known=Bigger:thing "Bigger has finished."     # What did Bigger finish?
python3 tag.py --known=Bigger:thing --json "Bigger is tall."   # every source per word
python3 test.py                               # compare with runs/
```

## How it picks
1. **The sentence decides the job.** spaCy's reading of the whole line picks among the tags the books allow. A verb form with nothing after it ("is running") is a value.
2. **What a verb needs.** WordNet's verb frames say if a verb mostly takes something after it: "has built" asks "What did Bigger build?", "has slept" asks nothing.
3. **Common meanings first.** WordNet's use counts rank the meanings; a meaning used at least a third as much as the top one is a real tie. The chains decide first; use counts only where the chains don't. Tied meanings whose chains end differently are asked: "Which table is it: a set of data (an abstraction) or a piece of furniture (a thing)?"
4. **Definition chains.** Each meaning is followed up to a base word (`base-words.txt`): WordNet's own "is a kind of" link first, the slot an adjective fills next, the definition's main word only where there is neither. A chain stops at a base word or the first time it comes back to a meaning; when the asked word's chains reach no base word and go round, Bigger asks about the word where it went round. Where the chains reach one base word, they decide the tag. `python3 tag.py` prints every chain.
5. **One question with the whole chain.** The chain behind the guess goes into the question ("Is a dog, which is a domestic animal, an animal and a living thing, a thing Bigger has?"), and the links a yes would confirm come out as lines ("A dog is a domestic animal.", `links` in `--json`). A step is left out when its word mostly means something else ("whole", "being"), and other names for a base word are said as it ("object" as "thing").
6. **Abstractions are asked.** WordNet's top splits into physical things and abstractions. A chain that reaches an abstraction without a base word stops there, and Bigger asks "a thing or a property?" with the chain ("Is name, which is a language unit, a part, a relation and an abstraction, a thing Bigger has, ... or a property of Bigger?").

## Tests
- `runs/tuned.tsv`: the lines it was built on, with the question each gives. `test.py` fails when one changes.
- `runs/unseen*.tsv`: fresh papers; each expected question was written before that paper's first run, and the first run's mark is kept:

| Paper | Tagger at first run | Right | Partly | Wrong |
|---|---|---|---|---|
| unseen (15) | four sources, word by word | 8 | 4 | 3 |
| unseen-2 (18) | + three general rules | 10 | 5 | 3 |
| unseen-3 (18) | + definition chains (text) | 15 | 3 | 0 |
| unseen-4 (18) | + kind-of links first | 14 | 3 | 1 |
| unseen-5 (18) | + one question with the chain, abstractions asked | 15 | 1 | 2 |
| unseen-6 (18) | + chains before common meanings, a tie is a third of the top use | 14 | 1 | 3 |

- `runs/chains/`: the questions with every chain behind them. Over papers 2 to 4 with the links: 140 chains reached a base word, 49 went round, 3 got stuck. Reaching a base word doesn't make a chain right.

## Known gaps (next round)
- **Adjective slots:** a value's slot comes from WordNet's slot link, which is sometimes odd ("gentle" -> level, "busy" -> aggressiveness, "tired" -> quality).
- **British spellings:** "colour" has almost no use counts in WordNet, so its meanings can't be ranked and the choices are strange.
- **Weak tie choices:** "cup" offers "the quantity a cup will hold" next to the container.
- **Long chains:** a cat's chain has nine steps, so the question is long.
