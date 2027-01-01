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
TIE = 3                       # a meaning used at least a third as much as the commonest is a real tie
SHAPE_WORDS = {"be", "have", "not"}   # run by code in the shape, never tagged
KNOWN = {}                    # words Bigger was already told, word -> tag (filled from --known)
KNOWN_SLOT = {}               # values Bigger was told the property of, word -> property ("mild is a value of manner")
SKIP_JOBS = {"DET", "AUX", "PART", "ADP", "PRON", "CCONJ", "SCONJ", "PUNCT", "NUM", "SPACE"}

import spacy
from nltk.corpus import wordnet as wn
from wordfreq import zipf_frequency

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
    return common_word(links[0], climb=True) if links else None


def usage(synset, word):
    """How often this meaning of the word is used (WordNet's SemCor counts), plus a little so unused ones still count."""
    counts = [l.count() for l in synset.lemmas() if l.name().lower() == word.replace(" ", "_")]
    return (counts[0] if counts else 0) + 0.5


def usage_by_tag(word):
    """Rule 3 (common meanings first): how much each tag is used, over every WordNet meaning of the word."""
    out = Counter()
    for s in wn.synsets(word):
        out[tag_of_synset(s)] += usage(s, word)
    return out


def takes_object(verb):
    """Rule 2 (what a word needs): does this verb, in the way it is mostly used, take something after it?"""
    yes = no = 0.0
    for s in wn.synsets(verb, "v"):
        lemma = next((l for l in s.lemmas() if l.name().lower() == verb), None)
        if lemma is None:
            continue
        after = [f.split(f" {verb}", 1)[1] for f in lemma.frame_strings() if f" {verb}" in f]
        object_after = any("something" in a or "somebody" in a for a in after)
        if object_after:
            yes += usage(s, verb)
        else:
            no += usage(s, verb)
    return yes >= no and yes > 0


def common_word(synset, climb=False):
    """The plainest name for a meaning: the most common of its names (and its parent's, with climb)."""
    names = [n.replace("_", " ") for x in [synset] + (synset.hypernyms()[:1] if climb else []) for n in x.lemma_names()]
    return max(names, key=lambda n: (zipf_frequency(n, "en"), -names.index(n)))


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
    ranked = sorted(wn.synsets(word), key=lambda s: -usage(s, word))
    for s in commonest(ranked, lambda s: s.pos().replace("s", "a")):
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


# ---- definition chains: follow a meaning's definition down to a base word ------------------------

BASE = dict(row.split("\t") for row in open(os.path.join(HERE, "base-words.txt")).read().split("\n")
            if row and not row.startswith("#"))
CHAIN_LIMIT = 15
BASE_WORDS = {"thing", "property", "value", "action"}   # how each shape is said
BASE_NAME = {n: {"attribute": "property"}.get(t, t) for n, t in BASE.items() if t in ("thing", "attribute") and n not in BASE_WORDS}


def split_meanings(w):
    """When the word's meanings of its class in the sentence are a real tie (chains_of keeps only those)
    and their chains end differently, each said with its end: "a set of data ... (an abstraction)"."""
    pos = {"NOUN": "n", "PROPN": "n", "VERB": "v", "ADJ": "a", "ADV": "r"}.get(w["job"].split("/")[0])
    mine = [c for c in w.get("chains", []) if c.get("pos") == pos and c["end"] in ("base", "ask")]
    ends = {(c["end"], c["tag"]) for c in mine}
    if len(ends) < 2:
        return None
    said = {"thing": "a thing", "attribute": "a property", "value": "a value", "action": "an action", None: "an abstraction"}
    out, seen = [], set()
    for c in mine:
        if (c["end"], c["tag"]) not in seen:
            seen.add((c["end"], c["tag"]))
            out.append(f"{c['meaning']} ({said[c['tag']]})")
    return out


def chain_for(w):
    """The chain behind the guess: the one of the word's class in the sentence that reached a base word
    of a picked tag, else one that stopped at an abstraction."""
    pos = {"NOUN": "n", "PROPN": "n", "VERB": "v", "ADJ": "a", "ADV": "r"}.get(w["job"].split("/")[0])
    mine = [c for c in w.get("chains", []) if c.get("pos") == pos] or w.get("chains", [])
    fits = [c for c in mine if c["end"] == "base" and c["tag"] in w["picked"]]
    return fits[0] if fits else (mine[0] if mine and mine[0]["end"] == "ask" else None)


