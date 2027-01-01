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

## Tests
- `runs/tuned.tsv`: the 12 lines it was built on, with the question each gives. `test.py` fails when one changes.
- `runs/unseen.tsv`: 15 lines nobody tuned for. The expected question was written before the first run. First run: **8 right, 4 partly, 3 wrong**.
  - Wrong: "Bigger has slept" asks "What did Bigger sleep?"; "Bigger has a size" offers glue first; "Bigger is running" calls running a value.
  - Partly: red -> hue (not color), sad -> quality (not feeling), dog adds a property doubt, bat offers only the animal.
