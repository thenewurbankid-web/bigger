/** The basics lesson, part one: objects, space, properties. Loaded on the frozen part; the person's
 * lines (a cup, a kitchen) only after it, plus things not in the lesson (a tree, a table). Writes things-run.txt. */
import { seeded } from "./seed";
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { THINGS_PART_ONE } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored: stored.length };
};
const b = seeded(loadFrozen());
const t0 = performance.now();
log.push("== the lesson");
for (const l of THINGS_PART_ONE) check(`learns "${l}"`, say(b, l).t === `Learned: ${l}`);
const ms = performance.now() - t0;
log.push(`(lesson loaded in ${ms.toFixed(0)} ms)`, "== the person's lines and questions");
check("\"Is a cup an object\" with no mark stores nothing", say(b, "Is a cup an object").stored === 0);
say(b, "A cup is an object.");
check("What is a cup? from the links", say(b, "What is a cup?").t === "A cup is an object. It is in space. It has a place, and it can have a name, a color, a size and a shape.");
check("Is a cup an object? yes", say(b, "Is a cup an object?").t === "Yes. A cup is an object.");
check("Is a cup a thing? yes, with the chain", say(b, "Is a cup a thing?").t === "Yes. A cup is an object, and an object is a thing.");
check("Is a cup a place? not taught: I don't know, never no", say(b, "Is a cup a place?").t.startsWith("I don't know. I know that a cup is an object, and an object is a thing."));
say(b, "A kitchen is a place.");
check("What is a kitchen? part of space", say(b, "What is a kitchen?").t === "A kitchen is a place. It is a part of space.");
const yp = say(b, "Your place is the kitchen.");
check("\"Your place is the kitchen.\" asks, stores nothing", yp.stored === 0 && yp.t.endsWith("Can you say it another way?"), yp.t);
log.push("== things not in the lesson");
say(b, "A tree is a thing.");
check("What is a tree? only what a thing has", say(b, "What is a tree?").t === "A tree is a thing. It can have a name, a color, a size and a shape.");
check("What is a table? never told", say(b, "What is a table?").t === "What does table mean?");
say(b, "A table is an object.");
check("What is a table? once told", say(b, "What is a table?").t.startsWith("A table is an object. It is in space."));
writeFileSync(new URL("./things-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`lesson load ${ms.toFixed(0)} ms\n${pass} of ${pass + fail} things checks pass`);
if (fail > 0) process.exit(1);
