/**
 * The ONLY file in src/plain that holds words. A line is read by matching it, word for word, against one of the shapes
 * below. Every word of a line must be a word of its shape, or fill one of its slots. A word that is neither stops the
 * line, and Bigger asks about it.
 *
 * Slots: {V} a value, {C} a check, {S} a step, {K} a kind, {P} more than one of a kind, {R} a fact's name,
 * {N} a name or one character, {L} a list of names ("s, h, i and p"), {A} a taught word with a taught ending ("longest").
 * The word "a" in a shape also reads "an".
 */

export type Slot = "V" | "C" | "S" | "K" | "P" | "R" | "N" | "L" | "A" | "W";

/** What each shape does, in one line, and the atom it runs. */
export interface Shape { readonly shape: string; readonly atom: string; readonly does: string }

/** Facts: lines taught once (letters, kinds, capitals), never inside a lesson. */
export const FACT = {
  plural: { shape: "{P} means more than one {K}", atom: "plural", does: "the word for more than one" },
  madeOf: { shape: "a {K} is a list of {L}", atom: "madeOf", does: "what a kind is made of: \"A word is a list of letters.\", \"A line is a list of words and marks.\"" },
  namedList: { shape: "{N} is a list of {L}", atom: "list", does: "a list with a name, kept for this run" },
  belongs: { shape: "{W} is a {K}", atom: "belongs", does: "one thing of a kind; its name can be up to three words: \"b is a letter.\", \"Live in is a relationship.\"" },
  remember: { shape: "remember {N}", atom: "remember", does: "keep a named list for good" },
  describer: { shape: "a {K} is something that describes a {K}", atom: "belongs", does: "a kind whose members describe things: \"A property is something that describes a thing.\"" },
  valueOf: { shape: "a {K} is what a {K} is for one {K}", atom: "belongs", does: "what a property is for one thing: \"A value is what a property is for one thing.\"" },
  tells: { shape: "it tells how {N} a {K} is", atom: "describes", does: "the word that says how much of the property a thing has: \"It tells how long a thing is.\"" },
  describes: { shape: "it describes {R}", atom: "describes", does: "the property a word describes: \"It describes length.\"" },
  direction: { shape: "{N} means the {R} is high|low", atom: "best", does: "the word is for a high or a low value of the property: \"Long means the length is high.\"" },
  counted: { shape: "the {R} of a {K} is the number of its {P}", atom: "count", does: "how to find the property's value for anything of that kind: \"The width of a word is the number of its letters.\", \"... of its parts.\"" },
  ending: { shape: "add {N} to a {K} to compare a thing with all the others in a list", atom: "best", does: "a word with this ending picks, from a list, the one furthest in the word's direction" },
  spellChange: { shape: "if the {K} ends with {N} , [ change it to {N} and ] add {N}", atom: "best", does: "a spelling of the ending: \"If the adjective ends with e, add st.\" (widest), \"If the adjective ends with y, change it to i and add est.\" (heaviest)" },
  spellAfter: { shape: "if the {K} ends with a {K} and {N} , change it to {N} and add {N}", atom: "best", does: "a spelling that looks at the letter before: \"If the relationship ends with a consonant and y, change it to i and add es.\" (studies, but plays)" },
  spellDouble: { shape: "if the {K} ends with a {K} and a {K} , add the {K} again", atom: "best", does: "a spelling of the ending: the last letter is written twice before it (big, biggest)" },
  manyBelong: { shape: "{L} are {P}", atom: "belongs", does: "several things of a kind: \"Bergen, Norway and Europe are places.\"" },
  connects: { shape: "a {K} connects one thing to another thing", atom: "relate", does: "what a relationship is: \"A relationship connects one thing to another thing.\"" },
  going: { shape: "add {N} to the first {K} of a {K} to say it is going on", atom: "relate", does: "the form a relationship takes when it is going on: \"Priya is working in Kyoto.\"" },
  form: { shape: "add {N} to the first {K} of a {K} to say it about one thing", atom: "relate", does: "the form a relationship takes after one thing: \"Anna lives in Bergen.\"" },
  formOf: { shape: "{N} is {N} with {N}", atom: "relate", does: "a form that is spelled its own way: \"Has is have with s.\" (\"Went is go in the past.\" is read as a phrase)" },
  stands: { shape: "{N} means any {K}", atom: "closure", does: "a word that stands for any one of a kind: \"Anyone means any person.\"; a line about it is a rule" },
  many: { shape: "add {N} to a {K} to say more than one", atom: "belongs", does: "the ending that says more than one of a kind: \"Add s to a kind to say more than one.\" (spelled by taught lines: \"If the kind ends with x, add es.\")" },
} as const satisfies Record<string, Shape>;
export const FACT_SHAPES: readonly Shape[] = Object.values(FACT);

