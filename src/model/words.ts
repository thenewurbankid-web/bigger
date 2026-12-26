/**
 * The starting set of the new model: the few words its code needs before the first lesson, and how it talks.
 * Everything else is taught (src/model/lessons.ts). Keep this short: it is reported.
 */

/** The places an opening word can open, and where a filler goes. Set up by code, since "opens" itself can't be taught by a line that needs it. */
export const PLACES = { kind: "kind", property: "property", action: "action" } as const;
export type Place = keyof typeof PLACES;
/** Where each place puts what fills it: a kind is what a thing extends; a property and an action are kept on it. */
export const SLOT_OF: Readonly<Record<Place, "extends" | "properties" | "functions">> = { kind: "extends", property: "properties", action: "functions" };

/** The property the root kind's constructor takes first: how a thing is named in what Bigger says. Not known as a property until taught. */
export const NAME = "name";

/** The root kind every other kind extends. */
export const ROOT = "thing";

/** The words that teach the words: "{W} opens a {P}.", "{W} is used like {W}.", "{W} means one.", "{P} means more than one {S}." */
export const SHAPES = {
  opens: ["opens"],
  usedLike: ["is", "used", "like"],
  means: ["means"],
  one: "one",
  more: ["more", "than", "one"],
  listOf: ["is", "a", "list", "of"],
  canBeIn: ["can", "be", "in"],
  forPlace: "for",
} as const;

/** A kind named before its meaning is taught ("A tiger is an animal." with no line about animal yet): kept as a kind, with a
 * link saying its meaning is not known yet. A later line about it fills the same kind. */
export const MEANING = { rel: "meaning", notKnown: "not known yet" } as const;

/** The kind a told value is ("Bigger"): set up in code, so a value has a class before any lesson. Taught lines say what it is made of. */
export const WORD_KIND = "word";

/** Who is speaking: the person's "you" is Bigger; Bigger says "I". */
export const PEOPLE = { you: "you", your: "your", i: "I", my: "my", me: "me", owns: "'s" } as const;

/** Questions the model answers. */
export const ASK = { what: "what", is: "is", are: "are", can: "can", do: "do", has: "has", yes: ["yes", "yeah", "right", "yep"], no: ["no", "nope"], rest: ["that's", "that", "is", "it", "right", "correct", "not", "yes", "no"] } as const; // rest: what may follow in a whole reply ("Yes, that's right.")

/** How the model talks. The same template makes the question and the stored sentence, so they can't differ. */
export const SAY = {
  learned: "Learned: {s}",
  stored: "{s}",
  isProp: "{P} is {T} property",
  isNotProp: "{P} is not {T} property",
  isValue: "{V} is the value of {T} {p}",
  isNotValue: "{V} is not the value of {T} {p}",
  confirm: "{s}. Is that right?",
  doubt: "I'm not sure {what}. I know: {known}. {q}",
  notSureProp: "{p} is my property",
  notSureValue: "{v} is the value of my {p}",
  knowTold: "you told me \"{s}\"",
  knowRule: "{r}",
  iAm: "I am {a} {k}.",
  myName: "My {p} is {v}.",
  dontKnowMy: "I don't know my {p}.",
  canDo: "I can {l}.",
  cantDo: "I have not learned any actions yet.",
  hasIt: "{l} {have} {a} {p}.",
  nothingHas: "I don't know anything that has {a} {p}.",
  itIs: "{x} is me: I am {a} {k}.",
  dontKnow: "I don't know {w}, so I could not read this line.",
  openPlace: "{s} what?",
  noButNot: "No, because you told me \"{s}\".",
  yesBecause: "Yes, because you told me \"{s}\".",
  unsure: "I will stay unsure about it, and not ask again unless you teach me something new about it.",
  clash: "You told me \"{a}\". Now you say \"{b}\". Which is right? I kept what you told me first.",
  and: "and", am: "am",
  notKnown: "I don't know",
  which: "I can read this two ways: {l}. Which do you mean?",
  way: "\"{a}\" ({o})",
  or: "or",
  nowKnow: "Now I can answer \"{q}\": {a}",
  willWait: "I will answer it when I learn it.",
  nowParts: "{x} was a {k} before this line; now it is a list of {ps}: {l}.",
  frozenClash: "You told me \"{s}\". I learned \"{f}\", and that part is frozen. Did you mean something else?",
  fromList: "{x} came from the word list. You have not said it is {a} {k}.",
  notPart: "{c} is not a {p}, so I could not make {x} a list of them.",
  notPartOf: "{c} is not {a} {p}, so I could not learn {x}.",
  isLearned: "Yes, {x} is {a} {k}. I learned it.",
  learnedAgain: "Learned again: {x}.",
  doubtCleared: "My doubt about {x} is cleared: {x} is {a} {k} now.",
} as const;