def genus(synset):
    """The word a definition is built on (its main noun, or main verb for a verb), and whether it is a pronoun."""
    doc = nlp(synset.definition())
    if synset.pos() == "v":
        verb = next((t for t in doc if t.pos_ == "VERB"), None)
        if verb is not None:
            return verb.lemma_.lower(), "v", False
    for chunk in doc.noun_chunks:
        return chunk.root.lemma_.lower(), "n", chunk.root.pos_ == "PRON"
    return None, None, False


def next_meaning(word, pos, came_from):
    """The meaning of the next word that the definition meant: one of the meaning's parents if it can be,
    else one in the same family of meanings, else the commonest."""
    senses = sorted(wn.synsets(word, pos), key=lambda s: -usage(s, word))
    if not senses:
        return None
    parents = set(came_from.closure(lambda s: s.hypernyms() + s.instance_hypernyms())) | set(came_from.attributes())
    return (next((s for s in senses if s in parents), None)
            or next((s for s in senses if s.lexname() == came_from.lexname()), None)
            or senses[0])


def step(synset):
    """The next meaning up: WordNet's own "is a kind of" link, else the slot an adjective fills,
    else the word its definition is built on (read as text)."""
    up = synset.hypernyms() + synset.instance_hypernyms()
    if up:
        return up[0], "link"
    if synset.attributes():
        return synset.attributes()[0], "fills"
    similar = [a for x in synset.similar_tos() for a in x.attributes()]
    if similar:
        return similar[0], "fills"
    head, pos, pronoun = genus(synset)
    if pronoun:
        return "thing", "text"
    return (next_meaning(head, pos, synset) if head else None), "text"


def base_of(synset):
    """The base word this meaning is, if any of its names is one."""
    return next((BASE[n] for n in (l.replace("_", " ") for l in synset.lemma_names()) if n in BASE), None)


def chain(word, synset):
    """word > parent > parent ... until a base word (ends "base"), a meaning seen before (ends "loop"),
    or nothing more to follow (ends "stuck"). Links are followed first; the definition text only where there is none."""
    words, seen, s, filled, steps = [word], [synset], synset, False, []
    while len(words) <= CHAIN_LIMIT:
        s, how = step(s)
        if s == "thing":
            return {"chain": words + ["thing"], "end": "base", "tag": "thing", "steps": steps + [("thing", None, how)]}
        if s is None:
            break
        filled = filled or how == "fills"
        # a slot is named the way the question names it; other steps by the meaning's own head word
        name = common_word(s, climb=True) if how == "fills" else s.lemma_names()[0].replace("_", " ")
        if s in seen:
            return {"chain": words + [name], "end": "loop", "tag": None, "loop": name}
        words.append(name)
        seen.append(s)
        steps.append((name, s, how))
        tag = base_of(s)
        if tag == "ask":                # an abstraction: a thing or a property, the user says
            return {"chain": words, "end": "ask", "tag": None, "steps": steps}
        if tag:                         # an adjective that fills a property is a value of it
            return {"chain": words, "end": "base", "tag": "value" if filled and tag == "attribute" else tag, "steps": steps}
    return {"chain": words, "end": "stuck", "tag": None}


def chains_of(word):
    """One chain for the commonest meaning of each word class (and its real ties)."""
    out, best = [], {}
    for s in sorted(wn.synsets(word), key=lambda s: -usage(s, word)):
        p = s.pos().replace("s", "a")
        if p in best and usage(s, word) * TIE < best[p]:
            continue
        best.setdefault(p, usage(s, word))
        c = chain(word, s)
        c["meaning"] = short(s.definition(), 6)
        c["wordnet_tag"] = tag_of_synset(s)
        c["pos"] = p
        out.append(c)
    return out[:6]


# ---- putting them together ----------------------------------------------------------------------

