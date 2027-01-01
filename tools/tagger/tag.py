"""Tag words as thing, attribute, value or action, from four sources, and say the doubt Bigger should ask.

How it serves the helper robot: Bigger asks one narrow doubt that fits its shape (thing, has, property, value)
instead of a blind "What is X?".

Sources (all offline once fetched):
  wordnet     Princeton WordNet 3.0 through NLTK: word class, noun.attribute, the adjective -> attribute link
  spacy       en_core_web_sm 3.8.0: the word's job in THIS sentence
  dictionary  Wiktionary through kaikki.org, fetched per word and kept in .cache/ (CC BY-SA, never committed)
  thesaurus   Moby thesaurus (npm "moby", public domain): what its synonyms are tagged as

Setup once: sh setup.sh (see README.md)

Tags: thing = an object; attribute = a slot a thing has (height); value = what fills a slot (tall, finished);
action = something done (finish). Every tag is a guess until the user says yes.

Run:  python3 tag.py "Bigger has finished."      (or a lone word: python3 tag.py well)
"""
import json, os, sys, warnings
from collections import Counter, defaultdict

warnings.filterwarnings("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")
MOBY = os.environ.get("MOBY", os.path.join(CACHE, "moby", "package", "words.txt"))
SENSES_FILE = os.environ.get("WIKTIONARY_SENSES")   # optional: one JSON file of all senses, word -> [{pos, gloss, tags}]
TAGS = ("thing", "attribute", "value", "action")
SENSES_PER_CLASS = 3          # only the commonest senses of each word class count
SHAPE_WORDS = {"be", "have", "not"}   # run by code in the shape, never tagged
KNOWN = {}                    # words Bigger was already told, word -> tag (filled from --known)
SKIP_JOBS = {"DET", "AUX", "PART", "ADP", "PRON", "CCONJ", "SCONJ", "PUNCT", "NUM", "SPACE"}

import spacy
from nltk.corpus import wordnet as wn

nlp = spacy.load("en_core_web_sm")
dictionary = json.load(open(SENSES_FILE)) if SENSES_FILE else {}
thesaurus = {}
for row in open(MOBY, encoding="utf-8", errors="ignore"):
    head, *synonyms = row.rstrip("\n").split(",")
    thesaurus[head] = synonyms


# ---- small pieces -------------------------------------------------------------------------------

def head_noun(gloss):
    """The plain word a definition is built on: 'a deep hole or shaft dug ...' -> 'hole'."""
    for chunk in nlp(gloss).noun_chunks:
        return chunk.root.text.lower()
    return gloss.split(";")[0].strip(". ").lower()


def wordnet_attribute_of(synset):
    """For an adjective sense, the slot it fills: tall -> stature."""
    links = synset.attributes() or [a for s in synset.similar_tos() for a in s.attributes()]
    return links[0].lemma_names()[0].replace("_", " ") if links else None


def tag_of_synset(synset):
    if synset.pos() == "v":
        return "action"
    if synset.pos() in ("a", "s", "r"):
        return "value"
    return "attribute" if synset.lexname() == "noun.attribute" else "thing"


def commonest(items, class_of):
    """Keep the first few senses of each word class (WordNet and Wiktionary list the common ones first)."""
    seen = Counter()
    for it in items:
        seen[class_of(it)] += 1
        if seen[class_of(it)] <= SENSES_PER_CLASS:
            yield it


# ---- the four sources: each returns {tag: [plain meaning, ...]} ---------------------------------

def from_wordnet(word):
    out = defaultdict(list)
    for s in commonest(wn.synsets(word), lambda s: s.pos().replace("s", "a")):
        tag = tag_of_synset(s)
        slot = wordnet_attribute_of(s) if tag == "value" else None
        out[tag].append(f"{s.definition()}" + (f" [fills: {slot}]" if slot else ""))
    return dict(out)


def wiktionary_senses(word):
    """Wiktionary senses of a word: from the senses file if given, else from kaikki.org once, then from .cache/."""
    if SENSES_FILE or not word.isalpha():
        return dictionary.get(word, [])
    path = os.path.join(CACHE, "wiktionary", word + ".json")
    if not os.path.exists(path):
        import urllib.request
        url = f"https://kaikki.org/dictionary/English/meaning/{word[0]}/{word[:2]}/{word}.jsonl"
        senses = []
        try:
            for row in urllib.request.urlopen(url, timeout=20).read().decode("utf-8").splitlines():
                entry = json.loads(row)
                for sense in entry.get("senses", []):
                    if sense.get("glosses"):
                        senses.append({"pos": entry["pos"], "gloss": sense["glosses"][-1], "tags": sense.get("tags", [])})
        except Exception:
            pass                        # not in Wiktionary, or offline: the other sources still vote
        os.makedirs(os.path.dirname(path), exist_ok=True)
        json.dump(senses, open(path, "w"))
    return json.load(open(path))


