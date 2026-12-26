// CONTRACT. Bigger from letters only, version 1.
// Memory starts with keyboard characters as things and NO words.
// Bigger acts only by running a taught lesson; each lesson word is a link to code, not memory.

/** One keyboard character Bigger knows. Every seeded character is a thing. */
export interface Thing {
  readonly kind: "thing";
  readonly character: string; // exactly one character
}

/** Code atom: things, one after another. */
export interface List<Item> {
  readonly kind: "list";
  readonly items: readonly Item[];
}

/** Code atom: a word is a list of letters (things whose character is a letter or a digit, so "7up" is a word). */
export interface Word {
  readonly kind: "word";
  readonly letters: List<Thing>;
}

/** What Bigger remembers. */
export interface Memory {
  readonly things: ReadonlyMap<string, Thing>; // keyed by character
  readonly words: readonly Word[]; // in the order first said
  readonly kinds: ReadonlyMap<string, Kind>;
  readonly sounds: readonly Sounded[]; // TAUGHT sounds (empty at seed) // TAUGHT kinds by name (empty at seed): "letter" = these things, "word" = a list of letter
  readonly wordIndex?: WordNode; // the same words, found letter by letter (links stored once): learned words only
  readonly capitalOf: ReadonlyMap<string, string>; // seeded LINKS between its own letters: small -> capital ("b" -> "B"), built from character codes at seed time
}

/** One step of the word index: the next letters (memory's own things) and the word that ends here, if any. */
export interface WordNode {
  readonly next: ReadonlyMap<Thing, WordNode>;
  readonly word?: Word;
}

/** The three answers about a word: known (stated), sounds like one (asked), does not (flagged with a reason). */
export type WordAnswerKind = "know" | "ask" | "flag";
/** What the flag looks at: letters (letter then letter, first and last letter), phonics (phonic then phonic, first and last phonic), or both. */
export type FlagLooksAt = "letters" | "phonics" | "both";

/** A taught kind: some named things ("a is a letter."), or a list of another kind ("A word is a list of letters."). */
export type Kind =
  | { readonly kind: "members"; readonly members: readonly Thing[] }
  | { readonly kind: "listOf"; readonly item: string; readonly has?: string } // item = a kind name or the seeded thing; has = "that has a <name>"
  | { readonly kind: "kindOf"; readonly parent: string }; // "A sound is a thing."

/** A taught sound: a list of letters that says it ("b says /b/.", "s and h together say /sh/."). */
export interface Sounded {
  readonly letters: readonly Thing[]; // memory's OWN things (same objects as memory.things), never copies or a string
  readonly sound: string;
  readonly kind?: string; // the taught list kind it was remembered as ("phonic"); no new kind is made for it
  readonly before?: readonly Thing[]; // taught "... before e, i and y": this sound only when one of these comes next
  readonly atEnd?: boolean; // taught "... at the end": this sound only when nothing comes after it
  readonly then?: readonly (Thing | string)[]; // taught "... before a letter and e at the end": what must follow (a thing, or any member of a kind), then the end
}

/** One part a word was cut into: the letters and the sound(s) that apply there. Two or more sounds = not sure. */
export interface Part {
  readonly letters: string;
  readonly sounds: readonly string[];
}

/** One feature the subconscious can see on any stored list (general: nothing about phonics). */
export type Feature =
  | { readonly kind: "length"; readonly value: number }
  | { readonly kind: "itemAt"; readonly place: number; readonly character: string } // place counted from 0
  | { readonly kind: "lastItem"; readonly character: string }
  | { readonly kind: "allSame" }
  | { readonly kind: "link"; readonly name: string; readonly value: string } // e.g. the list's sound
  | { readonly kind: "next"; readonly first: string; readonly then: string } // one item and the item right after it
  | { readonly kind: "partNext"; readonly first: string; readonly then: string } // one phonic and the phonic right after it
  | { readonly kind: "isKind"; readonly name: string } // a taught kind it fits ("word", "letters")
  | { readonly kind: "part"; readonly place: "first" | "last" | "any"; readonly letters: string }; // a phonic found in it by the apply lesson

/** An unnamed group the subconscious formed: members that share all of its features. A guess, kept apart from taught facts. */
export interface Group {
  readonly id: string; // g1, g2, ... (unnamed)
  readonly features: readonly Feature[];
  readonly members: readonly string[]; // spelled, for showing
}

/** A doubt: the input fits everything taught about the kind except what only memory can tell, and an unnamed group fits it. */
export interface Doubt {
  readonly kind: string;
  readonly group: Group;
}

/** One kind checked while identifying. */
export interface KindAnswer {
  readonly name: string;
  readonly answer: boolean;
  readonly sound?: string; // when checked against sounded lists
}

/** Names of the code atoms a lesson word can link to. */
export type ActionName =
  | "takeEach"      // take: every character of the input, one after another
  | "stopAt"        // stop: keep items until the named thing; that thing before the first letter is passed over
  | "findInLetters" // find: each item looked up in memory's things; the STORED thing is kept if letter or digit; other known things (space, punctuation) skipped; unknown = not found, run fails there
  | "combine"       // combine: the found letters made into one word
  | "startCapital"  // start ... capital: first thing of the word swapped for memory's capital via capitalOf; small letter with no link = notFound (capitalFor set); first thing not a small letter (B, 7) = unchanged
  | "rememberIt"    // remember: keep the held word in memory for good (built in); a word memory already has is not added again
  | "forgetIt"      // forget: take the held word out of memory (built in)
  | "startHere"     // start: put the place at the first item of the held list (general list atom)
  | "matchLongest"  // find ... longest: the longest list of the named kind that matches the held list from the place, by check (general)
  | "movePast"      // move: put the place just after what was matched (general)
  | "repeatUntil"   // do ... again until: go back to the line after "start" while items are left (general; no step limit)
  | "checkKinds"    // check ... kind: the held characters checked against every kind memory knows, with the check ability
  | "sayBack"       // say: reply built from Bigger's stored things (word spelled, or letters separated by one space). Saying itself stores nothing
  | "useSmall";     // use the small letter for each capital: memory's capital links read backwards (built from char codes at seed)      // say: reply built from Bigger's stored things (word spelled, or letters separated by one space). Saying itself stores nothing

