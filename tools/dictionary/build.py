"""Build data/dictionary/words.json: a small dictionary the word-shapes page reads in the browser.

For the most used words in data/wordlist/words.txt, it keeps each word's WordNet 3.0 senses (most used first, at most
3 per kind, only ones seen in WordNet's tagged texts, none marked rude or slang), each with a tag the shapes understand (thing, property, value, action) and its gloss,
a verb form's base ("finished" -> "finish"), whether the verb takes something after it, and for a thing meaning its
"chain" of plain steps up to thing ("dog" -> domestic animal, animal, living thing).
Sense use counts and takes_object() follow tools/tagger/tag.py. The page only reads the file; nothing is stored in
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

def usage(synset, word):
    """How often this meaning of the word is used (WordNet's SemCor counts), plus a little so unused ones still count."""
    counts = [l.count() for l in synset.lemmas() if l.name().lower() == word]
    return (counts[0] if counts else 0) + 0.5

def takes_object(verb):
    """Does this verb, the way it is mostly used, take something after it? (WordNet's verb frames, weighted by use.)"""
    yes = no = 0.0
    for s in wn.synsets(verb, "v"):
        lemma = next((l for l in s.lemmas() if l.name().lower() == verb), None)
        if lemma is None: continue
        after = [f.split(f" {verb}", 1)[1] for f in lemma.frame_strings() if f" {verb}" in f]
        if any("something" in a or "somebody" in a for a in after): yes += usage(s, verb)
        else: no += usage(s, verb)
    return yes >= no and yes > 0

# WordNet meanings that are said as the base word "thing" (as in tools/tagger/base-words.txt).
THING_MEANINGS = {"object.n.01", "physical_entity.n.01"}

def plain_name(synset):
    """The name of a meaning people use most."""
    return max(synset.lemmas(), key=lambda l: l.count()).name().replace("_", " ")

def chain(synset, common):
    """The steps from a meaning up WordNet's "is a kind of" links to thing, or None if it never gets there.
    A step is said only if it is the commonest meaning of its name and its words are common, so the
    question stays plain ("whole", "placental" and "chordate" are left out)."""
    steps, seen, nearest = [], set(), None
    while len(seen) <= 20:
        up = synset.hypernyms() + synset.instance_hypernyms()
        if not up: return None
        synset = up[0]
        # Never drop every step: keep the nearest one, with its plain meaning to read.
        if synset.name() in THING_MEANINGS: return steps or ([nearest] if nearest else [])
        if synset in seen: return None
        seen.add(synset)
        name = plain_name(synset)
        nearest = nearest or {"step": name, "gloss": synset.definition()}
        meanings = sorted(wn.synsets(name.replace(" ", "_"), "n"), key=lambda s: -usage(s, name.replace(" ", "_")))
        if meanings and meanings[0] == synset and all(w in common for w in name.split()): steps.append(name)
    return None

def tag(synset):
    if synset.pos() == "v": return "action"
    if synset.pos() in ("a", "s", "r"): return "value"
    return NOUN_TAGS.get(synset.lexname(), "thing")

words = [l.strip() for l in open("data/wordlist/words.txt") if l.strip() and not l.startswith("#")][:HOW_MANY]
common = set(words)
out = {}
for word in words:
    senses, per = [], {}
    for s in sorted(wn.synsets(word), key=lambda s: -usage(s, word)):
        if any(d.name() in LEFT_OUT for d in s.usage_domains()): continue
        # Only senses seen in WordNet's tagged texts (its count), so rare and odd senses stay out.
        if senses and sum(l.count() for l in s.lemmas() if l.name().lower() == word) == 0: continue
        t = tag(s)
        if per.get(t, 0) >= 3: continue
        per[t] = per.get(t, 0) + 1
        sense = {"tag": t, "gloss": s.definition(), "uses": usage(s, word)}
        steps = chain(s, common) if t == "thing" else None
        if steps is not None:
            sense["chain"] = [x if isinstance(x, str) else x["step"] for x in steps]
            if steps and not isinstance(steps[0], str): sense["stepGloss"] = steps[0]["gloss"]
        senses.append(sense)
    if not senses: continue
    entry = {"senses": senses}
    base = wn.morphy(word, wn.VERB)
    if base and base != word: entry["base"] = base
    if base: entry["takesObject"] = takes_object(base)
    out[word] = entry

json.dump({
    "source": "WordNet 3.0 (Princeton University), via NLTK's wordnet corpus",
    "licence": "WordNet 3.0 licence, see data/dictionary/WordNet-LICENSE",
    "words": out,
}, open("data/dictionary/words.json", "w"), separators=(",", ":"), sort_keys=True)
print(f"data/dictionary/words.json: {len(out)} of {len(words)} words")