def from_dictionary(word):
    out = defaultdict(list)
    senses = [s for s in wiktionary_senses(word) if not set(s.get("tags", [])) & {"obsolete", "archaic", "slang", "rare"}]
    for s in commonest(senses, lambda s: s["pos"]):
        pos, gloss = s["pos"], s["gloss"]
        if pos == "verb":
            out["action"].append(gloss)
        elif pos in ("adj", "adv"):
            out["value"].append(gloss)
        elif pos == "noun":
            # a noun is an attribute when its definition is built on an attribute word ("The distance from ...")
            head = head_noun(gloss)
            is_slot = any(x.lexname() == "noun.attribute" for x in wn.synsets(head, "n")[:1])
            out["attribute" if is_slot else "thing"].append(gloss)
    return dict(out)


def from_thesaurus(word):
    votes = Counter()
    for syn in thesaurus.get(word, [])[:60]:
        first = wn.synsets(syn.replace(" ", "_"))
        if first:
            votes[tag_of_synset(first[0])] += 1
    total = sum(votes.values())
    return {t: [f"{n} of {total} synonyms"] for t, n in votes.most_common() if n / total >= 0.15} if total else {}


def from_spacy(token):
    """The word's job in this sentence."""
    job = token.pos_
    if job == "VERB" or (token.tag_ == "VBN" and token.head.lemma_ == "have"):
        return {"action": [f"{token.tag_}: done by {token.head.text if token.head != token else 'the sentence'}"]}
    if job == "ADJ" or job == "ADV":
        return {"value": [f"{token.tag_} ({token.dep_})"]}
    if job == "NOUN":
        return {"thing": [f"{token.tag_} ({token.dep_})"], "attribute": [f"{token.tag_} ({token.dep_})"]}
    if job == "PROPN":
        return {"thing": ["a name (PROPN)"]}
    return {}


# ---- putting them together ----------------------------------------------------------------------

def tag_word(token):
    word = token.text.lower()
    lemma = token.lemma_.lower()
    sources = {"spacy": from_spacy(token)}
    if word in KNOWN:                   # what Bigger was told beats every book
        return {"word": token.text, "lemma": lemma, "job": f"{token.pos_}/{token.tag_}/{token.dep_}",
                "possible": [KNOWN[word]], "picked": [KNOWN[word]], "votes": {KNOWN[word]: 9},
                "sources": {"told": {KNOWN[word]: [f"{token.text} is a {KNOWN[word]} (told)"]}}}
    if token.pos_ == "PROPN":           # a name: the books don't know it, only the sentence does
        sources.update(wordnet={}, dictionary={}, thesaurus={})
    else:
        sources["wordnet"] = from_wordnet(word) or from_wordnet(lemma)
        d = from_dictionary(word)
        if lemma != word:               # "finished" is also the verb "finish"
            for t, v in from_dictionary(lemma).items():
                d.setdefault(t, []).extend(f"({lemma}) {g}" for g in v)
        sources["dictionary"] = d
        sources["thesaurus"] = from_thesaurus(word) or from_thesaurus(lemma)
    books = Counter(t for name, s in sources.items() if name != "spacy" for t in s)
    here = set(sources["spacy"])
    possible = [t for t in TAGS if books[t] or t in here]
    # the sentence picks among what the books allow; with no books, the sentence alone
    picked = [t for t in possible if t in here and (books[t] or not books)] or possible
    return {"word": token.text, "lemma": lemma, "job": f"{token.pos_}/{token.tag_}/{token.dep_}",
            "possible": possible, "picked": picked,
            "votes": {t: books[t] + (t in here) for t in possible}, "sources": sources}


def short(meaning, words=7):
    plain = meaning.split(";")[0].split(" [")[0].rstrip(".").split()
    return " ".join(plain[:words]) + (" ..." if len(plain) > words else "")


def slot_of(tagged):
    for m in tagged["sources"].get("wordnet", {}).get("value", []):
        if "[fills: " in m:
            return m.split("[fills: ")[1].rstrip("]")
    return None


