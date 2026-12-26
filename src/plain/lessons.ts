/** The taught lessons, in plain steps. Each line is one shape from words.ts; every word counts. */
export const LESSONS: Readonly<Record<string, readonly string[]>> = {
  split: [
    "To split a word:",
    "Look at each phonic.",
    "Keep the ones the word starts with.",
    "If you found nothing, stop.",
    "Find the longest of them.",
    "Show it.",
    "Take it off the word.",
    "Do it again until the word is empty.",
  ],
  learn: [
    "To learn a thing:",
    "Check that each part of the thing is the right kind.",
    "Get the concepts related to the thing.",
    "Apply each one to the thing.",
    "If one of them disagrees, ask about it and stop.",
    "If the thing is new, put it in its group.",
    "Remember the thing with what you found.",
  ],
  identify: [
    "To identify a thing:",
    "Look at each kind.",
    "Keep the ones the thing fits.",
    "Find the one whose group has the thing.",
    "If you found one, show it, then stop.",
    "Guess the ones the thing fits, and say why.",
    "If the thing fits none, guess it is not one, and say which rule it breaks.",
  ],
  list: [
    "To list some things:",
    "Show the things.",
  ],
  say: [
    "To say a thing:",
    "Check that each part of the thing is the right kind.",
    "Join the parts of the thing.",
    "Start it with the capital of its first part.",
    "Show it.",
  ],
};

/** The rules of a word: what must hold for a list of letters to be one. A thing is checked against each; nothing about words is in code. */
export const WORD_RULES: readonly string[] = [
  "A phonic has a sound.",
  "A word can be split into phonics.",
  "A word has at least one vowel sound.",
  "\"/a/\", \"/e/\", \"/i/\", \"/o/\", \"/u/\", \"/ai/\", \"/ee/\", \"/oa/\", \"/oo/\", \"/ow/\", \"/ie/\", \"/ar/\", \"/er/\" and \"/or/\" are vowel sounds.",
  "The sound of y can be a vowel sound.",
  "\"Is a thing a word?\" asks you to identify the thing.",
  "\"Is a thing a phonic?\" asks you to identify the thing.",
];

/** Taught facts: the 95 characters stay things; these lines say what some of them are and what kinds are made of. */
/** What a property and a value are. The two words are tied to the atoms getProp and setProp; these lines say what they mean. */
export const PROPERTIES: readonly string[] = [
  "A property is something that describes a thing.",
  "A value is what a property is for one thing.",
  "Properties means more than one property.",
  "Capital is a property.",
  "Small is a property.",
  "Sound is a property.",
];

/** What longest and shortest mean, from length, two adjectives and one ending. No lesson and no code names them. */
export const COMPARING: readonly string[] = [
  "Length is a property.",
  "It tells how long a thing is.",
  "The length of a list is the number of its parts.",
  "An adjective is a word.",
  "Long is an adjective.",
  "It describes length.",
  "Long means the length is high.",
  "Short is an adjective.",
  "It describes length.",
  "Short means the length is low.",
  "Add est to an adjective to compare a thing with all the others in a list.",
  "If the adjective ends with e, add st.",
  "If the adjective ends with y, change it to i and add est.",
  "A vowel is a letter.",
  "A consonant is a letter.",
  "Vowels means more than one vowel.",
  "Consonants means more than one consonant.",
  "A, e, i, o and u are vowels.",
  "B, c, d, f, g, h, j, k, l, m, n, p, q, r, s, t, v, w, x, y and z are consonants.",
  "If the adjective ends with a vowel and a consonant, add the consonant again.",
];

/** What a relationship is, and the form it takes after one thing. The word relationship is tied to the atoms that join and reason. */
export const RELATIONSHIPS: readonly string[] = [
  "A relationship connects one thing to another thing.",
  "Add s to the first word of a relationship to say it about one thing.",
  "Add ing to the first word of a relationship to say it is going on.",
  "If the relationship ends with s, add es.",
  "If the relationship ends with x, add es.",
  "If the relationship ends with z, add es.",
  "If the relationship ends with ch, add es.",
  "If the relationship ends with sh, add es.",
  "If the relationship ends with a consonant and y, change it to i and add es.",
  "Have is a relationship.",
  "Has is have with s.",
  "Own is a relationship.",
  "If a thing owns another thing, the thing has the other thing.",
];

/** More than one: the ending, and how it is spelled. */
export const MANY: readonly string[] = [
  "Add s to a kind to say more than one.",
  "If the kind ends with x, add es.",
  "If the kind ends with o, add es.",
  "If the kind ends with sh, add es.",
  "If the kind ends with ch, add es.",
  "If the kind ends with a consonant and y, change it to i and add es.",
];

/** A sentence's two parts. The grammar splits each sentence it reads; these lines name the parts and say their jobs. */
export const SENTENCE_PARTS: readonly string[] = [
  "A sentence is a line.",
  "A sentence has a naming part and a telling part.",
  "The naming part tells who or what the sentence is about.",
  "The telling part tells what the naming part is or does.",
];

