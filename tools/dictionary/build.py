"""Build data/dictionary/words.json: a small dictionary the word-shapes page reads in the browser.

For the most used words in data/wordlist/words.txt, it keeps each word's WordNet 3.0 senses (at most
3 per kind, only ones seen in WordNet's tagged texts, none marked rude or slang), each with a tag the shapes understand (thing, property, value, action) and its gloss,
and a verb form's base ("finished" -> "finish"). The page only reads the file; nothing is stored in
Bigger from it without the user's yes.

Run: python3 tools/dictionary/build.py [how many words, default 5000]
Needs: pip install nltk, and WordNet 3.0 in ~/nltk_data/corpora/wordnet (nltk_data on GitHub).
"""
import json, sys
from nltk.corpus import wordnet as wn

HOW_MANY = int(sys.argv[1]) if len(sys.argv) > 1 else 5000
# Senses marked as rude or slang are left out; Bigger is for children.
LEFT_OUT = {"slang.n.02", "obscenity.n.02", "disparagement.n.01", "ethnic_slur.n.01", "street_name.n.02"}
# WordNet's noun groups, read as the shapes' kinds. Every other noun group is a thing.
NOUN_TAGS = {"noun.attribute": "property", "noun.feeling": "value", "noun.state": "value"}

def tag(synset):
    if synset.pos() == "v": return "action"
    if synset.pos() in ("a", "s", "r"): return "value"
    return NOUN_TAGS.get(synset.lexname(), "thing")

words = [l.strip() for l in open("data/wordlist/words.txt") if l.strip() and not l.startswith("#")][:HOW_MANY]
out = {}
for word in words:
    senses, per = [], {}
    for s in wn.synsets(word):
        if any(d.name() in LEFT_OUT for d in s.usage_domains()): continue
        # Only senses seen in WordNet's tagged texts (its count), so rare and odd senses stay out.
        if senses and sum(l.count() for l in s.lemmas() if l.name().lower() == word) == 0: continue
        t = tag(s)
        if per.get(t, 0) >= 3: continue
        per[t] = per.get(t, 0) + 1
        senses.append({"tag": t, "gloss": s.definition()})
    if not senses: continue
    entry = {"senses": senses}
    base = wn.morphy(word, wn.VERB)
    if base and base != word: entry["base"] = base
    out[word] = entry

json.dump({
    "source": "WordNet 3.0 (Princeton University), via NLTK's wordnet corpus",
    "licence": "WordNet 3.0 licence, see data/dictionary/WordNet-LICENSE",
    "words": out,
}, open("data/dictionary/words.json", "w"), separators=(",", ":"), sort_keys=True)
print(f"data/dictionary/words.json: {len(out)} of {len(words)} words")