/** A lesson word links to an action, to a thing (e.g. space -> " "), or to nothing (a helping word). */
export type Link =
  | { readonly kind: "action"; readonly action: ActionName }
  | { readonly kind: "thing"; readonly character: string }
  | { readonly kind: "mode"; readonly mode: Mode }
  | { readonly kind: "base"; readonly base: "thing" | "list" } // seeded words tied to code
  | { readonly kind: "relation"; readonly relation: "is" | "of" | "called" | "has" | "says" | "before" | "end" } // words the teach reader reads lines by
  | { readonly kind: "condition"; readonly when: "some" | "none" | "unsure" } // "one", "none": the line runs only if that many kinds were true
  | { readonly kind: "helper" };

/** Teach: Bigger is being taught. Use: Bigger is being used. Which one matters only through the standing lines. */
export type Mode = "teach" | "use";

/** Lesson words linked to code. Kept apart from Memory: links, not things Bigger remembers. Keys lowercase. */
export type Links = ReadonlyMap<string, Link>;

/** One lesson line as Bigger read it. */
export interface LessonLine {
  readonly text: string;
  readonly words: readonly string[]; // cut with Bigger's own wordsOf atom
  readonly action: ActionName | null; // the line's ONE action word; null if 0 or 2+
  readonly thingNamed: string | null; // character of a thing-linked word in the line, if any
  readonly mode: Mode | null; // a mode word in the line ("taught"): the line runs only in that mode
  readonly condition: "some" | "none" | "unsure" | null; // a condition word: the line runs only if it holds
  readonly quote: string | null; // words after ":" are said as they are, not run
  readonly kindNamed: string | null; // a taught kind named in the line ("letters", "phonic")
  readonly unlinkedWords: readonly string[]; // words with no link (every word must be accounted for)
}

/** Built-in abilities: a word tied to a function, never taught. check = "equal to". null = switched off. */
export interface Abilities {
  readonly check: ((a: Thing, b: Thing) => boolean) | null;
}

/** One check made while a step ran: are these two the same? */
export interface CheckMade {
  readonly a: string;
  readonly b: string;
  readonly answer: boolean;
}

/** One step shown on the page: which line ran and what it made. */
export interface RunStep {
  readonly from: "lesson" | "standing"; // the assignment's lesson, or a standing line that runs after every thought
  readonly line: number; // index into that lesson's lines
  readonly action: ActionName;
  readonly shows: string; // plain text of what this step made, e.g. "b, a, l, l"
  readonly source: string; // source text of the atom function that ran (Function.prototype.toString)
  readonly checks: readonly CheckMade[]; // every check this step made, in order
  readonly skipped: boolean; // its condition did not hold
  readonly wordsInMemory: readonly string[]; // memory's words right after this step (shows remember then forget)
}

export interface NotFound {
  readonly line: number;
  readonly character: string;
  readonly capitalFor: boolean; // true = "could not find the capital of <character>"
}

export interface RunResult {
  readonly lines: readonly LessonLine[]; // [] when no lesson
  readonly standingLines: readonly LessonLine[]; // standing lines as read ([] when none)
  readonly mode: Mode;
  readonly understood: boolean; // false if no lesson, or any line has unlinked words / no single action. Then nothing runs.
  readonly steps: readonly RunStep[];
  readonly notFound: NotFound | null; // first character not found; run stops there, reply ""
  readonly missingAbility: "check" | null; // a step needed check while it was switched off; run stops there, reply ""
  readonly reply: string; // "" when nothing to say
  readonly newWords: readonly Word[]; // words this run remembered
  readonly knownWords: readonly Word[]; // words this run met that memory already had
  readonly memory: Memory; // after the run; input memory is never changed
  readonly kindAnswers: readonly KindAnswer[]; // from a checkKinds line ([] if none ran)
  readonly stuckAt: string | null; // matchLongest found nothing here: the rest it could not do (no guess)
  readonly doubt: Doubt | null; // a checkKinds line found no taught answer but a group fits: Bigger asks, never states
  readonly remembered: readonly Sounded[]; // lists this run remembered (learn lessons)
  readonly parts: readonly Part[]; // what the apply lesson said, with the sound(s) for each part
}

/** One taught line as the teach reader took it. */
export interface TaughtLine {
  readonly text: string;
  readonly kind: string | null; // the kind name it taught or added to; null = not read
  readonly unread: boolean; // the teach reader could not read it: nothing stored
}

export interface TeachResult {
  readonly memory: Memory;
  readonly lines: readonly TaughtLine[];
}

/** How a thought is set up: the mode and the standing lines (taught lines that apply to every thought). */
export interface Setup {
  readonly mode: Mode;
  readonly standing: readonly string[] | null;
}

/** A word of a taught line as the teach reader sees it. */
export type TeachToken =
  | { readonly kind: "thing"; readonly thing: Thing; readonly link: Link | undefined } // one known character (it may also be a linked word, like "a")
  | { readonly kind: "link"; readonly link: Link; readonly spelled: string }
  | { readonly kind: "name"; readonly spelled: string }; // a word with no link: a name being taught