/** How bigger.run sees a line: its end mark. A line with none is read every way it can be. */
export const MARKS = { told: ".", asked: "?", none: "" } as const;

/** Where a kind of word sits in a sentence: the verb rules' shapes ("{K}" is the kind, "..." a quoted list). Same as the old engine's. */
export const PLACE_RULE = {
  definesPart: { shape: "a {K} says what the naming part does or is", quoted: false },
  inEvery: { shape: "every full sentence has a {K}", quoted: false },
  afterNaming: { shape: "the {K} comes after the naming part", quoted: false },
  first: { shape: "if nobody is named and you want something done, the {K} comes first", quoted: false },
  inQuestion: { shape: "in a question, the {K} comes after the naming part", quoted: false },
  afterWords: { shape: "a word after \"...\" can be a {K}", quoted: true },
  endings: { shape: "a {K} can end in \"...\"", quoted: true },
  notAfter: { shape: "a word right after \"...\" is not a {K}", quoted: true },
  helpingToo: { shape: "a helping word is a {K} too", quoted: false },
  andWords: { shape: "a word after \"...\" and before a naming part can be a {K}", quoted: true },
  endingNeedsWord: { shape: "a {K} ending counts only when a word is left before it", quoted: false },
} as const;
/** "\"Me\" and \"us\" are naming words.": words that are a naming part on their own. */
export const NAMING_WORDS = { shape: "are naming words" } as const;
/** "Find the verbs in: The dog barks." / "Which word is the verb in ...". */
export const FIND_ASK = { findIn: "find the {K} in", whichIn: "which word is the {K} in" } as const;
export const FIND_SAY = {
  sure: "{X} is {a} {k}. I learned it.",
  sureStem: "{X} is {a} {k}. I learned \"{s}\".",
  guess: "I guess {x} is {a} {k}, because {why}.",
  tie: "I am not sure which is the {k}: {xs}. {why}.",
  none: "Every full sentence has {a} {k}, but I could not tell which word it is in \"{line}\".",
  notOne: "{x} is not {a} {k}, because it comes right after \"{w}\"",
  afterNaming: "it comes after the naming part \"{n}\"",
  first: "it comes first and nobody is named",
  inQuestion: "it comes after the naming part \"{n}\" in a question",
  afterWord: "it comes after \"{w}\"",
  ending: "it ends in \"{e}\"",
  helpingIs: "\"{x}\" says what the naming part is",
  helping: "\"{x}\" is a helping word",
  afterAnd: "it comes after \"{w}\" and before a naming part",
} as const;