/** Steps: what a lesson line does. ", then" joins steps on one line. */
export const STEP = {
  ifThen: { shape: "if {C} , {S}", atom: "ifThen", does: "do the steps after the comma only when the check holds" },
  then: { shape: "{S} , then {S}", atom: "then", does: "one step after another" },
  each: { shape: "look at each {K}", atom: "each", does: "the ones are the group of that kind; \"each kind\": every kind that is made of something" },
  keepStarts: { shape: "keep the ones {V} starts with", atom: "keep", does: "keep only the ones the value starts with" },
  keepFits: { shape: "keep the ones {V} fits", atom: "keep", does: "keep only the kinds whose parts the value has" },
  find: { shape: "find the one whose group has {V}", atom: "find", does: "it is the first of the ones whose group has the value" },
  findValue: { shape: "find {V}", atom: "it", does: "it is the value; typed by a person, the value is said" },
  alike: { shape: "guess which of the ones {V} is like", atom: "alike", does: "a guess for each of the ones the value is like" },
  guessKinds: { shape: "if nothing was learned for the ones , guess the ones", atom: "guessKinds", does: "with no group learned yet, guess each of the ones from what it is made of" },
  fits: { shape: "check that each part of {V} is the right kind", atom: "fits", does: "stop and say which part is not the kind the value is made of" },
  join: { shape: "join the parts of {V}", atom: "join", does: "it is the parts put back together, a space between words" },
  startWith: { shape: "start it with the {R} of its first part", atom: "startWith", does: "it is it with its first part changed by a fact" },
  takeOff: { shape: "take it off {V}", atom: "takeOff", does: "the value loses it from its front" },
  again: { shape: "do it again until {C}", atom: "again", does: "go back to the first line of the lesson unless the check holds" },
  putIn: { shape: "put {V} in {V}", atom: "putIn", does: "the group gets the value, if it is new" },
  setProp: { shape: "the {R} of {V} is {V}", atom: "setProp", does: "a fact, kept for good" },
  show: { shape: "show {V}", atom: "show", does: "say the value" },
  stop: { shape: "stop", atom: "giveBack", does: "the lesson ends with nothing" },
  guessFits: { shape: "guess the ones {V} fits , and say why", atom: "checkRules", does: "for each of the ones, test the value against every taught rule of that kind, and the learned ones it is like: a guess, with its reasons" },
  related: { shape: "get the concepts related to {V}", atom: "relatedConcepts", does: "every taught concept that bears on the value's kind, following the parts it is split into, in an order where each one has what it needs" },
  applyEach: { shape: "apply each one to {V}", atom: "applyConcept", does: "run each concept on the value: it fits, it does not fit, or it can't tell, with what it found" },
  askStop: { shape: "ask about it and stop", atom: "raiseDoubt", does: "keep the value as a doubt that names the broken promise, and end the lesson; it is checked again when the line changes" },
  rememberFound: { shape: "remember {V} with what you found", atom: "remember", does: "keep the value with every link the concepts found, each with its line, followed both ways" },
  guessNone: { shape: "if {V} fits none , guess it is not one , and say which rule it breaks", atom: "checkRules", does: "when no guess said it fits, the kind with the most rules is said as a guess that it is not one, naming the broken rule" },
} as const satisfies Record<string, Shape>;
export const STEP_SHAPES: readonly Shape[] = Object.values(STEP);

