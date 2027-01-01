"""Score the describing-word paper: every line in each setting, the doubt, the evidence, the time taken.
Usage: python3 run_slots.py paper.tsv out-folder"""
import sys, time, json, os
sys.argv, paper, out = [sys.argv[0]], sys.argv[1], sys.argv[2]
import tag
tag.KNOWN["bigger"] = "thing"
lines = [r.split("\t")[0] for r in open(paper).read().split("\n")[1:] if r.strip()]
SETTINGS = [tuple([m, int(d)]) for m, d in (x.split("-") for x in os.environ.get("SETTINGS", "noun-99,definition-1,definition-2,definition-99,both-1,both-2,both-99").split(","))]
os.makedirs(out, exist_ok=True)
for mode, depth in SETTINGS:
    tag.SLOT_MODE, tag.WALK_DEPTH = mode, depth
    tag.TREES.clear()
    name = f"{mode}-{'all' if depth == 99 else depth}"
    start, rows = time.time(), []
    for line in lines:
        words, q = tag.doubt(line)
        last = next((w for w in reversed(words) if w.get("slot_evidence")), {})
        rows.append({"line": line, "doubt": q, "evidence": last.get("slot_evidence", {})})
    took = time.time() - start
    with open(os.path.join(out, f"{name}.txt"), "w") as f:
        f.write(f"# setting {name}: {took:.0f} s for {len(lines)} lines\n")
        for r in rows:
            f.write(f"{r['line']}\t{r['doubt']}\n")
            for slot, ev in list(r["evidence"].items())[:4]:
                f.write(f"    {slot}: {', '.join(ev[:8])}\n")
    if mode == "both" and depth == 99:
        with open(os.path.join(out, "trees.txt"), "w") as f:
            for w, tree in tag.TREES.items():
                f.write(f"## {w}: ends {dict(tag.tree_ends(tree))}\n" + "\n".join(tag.tree_lines(tree, limit=3)) + "\n\n")
    print(name, f"{took:.0f} s", flush=True)