def doubt(sentence):
    """The one question Bigger should ask, in its own words (thing, has, property, value)."""
    doc = nlp(sentence)
    words = [tag_word(t) for t in doc if t.lemma_.lower() not in SHAPE_WORDS and (t.pos_ not in SKIP_JOBS or t.dep_ == "ROOT")]
    if not words:
        return [], "What?"
    by_text = {w["word"].lower(): w for w in words}
    root = next(t for t in doc if t.dep_ == "ROOT")
    # the subject is the word in front of the first shape word (is / has), whatever the books call it
    first_shape = next((t for t in doc if t.lemma_.lower() in ("be", "have")), None)
    front = [t for t in doc if first_shape is not None and t.i < first_shape.i and t.pos_ not in ("DET", "PUNCT")]
    subject = front[-1] if front else next((t for t in doc if t.dep_ in ("nsubj", "nsubjpass")), None)
    helper = {c.lemma_ for c in root.children if c.dep_ in ("aux", "auxpass")}
    if len(doc) == 1 or subject is None:                              # a lone word
        w = words[0]
        if "told" in w["sources"]:
            return words, "(nothing to ask: already told)"
        if len(w["possible"]) == 1:
            return words, f"Is {w['word']} a {w['possible'][0]}? {w['word'].capitalize()} is: {short(first_meaning(w, w['possible'][0]))}."
        return words, choice_question(w) or f"What is {w['word']}? Is {w['word']} a thing or a property?"
    who = subject.text
    who_known = who.lower() in KNOWN
    me = by_text.get(who.lower())
    if me and "thing" not in me["picked"] and not who_known:        # "Bigger": the books say "more big"
        books = short(first_meaning(me, me["picked"][0]), 5)
        return words, (f"{who} is in the place of a thing. Is {who} a name here, "
                       f"or {me['picked'][0]} ({books})?")
    rest = [by_text[t.text.lower()] for t in doc if t.i > subject.i and t.text.lower() in by_text]
    if not rest:
        return words, f"{who} is what?"
    last = rest[-1]
    if "have" in helper and root.tag_ == "VBN":                        # "A has finished": an action A did
        return words, f"What did {who} {root.lemma_}?"
    if root.lemma_ == "have":                                          # "A has X"
        tags = last["picked"]
        if tags == ["attribute"] or ("attribute" in tags and "thing" in tags and last["votes"]["attribute"] >= last["votes"]["thing"]):
            return words, f"What is {who}'s {last['word']}?"
        if "action" in tags:
            return words, f"What did {who} {last['lemma']}?"
        if "value" in tags:
            return words, f"{last['word'].capitalize()} is a value. Which property of {who} is {last['word']}?"
        if "thing" in tags:              # "a name", "a well": an object, or a slot of Bigger?
            kinds = thing_meanings(last)
            like = f", like {kinds[0]}" if kinds else ""
            return words, f"Is {last['word']} a thing {who} has{like}, or a property of {who}?"
        return words, f"What is the {last['word']} of {who}?"
    # "A is X", "A is not feeling X": X tells something about A, so A must be a thing
    if "value" in last["picked"] or "action" in [w for r in rest for w in r["picked"]]:
        slot = slot_of(last)
        verb = next((r for r in rest if r is not last and "action" in r["picked"]), None)
        if slot:
            ask = f"Is {last['word']} {who}'s {slot}?"
        elif verb:                       # "feeling well": the doing word names the property
            ask = f"Is {verb['word']} a property of {who}, and {last['word']} its value?"
        else:
            ask = f"{last['word'].capitalize()} is a value. Which property of {who} is {last['word']}?"
        return words, ask if who_known else f"Only a thing has a property. What kind of thing is {who}? {ask}"
    if "thing" in last["picked"] and len(last["picked"]) == 1:     # "a program": the sentence says thing
        kinds = thing_meanings(last)
        if len(kinds) > 1:
            return words, f"Is a {last['word']} a thing? Which one: " + ", ".join(kinds[:-1]) + f" or {kinds[-1]}?"
        return words, f"Is a {last['word']} a thing?"
    if len(last["possible"]) > 1:
        return words, choice_question(last)
    return words, f"{who} is a kind of {last['word']}. What else is a {last['word']}?"


def first_meaning(w, tag):
    for name in ("wordnet", "dictionary"):
        if w["sources"].get(name, {}).get(tag):
            return w["sources"][name][tag][0]
    return tag


def thing_meanings(w):
    """Plain names for the thing-meanings of a word: 'a radio or television show' -> 'a radio or television show'."""
    seen = []
    for m in w["sources"].get("wordnet", {}).get("thing", []):
        plain = short(m, 5)
        if plain not in seen:
            seen.append(plain)
    return seen


def choice_question(w):
    books = {t for name, src in w["sources"].items() if name != "spacy" for t in src}
    tags = [t for t in w["possible"] if t in books and first_meaning(w, t) != t]
    if len(tags) < 2:
        return None
    plain = {"thing": "a thing", "attribute": "a property", "value": "a value", "action": "an action"}
    parts = [f"{plain[t]} ({short(first_meaning(w, t))})" for t in tags]
    return f"Is {w['word']} " + ", ".join(parts[:-1]) + f" or {parts[-1]}?"


if __name__ == "__main__":
    as_json = "--json" in sys.argv
    for arg in sys.argv[1:]:
        if arg.startswith("--known="):    # --known=Bigger:thing,height:attribute
            KNOWN.update((k.lower(), v) for k, v in (x.split(":") for x in arg[8:].split(",")))
    for line in [a for a in sys.argv[1:] if not a.startswith("--")]:
        words, q = doubt(line)
        if as_json:
            print(json.dumps({"line": line, "doubt": q, "words": words}, indent=1))
            continue
        print(f"> {line}")
        for w in words:
            print(f"  {w['word']:<10} {w['job']:<22} possible={'/'.join(w['possible']) or '-':<28} picked={'/'.join(w['picked'])}")
            for src, s in w["sources"].items():
                print(f"      {src:<10} " + ("; ".join(f"{t}: {short(v[0])[:60]}" for t, v in s.items()) or "-"))
        print(f"  DOUBT: {q}\n")
