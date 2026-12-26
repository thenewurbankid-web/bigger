# Harper trial (not part of Bigger yet)

This is a trial of teaching Bigger grammar doubts from [Harper](https://github.com/Automattic/harper), an open-source English grammar checker. Harper's rules and word kinds are turned into plain lesson lines. Bigger is then taught those lines like any other lesson. No Harper code runs inside Bigger.

- `REPORT.md`: what was tried and the results (58 of 59 mistake lines raised the same doubt as Harper, 0 false alarms).
- `adapter/`: turns Harper's rules and dictionary into lesson lines, each tagged with its source.
- `reader-pieces/`: the small engine pieces the lines needed ("can be", quoted phrases, the doubt check, removing a source).
- `trial-hooks/`: the engine files of the trial copy that call those pieces, for reference.
- `vendor/`: the pinned Harper files the trial read (`annotations.json`, `dictionary.dict`, `weir/` rules), its `LICENSE` and the `COMMIT` they came from.

Planned: added to Bigger after R5 Places, through the normal pull request and checks.

## Licence of Harper's files

The files in `vendor/` and the lesson lines made from them come from Harper, © Automattic and the Harper contributors, under the Apache License 2.0. The full text is in [`vendor/LICENSE`](vendor/LICENSE). They were not changed. Harper ships no NOTICE file at that commit.