/** Rules of a kind: what must hold for a thing to be one. Each is a taught line; one general check tests a thing against them. */
export const KIND_RULE = {
  madeOf: { shape: "a {K} is a list of {P}", atom: "checkRules", does: "each part of the thing is one of the parts: \"A word is a list of letters.\"" },
  splitInto: { shape: "a {K} can be split into {P}", atom: "checkRules", does: "the thing can be cut, from the front, into parts of that kind, with nothing left over" },
  atLeast: { shape: "a {K} has at least one {V}", atom: "checkRules", does: "at least one of the parts it splits into has a value of that kind: \"A word has at least one vowel sound.\"" },
  asks: { shape: "\"is a thing a {K}?\" asks you to {L} the thing", atom: "checkRules", does: "the question is the lesson run on the thing, about that kind only" },
  hasProp: { shape: "a {K} has a {R}", atom: "checkRules", does: "the thing has a value for that property: \"A phonic has a sound.\"" },
  canBe: { shape: "the {R} of {X} can be a {V}", atom: "checkRules", does: "a value that can count as that kind: \"The sound of y can be a vowel sound.\"" },
  together: { shape: "in a {K}, {R} next to each other can go together", atom: "checkRules", does: "each two values of a property next to each other in the parts, and the first and the last, came together in a learned thing of the kind: \"In a word, sounds next to each other can go together.\"" },
  members: { shape: "\"...\" are {V}", atom: "checkRules", does: "the values of a kind, quoted: \"\"/a/\" and \"/e/\" are vowel sounds.\"" },
} as const satisfies Record<string, Shape>;
export const KIND_RULE_SHAPES: readonly Shape[] = Object.values(KIND_RULE);
/** How the check says what it found. */
export const KIND_SAY = {
  learnedYes: "Yes, {x} is {a} {k}. I learned it.",
  learnedIs: "{X} is {a} {k}. I learned it.",
  guessYes: "I guess {x} is {a} {k}, because {why}.",
  guessNo: "I guess {x} is not {a} {k}, because {why}.",
  notSure: "I am not sure if {x} is {a} {k}, because {why}.",
  usedSay: "I used {used}.",
  byRules: "the rules of {a} {k}",
  hasIt: "{x} has the {r} {v}",
  hasNot: "{x} has no {r}",
  byLikeness: "the learned ones it is like",
  byContext: "the sentence it came in",
  likeLearned: "it is like {ones}, which I learned",
  held: "holds",
  broken: "is broken",
  unchecked: "could not be checked",
  notPart: "{c} is not {a} {p}",
  partsAre: "{parts} are {ps}",
  noPartAt: "no {p} starts at {rest}",
  splitAs: "it splits into {parts}",
  partHasIt: "{part} has the {r} {v}, {a} {vk}",
  partCanBe: "the {r} of {part} can be {a} {vk}",
  noPartHas: "none of its {ps} ({parts}) has {a} {vk}",
  notTogether: "{a} then {b} never came {where} a {k} I learned ({known})",
  togetherKnown: "{where} I know {after} after {a}",
  togetherNone: "nothing comes after {a} {where} in what I learned",
  togetherAll: "each two {rs} next to each other came together in {k}s I learned",
  atStart: "at the start of", inMiddle: "together in", atEnd: "at the end of",
  notSplit: "it could not be split into {ps}",
  noneLearned: "I have learned no {ps} yet",
  noSplitRule: "no rule says what {a} {k} splits into",
  rule: "{ln} {state}: {why}.",
} as const;

