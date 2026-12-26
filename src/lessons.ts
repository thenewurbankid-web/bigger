/** Taught lines (plain English, not code). The only place lessons live. */

/** The word lesson, close to the teacher's own words, plus the first-word rule. Saying it back stores nothing by itself. */
export const WORD_LESSON: readonly string[] = [
  "Take every letter in the input.",
  "Stop at the first space.",
  "Find it in your letters.",
  "Combine them.",
  "Start the word with a capital letter.",
  "Say it back.",
];

/** Standing lines: taught lines that apply after every thought. */
export const STANDING_LINES: readonly string[] = [
  "When you are being taught, you remember what you read.",
];

/** The identify lesson. */
export const IDENTIFY_LESSON: readonly string[] = [
  "Take the thing.",
  "Check it against each kind you know.",
  "If one is true, say that kind.",
  "If none is true, say: I could not identify it.",
];

/** Basics taught one line at a time. */
export const THINGS_LINES: readonly string[] = ["A list of thing is called things."];
export const LETTER_LINES: readonly string[] = [
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => letter + " is a letter."),
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => letter + " is a letter."),
  "A list of letter is called letters.",
];
export const WORD_LINES: readonly string[] = ["A word is a list of letters."];

/** Phonics: teach one line saying what a phonic is, then a LEARN PHONICS lesson given only valid
 * phonics, each with its sound, which remembers them as lists of the letters Bigger already has. Sounds are written between
 * slashes; nothing about sounds is in code. Where a phonic has more than one common sound, the most common one is taught. */
export const PHONIC_KIND_LINES: readonly string[] = ["A phonic is a list of letters that has a sound."];

export const LEARN_PHONICS_LESSON: readonly string[] = [
  "Take every letter in the input.",
  "Stop at the first space.",
  "Find it in your letters.",
  "Remember them as a phonic with the sound after the space.",
];

const LETTER_SOUNDS: readonly [string, string][] = [
  ["a", "/a/"], ["b", "/b/"], ["c", "/k/"], ["d", "/d/"], ["e", "/e/"], ["f", "/f/"], ["g", "/g/"], ["h", "/h/"], ["i", "/i/"],
  ["j", "/j/"], ["k", "/k/"], ["l", "/l/"], ["m", "/m/"], ["n", "/n/"], ["o", "/o/"], ["p", "/p/"], ["q", "/k/"], ["r", "/r/"],
  ["s", "/s/"], ["t", "/t/"], ["u", "/u/"], ["v", "/v/"], ["w", "/w/"], ["x", "/ks/"], ["y", "/y/"], ["z", "/z/"],
];
const TEAM_SOUNDS: readonly [string, string][] = [
  ["sh", "/sh/"], ["ch", "/ch/"], ["th", "/th/"], ["ph", "/f/"], ["ck", "/k/"], ["ng", "/ng/"], ["qu", "/kw/"],
  ["ai", "/ai/"], ["ay", "/ai/"], ["ee", "/ee/"], ["ea", "/ee/"], ["oa", "/oa/"], ["oo", "/oo/"], ["ou", "/ow/"], ["ow", "/ow/"],
  ["igh", "/ie/"], ["ar", "/ar/"], ["er", "/er/"], ["ir", "/er/"], ["or", "/or/"], ["ur", "/er/"],
  ["bb", "/b/"], ["dd", "/d/"], ["ff", "/f/"], ["gg", "/g/"], ["ll", "/l/"], ["mm", "/m/"], ["nn", "/n/"], ["pp", "/p/"],
  ["rr", "/r/"], ["ss", "/s/"], ["tt", "/t/"], ["zz", "/z/"],
];
/** Other common sounds of taught phonics (not taught this round; reported). */
export const OTHER_SOUNDS: readonly [string, string][] = [
  ["c", "/s/ (city)"], ["g", "/j/ (gem)"], ["s", "/z/ (is)"], ["y", "/ie/ (my), /ee/ (happy)"], ["th", "voiced /th/ (this)"],
  ["ch", "/k/ (school)"], ["ea", "/e/ (head)"], ["oo", "short /oo/ (book)"], ["ou", "/oo/ (soup)"], ["ow", "/oa/ (snow)"],
  ["a", "/ai/ (cake)"], ["e", "/ee/ (me)"], ["i", "/ie/ (kite)"], ["o", "/oa/ (go)"], ["u", "/yoo/ (cute)"],
];
/** Second sounds, as taught lines. A line with "before" or
 * "at the end" says when that sound applies; a second sound with no such line leaves Bigger not sure (it gives both). */
