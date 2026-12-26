/** Look it up on the web: the opening of a Simple English Wikipedia or Simple English Wiktionary page, read from the
 * browser through the sites' free keyless API. Only the search words are sent. Each page is fetched once and kept for
 * the chat (one opener per chat); a limited or unreachable site gives a clear error, never an empty answer, and is not
 * kept, so it can be tried again. The text is the page's own words, untouched; it goes to the chat's notepad only.
 * The shape is the one the web checks read (test/model/web-shape.ts): open(ask) gives { text, source, link } or { error }. */
export type Site = "wikipedia" | "wiktionary";
export type Ask = { readonly site: Site; readonly words: string };
export type Page = { readonly text: string; readonly source: string; readonly link: string } | { readonly error: string };
export type Open = (ask: Ask) => Promise<Page>;
type Get = (url: string) => Promise<Response>;

const NAME: Record<Site, string> = { wikipedia: "Wikipedia", wiktionary: "Wiktionary" };
export const SOURCE: Record<Site, string> = { wikipedia: "Simple English Wikipedia", wiktionary: "Simple English Wiktionary" };
/** Said on the page next to web search mode. */
export const WEB_NOTE = "When Bigger looks something up, it sends only the search words to Simple English Wikipedia or Simple English Wiktionary. Nothing else you type is sent.";
export const BUSY = (s: Site) => `${NAME[s]} is busy, try again in a minute.`;
export const AWAY = (s: Site) => `I couldn't reach ${NAME[s]}. Check the connection and try again.`;
export const MISSING = "No page with that name.";
export const MANY = "That name is used by more than one page.";
export const BLANK = "That page has no opening I can read.";
/** How long a limited site is left alone. */
export const QUIET_MS = 60_000;

/** Letters, digits, spaces, hyphens and apostrophes only: no search operators, namespaces or question marks. */
export const searchWords = (w: string) => w.normalize("NFC").replace(/[^\p{L}\p{N}\s'’\-]/gu, " ").replace(/\s+/g, " ").trim();

export function urlFor(site: Site, words: string): string {
  const q = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*",
    // nearmatch: only a page whose title is the words (any case, or a redirect to it), never a loose search hit
    generator: "search", gsrsearch: words, gsrwhat: "nearmatch", gsrnamespace: "0", gsrlimit: "1",
    prop: "extracts|pageprops|info", inprop: "url", ppprop: "disambiguation", explaintext: "1", redirects: "1",
    ...(site === "wikipedia" ? { exintro: "1" } : { exsectionformat: "wiki" }),
  });
  return `https://simple.${site}.org/w/api.php?${q}`;
}

type ApiPage = { title?: string; missing?: boolean; extract?: string; fullurl?: string; pageprops?: { disambiguation?: string } };
type Api = { error?: { code?: string }; query?: { pages?: ApiPage[] } };
type Got = Page | { readonly error: string; readonly again: "limited" | "away" };

/** Wikipedia: the first paragraph of the intro. Wiktionary: the first line under the first kind-of-word heading
 * (== Noun ==, == Verb ==), which is its first meaning. */
export function opening(site: Site, extract: string): string {
  const lines = extract.split("\n").map((l) => l.trim());
  if (site === "wikipedia") return lines.find((l) => l !== "" && !l.startsWith("=")) ?? "";
  const kind = lines.findIndex((l) => /^==[^=].*[^=]==$/.test(l));
  return kind < 0 ? "" : lines.slice(kind + 1).find((l) => l !== "" && !l.startsWith("=")) ?? "";
}

async function read(get: Get, site: Site, words: string): Promise<Got> {
  let r: Response, d: Api;
  try { r = await get(urlFor(site, words)); } catch { return { error: AWAY(site), again: "away" }; }
  if (r.status === 429 || r.status === 503) return { error: BUSY(site), again: "limited" };
  if (!r.ok) return { error: AWAY(site), again: "away" };
  try { d = (await r.json()) as Api; } catch { return { error: AWAY(site), again: "away" }; }
  if (d.error !== undefined) return d.error.code === "ratelimited" || d.error.code === "maxlag" ? { error: BUSY(site), again: "limited" } : { error: AWAY(site), again: "away" };
  const p = d.query?.pages?.[0];
  if (p === undefined || p.missing === true || p.title === undefined) return { error: MISSING };
  if (p.pageprops?.disambiguation !== undefined) return { error: MANY };
  const text = opening(site, p.extract ?? "");
  if (text === "") return { error: BLANK };
  return { text, source: SOURCE[site], link: p.fullurl ?? `https://simple.${site}.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}` };
}

/** One opener per chat: it keeps what it fetched for that chat. get and now are for the checks. */
export function opener(get: Get = (u) => fetch(u), now: () => number = Date.now): Open {
  const kept = new Map<string, Promise<Page>>();
  const quietUntil: Record<Site, number> = { wikipedia: 0, wiktionary: 0 };
  return (ask) => {
    const site = ask.site, words = searchWords(ask.words);
    if (words === "") return Promise.resolve({ error: MISSING });
    const k = `${site}:${words.toLowerCase()}`, had = kept.get(k);
    if (had !== undefined) return had;
    if (now() < quietUntil[site]) return Promise.resolve({ error: BUSY(site) });
    const p = read(get, site, words).then((g): Page => {
      if (!("again" in g)) return g;
      kept.delete(k); // not kept: a busy or unreachable site may answer later
      if (g.again === "limited") quietUntil[site] = now() + QUIET_MS;
      return { error: g.error };
    });
    kept.set(k, p);
    return p;
  };
}