/** How concepts, their needs and promises, what was found and doubts are said (concepts.ts, known.ts). */
export const CONCEPT_SAY = {
  concept: "{n}. {ln}{on} It needs {needs}. It promises {promise}.",
  promiseTogether: "each two {rs} next to each other came together before",
  togetherRel: "together",
  onParts: " (on each {p})",
  needNothing: "nothing",
  needChars: "the letters of the thing",
  needSplit: "the thing split into {p}s",
  needValues: "the {r} of each {p}",
  needMembers: "the {vk}s I learned",
  promiseEach: "each of its letters is {a} {p}",
  promiseJoins: "{p}s that join back into exactly the thing",
  promiseHas: "it has a {r}",
  promiseAtLeast: "at least one of them has {a} {vk}",
  noValues: "I have learned no {vks} yet",
  related: "To learn {a} {k}, I apply {n} concepts:",
  noRelated: "I know no concepts about {a} {k}, so I only keep it in its group.",
  doubt: "{why}, but I learned that {ln}. Is {x} {a} {k}?",
  heldDoubt: "I did not learn {x} yet.",
  foundHead: "{X} is {a} {k} I learned. What I found:",
  foundDoubt: "{X} waits as a doubt: {text}",
  found: "{ln}: {why}.",
  links: "Kept: {links}.",
  link: "{from} has the {rel} {to}",
  notFound: "I have not learned {x}, so I found nothing about it.",
  doubtsHead: "I have {n} doubts:",
  doubtsHeadOne: "I have 1 doubt:",
  noDoubts: "I have no doubts.",
  rechecked: "I checked {n} things again: {c} doubts cleared and {r} new doubts.",
} as const;

/** Checks: what an "if", "check that" or "until" asks. */
export const CHECK = {
  found: { shape: "you found one|nothing", atom: "empty", does: "it is something, or it is nothing" },
  isNew: { shape: "{V} is new", atom: "has", does: "its group does not have it yet" },
  empty: { shape: "{V} is empty", atom: "empty", does: "it has nothing in it" },
  disagrees: { shape: "one of them disagrees", atom: "applyConcept", does: "a concept just applied found that the thing breaks its promise" },
} as const satisfies Record<string, Shape>;
export const CHECK_SHAPES: readonly Shape[] = Object.values(CHECK);

/** Values: what a slot {V} can be. */
export const VALUE = {
  it: { shape: "it", atom: "it", does: "the last value named before it on the line, else what the line before made" },
  itsGroup: { shape: "its group", atom: "getProp", does: "the group of its kind" },
  best: { shape: "the {A} of {V}", atom: "best", does: "a word made from a taught word and a taught ending (longest = long with est): the one, or the ones if they tie, furthest in the word's direction" },
  them: { shape: "them", atom: "keep", does: "the ones the last look at each and keep left" },
  prop: { shape: "the {R} of {V}", atom: "getProp", does: "a taught fact" },
  slot: { shape: "the {K}", atom: "it", does: "what the lesson was given as that kind" },
  name: { shape: "{N}", atom: "name", does: "a name, a kind or one character" },
} as const satisfies Record<string, Shape>;
export const VALUE_SHAPES: readonly Shape[] = Object.values(VALUE);

/** Questions a person can ask. */
export const QUESTION = {
  whatIs: { shape: "what is a? {N}", atom: "about", does: "say back what was taught about a word; for a word with a taught ending, what follows from it" },
  relatedOf: { shape: "what concepts are related to a? {K}", atom: "relatedConcepts", does: "each concept learning a thing of the kind applies, with what it needs and what it promises" },
  foundAbout: { shape: "what did you find about {N}", atom: "remember", does: "what each concept found when the thing was learned, or the doubt it waits on" },
  doubtsAre: { shape: "what are your doubts", atom: "raiseDoubt", does: "every thing that waits as a doubt, with the promise it broke" },
  which: { shape: "which {K} in {V} is the {A}", atom: "best", does: "the same as \"Find the A of V.\": \"Which word in the line apple fig plum is the shortest?\"" },
} as const satisfies Record<string, Shape>;
export const QUESTION_SHAPES: readonly Shape[] = Object.values(QUESTION);

