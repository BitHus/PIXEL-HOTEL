// O3 CHAT FILTER (CLAUDE.md 13, docs/PLAN-ONLINE.md 4; docs/NOTES.md CHAT FILTER O3): pure cleaning and a block-list check for every
// free text other players can see (chat lines, display names, room titles). No network, no clock.
// 1. sanitizeText: trim, one space between words, strip control, format (zero-width, bidi), private-use and stray combining characters,
//    at most `max` characters; links, e-mail addresses, phone-like digit runs and '@' handles are refused (no masking: the line is dropped).
//    So are contact swaps and personal questions (S3, personalTalk.ts: "add me on ...", age, home, school, photo), reason 'contact'.
// 2. The block list (shared/data/chatBlock.json) is checked on a normalized copy of each word: look-alike letters (Cyrillic, Greek,
//    full-width, accents) and leetspeak become plain a-z, repeated letters count once, runs of 1-2 letter pieces are joined
//    ("f u c k"), and phrases are matched across spaces from a word start to a word end. The ALLOW list keeps words such as
//    "Scunthorpe" or "grape" clean. A hit masks the whole word with '*' and the result is { ok: false, reason: 'blocked' }.
// Filters are always bypassable: rate limits, reports and mutes stay the real defence (PLAN-ONLINE 4).

import blockData from '../../data/chatBlock.json';
import { CHAT_PHONE_DIGITS, CHAT_SPACED_RUN_MAX, CHAT_TEXT_MAX } from '../config.ts';
import { personalTalk, withoutGameNumbers } from './personalTalk.ts';

export type ChatFilterReason = 'type' | 'empty' | 'too_long' | 'link' | 'contact' | 'blocked';

/** ok = the text may be shown as `text`. Not ok: `text` is the masked line for 'blocked', '' for the other reasons. */
export interface ChatFilterResult {
  ok: boolean;
  text: string;
  reason: ChatFilterReason | null;
}

export interface ChatFilterOptions {
  /** Most characters after cleaning (default CHAT_TEXT_MAX). */
  max?: number;
}

/** Look-alike letters that NFKD does not fold to a-z (Cyrillic and Greek mostly). */
const LOOKALIKE: Readonly<Record<string, string>> = {
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ї: 'i', ј: 'j', ѕ: 's',
  ԁ: 'd', ɡ: 'g', ı: 'i', α: 'a', β: 'b', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ß: 'ss', æ: 'ae', ø: 'o',
  η: 'n', μ: 'u',
  // Upper-case Greek that looks unlike its lower case (checked before lower-casing).
  Η: 'h', Μ: 'm', Ν: 'n', Ζ: 'z', Υ: 'y',
};
/** Leetspeak inside a word. */
const LEET: Readonly<Record<string, string>> = {
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e',
};

/** Lower case with look-alike letters and accents folded to a-z (Cyrillic о -> o, é -> e); other characters kept as they are. */
export function foldLookalikes(s: string): string {
  let out = '';
  for (const ch of s.normalize('NFKD').replace(/\p{M}/gu, '')) out += LOOKALIKE[ch] ?? LOOKALIKE[ch.toLowerCase()] ?? ch.toLowerCase();
  return out;
}

const collapse = (s: string): string => s.replace(/(.)\1+/g, '$1');
const squash = (s: string): string => collapse(s.replace(/[^a-z]/g, ''));

/** A word as runs of one letter: "asss" = [['a', 1], ['s', 3]]. */
type Run = [string, number];
function runs(s: string): Run[] {
  const out: Run[] = [];
  for (const ch of s) {
    const last = out[out.length - 1];
    if (last && last[0] === ch) last[1]++;
    else out.push([ch, 1]);
  }
  return out;
}
/**
 * A run of `c` letters stands for a term run of `n`: the same count, or stretched by 2 or more ("fuuuck"). One extra letter is
 * NOT a stretch, so real words one letter off stay clean (Dutch "aas" is not "ass", "lull" is not "lul").
 */
const sameRun = (c: number, n: number): boolean => c === n || c >= n + 2;

/** The whole word is the term (each run the same or stretched). */
function runsExact(w: Run[], t: Run[]): boolean {
  return w.length === t.length && t.every(([ch, n], i) => w[i]?.[0] === ch && sameRun(w[i]?.[1] ?? 0, n));
}
/** The term sits inside the word; its first and last runs may run on into the word ("assholes"). */
function runsContain(w: Run[], t: Run[]): boolean {
  for (let o = 0; o + t.length <= w.length; o++) {
    const ok = t.every(([ch, n], i) => {
      const [wc, c] = w[o + i] ?? ['', 0];
      if (wc !== ch) return false;
      return i === 0 || i === t.length - 1 ? c >= n : sameRun(c, n);
    });
    if (ok) return true;
  }
  return false;
}

