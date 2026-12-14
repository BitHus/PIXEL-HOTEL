// URL WORDS (ROADMAP AD5, docs/NOTES.md "URL WORDS"): the ONE place the game reads the query string of the page. ?carnival=1, ?stage=0,
// ?e2e and the rest are trial and test switches: honoured on the dev server and on a local build / preview (e2e), NOT on a public
// host (pocketbarrel.com, its /preview/ folders, GitHub Pages, a bare server address). There only the look-only words of
// LIVE_WORDS still work. Fail closed: a host that is not clearly local counts as public. No rule, no save field, no network.
// Read the address through pageSearch() (or trialSearch()) only; pageQuery.test.ts fails on a new direct read.

/** The words a public host still reads: they change the picture or show numbers, never a rule, a place or the save. */
export const LIVE_WORDS: readonly string[] = ['hour', 'weather', 'quality', 'stats'];

/** True for a host that only this device or its home network can reach (localhost, a private address, a .local name). Pure. */
export function localHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h === '[::1]' || h === '::1') return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** What the game may read of `search`: all of it when trusted, else only the LIVE_WORDS ('' when none is left). Pure. */
export function honouredSearch(search: string, trusted: boolean): string {
  if (trusted) return search;
  const kept = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(search)) if (LIVE_WORDS.includes(key)) kept.append(key, value);
  const text = kept.toString();
  return text ? `?${text}` : '';
}

/** True when every URL word counts on this page: the dev server (and tests), or a local host. */
export function urlWordsTrusted(): boolean {
  try {
    return import.meta.env?.DEV === true || (typeof location !== 'undefined' && localHost(location.hostname ?? ''));
  } catch {
    return false;
  }
}

function rawSearch(): string {
  try {
    return typeof location === 'undefined' ? '' : (location.search ?? '');
  } catch {
    return '';
  }
}

/** The query string the game reads ('?a=1&b' or ''). */
export function pageSearch(): string {
  return honouredSearch(rawSearch(), urlWordsTrusted());
}

/** Like pageSearch, but '' on a public host: for a reader where a LIVE_WORDS word would reach a rule (?weather= and rain watering). */
export function trialSearch(): string {
  return urlWordsTrusted() ? rawSearch() : '';
}