/** The parts of a sentence: the grammar finds them; these lines name them. {W} is a name of up to three words. */
export const PARTS = {
  has: { shape: "a {K} has a {W} and a {W}", atom: "partsOf", does: "a kind of line has two parts, each a property: \"A sentence has a naming part and a telling part.\"" },
  about: { shape: "the {W} tells who or what the {K} is about", atom: "partsOf", does: "this part is the one the line is about: \"The naming part tells who or what the sentence is about.\"" },
  tells: { shape: "the {W} tells what the {W} is or does", atom: "partsOf", does: "this part says what the other part is or does: \"The telling part tells what the naming part is or does.\"" },
  ask: { shape: "what is the {W} of the {K} ...", atom: "partsOf", does: "a part of a line: \"What is the naming part of the line The big dog eats a bone?\"" },
} as const satisfies Record<string, Shape>;
export const PARTS_SHAPES: readonly Shape[] = Object.values(PARTS);

/** What a person wants from a line: to tell something, to ask something, or to have something done. The signs are taught lines. */
export const INTENT = {
  on: { shape: "a {K} can tell something, ask something or want something done", atom: "intent", does: "turns on reading what a person wants from each line" },
  sign: { shape: "\"...\" means the person asks|tells|wants it done", atom: "intent", does: "words at the start that say what the person wants: \"I want to know\" means the person asks." },
  end: { shape: "\"...\" at the end means the person asks|tells|wants it done", atom: "intent", does: "words at the end that say it: \"Right\" at the end means the person asks." },
  lesson: { shape: "a line that starts with a lesson wants it done", atom: "intent", does: "a line that starts with a lesson's name asks for that lesson to run" },
  leaveOut: { shape: "\"...\" can be left out", atom: "intent", does: "words at the start or the end that do not change what is wanted: \"Hey\", \"so\" and \"btw\" can be left out." },
  same: { shape: "\"...\" means \"...\"", atom: "intent", does: "a short way of writing a word: \"Pls\" means \"please\"." },
  questionWords: { shape: "\"...\" are question words", atom: "intent", does: "the words that start a question: \"Who\", \"what\" and \"where\" are question words." },
  helpingWords: { shape: "\"...\" are helping words", atom: "intent", does: "the words that come before the naming part in a question: \"Is\", \"does\" and \"can\" are helping words." },
  shapeAsk: { shape: "a question word or a helping word before the naming part asks", atom: "intent", does: "the shape of a question, with or without a question mark" },
  shapeDo: { shape: "a lesson with no naming part wants it done", atom: "intent", does: "the shape of a request to do something: \"split the word ship\"" },
  shapeTell: { shape: "a naming part and a telling part tell", atom: "intent", does: "the shape of a line that tells something" },
  shapeOne: { shape: "a line with only one part is unsure", atom: "intent", does: "a piece with only a naming part, or only a telling part: Bigger asks what is wanted" },
  wrapper: { shape: "when a line starts with i or you, the request is the part after that, to, if or a question word", atom: "intent", does: "the inner request wins over its polite wrapper: \"can you remember that ...\" tells, \"I was wondering which ...\" asks" },
} as const satisfies Record<string, Shape>;
export const INTENT_SHAPES: readonly Shape[] = Object.values(INTENT);
/** How a few small words are used: which go with one thing or more, which go before a vowel, which stand for a thing named before. */
export const USAGE = {
  goesWith: { shape: "\"...\" goes|go with one|more than one thing", atom: "usage", does: "the be word for how many things the naming part names: \"Is\" goes with one thing. A line that uses the other is said back with the right word, never changed." },
  goesBefore: { shape: "\"...\" goes before a word that starts with a {K}", atom: "usage", does: "\"An\" goes before a word that starts with a vowel. A line with the other is said back with the right word, never changed." },
  points: { shape: "\"...\" points to one thing that is known", atom: "usage", does: "\"the cat\" is the cat named last, or the only cat; with two cats and none named, Bigger asks which and stores nothing" },
  owns: { shape: "\"...\" after a name means the name {N} the thing after it", atom: "usage", does: "\"Anna's cat\" is the cat Anna has; \"Anna's cat is Tom.\" tells that Anna has Tom and Tom is a cat" },
  ownsBy: { shape: "\"...\" before a thing means|mean that the one they stand for {N} it", atom: "usage", does: "\"his puppy\" is the puppy the boy named before has: \"his\" is read as that name with \"'s\"" },
  gaps: { shape: "a question with a question word is a telling line with one thing missing, and the question word says what kind of thing", atom: "usage", does: "\"What do mice eat?\" is \"Mice eat a thing.\"; \"Who chases Dot?\" is \"A person chases Dot.\"; \"Whose is the kite?\" is \"Someone has the kite.\": every telling line that is known answers its own questions" },
  notAsks: { shape: "a question that starts with a helping word and not asks without not", atom: "usage", does: "\"Isn't Oakham a village?\" asks \"Is Oakham a village?\"" },
  shortFor: { shape: "\"...\" means \"{N}\" when no thing comes after it", atom: "usage", does: "a short form read by what follows: \"Tom's grey\" is \"Tom is grey\", while \"Tom's color\" is the color Tom has" },
  standsFor: { shape: "\"...\" stands|stand for one|more than one {K} named before", atom: "usage", does: "a word that stands for the latest thing named before it that fits: \"She\" stands for one person named before. Bigger says how it read it." },
} as const satisfies Record<string, Shape>;
export const USAGE_SHAPES: readonly Shape[] = Object.values(USAGE);
export const USAGE_WORDS = { one: "one", many: "more than one", not: "not", or: "or", and: "and" } as const;
/** The words that point at the part a question is missing, and short answers to a doubt. */
export const ASKING = {
  where: "where", what: "what", who: "who", whether: ["if", "whether"], about: "about", places: ["in", "at", "to", "on"],
  be: ["is", "are", "was"], speaker: "i", listener: "you", that: "that", to: "to", how: "how", many: "many", which: "which", of: "of",
  asks: "asks", tells: "tells", done: "wants it done", not: "not", yes: ["yes", "yeah", "right"], no: ["no", "stop"], doing: ["do", "does", "doing"],
  these: "these", theLine: "the line", answerAsk: ["asking", "ask", "asks", "question"], answerTell: ["telling", "tell", "tells"], answerDo: ["done", "do", "doing", "want"],
} as const;