/** What Bigger says about a reading from its reader (src/model/reader/): two parts, "I don't know / I could not ..." then what it knows. */
export const READER_SAY = {
  unknownWord: "I don't know the word {w}, so I could not read this line. Is {w} a word?",
  unknownWords: "I don't know the words {ws}, so I could not read this line. Are they words?",
  unplaced: "I could not place {ws} in \"{s}\", so I did not keep it.",
  noKind: "I could not tell if \"{s}\" tells something, asks something or wants something done.",
  noFit: "I could not read \"{s}\": I found no {part}.",
  openMeaning: "I don't know what {w} means yet.",
  kept: "I kept: {s}",
  dontKnowAnswer: "I don't know {q}",
  yes: "Yes. You told me: {s}",
  told: "You told me: {s}",
  cannotDo: "I don't know how to {v} yet, so I could not do it.",
  asksFor: "You want me to {v}{w}.",
  wordsLearned: "Learned the word {w}. Reading the line again:",
  naming: "who", doing: "action", thing: "what", place: "where",
  cannotRead: "I could not read \"{s}\". Can you say it another way?",
  whichReading: "I can read \"{s}\" in more than one way: {ways}. Which did you mean?",
  aWay: "{kind}{who}{action}{what}{where}",
  wayKind: { tell: "it tells", ask: "it asks", request: "it wants something done" },
  wayWho: ", about {x}", wayAction: ", doing {x}", wayWhat: ", to {x}", wayWhere: ", {x}",
  or: " or ",
} as const;

/** Shapes: a line in an order Bigger can't read, read as
 * another order it can. Two yeses: the first for the line, the second, on Bigger's own example, for the shape. */
export const SHAPE_SAY = {
  slot: { value: "[value]", whose: "[whose]", property: "[property]" },
  line: "\"{from}\" means \"{to}\".",
  guess: "I'm not sure how to read \"{l}\". {know}I think it means \"{c}\". Is that right?",
  know: "I know \"{c}\". ",
  which: "I can read \"{l}\" in more than one way: {cs}. Which did you mean?",
  example: "Does \"{ex}\" mean \"{exTo}\"? If yes, I will learn: {shape}",
  learned: "Learned: {shape}",
  dropped: "I will not learn that shape. I kept \"{c}\".",
  notLearned: "I did not learn it.",
  readAs: "I read \"{l}\" as \"{c}\", because {shape}",
  order: "I know every word in \"{l}\", but I could not read them in this order.",
} as const;

/** The Fluent atoms a word can be linked to ("Is, for a property, means equals."). The atom is code; the link is taught. */
export const ATOMS = { equals: "equals" } as const;
export const EQUALS_SAY = {
  knowIt: "I know that: you told me \"{a}\".",
  notEqual: "You told me \"{a}\". Now you say \"{b}\". My {p} is {v}, and a {p} is one value. Which is right? I kept \"{a}\".",
  yes: "Yes, my {p} is {v}.",
  no: "No, my {p} is {v}, not {x}.",
} as const;

/** Asking, taught: what a question asks for, and the word
 * for each kind of missing thing. The shapes here read the lines; which word asks for what comes only from the lines. */
export const ASKING_SHAPE = { forKind: ["to", "ask", "for", "a"], use: "use", ifTrue: ["to", "ask", "if", "something", "is", "true,", "put"], first: ["first", "and", "end", "with"] } as const;
export const MISSING = { person: "person", thing: "thing", place: "place", time: "time", reason: "reason", way: "way", truth: "truth" } as const;
export type Missing = keyof typeof MISSING;
/** What Bigger says when a step can't run. {q} is a question made with a taught asking word. */
export const ERROR_SAY = {
  unknownWord: "I don't know the word {w}.",
  unknownMeaning: "I know {w} is a word, but not what it means here.",
  unclear: "I could not read \"{w}\" in \"{l}\": after \"{after}\" I had no place for it. Can you say it another way?",
  noOpen: "I could not tell what \"{l}\" does: no word in it says whether it is a kind, a property or an action. Can you say it another way?",
  gapAfter: "{l} {q}?",
  gapBefore: "{Q} {l}?",
  whatIs: "{Q} is {x}?",
  noFunction: "{Q} do I {a}?",
  noFunctionUntaught: "I don't know how to {a} yet.",
  noWayToSay: "How do I say it back?",
  looksLikeQuestion: "\"{l}\" starts like a question, so I could not read it as telling yet. I stored nothing.",
  makesLoop: "I could not learn \"{l}\": it would make {x} a kind of itself. I stored nothing.",
  cannotPlace: "I could not place \"{l}\": {w} is a thing, and I know a property's value only as a word. Can you say it another way?",
} as const;

