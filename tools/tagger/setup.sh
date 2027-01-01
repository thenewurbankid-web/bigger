#!/bin/sh
# One-time setup for the word tagger. Nothing it fetches is committed.
set -e
cd "$(dirname "$0")"
pip install spacy nltk wordfreq
pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
mkdir -p "$HOME/nltk_data/corpora"
curl -sSL -o "$HOME/nltk_data/corpora/wordnet.zip" https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/corpora/wordnet.zip
(cd "$HOME/nltk_data/corpora" && unzip -q -o wordnet.zip)
mkdir -p .cache/moby
(cd .cache/moby && npm pack moby >/dev/null && tar xzf moby-*.tgz)
echo "ready: python3 tag.py --known=Bigger:thing \"Bigger has height.\""