/** Relationships and rules: the words their sentences are built with (see relate.ts). */
export const REL = { of: "of", if: "if", is: "is", and: "and", then: "then", does: "does", do: "do", can: "can", are: "are", another: "another", other: "other", what: "what", who: "who", which: "which", comma: ",", apart: " ", isA: "is a" } as const; // isA: being one of a kind, as a fact rules can use
export const RELATE = {
  statement: { shape: "{T} {Q} {T}", atom: "relate", does: "a fact joining two things, or one thing and an adjective: \"Anna lives in Bergen.\", \"Bergen is located in Norway.\", \"The museum is open.\"" },
  rule: { shape: "if {F} and {F} , {F}", atom: "closure", does: "a rule: when the facts before the comma hold, the fact after it holds; \"a K\" stands for any one of a kind, \"another K\" for a second one" },
  ask: { shape: "does|can|is {T} {Q} {T}", atom: "solve", does: "yes with the facts it follows from, or \"I don't know\"; never no" },
  whatValue: { shape: "what {R} is {T}", atom: "getProp", does: "a property's value: \"What color is the van?\", \"What color is the thing Anna owns?\"; also read as \"What is the color of the van?\" and \"What are the properties of the van?\" (each property with its value)" },
} as const satisfies Record<string, Shape>;
export const RELATE_SHAPES: readonly Shape[] = Object.values(RELATE);

