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
/** A small concept lesson: the concept named first, 2 to 5 lines all about it, and links to other concepts instead of
 * repeating them. `later` holds lines kept for when the engine can read them. */
export interface ConceptLesson { readonly name: string; readonly lines: readonly string[]; readonly links: readonly string[]; readonly later?: readonly string[] }
/** Basics 1: Person, Animal, Noun, Adjective. Not on the page yet. Place and Thing are already taught (THINGS_PART_ONE),
 * so they are linked, not repeated. The word and the thing are kept apart: the word "tiger" is a noun; a tiger is an
 * animal. Person and Animal wait on the reader for "a living thing" (a word between "a" and the kind); the Noun line
 * with "names" and "or", and the Adjective line with "describes", wait too. */
export const BASICS_1: readonly ConceptLesson[] = [
  { name: "Living thing", lines: ["A living thing is a thing.", "A living thing can live.", "A living thing can grow.", "A living thing can act.", "A living thing can reproduce."], links: ["Thing", "Reproduce"], later: ["A living thing needs food."] },
  { name: "Reproduce", lines: ["Reproduce is an action."], links: ["Living thing"], later: ["To reproduce is to make new living things of the same kind."] },
  { name: "Person", lines: ["A person is a living thing.", "A person can have a name."], links: ["Living thing", "Noun"] },
  { name: "Animal", lines: ["An animal is a living thing.", "An animal can eat."], links: ["Living thing", "Noun"] },
  { name: "Noun", lines: ["A noun is a word."], links: ["Person", "Place", "Animal", "Thing"], later: ["A noun names a person, a place, an animal or a thing."] },
  { name: "Adjective", lines: ["An adjective is a word."], links: ["Noun", "Thing"], later: ["An adjective describes a thing."] },
];
/** Who, a little word (BIGA-123). "Who" can be two kinds of word, so each line says which: in a question it asks about a
 * person, like "What asks about a thing."; after "someone" it is the one that does the action ("someone who raps" is the
 * one that raps). The middle line links "who" to the engine's find atom, the way "Is, for a property, means equals." links
 * "is" to equals. Person is its own lesson, so it is linked; "Someone is a person." waits until Person is on the page. */
export const WHO: ConceptLesson = { name: "Who", lines: ["Who asks about a person.", "Who, for an action, means find.", "Who comes after someone."], links: ["Person"], later: ["Someone is a person."] };
/** Action ending (BIGA-313): after one thing, an action is said with an ending ("GZA raps."), so "raps" is read as the
 * taught action rap. Only a taught action with the taught ending is read; anything else is asked about. */
export const ACTION_ENDING: ConceptLesson = { name: "Action ending", lines: ['An action after one thing ends with "s".'], links: ["Who"] };
/** Bigger's other abilities as lines, each tied to its function (abilities.ts). */
export const ABILITY_LINES = ["You can ask.", "You can identify."] as const;
/** Everything the chat page loads on top of the frozen part, in order (working copy). */
export const PAGE_LESSONS = [...QA_SEED, ...QA_POSITIONS, ...QA_NESTED, ...THINGS_PART_ONE, ...ABILITY_LINES, ...HOME_THINGS, ...ACTION_ENDING.lines, ...WHO.lines] as const;
