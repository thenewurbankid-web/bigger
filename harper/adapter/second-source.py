# Wiktionary (via kaikki.org, CC BY-SA) parts of speech per word, mapped to the same kind names. Run with python3 -I.
import json, sys, os
MAP = {"noun": "noun", "name": "noun", "verb": "verb", "adj": "adjective", "adv": "adverb", "pron": "pronoun",
       "det": "determiner", "article": "determiner", "prep": "preposition", "conj": "conjunction"}
d, words = sys.argv[1], [w.strip() for w in open(sys.argv[2]) if w.strip()]
out = {}
for w in words:
    kinds, raw = set(), set()
    for line in open(os.path.join(d, w + ".jsonl")):
        e = json.loads(line)
        if e.get("word") != w: continue
        raw.add(e.get("pos"))
        if e.get("pos") in MAP: kinds.add(MAP[e["pos"]])
    out[w] = {"kinds": sorted(kinds), "raw": sorted(x for x in raw if x)}
json.dump(out, open(sys.argv[3], "w"), indent=1)
print(len(out))