interface BlockList {
  contains: Run[][];
  exact: Run[][];
  phrases: string[];
  allow: string[];
}

const plain = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');

const LIST: BlockList = {
  contains: blockData.contains.map((t) => runs(plain(t))),
  exact: blockData.exact.map((t) => runs(plain(t))),
  phrases: blockData.phrases.map(squash),
  allow: blockData.allow.map(plain),
};

/** A word as plain a-z: look-alikes and accents folded, leetspeak read (only in a word that has a letter: "455 gold" stays a number), other marks dropped. */
export function normalizeWord(raw: string): string {
  const trimmed = raw.replace(/^[^\p{L}\p{N}@$]+|[^\p{L}\p{N}@$]+$/gu, '');
  if (!/\p{L}/u.test(trimmed)) return '';
  let out = '';
  for (const ch of trimmed.normalize('NFKD').replace(/\p{M}/gu, '')) {
    const m = LOOKALIKE[ch] ?? LEET[ch] ?? LOOKALIKE[ch.toLowerCase()] ?? ch.toLowerCase();
    if (/^[a-z]+$/.test(m)) out += m;
  }
  return out;
}

/** Does one normalized word hold a blocked term? */
function wordBlocked(norm: string): boolean {
  if (norm === '') return false;
  const r = runs(norm);
  if (LIST.exact.some((t) => runsExact(r, t))) return true;
  let w = norm;
  for (const a of LIST.allow) if (w.includes(a)) w = w.split(a).join('_');
  const wr = runs(w);
  return LIST.contains.some((t) => runsContain(wr, t));
}

const URL_RE = /(?:\b(?:https?|ftp):\/\/|\bwww\.)/i;
const DOMAIN_RE = /[\p{L}\p{N}-]+(?:\.|\s*[([]\s*dot\s*[)\]]\s*|\s+dot\s+)(?:com|net|org|nl|uk|eu|io|gg|co|tv|xyz|dev|ly|ru|site|online|gl|tech)\b/iu;
/** Endings that are also words: a missing space after a full stop ("klaar.de gasten komen") is no link, so only at the end of the line, after "visit" or "site", or with (dot). */
const SOFT_TLD = '(?:de|be|info|app|link|shop|live|club|me|fr)';
const SOFT_DOMAIN_RE = new RegExp(
  `[\\p{L}\\p{N}-]+(?:\\.|\\s+dot\\s+)${SOFT_TLD}[^\\p{L}\\p{N}]*$|[\\p{L}\\p{N}-]+\\s*[([]\\s*dot\\s*[)\\]]\\s*${SOFT_TLD}\\b|\\b(?:visit|see|check|check out|go to|site|website|kijk op|ga naar)[\\s:]+(?:is\\s+)?[\\p{L}\\p{N}-]+\\.${SOFT_TLD}\\b`,
  'iu',
);
/** "kayla punt nl": only endings that are no Dutch words after "punt". */
const DUTCH_DOT_RE = /[\p{L}\p{N}-]+\s+punt\s+(?:nl|com|net|org|be)\b/iu;
/** Any word.word/... is a link, whatever its ending (t.me/abc). */
const PATH_LINK_RE = /[\p{L}\p{N}-]+\.\p{L}{2,}\/\S/iu;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
/** "@kayla", not a price: "hops @5 gems". */
const HANDLE_RE = /(?:^|\s)@(?!\d{1,6}(?:[.,]\d+)?(?:k|g|gems?|gold|xp)?(?![\p{L}\p{N}_]))[\p{L}\p{N}_]/iu;
const PHONE_RUN_RE = /\+?\d[\d\s().-]*\d/g;