export const SECOND_SOUND_LINES: readonly string[] = [
  'c says "/s/" before e, i and y.',
  'g says "/j/" before e, i and y.',
  's says "/z/".',
  'e says "" at the end.',
];
/** The e at the end makes the vowel before it say its name (one letter between). The last pronunciation step. */
export const VOWEL_NAME_LINES: readonly string[] = [
  'a says "/ai/" before a letter and e at the end.',
  'e says "/ee/" before a letter and e at the end.',
  'i says "/ie/" before a letter and e at the end.',
  'o says "/oa/" before a letter and e at the end.',
  'u says "/yoo/" before a letter and e at the end.',
];

/** Learn words (dictionary step): remember means remember. */
export const LEARN_WORD_LESSON: readonly string[] = [
  "Take every letter in the input.",
  "Stop at the first space.",
  "Find it in your letters.",
  "Combine them.",
  "Remember it.",
];

/** How Bigger says its three answers about a word (the subconscious picks which; the words are here, not in code). */
export const WORD_ANSWER_WORDS = {
  know: "I know {w}.",
  ask: "I don't know {w}. It sounds like a word. Is it one?",
  flag: "{w} does not sound like a word.",
  because: "No word I know has this: {r}.",
  only: "Only {n} words I know have this: {r}.",
  like: "Like {m}, it has this: {r}.",
  notLetters: "{w} is not a list of letters.",
} as const;

/** What the learn lesson is given: letters, a space, the sound. Valid phonics only. */
export const learnInput = ([letters, sound]: readonly [string, string]) => letters + " " + sound;
export const VALID_PHONICS: readonly [string, string][] = [...LETTER_SOUNDS, ...TEAM_SOUNDS];
export const LEARN_PHONICS_INPUTS: readonly string[] = VALID_PHONICS.map(learnInput);

/** Older form, taught as lines (kept for the page; the learn lesson is the way now). */
export const soundLine = ([letters, sound]: readonly [string, string]) =>
  letters.length === 1 ? letters + " says \"" + sound + "\"." : letters.split("").join(" and ") + " together say \"" + sound + "\".";
export const LETTER_SOUND_LINES: readonly string[] = LETTER_SOUNDS.map(soundLine);
export const TEAM_SOUND_LINES: readonly string[] = TEAM_SOUNDS.map(soundLine);

export const IDENTIFY_PHONIC_LESSON: readonly string[] = [
  "Take the thing.",
  "Check it against each phonic you know.",
  "If one is true, say that sound.",
  "If you are not sure, ask: It looks like a phonic. Is it one? It is like",
  "If none is true, say: It is not a phonic.",
];

/** How a feature of a group is said (for the report and the page; the subconscious itself has no words). */
export function sayFeature(feature: import("./types").Feature): string {
  switch (feature.kind) {
    case "length": return feature.value + (feature.value === 1 ? " item long" : " items long");
    case "itemAt": return (feature.place === 0 ? "first" : feature.place === 1 ? "second" : feature.place === 2 ? "third" : "item " + (feature.place + 1)) + " is " + feature.character;
    case "lastItem": return "ends in " + feature.character;
    case "allSame": return "all items the same";
    case "link": return feature.name + " is " + feature.value;
    case "isKind": return "is a " + feature.name;
    case "next": return feature.first + " then " + feature.then;
    case "partNext": return "the phonic " + feature.first + " then the phonic " + feature.then;
    case "part": return (feature.place === "first" ? "starts with " : feature.place === "last" ? "ends with " : "has ") + feature.letters;
  }
}

/** Apply phonics to a word. */
export const PHONICS_IN_WORD_LESSON: readonly string[] = [
  "Take every letter in the input.",
  "Stop at the first space.",
  "Find it in your letters.",
  "Use the small letter for each capital.",
  "Begin at the first letter.",
  "Match the longest phonic from here.",
  "Say it.",
  "Move past it.",
  "Do it again until no letters are left.",
];