/** A lesson starts "To ...:" and its inputs are written "a K" ("To split a word:"). */
export const LESSON_SHAPE: Shape = { shape: "to ... :", atom: "to", does: "teach a lesson; its inputs are written \"a K\" or \"some P\"; its lines follow, an empty line ends it" };
/** A person's call may end with a fact about what it hands over: "Learn the phonic wh with the sound /w/." */
export const CALL_FACT: Shape = { shape: "... with the {R} {V}", atom: "setProp", does: "after the lesson ran, the R of what was handed over is V" };

/** Words with one job inside the shapes. */
export const WORD = {
  a: "a", an: "an", some: "some", the: "the", to: "to", with: "with", it: "it", its: "its", nothing: "nothing", yes: "yes", no: "no",
  one: "one", high: "high", low: "low",
  list: "list", thing: "thing", kind: "kind", part: "part", parts: "parts", group: "group", first: "first", rest: "rest",
} as const;

/** Words the phrase reader uses (phrase.ts, grammar.ts). */
export const PHRASE_WORDS = {
  be: ["is", "are", "was", "were"], every: ["every", "each", "all"], also: "too", kinds: "kinds", past: ["in", "past"], another: "another", whose: "whose", any: "any", means: "means", high: ["high", "low"],
  join: ["and", "but", "while"], so: "so", who: ["who", "that"], pointing: ["she", "he", "it", "they"], when: ["if", "when"], then: "then", call: ["we", "call"], of: "of", how: "how", asks: { was: "is", were: "are", did: "does" },
} as const;

/** Words with one job in the phrase grammar (grammar.ts). */
export const GRAMMAR_WORDS = { objects: ["him", "them"], owns: "'s", does: ["does", "do", "did"], your: "your", you: "you", describes: "describes", more: ["more", "than", "one"], kind: ["kind", "kinds"], with: "with" } as const;

/** The marks a shape uses. */
export const MARK = { comma: ",", colon: ":", stop: ".", ask: "?", quote: '"' } as const;

/** Names Bigger starts with, for characters that are not words themselves. */
export const SEEDED_NAMES: Readonly<Record<string, string>> = { space: " " };

/** The fact and kind names the atoms need. Each is also a word a taught line uses, so it counts there. */
export const ATOM_NEEDS = {
  group: "group", // "the group of word": where learn keeps what it learned
  gap: "gap", // "Space is a gap.": parts of a line are cut apart at gaps
  small: "small", // "The small of T is t.": "The" is found as the word "the"
  property: "property", // tied to getProp and setProp: only a property can have a value ("Color is a property.")
  value: "value", // what getProp gives back for one thing ("The color of the bicycle is blue.")
  relationship: "relationship", // tied to relate and solve: only a relationship joins two things ("Live in is a relationship.")
  adjective: "adjective", // tied to best and to facts like "The museum is open."
} as const;

