/** The base lesson, and the few lines it needs first: what "is", "has" and "can" do, and the plurals it uses. */
export const WORD_LINES: readonly string[] = [
  "Is opens a kind.",
  "Has opens a property.",
  "Can opens an action.",
  "Are is used like is.",
  "Have is used like has.",
  "Do is used like can.",
  "A means one.",
  "Properties means more than one property.",
  "Actions means more than one action.",
];

export const BASE_LESSON: readonly string[] = [
  "You are a thing.",
  "A thing has properties.",
  "A thing can do actions.",
  "A property has a value.",
  "Is, for a property, means equals.",
  "A thing can have a name.",
  "Your name is Bigger.",
];

/** Letters, phonics and words on the new model: the same lines the old engine is taught, plus the three word lines the
 * new reader needs ("The means one.", "With is used like has.", "You can learn."). The word rules are shared, not copied. */
import { WORD_RULES } from "../plain/lessons";
/** The apostrophe: so "don't" can be a word. The first three lines are what the fourth needs. */
export const APOSTROPHE_LINES: readonly string[] = ["An means one.", "An apostrophe is a thing.", "' is an apostrophe.", "An apostrophe can be in a word."];
export const WORD_LESSON_LINES: readonly string[] = [
  "The means one.",
  "With is used like has.",
  "You can learn.",
  "A letter is a thing.",
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => letter + " is a letter."),
  "Letters means more than one letter.",
  "Phonics means more than one phonic.",
  "Words means more than one word.",
  "A word is a list of letters.",
  "A phonic is a list of letters.",
  ...WORD_RULES,
  ...APOSTROPHE_LINES,
];

/** Verbs on the new model: the old engine's verb rules, unchanged, and the lines they lean on, taken from the old
 * lessons as they are: the helping and question words, the words a request leaves out, and "he"/"she"/"it"/"they". No verb is listed. */
import { INTENTS, USAGE_LINES } from "../plain/lessons";
const SIGN_LINES = INTENTS.filter((l) => /are (helping|question) words\.$|can be left out\.$|^"Please" means/.test(l));
const STAND_LINES = USAGE_LINES.filter((l) => / stand for /.test(l));
export const VERB_RULES: readonly string[] = [
  "A verb is a list of letters.",
  "Verbs means more than one verb.",
  "A verb says what the naming part does or is.",
  "Every full sentence has a verb.",
  "The verb comes after the naming part.",
  "If nobody is named and you want something done, the verb comes first.",
  "In a question, the verb comes after the naming part.",
  "A word after \"to\" can be a verb.",
  "A verb can end in \"s\", \"ed\" or \"ing\".",
  "A word right after \"a\", \"an\", \"the\" or \"my\" is not a verb.",
];
/** The four rules to teach. General: no verb is named. */
export const VERB_RULES_2: readonly string[] = [
  "\"Will\", \"has\" and \"have\" are helping words.",
  "A helping word is a verb too.",
  "\"Me\" and \"us\" are naming words.",
  "A word right after \"your\" is not a verb.",
  "A word after \"and\" and before a naming part can be a verb.",
  "A verb ending counts only when a word is left before it.",
];
export const VERB_LESSON_LINES: readonly string[] = ["You can find.", ...SIGN_LINES, ...STAND_LINES, ...VERB_RULES, ...VERB_RULES_2];

/** How to question (working copy only, not in the frozen part). Order as asked: who, what, where and yes/no first, then when and how, then why. */
export const ASKING_LINES = [
  "To ask for a person, use who.",
  "To ask for a thing, use what.",
  "To ask for a place, use where.",
  "To ask if something is true, put is first and end with ?.",
  "To ask for a time, use when.",
  "To ask for a way, use how.",
  "To ask for a reason, use why.",
] as const;

/** The basics lesson, part one Working copy only, loaded on top of the frozen part. One line is added and marked:
 * the plural line, because "Objects have properties." can't be read without it (the base lesson teaches plurals the same way). */
export const THINGS_PART_ONE = [
  "You can describe.", // the ability, tied to describe
  "A thing is anything you can talk about.", // for "What is a thing?"
  "An object is a thing.",
  "Objects means more than one object.", // added: the plural "objects" is not known otherwise
  "Every object is in space.",
  "A place is a part of space.",
  "An object has a place.",
  "Objects have properties.",
  "Color, size and shape are properties.",
] as const;

/** The question and answer seed. Working copy only. */
export const QA_SEED = [
  "You can answer.", // the ability, tied to answerQuestion
  // 1 what a question is
  "A question asks for something that is missing.",
  "An answer gives what is missing.",
  'A question ends with "?".',
  // 2 the two parts: the question part, then the thing part
  "What asks about a thing.",
  "Is means one thing.",
  "Are means more than one thing.",
  "You goes with are.",
  "A means any one of a kind.",
  "The means one you already know about.",
  "Is at the start asks if something is true.", // needed for the yes/no questions
  // 5 answering
  "Yes means it is true.",
  "No means it is not true.",
  'When an answer is missing, say "I don\'t know".',
  "When a word is new, ask what it means.",
  '"What does a word mean?" asks for its meaning.', // needed by the line above: how to ask what a word means
] as const;