/** The things lesson's line shapes: "Every K is in X.", "A K is a part of X.",
 * "A, B and C are Ps." The words a reader looks for; what the kinds and properties are comes only from the lines. */
export const THING_SHAPE = { every: "every", in: "in", part: "part", of: "of", and: "and", anything: "anything you can talk about", are: "are", is: "is", oneLine: "{X} {v} {a} {k}." } as const;
/** "A name starts with a capital letter." (BIGA-312): once taught, a word with no meaning is a name only when it starts
 * with a capital letter, so "GZA and blorp are rappers." asks about "blorp". The whole line, word by word. */
export const NAME_LINE = { line: "a name starts with a capital letter", from: "name", rel: "startsWith", to: "capital letter" } as const;
export const THING_SAY = {
  isA: "{A} {x} is {a} {k}",
  namedIs: "{X} is {a} {k}",
  knowThat: "I know that {r}.",
  andSo: ", and ",
  andIs: "{a} {x} is {b} {k}",
  isIn: "It is in {p}.",
  partOf: "It is a part of {p}.",
  areIn: "They are in {p}.",
  arePartOf: "Each is a part of {p}.",
  haveMany: "they have {l}",
  canHaveMany: "they can have {l}",
  canMany: "they can {l}",
  areKinds: "{X} are {k}.",
  areEach: "{X} are each {a} {k}.",
  has: "it has {l}",
  canHave: "it can have {l}",
  can: "it can {l}",
  yes: "Yes. {r}.",
  no: "No. {r}.",
  dontKnowIf: "I don't know if {a} {x} is {b} {k}. I know that {r}.",
  dontKnowThing: "I don't know what {a} {x} is.",
  cantDescribe: "I can't describe things yet.",
} as const;

/** The question and answer seed . Line shapes: a token, {x} one word, {q} the quoted part.
 * What each line does is in questions.ts; which words ask, end, say yes/no/I don't know come only from the lines. */
export const QA_SHAPES = {
  asksForMissing: "a {x} asks for something that is missing",
  endsWith: "a {x} ends with {q}",
  asksFor: "{x} asks for a {x}",
  atStart: "{x} at the start asks if something is true",
  shapeAsks: "{q} asks for its {x}",
  gives: "an {x} gives what is missing",
  meansTrue: "{x} means it is true",
  meansNotTrue: "{x} means it is not true",
  meansMissing: "{q} means the answer is missing",
  whenNew: "when a word is new, ask what it means",
  whenAlike: "when two things are alike, ask what you call them",
  whenMissing: "when an answer is missing, say {q}",
  asksAbout: "{x} {x} asks about a {x}",
  anyOne: "{x} means any one of a kind",
  oneKnown: "{x} means one you already know about",
  isSays: "{x} says what a thing is",
  isASays: "{x} {x} says the kind of a thing",
  asksAboutOne: "{x} asks about a {x}",
  meansOneThing: "{x} means one thing",
  meansMore: "{x} means more than one thing",
  goesWith: "{x} goes with {x}",
  listIs: "a list is things one after another",
  resolved: "when a question's answer is used in the same sentence the question is resolved",
  replaced: "a resolved question is replaced by its answer",
  restSays: "the rest says what kind of sentence it is",
  everyTime: "{x} means every time",
  nothingBefore: "{x} means nothing comes before it",
  nothingAfter: "{x} means nothing comes after it",
  comesIn: "in a {x} {x} comes {x}",
  twoComeAfter: "{x} and {x} come after {x}",
  oneComesAfter: "{x} comes after {x}",
} as const;
export type QaShape = keyof typeof QA_SHAPES;
/** The slot words inside a quoted question shape ("What does a word mean?"): what the person's word replaces. */
export const QA_SLOT = { word: ["a", "word"], thing: ["a", "thing"] } as const;
export const QA_SAY = {
  askOrTell: "Are you asking me or telling me?",
  noQuestion: "I don't know what a question is yet, so I could not answer \"{l}\".",
  whatAbout: "What do you want to know about {x}?",
  whichThing: "Which thing do you mean?",
  whichOne: "Which {x} do you mean?",
  myValue: "My {p} is {v}.",
  oneOrMore: "Do you mean one {x} or more?",
  cantAnswer: "I can't answer questions yet, so I could not answer \"{l}\".",
  notQuestionLeft: "\"{l}\" is not a question to me, because \"{r}\" is left after \"{x}\". I could not read it as telling either.",
  notOneThing: "I could not read \"{x}\" as one thing, so I don't know what you are asking.",
  notQuestion: "\"{l}\" is not a question.",
  noAnswerWord: "I found no answer.",
  step: { question: "1 question: {v}", asks: "2 asks for: {v}", about: "3 about: {v}", found: "4 found: {v}", answer: "5 answer: {v}" },
} as const;

