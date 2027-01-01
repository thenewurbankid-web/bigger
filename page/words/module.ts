// The word shapes as a module another page on the same site can import, such as Bigger's wiki:
//   import { makeBigger, loadDictionary } from "/bigger/words/shapes.js"
//   const bigger = makeBigger(await loadDictionary(), store)   // store: get, set, entries; a Map works
//   bigger.reply("Bigger has a dog")  ->  { ok, question, waiting, note, kept }
// A yes gives back kept: the lines to keep, one per link ("A dog is a domestic animal."), for the host to save.
import type { Entry } from "./kinds";
export { makeBigger, type Reply } from "./walk";
export type { Dictionary, Entry, Memory, Sense } from "./kinds";

/** Read the dictionary file that sits next to this module. */
export const loadDictionary = async (url = new URL("dictionary.json", import.meta.url)) => {
  const words: Record<string, Entry> = await fetch(url).then((r) => r.json()).then((d) => d.words);
  return (word: string) => words[word];
};
