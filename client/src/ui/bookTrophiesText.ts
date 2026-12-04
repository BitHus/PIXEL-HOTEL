// TP2 TROPHIES TAB: the words of the Book's Trophies list (pure; ui/bookPanel.ts draws them). No rules here: the rows come from
// GameAPI getTrophies (shared/src/trophies.ts trophyList), the missing members from trophyMissing.
import { FURNITURE_TYPES, bookEntries, enemyKey, getFurnitureType, getMaterialType, isMaterialId, type Player, type TrophyMetal, type TrophyRow } from '@pixel-hotel/shared';

const METAL_WORDS: Record<TrophyMetal, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The metal as a word (never colour alone). */
export function trophyMetalWord(metal: TrophyMetal): string {
  return METAL_WORDS[metal];
}

/** "4 Dec 2026" (UTC, so the same on every device). */
export function trophyDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "9 / 12". */
export function trophyCount(row: Pick<TrophyRow, 'found' | 'total'>): string {
  return `${row.found} / ${row.total}`;
}

/** The fill of the row's bar, 0 to 100. */
export function trophyPercent(row: Pick<TrophyRow, 'found' | 'total'>): number {
  return row.total > 0 ? Math.min(100, Math.round((row.found / row.total) * 100)) : 0;
}

/** The short status beside the metal word: ready, earned date, opens later; a set being worked on has none (the bar says it). */
export function trophyStatus(row: Pick<TrophyRow, 'state' | 'earnedAt'>): string {
  switch (row.state) {
    case 'ready':
      return 'Ready';
    case 'taken':
      return row.earnedAt !== undefined ? `Earned ${trophyDate(row.earnedAt)}` : 'Earned';
    case 'later':
      return 'Opens later';
    default:
      return '';
  }
}

/** The header line: set trophies taken of the sets that are open now (a taken set always counts). "7 of 19 trophies". */
export function trophyHeadLine(rows: readonly TrophyRow[]): string {
  const sets = rows.filter((r) => r.kind === 'set' && r.state !== 'later');
  const taken = sets.filter((r) => r.state === 'taken').length;
  return `${taken} of ${sets.length} ${sets.length === 1 ? 'trophy' : 'trophies'}`;
}

/** A Pocket Barrel step's label: the trophies it needs ("5", "10"), "All" for the golden one. */
export function barrelStepLabel(row: Pick<TrophyRow, 'metal' | 'total'>): string {
  return row.metal === 'gold' ? 'All' : String(row.total);
}

/** The toast when a set turns ready during play (once per set per session). */
export function trophyReadyToast(trophyName: string): string {
  return `Trophy ready: ${trophyName}. Take it in the Book.`;
}

/** The toast after Take. */
export function trophyTakenToast(trophyName: string): string {
  return `Trophy taken: ${trophyName}. It is in your bag.`;
}

/** The toast when Take is refused (the set changed, or the bag is full). */
export const TROPHY_REFUSED_TOAST = 'Cannot take that trophy now. Is your bag full?';

/** The unfolded row shows at most this many missing entries, then "+N more". */
export const TROPHY_MISSING_SHOWN = 18;

const ENEMY_NAMES = new Map(bookEntries('enemies').map((e) => [e.id, e.name] as const));
const FURNITURE_IDS = new Set(FURNITURE_TYPES.map((f) => f.id));

export type TrophyMemberKind = 'material' | 'furniture' | 'enemy' | 'other';

/** What kind of thing a set member id is (for its picture). Recipe pair keys, clothing, landmarks and lanterns are 'other'. */
export function trophyMemberKind(id: string): TrophyMemberKind {
  if (isMaterialId(id)) return 'material';
  if (ENEMY_NAMES.has(id)) return 'enemy';
  return FURNITURE_IDS.has(id) ? 'furniture' : 'other';
}

/** A missing member's label: its name once the Book knows it (seen, or an enemy met but not yet beaten), else "???" (never where). */
export function trophyMemberLabel(id: string, seen: Player['seen']): string {
  const kind = trophyMemberKind(id);
  if (kind === 'enemy') return seen[enemyKey(id)] !== undefined ? (ENEMY_NAMES.get(id) ?? '???') : '???';
  if (seen[id] === undefined) return '???';
  if (kind === 'material') return getMaterialType(id as never).name;
  if (kind === 'furniture') return getFurnitureType(id).name;
  return '???';
}