/** Rules from a question inside a sentence: what Bigger says about them. */
export const RULE_SAY = {
  yes: "{Y}. {T} {x} is {c}, and {r}.",
  dontKnow: "{D}. I know that {r}, but I don't know if {t} {x} is {c}.",
} as const;

/** The chat (use mode): what Bigger says when it keeps a line for this chat only, and lists (R3). */
export const CHAT_SAY = { kept: "I kept it in this chat only, not in my brain: {n} new links: {l}.", keptOne: "I kept it in this chat only, not in my brain: 1 new link: {l}.", ok: "OK.", isPos: "{T} {x} is {p}.", namedPos: "{x} is {p}.", arePos: "{T} {x} are {p}.", the: "The", then: "{a}. {b}", notInList: "I don't know. No list was said in this chat.", notListed: "The {x} is not in the list.", none: "Nothing is {p}." } as const;

/** The thinking steps, as sentences (steps.ts). */
export const SAY_STEP = {
  ways: "I looked at how the line ends and starts, and it can be read by: {l}.", or: " or ", noWay: "nothing I know",
  oneWay: "Only {o} fits, so I read it for real.",
  tried: "I tried {o} on a copy: it {r}.", worked: "worked", didNot: "did not work",
  stored: "I stored {n} new links: {l}.", storedOne: "I stored 1 new link: {l}.", storedNothing: "I stored nothing.",
  reader: "I read it as {w}.", quoted: "\"{w}\"",
  readers: { join: "a line about a joining word", there: "a line about what ends a counting question", qa: "a line of the question lesson", word: "a line about what a word does", asking: "an asking lesson line", rule: "a rule, a state or a list of things", things: "a line of the things lesson", madeOf: "a line about what a kind is made of" },
  joined: "\"{j}\" joins sentences, so I read each part on a copy first: {l}", joinedOk: "Every part can be read, so I keep them all.", joinedNot: "\"{h}\" can't be read, so I keep none of them.",
  joinedThings: "\"{j}\" joins things, so I read each name as one {k} on a copy first: {l}", joinedThingsNot: "It can't be read as things joined, so I try \"{j}\" joining sentences.",
  nothing: "nothing", none: "none",
  found: { notKnownYet: "the meaning of \"{v}\" is not known yet", lastList: "the last list in this chat: {v}", rule: "a rule: {v}", older: "{v} (by the older lookup)" },
  answer: { missing: "missing", given: "given" },
  chain: "I read the words in order: about \"{a}\", the word that opens a place \"{o}\", filling it \"{f}\".",
  failed: "A step could not run: {e}.",
  question: { question: "I checked if it is a question: {v}.", asks: "I looked at what it asks for: {v}.", about: "I read the thing part: {v}.", found: "I looked it up: {v}.", answer: "The answer is {v}." },
} as const;

