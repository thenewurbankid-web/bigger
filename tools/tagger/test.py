"""Run the tagger on the test lines and compare with what it asked last time.

runs/tuned.tsv   the lines the tagger was built on: line, doubt it gives (a change here is a regression to look at)
runs/unseen.tsv  lines nobody tuned for: line, question expected before the first run, first-run doubt, mark
Run: python3 test.py          (python3 test.py --update rewrites the doubts in tuned.tsv)
"""
import csv, os, sys
import tag

HERE = os.path.dirname(os.path.abspath(__file__))
tag.KNOWN["bigger"] = "thing"


def rows(name):
    with open(os.path.join(HERE, "runs", name), encoding="utf-8") as f:
        return [r for r in csv.reader(f, delimiter="\t") if r and not r[0].startswith("#")]


changed = []
tuned = rows("tuned.tsv")
for r in tuned:
    now = tag.doubt(r[0])[1]
    if now != r[1]:
        changed.append((r[0], r[1], now))
    r[1] = now
print(f"tuned: {len(tuned) - len(changed)} of {len(tuned)} ask the same as before")
for line, old, now in changed:
    print(f"  {line}\n    was: {old}\n    now: {now}")

for paper in ("unseen.tsv", "unseen-2.tsv", "unseen-3.tsv", "unseen-4.tsv", "unseen-5.tsv", "unseen-6.tsv", "unseen-7.tsv"):
    unseen = rows(paper)
    marks = [r[3] for r in unseen]
    print(f"{paper} (first run): {marks.count('right')} right, {marks.count('partly')} partly, {marks.count('wrong')} wrong of {len(unseen)}")
    for r in unseen:
        now = tag.doubt(r[0])[1]
        if now != r[2]:
            print(f"  {r[0]}: now asks {now}")

if "--update" in sys.argv:
    with open(os.path.join(HERE, "runs", "tuned.tsv"), "w", encoding="utf-8", newline="") as f:
        f.write("# line\tdoubt it gives (Bigger told: Bigger is a thing)\n")
        csv.writer(f, delimiter="\t", lineterminator="\n").writerows(tuned)
elif changed:
    sys.exit(1)