/** Clean one free text (see the file head). ok = the cleaned text in `text`; the block list is not applied here. */
export function sanitizeText(v: unknown, max: number = CHAT_TEXT_MAX): ChatFilterResult {
  const no = (reason: ChatFilterReason): ChatFilterResult => ({ ok: false, text: '', reason });
  if (typeof v !== 'string') return no('type');
  if (v.length > max * 8) return no('too_long');
  const s = v
    .normalize('NFC')
    .replace(/[\p{Cc}\u2028\u2029]/gu, ' ')
    .replace(/[\p{Cf}\p{Co}\p{Cs}\u034F\u115F\u1160\u3164\uFFA0]/gu, '')
    .replace(/(?<![\p{L}\p{N}])\p{M}+/gu, '')
    .replace(/(\p{M})\p{M}+/gu, '$1')
    .replace(/\s+/gu, ' ')
    .trim();
  if (s === '') return no('empty');
  if ([...s].length > max) return no('too_long');
  if (EMAIL_RE.test(s) || HANDLE_RE.test(s)) return no('contact');
  // Full-width and other digits and marks read as plain ones.
  const flat = s.normalize('NFKC');
  if ([s, flat].some((x) => URL_RE.test(x) || DOMAIN_RE.test(x) || SOFT_DOMAIN_RE.test(x) || DUTCH_DOT_RE.test(x) || PATH_LINK_RE.test(x))) return no('link');
  for (const m of withoutGameNumbers(flat.toLowerCase()).matchAll(PHONE_RUN_RE)) if (m[0].replace(/\D/g, '').length >= CHAT_PHONE_DIGITS) return no('contact');
  if (personalTalk(foldLookalikes(flat), normalizeWord)) return no('contact');
  return { ok: true, text: s, reason: null };
}

/** The indexes of the words (split on single spaces) that hold blocked text. */
export function blockedWords(text: string): number[] {
  const words = text.split(' ');
  const norms = words.map(normalizeWord);
  const hit = new Set<number>();
  // "pik een stoel": the Dutch verb.
  const verb = (i: number): boolean => norms[i] === 'pik' && /^(een|de|het|maar)$/.test(norms[i + 1] ?? '') && !/^(mijn|je|jouw|zijn|een|de)$/.test(norms[i - 1] ?? '');
  norms.forEach((n, i) => {
    if (wordBlocked(n) && !verb(i)) hit.add(i);
  });
  // Spaced-out words: runs of 1-2 letter pieces joined ("f u c k", "fu ck").
  for (let i = 0; i < norms.length; i++) {
    let joined = '';
    for (let j = i; j < norms.length && j - i < CHAT_SPACED_RUN_MAX; j++) {
      const n = norms[j] ?? '';
      if (n.length === 0 || n.length > 2) break;
      joined += n;
      if (j > i && !(norms[i] === 'ho' && norms[j] === 'er') && wordBlocked(joined)) for (let k = i; k <= j; k++) hit.add(k);
    }
  }
  // Phrases: the squashed words joined, a match must start at a word start and end at a word end.
  let stream = '';
  const owner: number[] = [];
  norms.forEach((n, i) => {
    for (const ch of n) {
      if (stream.endsWith(ch)) continue;
      stream += ch;
      owner.push(i);
    }
  });
  for (const p of LIST.phrases) {
    for (let at = stream.indexOf(p); at >= 0; at = stream.indexOf(p, at + 1)) {
      const end = at + p.length - 1;
      const startsWord = at === 0 || owner[at - 1] !== owner[at];
      const endsWord = end === stream.length - 1 || owner[end + 1] !== owner[end];
      if (startsWord && endsWord) for (let k = owner[at] ?? 0; k <= (owner[end] ?? -1); k++) hit.add(k);
    }
  }
  return [...hit].sort((a, b) => a - b);
}

/** Replace the letters of the blocked words with '*'. */
function mask(text: string, hits: number[]): string {
  const words = text.split(' ');
  for (const i of hits) words[i] = '*'.repeat([...(words[i] ?? '')].length);
  return words.join(' ');
}

/**
 * The whole O3 check for a line other players will see: sanitize, then the block list.
 * ok: show `text`. reason 'blocked': `text` is the line with the bad words masked (the caller may show that or refuse).
 */
export function filterChat(v: unknown, opts: ChatFilterOptions = {}): ChatFilterResult {
  const clean = sanitizeText(v, opts.max ?? CHAT_TEXT_MAX);
  if (!clean.ok) return clean;
  const hits = blockedWords(clean.text);
  if (hits.length === 0) return clean;
  return { ok: false, text: mask(clean.text, hits), reason: 'blocked' };
}

/** A display name or room title other players see: true when it passes the whole filter (a name is never masked, only refused). */
export function publicNameAllowed(v: string, max: number): boolean {
  return filterChat(v, { max }).ok;
}