/** The function behind each thinking step, shown next to it (steps.ts). */
export const STEP_FN = {
  store: "model.ts store", chatStore: "chat.ts Chat.run (this chat's notepad)",
  ways: "bigger.ts queryOf, OFFERS", oneWay: "bigger.ts runOnce", tried: "bigger.ts runOnce (a trial copy)",
  join: "join.ts readJoinLine", joined: "join.ts readJoined", names: "things.ts readNamesJoined", there: "count.ts readThereLine", qa: "questions.ts readQaLine", word: "model.ts readWordLine", asking: "model.ts readAskingLine", rule: "rules.ts readNestedRule / readStateLine / readThingList",
  things: "things.ts readThingsLine", madeOf: "model.ts readListLine / readCanBeInLine", chain: "model.ts runChain", failed: "errors.ts questionOf",
  question: { question: "questions.ts findPart", asks: "questions.ts answerQuestion", about: "questions.ts readThingPart", found: "things.ts describe / truthOf, rules.ts ruleTruth / positionInList", answer: "questions.ts answerQuestion" },
} as const;

/** Concept features (concepts.ts): a word a line holds, and a relation it stored. */
export const FEATURE = { word: "word ", stores: "stores " } as const;

/**
 * The generated code (gen.ts): the relations it reads and the code it writes, with {x} filled in. A plural comes
 * only from a taught line ("Cups means more than one cup."); without one the one-thing name is used, and the code says so.
 */
export const GEN = {
  rel: { plural: "plural", extends: "extends", madeOf: "madeOf", has: "has", can: "can", value: "value", for: "for {p}" },
  head: "// starting set (code, before the first lesson)",
  root: "class {R} { constructor(has: Partial<{R}> = {}) { Object.assign(this, has); } }",
  word: "class {W} extends {R} { constructor(readonly text: string) { super(); } } // a value said in words: \"Bigger\"",
  place: "class {P} extends {R} {}",
  atom: "const {a} = (a: {W} | undefined, b: {W}): boolean => a?.text === b.text; // atom, linked by: {s}",
  kind: "class {K} extends {B} {} // {s}",
  field: "  readonly {f}?: {t}; // {s}{n}", many: "readonly {t}[]",
  open: "interface {K} {", close: "}",
  said: "// {s}{n}", not: " (not)",
  you: "const {y} = new {Y}({h}); // the thing itself", has: "{ {f} }", value: "{f}: new {W}({v})",
  check: "{a}({y}.{p}, new {W}({v})); // {s} -> true",
  thing: "new {K}({h}) /* {x} */", text: "new {W}({v})",
  things: "const {c}: {K}[] = [{l}]; // {n} learned{s}{p}", shown: ", {n} shown",
  noPlural: " (no plural of {k} is taught, so the name of one is used)",
  end: "export {};",
} as const;

/** Counting (R7, count.ts). The rels it reads: a kind's things in order ("Two comes after one."), and a plural.
 * Which question part counts, the numbers and their order come only from lines. */
export const COUNT_REL = { after: "comesAfter", extends: "extends", plural: "plural", item: "item", asksIf: "asksIf" } as const;
/** "Are there asks if things are.": the words that may end a counting question ("How many plates are there?"). */
export const COUNT_SHAPE = { there: "{x} {x} asks if things are", thingsAre: "things are" } as const;
export const COUNT_SAY = {
  answer: "{N}: {l}.",
  counted: "{N}.",
  notListed: "{D}. The {x} are not in the list.",
  mixed: "{D}. I know {l}, and the list said {n} {x}, but not if they are the same ones.",
  foundListed: "{n} {x} in the list said last",
  foundMixed: "{l}, and {n} {x} in the list",
  none: "{D} of any {x}.",
  tooMany: "{D}. I know more {x} than I can count: I can count only up to {n}.",
  meanPlural: "Do you mean {p}?",
  found: "{n} {x}: {l}",
  foundNone: "no {x}",
  foundTooMany: "more {x} than my numbers",
  notPlural: "\"{x}\" is not more than one",
  notOne: "the rest is not one plural",
  newWord: "\"{x}\" is a new word",
} as const;

/** Joining words (1.4, join.ts). "And joins things." / "And joins sentences.": which word joins comes only from these lines. */
export const JOIN = { shape: "{x} joins {w}", rel: "joins", things: "things", sentences: "sentences" } as const;