/** What Bigger says: the two parts of every answer. */
export const SAY = {
  dontKnow: "I don't know {w}, so I could not run this line.",
  noLesson: "I don't have the lesson {w}, so I could not run this line.",
  noShape: "I could not read this line: it fits no shape I know.",
  notA: "{x} is not a {k}, so I could not {l} {g}.",
  nothing: "I could not say anything about {x}.",
  listOf: "a list of {i}",
  eachIs: "each of them is a {k}",
  oneIs: "{m} is a {k}",
  eachOf: "each of {m} is a {k}",
  space: "space",
  is: "is",
  kindIs: "{x} is a {k}",
  learned: "now {x} is kept in the group of {k}",
  iSay: "I say {s}",
  so: "so",
  guessLike: "I guess it is a {k}, because it is like {m}",
  guessMade: "I guess it is a {k}, because a {k} is a list of {p}",
  guessMeant: "I guess you meant \"{g}\", because {r}",
  goesOne: "\"{w}\" goes with one thing", goesMany: "\"{w}\" goes with more than one thing", goesBefore: "\"{w}\" goes before a word that starts with a {k}",
  readAs: "I read \"{w}\" as {x}", whichOne: "Which {k} do you mean: {o}?", whoIs: "Who do you mean by \"{w}\"?", noSo: "No, {x}", formOne: "\"{w}\" said about one thing is \"{x}\"", namingWord: "\"{w}\" is the word that names, not \"{x}\"", afterHelping: "after \"{w}\" it is \"{x}\"", manyMeans: "{p} means more than one {k}", formMany: "\"{w}\" is said about one thing, and about more than one it is \"{x}\"", dontKnowWhich: "I don't know which {k} {x} {r}",
  closeTo: "{w} is close to {n}",
  without: "the line reads without {w}",
  fact: "the {r} of {x} is {y}",
  best: "{x} {has} the {h} {p} in the list, so {it} the {w}",
  anyOf: "any {k}",
  has: "has", have: "have", itIs: "it is", theyAre: "they are", highest: "highest", lowest: "lowest",
  madeFrom: "{w} is {a} with {e}",
  bestMeans: "the {w} thing has the {h} {p} in the list",
  oneProp: "{x} has the {k} {r} with the {v} {y}",
  manyProps: "{x} has these {ps}: {l}",
  propValue: "{r} with the {v} {y}",
  noProps: "I don't know any {ps} of {x}",
  yes: "yes, {f}",
  because: "{f}, because {r}",
  dontKnowIf: "I don't know if {f}", butDontKnow: "but I don't know if {f}", dontKnowWho: "I don't know who {f}",
  dontKnowWhat: "I don't know what {f}",
  youAsk: "You want to know {x}.",
  youTell: "You are telling me {x}.",
  youWant: "You want me to {x}.",
  youTellMany: "You are telling me {n} things.",
  areYouAsking: "Are you asking me {x}?",
  wrapperDoubt: "I read: {x} I don't know {w}. Are you asking me, telling me, or do you want something done?",
  leaveDoubt: "I read: {x} I don't know {w}. Can I leave {them} out?",
  it: "it", them: "them",
  notRun: "I did not run a lesson, because I did not read this as a request.",
  signLine: "\"{w}\" means the person {x}.", endSignLine: "\"{w}\" at the end means the person {x}.", leaveLine: "{w} can be left out.",
  notStored: "I read this as a question or a request, so I did not store it",
  whatWanted: "Do you want to know something about {x}, or are you telling me something?",
  howMany: "I know {n} {p}: {l}", knowNone: "I don't know any {p}", dontKnowHowMany: "I don't know how many {p} {x}",
  learnedLine: "Learned: {x}.",
  wordDoubt: "Is {a} {w} a thing, or something you do?",
  nameDoubt: "What is {w}?",
  kindDoubt: "What kind of thing is {a} {w}?",
  noMoreDoubt: "I will not ask about it again",
  planWant: "What you want: {x}",
  planNeed: "What I need: {x}",
  planHave: "What I have: {x}",
  planMissing: "What I am missing: {x}",
  planNothing: "nothing yet",
  ifIs: "if {x}",
  partIs: "the {p} of the {k} {l} is {x}",
  partsAre: "the {p}s of the {k} {l} are {x}",
  partUnsaid: "{x}, which is not said",
  partGuess: "I guess the {p} of the {k} {l} is {x}, because I don't know {w}",
  noParts: "I could not find the {p} of the {k} {l}",
  guessCapital: "I guess {x} is written with a capital, because I only saw it at the start of a line",
  alsoKnow: "I know that {f}",
  thingIs: "the thing {f} is {x}, and its {r} is {y}",
  noValue: "I don't know the {r} of {x}",
  twoWays: "I can read this line two ways: {a}. Which do you mean",
  doesNotFit: "I could not read this line, because I know that {x}.",
  clash: "You told me {x}. Now you say {y}. Which is right? I kept what you told me first.",
  and: "and", or: "or", comma: ", ", apart: " ", stop: ".", colon: ": ",
  quoteOpen: "\u201c", quoteClose: "\u201d",
} as const;
