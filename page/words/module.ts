// The word shapes as a module another page on the same site can import, such as Bigger's wiki:
//   import { makeBigger, loadWords, loadDictionary } from "/bigger/words/shapes.js"
//   const bigger = makeBigger(await loadWords(), await loadDictionary(), store)   // store: get, set, entries; a Map works
//   bigger.reply("Bigger has a dog")  ->  { ok, question, waiting, note, kept }
//   bigger.answer(true)               ->  a press of Yes (false for No) on a waiting question
// A yes gives back kept: the lines to keep, one per link ("A dog is a domestic animal."), for the host to save.
// It imports "effect" and leaves it to the host page's import map. It fetches only words.json and dictionary.json next to it.
import type { Entry } from "./kinds";
import type { Words } from "./shapes";
export { makeBigger, type Reply } from "./walk";
export type { Dictionary, Entry, Memory, Sense } from "./kinds";
export type { Words } from "./shapes";

/** Read the word file that sits next to this module. */
export const loadWords = async (url = new URL("words.json", import.meta.url)): Promise<Words> => fetch(url).then((r) => r.json());

/** Read the dictionary file that sits next to this module. */
export const loadDictionary = async (url = new URL("dictionary.json", import.meta.url)) => {
  const words: Record<string, Entry> = await fetch(url).then((r) => r.json()).then((d) => d.words);
  return (word: string) => words[word];
};
