# Data sources and licences

Bigger's frozen brain was taught from these lists. Each keeps its own licence.

| File | Source | Licence |
|---|---|---|
| `data/wordlist/words.txt` | Wiktionary top-100k frequency list (Project Gutenberg texts, 2005), confirmed against SCOWL size 50; forms added from Bigger base vocabulary 0.3.3 (Wiktionary via kaikki.org, wordfreq, WordNet, UniMorph) | CC BY-SA 4.0 as a whole (share-alike from Wiktionary). © Wiktionary contributors. SCOWL notice: [`data/SCOWL-Copyright`](data/SCOWL-Copyright) |
| `data/wordlist/contractions.txt` | The same Wiktionary frequency list | CC BY-SA 4.0 |
| `data/starter-words.json` | Dolch word list (1948), as listed on English Wikipedia's "Dolch word list" page; the lines are our own | Dolch list: public domain. Wikipedia text: CC BY-SA 4.0 |
| `data/dictionary/words.json` | WordNet 3.0 (Princeton University) via NLTK, for the 5,000 most used words in `data/wordlist/words.txt`; built by `tools/dictionary/build.py`. Used only by the word-shapes page, not by the frozen brain | WordNet 3.0 licence: [`data/dictionary/WordNet-LICENSE`](data/dictionary/WordNet-LICENSE) |
| `data/frozen/brain-frozen.json.gz` | Built by `src/model/frozen.ts` from the lists above and the lessons in `src/` | Holds the word list, so CC BY-SA 4.0 applies to it |

Sources:
- Wiktionary frequency lists: https://en.wiktionary.org/wiki/Wiktionary:Frequency_lists
- SCOWL: http://wordlist.aspell.net
- kaikki.org (Wiktionary extracts): https://kaikki.org
- wordfreq: https://github.com/rspeer/wordfreq (word lists CC BY-SA 4.0)
- WordNet: https://wordnet.princeton.edu (WordNet licence, permissive)
- UniMorph: https://unimorph.github.io (CC BY-SA)
- Dolch word list: https://en.wikipedia.org/wiki/Dolch_word_list

The code itself is under the Apache License 2.0 (see `LICENSE`, `NOTICE` and the Licence section of `README.md`). These lists, and the lessons, are not.

## Word tagger (`tools/tagger/`)

The tagger fetches its sources at setup or on first use into `tools/tagger/.cache/`, which is never committed. Only our own code and test lines are in the repo.

| Source | Licence |
|---|---|
| Moby thesaurus (npm `moby`) | Public domain (Grady Ward) |
| Wiktionary via kaikki.org | CC BY-SA 4.0 (fetched per word, not shipped) |
| WordNet 3.0 via NLTK data | WordNet licence (Princeton) |
| spaCy `en_core_web_sm` 3.8.0 | MIT |
| wordfreq (word use counts) | Apache-2.0 code, CC BY-SA 4.0 data (fetched by pip, not shipped) |