def tag_word(token):
    word = token.text.lower()
    lemma = token.lemma_.lower()
    sources = {"spacy": from_spacy(token)}
    if word in KNOWN:                   # what Bigger was told beats every book
        return {"word": token.text, "lemma": lemma, "job": f"{token.pos_}/{token.tag_}/{token.dep_}",
                "possible": [KNOWN[word]], "picked": [KNOWN[word]], "votes": {KNOWN[word]: 9}, "chains": [],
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
    used = usage_by_tag(word) or usage_by_tag(lemma)
    chains = chains_of(word) or chains_of(lemma)
    pos = {"NOUN": "n", "PROPN": "n", "VERB": "v", "ADJ": "a", "ADV": "r"}.get(token.pos_)
    mine = [c for c in chains if c["pos"] == pos] or chains
    decided = {c["tag"] for c in mine if c["end"] == "base"} & set(picked)
    if len(picked) > 1 and len(decided) == 1:   # the chains lead where they reach a base word
        picked = sorted(decided)
    elif len(picked) > 1 and used:      # rule 3, only where the chains don't decide: the common tag wins
        top = max(used[t] for t in picked)
        picked = [t for t in picked if used[t] * TIE >= top]
    return {"usage": {t: used[t] for t in possible}, "chains": chains,"word": token.text, "lemma": lemma, "job": f"{token.pos_}/{token.tag_}/{token.dep_}",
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


# ---- which property a describing word fills: evidence from the word's own noun and its whole definition ----

SLOT_MODE = os.environ.get("TAGGER_SLOT", "noun")   # noun | definition | both; noun scored best on paper 7
EVIDENCE = {"link": 3, "noun": 2, "definition": 1, "neighbor": 0.5}
SPLIT = 2 / 3                 # a second property with at least two thirds of the top evidence is a real split, asked


# ---- the walk: every word of a definition opened into its own definition, down to known words ----

WALK_DEPTH = {"all": 99}.get(os.environ.get("TAGGER_DEPTH", "2"), None) or int(os.environ.get("TAGGER_DEPTH", "2"))
NEARER = 0.5                  # each level down counts half as much as the one above it (far words drift)
LEVEL_SHARE = os.environ.get("TAGGER_LEVEL", "share") == "share"   # share: a whole level gets that weight, split among its votes
OPENED = {"ADJ": "a", "NOUN": "n", "VERB": "v", "ADV": "r"}   # the word jobs a walk opens; little grammar words are skipped
OPPOSITE = {"not", "no", "never", "without"}
_read = {}
_fit = {}
_linked = {}
MEMO = {}                     # meanings already opened in this run, shared by every word (each is worked out once)


def read(text):
    """spaCy's reading of a definition, done once per definition."""
    if text not in _read:
        _read[text] = nlp(text)
    return _read[text]


def meaning_in(word, pos, definition):
    """The meaning of a word that fits the definition it came from best: most shared words, then most used."""
    if (word, pos, definition) in _fit:
        return _fit[(word, pos, definition)]
    said = {t.lemma_.lower() for t in read(definition) if t.is_alpha}
    senses = wn.synsets(word, pos) + (wn.synsets(word, "s") if pos == "a" else [])
    _fit[(word, pos, definition)] = None if not senses else max(senses, key=lambda s: (len(said & ({t.lower() for t in s.definition().split()} | {n.lower() for n in s.lemma_names()})),
                                      usage(s, word)))
    return _fit[(word, pos, definition)]


def known_by_links(synset, word):
    """Whether a noun's kind-of links reach a base word (worked out once per meaning)."""
    if synset not in _linked:
        _linked[synset] = chain(word, synset)["end"] == "base"
    return _linked[synset]


def slot_name(synset):
    """A property is named by its meaning's own head word (manner, not a wider word)."""
    return synset.lemma_names()[0].replace("_", " ")


def slot_here(synset, word):
    """The property this meaning itself names or fills, if any: a known word as it was taught, a describing word's
    property link or its own noun's property, a property noun itself."""
    if word in KNOWN_SLOT:
        return [(KNOWN_SLOT[word], "told")]
    if KNOWN.get(word) == "attribute":
        return [(word, "told")]
    if synset.pos() in "as":
        slots = [(slot_name(a), "link") for a in synset.attributes()]
        return slots or [(slot_name(x), "noun") for n in own_nouns(synset) for x in [slot_of_noun(n)] if x is not None][:1]
    if synset.pos() == "n" and synset.lexname() == "noun.attribute":
        x = slot_of_noun(synset)
        return [(slot_name(x), "names")] if x is not None else []
    return []


_opened = {}


def definition_words(synset):
    """The words of a meaning's definition that a walk opens, each with the meaning that fits the definition
    and whether a "not" stands before it. Worked out once per meaning and reused by every walk."""
    if synset not in _opened:
        doc, out = read(synset.definition()), []
        for t in doc:
            w = t.lemma_.lower()
            if t.pos_ in OPENED and t.is_alpha and w not in synset.lemma_names():
                opposite = any(x.lower_ in OPPOSITE for x in doc[max(0, t.i - 4):t.i])
                out.append((w, meaning_in(w, OPENED[t.pos_], synset.definition()), opposite))
        _opened[synset] = out
    return _opened[synset]


def walk(synset, word, depth):
    """A tree: this meaning, the property it gives, and one branch for every word of its definition, opened level by
    level so each meaning sits at its nearest level. A branch ends at a word Bigger knows (base or told; a noun whose
    kind-of links reach a base word counts as known), when it loops back to a meaning above it, at a meaning already
    opened elsewhere in the tree, when nothing fits, or at the depth asked."""
    root = {"word": word, "meaning": synset.name(), "slots": slot_here(synset, word), "children": [], "level": 0, "path": {synset}}
    seen, queue = {synset}, [(root, synset)]
    while queue:
        node, s = queue.pop(0)
        if node["level"] >= depth:
            node["end"] = "depth"
            continue
        node["end"] = "opened"
        for w, m, opposite in definition_words(s):
            child = {"word": w, "opposite": opposite, "children": [], "level": node["level"] + 1,
                     "meaning": m.name() if m else None, "slots": slot_here(m, w) if m else []}
            node["children"].append(child)
            known = KNOWN.get(w) or BASE.get(w)
            if m is None:
                child["end"] = "stuck"
            elif known and known != "ask":
                child["end"] = "known"
            elif m in node["path"]:
                child["end"] = "loop"
            elif m in seen:
                child["end"], child["again"] = "met above", True
            elif m.pos() == "n" and known_by_links(m, w):
                child["end"] = "known by kind-of links"
            else:
                seen.add(m)
                child["path"] = node["path"] | {m}
                queue.append((child, m))
    return root


def tree_votes(node):
    """Every property the tree gives, each counted once where it is nearest; each level down counts half."""
    votes = defaultdict(list)
    todo = list(node["children"])
    while todo:
        c = todo.pop(0)
        if not c.get("again"):
            for slot, how in c["slots"]:
                name = ("not " if c.get("opposite") else "") + c["word"]
                votes[slot].append(("definition", f"{name} (level {c['level']}, {how})", NEARER ** (c["level"] - 1)))
            todo += c["children"]
    if LEVEL_SHARE:                   # a level with many votes does not outweigh the level above it
        per_level = Counter(int(x[1].split("(level ")[1].split(",")[0]) for v in votes.values() for x in v)
        votes = {k: [(a, b, w / per_level[int(b.split("(level ")[1].split(",")[0])]) for a, b, w in v] for k, v in votes.items()}
    return votes


def tree_ends(node, counts=None):
    """How the branches of a tree end: known, loop, stuck, depth."""
    counts = Counter() if counts is None else counts
    if node.get("again"):
        counts["reused"] += 1
        return counts
    if node["end"] != "opened":
        counts[node["end"]] += 1
    for c in node["children"]:
        tree_ends(c, counts)
    return counts


def tree_lines(node, level=0, limit=3):
    """The tree as indented lines, down to a shown depth."""
    mark = ("not " if node.get("opposite") else "") + node["word"]
    slots = ", ".join(f"{s} ({h})" for s, h in node["slots"])
    end = "" if node["end"] == "opened" else f"  [{node['end']}]"
    if node.get("again"):
        end = "  [opened above]"
    lines = ["  " * level + f"- {mark}" + (f" -> {slots}" if slots else "") + end]
    if level < limit and not node.get("again"):
        for c in node["children"]:
            lines += tree_lines(c, level + 1, limit)
    elif node["children"] and not node.get("again"):
        lines.append("  " * (level + 1) + f"... {len(node['children'])} more words below")
    return lines


def slot_of_noun(noun):
    """The property a quality noun belongs to: gentleness is a kind of manner, so manner.
    A noun that is itself a property slot (height) is its own."""
    if noun.attributes():         # WordNet links this noun to describing words: it is a slot itself
        return noun
    up = noun.hypernyms()
    return up[0] if up and up[0].lexname() in ("noun.attribute", "noun.state", "noun.feeling") else None


def own_nouns(synset):
    """The word's own nouns for this meaning (gentle -> gentleness), from WordNet's made-from links."""
    out = []
    for lemma in synset.lemmas():
        for related in lemma.derivationally_related_forms():
            if related.synset().pos() == "n":
                out.append(related.synset())
    return out


def fitting_meaning(word, definition, pos="a"):
    """The meaning of a word from a definition that fits that definition best: most shared words, then most used."""
    said = {t.lemma_.lower() for t in nlp(definition) if t.is_alpha}
    senses = wn.synsets(word, pos) + (wn.synsets(word, "s") if pos == "a" else [])
    if not senses:
        return None
    def fit(s):
        words = {t for t in s.definition().lower().split()} | {n.lower() for n in s.lemma_names()}
        return (len(words & said), usage(s, word))
    return max(senses, key=fit)


def slot_evidence(synset, word, mode=None):
    """Votes for the property this describing meaning fills, each with where it came from."""
    mode = mode or SLOT_MODE
    votes = defaultdict(list)
    for a in synset.attributes():
        votes[slot_name(a)].append(("link", word, EVIDENCE["link"]))
    if mode in ("noun", "both"):
        for n in own_nouns(synset):
            slot = slot_of_noun(n)
            if slot is not None:
                votes[slot_name(slot)].append(("noun", n.lemma_names()[0], EVIDENCE["noun"]))
    if mode in ("definition", "both"):
        tree = walk(synset, word, WALK_DEPTH)
        for slot, ws in tree_votes(tree).items():
            votes[slot] += ws
    if not votes:                   # only a neighbor left: weak, and never alone the answer without asking
        for near in synset.similar_tos():
            for a in near.attributes():
                votes[slot_name(a)].append(("neighbor", near.lemma_names()[0], EVIDENCE["neighbor"]))
    return votes


def merge_related(votes):
    """A property and its own direct parent count as one (tallness backs height). Only one step up, so a wide word
    like "quality" never swallows every property below it."""
    def parent_names(name):
        ss = wn.synsets(name.replace(" ", "_"), "n")[:1]
        return {l.replace("_", " ") for x in ss for p in x.hypernyms() for l in p.lemma_names()}
    for a in list(votes):
        for b in list(votes):
            if a in votes and b in votes and a != b and b in parent_names(a):
                votes[b] = votes[b] + votes.pop(a)
    return votes


TREES = {}                    # word -> the walk of its commonest describing meaning (for showing)


def pick_slot(word, mode=None):
    """The property a describing word fills, from its commonest meaning and its real ties (a rare meaning never wins
    by having a link): returns (names, evidence). One name = sure enough; two = a real split, to be asked."""
    senses = sorted([s for s in wn.synsets(word) if s.pos() in "as"], key=lambda s: -usage(s, word))
    if not senses:
        return [], {}
    top = usage(senses[0], word)
    votes = defaultdict(list)
    for s in senses:
        if usage(s, word) * TIE >= top:
            for k, v in slot_evidence(s, word, mode).items():
                votes[k] += v
    if (mode or SLOT_MODE) != "noun":
        TREES[word] = walk(senses[0], word, WALK_DEPTH)
    votes = merge_related(votes)
    votes = {k: v for k, v in votes.items() if k not in BASE}   # "property" itself names no property
    if not votes:
        return [], {}
    score = {k: sum(x[2] for x in v) for k, v in votes.items()}
    ranked = sorted(score, key=lambda k: -score[k])
    evidence = {k: [f"{x[0]}: {x[1]}" for x in votes[k]] + [f"= {score[k]:.2f}"] for k in ranked}
    only_neighbor = all(x[0] == "neighbor" for x in votes[ranked[0]])
    if len(ranked) > 1 and (score[ranked[1]] >= SPLIT * score[ranked[0]] or only_neighbor):
        return ranked[:2], evidence
    return ranked[:1], evidence


def a_(name):
    return ("an " if name[:1].lower() in "aeiou" else "a ") + name


def plain_steps(c):
    """The chain's steps as Bigger would say them: a step is left out when its word mostly means something else
    (so it would mislead), and a step that is another name for a base word is said as that base word."""
    out = []
    for name, synset, how in c.get("steps", []):
        said = BASE_NAME.get(name, name)
        if synset is not None and said == name and name not in BASE and how != "fills":
            usual = sorted(wn.synsets(name.replace(" ", "_"), synset.pos()), key=lambda x: -usage(x, name.replace(" ", "_")))
            if usual and usual[0] != synset:
                continue
        if not out or out[-1][0] != said:
            out.append((said, how))
    return out


def chain_links(word, c):
    """The links a yes confirms, one line each: "A dog is a domestic animal.", "Tall is a value of height."."""
    lines, before, verb = [], word, c["tag"] == "action"
    for name, how in plain_steps(c):
        if verb:
            lines.append(f"To {before} is a way to {name}.")
        elif how == "fills":
            lines.append(f"{before.capitalize()} is a value of {name}.")
        else:
            subject = a_(before) if c["tag"] == "thing" else before
            lines.append(f"{subject[0].upper() + subject[1:]} is {a_(name)}.")
        before = name
    return lines


def chain_phrase(c, skip=0):
    """", which is a domestic animal, an animal and a living thing," for one question."""
    names = [n for n, _ in plain_steps(c)][skip:None if c["end"] == "ask" else -1]   # a base word at the end is said by the question
    if not names:
        return ""
    said = [a_(n) for n in names]
    listed = said[0] if len(said) == 1 else ", ".join(said[:-1]) + " and " + said[-1]
    return f", which is {listed},"


def doubt(sentence):
    """The question Bigger should ask; when the asked word's chains reach no base word and loop, it asks about the loop too."""
    words, q = shape_doubt(sentence)
    asked = [w for w in words if w.get("chains") and w["word"].lower() in q.lower()
             and not w.get("slot_evidence")]      # a value question whose property was voted carries no chain
    for w in asked[-1:]:                 # meanings used about as much that end differently: ask which one
        split = split_meanings(w)
        if split and not q.startswith("("):
            return words, f"Which {w['word']} is it: " + " or ".join(split) + "?"
    for w in asked[-1:]:                 # one question that carries the whole chain behind the guess
        c = chain_for(w)
        if c and not q.startswith("("):
            w["asked_chain"], w["links"] = c["chain"], chain_links(w["word"].lower(), c)
            import re
            steps = plain_steps(c)
            slot = steps[0][0] if steps and steps[0][1] == "fills" else None
            # a value question already names its slot ("Bigger's height"): the chain goes on from the slot
            at = re.search(rf"\b{re.escape(slot or w['word'])}\b", q, re.I)
            if at:
                q = q[:at.end()] + chain_phrase(c, skip=1 if slot else 0) + q[at.end():]
                q = q.replace(",?", "?")
    for w in asked[-1:]:
        if not any(c["end"] in ("base", "ask") for c in w["chains"]):
            loop = next((c["loop"] for c in w["chains"] if c["end"] == "loop"), None)
            if loop:
                q += f" (My meanings for {w['word']} go round at {loop}: is {loop} a thing, a property or an action?)"
    return words, q


def shape_doubt(sentence):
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
    verb_form = root.tag_ in ("VBN", "VBG") and root.lemma_ not in ("be", "have")
    object_ = next((c for c in root.children if c.dep_ in ("dobj", "obj")), None)
    if verb_form and object_ is None:   # rule 1: nothing after the verb form
        if "have" in helper:            # "A has finished": done; ask for the object only if the verb takes one
            return words, (f"What did {who} {root.lemma_}?" if takes_object(root.lemma_)
                           else f"(nothing to ask: {root.lemma_} needs nothing after it)")
        for r in rest:                  # "A is running": a value, whatever the books call it
            if r["word"].lower() == root.text.lower():
                r["picked"] = ["value"]
    elif verb_form and object_ is not None:
        last = by_text.get(object_.text.lower(), last)   # "A is running a program": ask about the program
    if root.lemma_ == "have":                                          # "A has X"
        tags = last["picked"]
        if "attribute" in tags and "thing" not in tags:
            return words, f"What is {who}'s {last['word']}?"
        if "action" in tags:
            return words, f"What did {who} {last['lemma']}?"
        if "value" in tags:
            return words, f"{last['word'].capitalize()} is a value. Which property of {who} is {last['word']}?"
        behind = chain_for(last)
        if "thing" in tags and ("attribute" in tags or (behind and behind["end"] == "ask")):   # a tie, or an abstraction
            kinds = thing_meanings(last)
            like = f", like {kinds[0]}" if kinds else ""
            return words, f"Is {last['word']} a thing {who} has{like}, or a property of {who}?"
        if "thing" in tags:
            kinds = thing_meanings(last)
            if len(kinds) > 1:
                return words, f"Which {last['word']} does {who} have: " + ", ".join(kinds[:-1]) + f" or {kinds[-1]}?"
            return words, f"Is a {last['word']} a thing {who} has?"
        return words, f"What is the {last['word']} of {who}?"
    # "A is X", "A is not feeling X": X tells something about A, so A must be a thing
    if "value" in last["picked"] or "action" in [w for r in rest for w in r["picked"]]:
        slots, evidence = pick_slot(last["word"].lower()) if "value" in last["picked"] else ([], {})
        last["slot_evidence"] = evidence
        slot = slots[0] if len(slots) == 1 else None
        verb = next((r for r in rest if r is not last and "action" in r["picked"]), None)
        if len(slots) == 2:
            ask = f"Which property of {who} is {last['word']}: its {slots[0]} or its {slots[1]}?"
        elif slot:
            ask = f"Is {last['word']} {who}'s {slot}?"
        elif verb:                       # "feeling well": the doing word names the property
            ask = f"Is {verb['word']} a property of {who}, and {last['word']} its value?"
        else:
            ask = f"{last['word'].capitalize()} is a value. Which property of {who} is {last['word']}?"
        return words, ask if who_known else f"Only a thing has a property. What kind of thing is {who}? {ask}"
    if "thing" in last["picked"] and len(last["picked"]) == 1:     # "a program": the sentence says thing
        kinds = thing_meanings(last)
        behind = chain_for(last)
        if behind and behind["end"] == "ask":        # an abstraction: not surely a thing
            return words, f"Is a {last['word']} a thing or a property?"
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
    """The thing-meanings worth offering: the commonest, and any used at least half as much (a real tie)."""
    word = w["word"].lower()
    things = sorted((s for s in wn.synsets(word, "n") if tag_of_synset(s) == "thing"), key=lambda s: -usage(s, word))
    if not things:
        return []
    top = usage(things[0], word)
    seen = []
    for s in things:
        plain = short(s.definition(), 5)
        if usage(s, word) * TIE >= top and plain not in seen:
            seen.append(plain)
    return seen[:3]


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
            for x in arg[8:].split(","):       # word:tag or word:value:property
                k, v, *slot = x.split(":")
                KNOWN[k.lower()] = v
                if slot:
                    KNOWN_SLOT[k.lower()] = slot[0]
    for line in [a for a in sys.argv[1:] if not a.startswith("--")]:
        words, q = doubt(line)
        if as_json:
            print(json.dumps({"line": line, "doubt": q, "words": words}, indent=1))
            continue
        print(f"> {line}")
        for w in words:
            print(f"  {w['word']:<10} {w['job']:<22} possible={'/'.join(w['possible']) or '-':<28} picked={'/'.join(w['picked'])}")
            for c in w.get("chains", []):
                print(f"      chain      [{c['end']:<5}] {' > '.join(c['chain'])}" + (f"  = {c['tag']}" if c["tag"] else ""))
            for src, s in w["sources"].items():
                print(f"      {src:<10} " + ("; ".join(f"{t}: {short(v[0])[:60]}" for t, v in s.items()) or "-"))
        for w in words:
            for slot, ev in w.get("slot_evidence", {}).items():
                print(f"  SLOT:  {slot:<14} <- " + ", ".join(ev))
            for line in w.get("links", []):
                print(f"  LINK:  {line}")
        print(f"  DOUBT: {q}\n")
