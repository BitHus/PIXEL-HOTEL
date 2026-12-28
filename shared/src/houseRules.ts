// HOUSE RULES (Play user-generated-content rule; docs/PLAN-PLAY-STORE.md OPEN 4): a player accepts a short rules text ONCE before the
// first thing they share with others (public name, room title, a shared room, later chat). The text is data (shared/data/houseRules.json).
// Pure: the record of who accepted is a small JSON text the caller keeps in device storage (NOT in the GameState: no SAVE bump);
// the clock is passed in. Accepted per ACCOUNT on this device (another account on the same phone is asked again); signed out = the
// device itself. A higher `version` in the data asks everyone again.
import data from '../data/houseRules.json';

export interface HouseRulesText {
  version: number;
  title: string;
  intro: string;
  rules: readonly string[];
  consequence: string;
  help: string;
  accept: string;
  decline: string;
  /** The calm line after 'Not now'. */
  declined: string;
}

export const HOUSE_RULES: HouseRulesText = data;
export const HOUSE_RULES_VERSION: number = data.version;
/** Device storage key of the accept record (the 3D page prefixes it like every other key). */
export const HOUSE_RULES_KEY = 'pixel-hotel-house-rules';
/** Accounts remembered per device at most (the oldest accept goes first). */
export const HOUSE_RULES_ACCOUNTS_MAX = 8;

/** What each entry of the record holds: the rules version accepted and when. */
export interface HouseRulesSeen {
  v: number;
  at: number;
}

/** The record key of an account name (case does not matter), or of the device when nobody is signed in. */
export function houseRulesWho(account: string | null): string {
  const name = account?.trim().toLowerCase() ?? '';
  return name ? `account:${name}` : 'device';
}

/** Reads the stored record; anything broken is an empty record (the player is simply asked again). */
export function parseHouseRules(stored: string | null): Record<string, HouseRulesSeen> {
  if (stored === null) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(stored);
  } catch {
    return {};
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, HouseRulesSeen> = {};
  for (const [who, seen] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof seen !== 'object' || seen === null) continue;
    const { v, at } = seen as { v?: unknown; at?: unknown };
    if (typeof v === 'number' && Number.isInteger(v) && v > 0 && typeof at === 'number' && Number.isFinite(at)) out[who] = { v, at };
  }
  return out;
}

/** True when `account` (null = signed out) has not accepted this version of the rules on this device yet. */
export function needsHouseRules(stored: string | null, account: string | null, version: number = HOUSE_RULES_VERSION): boolean {
  const seen = parseHouseRules(stored)[houseRulesWho(account)];
  return !seen || seen.v < version;
}

/** The record text without `account` (it was deleted: whoever takes that name next on this device is asked again), or null when nothing changes. */
export function forgetHouseRules(stored: string | null, account: string): string | null {
  const all = parseHouseRules(stored);
  const who = houseRulesWho(account);
  if (who === 'device' || !all[who]) return null;
  delete all[who];
  return JSON.stringify(all);
}

/** The record text after `account` accepted at `now`. Other accounts keep their entry (the newest HOUSE_RULES_ACCOUNTS_MAX stay). */
export function acceptHouseRules(stored: string | null, account: string | null, now: number, version: number = HOUSE_RULES_VERSION): string {
  const all = parseHouseRules(stored);
  all[houseRulesWho(account)] = { v: version, at: now };
  const device = all.device;
  const accounts = Object.entries(all)
    .filter(([who]) => who !== 'device')
    .sort((a, b) => b[1].at - a[1].at || (a[0] < b[0] ? -1 : 1))
    .slice(0, HOUSE_RULES_ACCOUNTS_MAX);
  return JSON.stringify({ ...(device ? { device } : {}), ...Object.fromEntries(accounts) });
}
