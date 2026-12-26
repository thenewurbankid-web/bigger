/** The page's web fetch (page/web.ts), on saved answers only, never the network. The pages below are short and made up
 * for these checks, in the API's own shape, so no page text is copied into this public repo. */
import { AWAY, BLANK, BUSY, MANY, MISSING, QUIET_MS, opener, type Page } from "../../page/web";

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got: unknown = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${JSON.stringify(got)}`}`); };
const page = (title: string, extract: string, more: object = {}) => ({ batchcomplete: true, query: { pages: [{ ns: 0, title, extract, fullurl: `https://simple.example/wiki/${title.replace(/ /g, "_")}`, ...more }] } });
const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const SAVED: Record<string, () => Response> = {
  "wikipedia:larkin four": () => json(page("Larkin Four", "The Larkin Four is a jazz band from Leeds. The band plays in clubs.\nIt has four members.")),
  "wiktionary:band": () => json(page("band", "\n=== Pronunciation ===\nbænd\n\n\n== Noun ==\n\nA band is a group of people who play music together.\nThe band played all night.\n\n== Verb ==\n\nTo join together.")),
  "wikipedia:nell ashgrove": () => json({ batchcomplete: true, query: { pages: [{ ns: 0, title: "Nell ashgrove", missing: true }] } }),
  "wikipedia:moonbell": () => json(page("Moonbell", "Moonbell might mean:\n\nMoonbell Records\nMoonbell (song)", { pageprops: { disambiguation: "" } })),
  "wikipedia:ivo brannick": () => json(page("Ivo Brannick", "")),
  "wiktionary:painter": () => json(page("painter", "\n=== Pronunciation ===\npeɪntə")),
  "wikipedia:busy band": () => json({}, 429),
  "wiktionary:busy word": () => json({ error: { code: "ratelimited", info: "slow down" } }),
  "wikipedia:server down": () => json({}, 500),
  "wikipedia:no network": () => { throw new TypeError("Failed to fetch"); },
};
const sent: URL[] = [];
let clock = 1_000_000;
const get = async (u: string) => {
  const url = new URL(u); sent.push(url);
  const site = url.hostname.split(".")[1]!, k = `${site}:${url.searchParams.get("gsrsearch")!.toLowerCase()}`;
  return (SAVED[k] ?? (() => json({ batchcomplete: true })))();
};
const text = (p: Page) => ("text" in p ? p.text : "");
const error = (p: Page) => ("error" in p ? p.error : "");

{ // a Wikipedia opening: its first paragraph, the source and the link
  const open = opener(get, () => clock); sent.length = 0;
  const p = await open({ site: "wikipedia", words: "Larkin Four" });
  check("wikipedia: the page's first paragraph, word for word", text(p) === "The Larkin Four is a jazz band from Leeds. The band plays in clubs.", p);
  check("wikipedia: the source is named", "source" in p && p.source === "Simple English Wikipedia", p);
  check("wikipedia: the link is the page", "link" in p && p.link === "https://simple.example/wiki/Larkin_Four", p);
  const u = sent[0]!;
  check("wikipedia: asks Simple English Wikipedia's API", u.origin === "https://simple.wikipedia.org" && u.pathname === "/w/api.php", u.href);
  check("wikipedia: no key, from any page (origin=*)", u.searchParams.get("origin") === "*" && ![...u.searchParams.keys()].some((x) => /key|token/i.test(x)), u.href);
  check("only the search words are sent", u.searchParams.get("gsrsearch") === "Larkin Four" && [...u.searchParams.values()].filter((v) => /Larkin/.test(v)).length === 1, u.href);
  check("only a page with that title, never a loose search hit", u.searchParams.get("gsrwhat") === "nearmatch" && u.searchParams.get("gsrlimit") === "1", u.href);
  // kept for the chat: fetched once
  const again = await open({ site: "wikipedia", words: "larkin  four" });
  check("the same page asked again is fetched once and kept", sent.length === 1 && text(again) === text(p), sent.length);
  const other = opener(get, () => clock); await other({ site: "wikipedia", words: "Larkin Four" });
  check("a new chat has its own pages", sent.length === 2, sent.length);
}
{ // a Wiktionary opening: the first meaning under the first kind of word
  const open = opener(get, () => clock); sent.length = 0;
  const p = await open({ site: "wiktionary", words: "band" });
  check("wiktionary: the first meaning, word for word", text(p) === "A band is a group of people who play music together.", p);
  check("wiktionary: the source is named", "source" in p && p.source === "Simple English Wiktionary", p);
  check("wiktionary: asks Simple English Wiktionary's API", sent[0]!.origin === "https://simple.wiktionary.org", sent[0]!.href);
  check("wiktionary: a page with no meaning gives a clear error", error(await open({ site: "wiktionary", words: "painter" })) === BLANK);
}
{ // missing pages: a clear error, never an empty answer
  const open = opener(get, () => clock); sent.length = 0;
  check("missing: a clear error", error(await open({ site: "wikipedia", words: "Nell Ashgrove" })) === MISSING);
  check("missing: nothing found at all is the same clear error", error(await open({ site: "wikipedia", words: "Zorbel Quent" })) === MISSING);
  await open({ site: "wikipedia", words: "Nell Ashgrove" });
  check("missing: kept, not asked again", sent.length === 2, sent.length);
  check("more than one page with that name: a clear error, not a guess", error(await open({ site: "wikipedia", words: "Moonbell" })) === MANY);
  check("a page with no opening: a clear error", error(await open({ site: "wikipedia", words: "Ivo Brannick" })) === BLANK);
  check("no words to search: nothing is sent", error(await open({ site: "wikipedia", words: " ?! " })) === MISSING && sent.length === 4, sent.length);
  await open({ site: "wikipedia", words: "Who is Larkin Four?" });
  check("question marks and search signs are not sent", sent.at(-1)!.searchParams.get("gsrsearch") === "Who is Larkin Four", sent.at(-1)!.href);
}
{ // limited: says so, keeps nothing, and leaves the site alone for a minute
  const open = opener(get, () => clock); sent.length = 0;
  const p = await open({ site: "wikipedia", words: "busy band" });
  check("limited: \"Wikipedia is busy, try again in a minute.\"", error(p) === "Wikipedia is busy, try again in a minute." && error(p) === BUSY("wikipedia"), p);
  const q = await open({ site: "wikipedia", words: "Larkin Four" });
  check("limited: other pages wait too, without calling the site", error(q) === BUSY("wikipedia") && sent.length === 1, sent.length);
  check("limited: the other site is still asked", text(await open({ site: "wiktionary", words: "band" })) !== "" && sent.length === 2, sent.length);
  clock += QUIET_MS;
  check("limited: after a minute it asks again (nothing was kept)", text(await open({ site: "wikipedia", words: "Larkin Four" })) !== "" && sent.length === 3, sent.length);
  check("limited, said in the API's answer: the same clear error", error(await open({ site: "wiktionary", words: "busy word" })) === "Wiktionary is busy, try again in a minute.");
}
{ // can't reach the site: says so, keeps nothing
  const open = opener(get, () => clock); sent.length = 0;
  check("no network: a clear error", error(await open({ site: "wikipedia", words: "no network" })) === AWAY("wikipedia"));
  await open({ site: "wikipedia", words: "no network" });
  check("no network: not kept, so it can be tried again", sent.length === 2, sent.length);
  check("server error: a clear error", error(await open({ site: "wikipedia", words: "server down" })) === AWAY("wikipedia"));
}
console.log(`${pass} of ${pass + fail} web fetch checks pass`);
if (fail > 0) process.exit(1);