/** What a person wants from a line. The signs are words a person says; each is taught here, none is in code. */
export const INTENTS: readonly string[] = [
  "A person can tell something, ask something or want something done.",
  "\"?\" at the end means the person asks.",
  "\"Right\" at the end means the person asks.",
  "\"I want to know\" means the person asks.",
  "\"Can you tell me\" means the person asks.",
  "\"Tell me\" means the person asks.",
  "\"Show me\" means the person asks.",
  "\"Remember that\" means the person tells.",
  "\"Please\" means the person wants it done.",
  "\"Can you\" means the person wants it done.",
  "A line that starts with a lesson wants it done.",
  "\"Hey\", \"so\", \"no\", \"well\", \"btw\" and \"for me\" can be left out.",
  "\"Pls\" means \"please\".",
  "\"I'd\" means \"I would\".",
  "\"Who\", \"what\", \"where\", \"which\", \"whose\", \"how\", \"when\" and \"why\" are question words.",
  "\"Is\", \"are\", \"does\", \"do\", \"did\", \"can\", \"could\" and \"was\" are helping words.",
  "A question word or a helping word before the naming part asks.",
  "A lesson with no naming part wants it done.",
  "A naming part and a telling part tell.",
  "A line with only one part is unsure.",
  "When a line starts with I or you, the request is the part after that, to, if or a question word.",
];

/** Grammar units 1 to 3: how a few small words are used. Each is a line; nothing in code names these words. */
export const USAGE_LINES: readonly string[] = [
  "\"Is\" and \"was\" go with one thing.",
  "\"Are\" and \"were\" go with more than one thing.",
  "\"An\" goes before a word that starts with a vowel.",
  "\"A\" goes before a word that starts with a consonant.",
  "\"The\" points to one thing that is known.",
  "\"He\", \"him\" and \"his\" stand for one boy or man named before.",
  "\"She\" and \"her\" stand for one girl or woman named before.",
  "\"It\" and \"its\" stand for one thing named before.",
  "\"They\", \"them\" and \"their\" stand for more than one thing named before.",
  "\"His\", \"her\", \"its\" and \"their\" before a thing mean that the one they stand for has it.",
  "\"'s\" after a name means the name has the thing after it.",
  "\"Isn't\" means \"is not\".",
  "\"Doesn't\" means \"does not\".",
  "\"Don't\" means \"do not\".",
  "\"Aren't\" means \"are not\".",
  "\"Wasn't\" means \"was not\".",
  "\"Weren't\" means \"were not\".",
  "\"It's\" means \"it is\".",
  "\"Who's\" means \"who is\".",
  "\"What's\" means \"what is\".",
  "\"Where's\" means \"where is\".",
  "\"That's\" means \"that is\".",
  "\"He's\" means \"he is\".",
  "\"She's\" means \"she is\".",
  "\"'s\" means \"is\" when no thing comes after it.",
  "A question that starts with a helping word and not asks without not.",
  "A question with a question word is a telling line with one thing missing, and the question word says what kind of thing.",
];

export const BASICS: readonly string[] = [
  ...PROPERTIES,
  "A letter is a thing.",
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => letter + " is a letter."),
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => letter + " is a letter."),
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => "The capital of " + letter + " is " + letter.toUpperCase() + "."),
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => "The small of " + letter.toUpperCase() + " is " + letter + "."),
  "A mark is a thing.",
  ...[".", "!", "?", ","].map((mark) => mark + " is a mark."),
  "A gap is a thing.",
  "Space is a gap.",
  "Things means more than one thing.",
  "Letters means more than one letter.",
  "Marks means more than one mark.",
  "Words means more than one word.",
  "Phonics means more than one phonic.",
  "A word is a list of letters.",
  "A phonic is a list of letters.",
  ...WORD_RULES,
  "A line is a list of words and marks.",
  ...COMPARING,
  ...RELATIONSHIPS,
  ...MANY,
  ...SENTENCE_PARTS,
  ...INTENTS,
  ...USAGE_LINES,
];

export function lessonLines(names: readonly string[] = Object.keys(LESSONS)): string[] {
  return names.flatMap((name) => [...(LESSONS[name] ?? []), ""]);
}

/** What each lesson is for, an example on ship (run to make the page), and the old lessons it replaces. */
export const LESSON_NOTES: Readonly<Record<string, { readonly means: string; readonly example: string; readonly replaces: readonly string[] }>> = {
  split: { means: "Cut a word into phonics from the front: of the phonics it starts with, take the longest each time.", example: "Split the word ship.", replaces: ["split", "match", "after", "past"] },
  learn: { means: "Keep a thing in the group of its kind, after checking each part. A fact can come with it: \"with the sound /w/\".", example: "Learn the phonic wh with the sound /w/.", replaces: ["learn", "misfit", "missing", "stray", "every", "has", "add", "same", "pieces", "cut", "take", "drop", "keep", "keepmark", "lower"] },
  identify: { means: "Say which group a thing is in; else guess from what it is like; with nothing learned, guess from what it is made of.", example: "Identify ship.", replaces: ["identify", "known", "recognize", "misfit", "every", "has", "same"] },
  list: { means: "Say each of some things, one after another.", example: "List the cities.", replaces: ["list"] },
  say: { means: "Say a thing back whole, with a capital at the start; or say which part is wrong.", example: "Say the line The cat sat.", replaces: ["say", "speak", "skip", "upto", "grow", "shrink", "capitalize", "lower", "join", "tell", "glue", "misfit"] },
};

/** What a page or test teaches before the examples: some words and phonics. */
export const EXAMPLE_WORDS: readonly string[] = ["slip", "clip", "flip", "drip", "grip", "trip", "skip", "whip", "chip", "ball", "call", "tall", "wall", "fall", "hall", "cat", "hat", "bat", "mat", "sat", "dog", "log", "fog", "top", "stop", "shop", "drop", "blob", "blab", "bliss", "the", "ran", "ship"];

/** Starter words (Dolch first words), taught as plain lines from one data file: data/starter-words.json. */
import starter from "../../data/starter-words.json";
export const STARTER_WORDS: readonly { readonly words: readonly string[]; readonly lines: readonly string[] }[] = starter.taught;
export const starterLines = (): string[] => STARTER_WORDS.flatMap((g) => g.lines);