/** The question lesson, part 3: positions as a concept. */
export const QA_POSITIONS = [
  "A list is things one after another.", // R3: what a list is, so "A cup, a jug, a plate." is kept in order
  "First means nothing comes before it.",
  "Last means nothing comes after it.",
  "In a question, what comes first.",
  "Is and are come after what.",
] as const;

/** The question lesson, part 4: a question inside a sentence. "Always means every
 * time." is added: "What is first is always better." can't be read without it. */
export const QA_NESTED = [
  "When a question's answer is used in the same sentence, the question is resolved.",
  "A resolved question is replaced by its answer.",
  "The rest says what kind of sentence it is.",
  "Always means every time.",
] as const;

/** Home things: five objects to try on the page. Not in the frozen part. */
export const HOME_THINGS = [
  "A cup is an object.", "A plate is an object.", "A table is an object.", "A towel is an object.", "A jug is an object.",
  "Cups means more than one cup.", "Plates means more than one plate.", "Tables means more than one table.", "Towels means more than one towel.", "Jugs means more than one jug.",
] as const;
/** Bigger's other abilities as lines, each tied to its function (abilities.ts). */
export const ABILITY_LINES = ["You can ask.", "You can identify."] as const;
/** Everything the chat page loads on top of the frozen part, in order (working copy). */
export const PAGE_LESSONS = [...QA_SEED, ...QA_POSITIONS, ...QA_NESTED, ...THINGS_PART_ONE, ...ABILITY_LINES, ...HOME_THINGS] as const;

/** Means: a small concept lesson. The line teaches how a meaning is told, so "Big means large." is kept and "What does big
 * mean?" says it back; it works for any word, and the meaning may be an action ("to live"), a describing word ("large") or a
 * thing ("a young dog"). It links to New words, which the question lesson already teaches ("When a word is new, ask what it
 * means." and how to ask it), and to Answer types. A candidate for the page, not on it yet (it goes live only with the owner's yes). */
export const MEANS_CONCEPT = { name: "Means", lines: ['"A word means a thing." gives its meaning.'], links: ["New words", "Answer types"] } as const;
/** All: a small concept lesson (working copy only, not on the page yet). Read by the Means reader, it links all to the
 * code's go-through-each step: a line about all of a kind is kept on the kind, so each one has it, also one told later. */
export const ALL_CONCEPT = { name: "All", lines: ["All means each one, with none left out."], links: ["Means", "Kinds", "Every"], needs: ["Means"] } as const;
/** Every: a small concept lesson (working copy only). Every reaches the All step only through this line; without it,
 * "Every name is a noun." asks "What does every mean?". */
export const EVERY_CONCEPT = { name: "Every", lines: ["Every means all."], links: ["All", "Means"], needs: ["Means", "All"] } as const;
/** Is called: a small concept lesson (working copy only). "Every name is called a noun." is then a kind line (every name is a
 * noun) that also keeps the name, so "What is a name called?" says "A name is called a noun.". */
export const CALLED_CONCEPT = { name: "Is called", lines: ["Is called gives the name of a thing."], links: ["Kinds", "Every"], needs: [] } as const;
/** Not: a small concept lesson (working copy only). So "Zog is not a noun." can be read, and found to disagree. */
export const NOT_CONCEPT = { name: "Not", lines: ["Not means it is not true."], links: ["Answer types"], needs: ["Means"] } as const;
/** Nouns: a small concept lesson (working copy only, not on the page yet). Every name is called a noun, and a name is a name
 * of a thing. Everything is a word: told "Street is a name.", the word street is linked to name, and Bigger asks what it is a
 * name of when it doesn't know what a street is yet. Links to Every, Is called, Not, and Things. */
export const NOUNS_CONCEPT = { name: "Nouns", lines: ["A noun is a word.", "Every name is called a noun.", "A name is a name of a thing."], links: ["Every", "Is called", "Not", "Things"], needs: ["Every", "Is called"] } as const;
/** Line one ("Every name is called a noun."): its lessons in the order they are taught. Means comes first, since All and
 * Every are read by it; each lesson comes after the ones it needs. A lesson left out gives the question it gives
 * ("What does all mean?"), and nothing is made up. A candidate for the page, not on it yet. */
export const LINE_ONE_LESSON = [MEANS_CONCEPT, ALL_CONCEPT, EVERY_CONCEPT, CALLED_CONCEPT, NOT_CONCEPT, NOUNS_CONCEPT] as const;
