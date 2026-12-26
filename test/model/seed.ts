/** Tests that ask questions load the question and answer seed on top (working copy; it is not in the frozen part). */
import type { Bigger } from "../../src/model/bigger";
import { QA_POSITIONS, QA_SEED } from "../../src/model/lessons";
export const seeded = <B extends Bigger>(b: B): B => { for (const l of [...QA_SEED, ...QA_POSITIONS]) b.run(l); return b; };
