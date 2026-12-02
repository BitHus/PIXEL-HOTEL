// DH1 ROOM THEMES (Habbo pick): theme cards in shared/data/roomThemes.json, each a handful of furniture families. A room's themes are DERIVED from
// its placed items (no save). The best match gives a small capped appeal bonus (THEME_APPEAL_MAX) and, when complete, a badge name. Pure.

import themeData from '../data/roomThemes.json';
import { THEME_APPEAL_MAX, THEME_BONUS_MIN_SHARE } from './config.ts';
import type { FurnitureItem } from './types.ts';

export interface ThemeNeed {
  label: string;
  anyOf: readonly string[];
  count: number;
}
export interface ThemeCard {
  id: string;
  name: string;
  badge: string;
  blurb: string;
  needs: readonly ThemeNeed[];
}
export interface ThemeProgress {
  theme: ThemeCard;
  /** 0 to 1: the share of wanted pieces present (each need counts min(have, count), weighted by count). */
  share: number;
  complete: boolean;
  /** Needs still short, with how many more pieces are wanted. */
  missing: { label: string; short: number }[];
}

type Placed = Pick<FurnitureItem, 'typeId' | 'roomId'>;

export const ROOM_THEMES: readonly ThemeCard[] = themeData.themes;

/** How complete one theme is for the pieces in this room. */
export function themeProgress(items: readonly Placed[], roomId: number, theme: ThemeCard): ThemeProgress {
  let got = 0;
  let want = 0;
  const missing: { label: string; short: number }[] = [];
  for (const need of theme.needs) {
    const have = items.filter((i) => i.roomId === roomId && need.anyOf.includes(i.typeId)).length;
    got += Math.min(have, need.count);
    want += need.count;
    if (have < need.count) missing.push({ label: need.label, short: need.count - have });
  }
  return { theme, share: want === 0 ? 0 : got / want, complete: missing.length === 0 && want > 0, missing };
}

/** The theme this room matches best (highest share; ties by card order), or null when nothing in the room fits any theme. */
export function bestTheme(items: readonly Placed[], roomId: number): ThemeProgress | null {
  let best: ThemeProgress | null = null;
  for (const t of ROOM_THEMES) {
    const p = themeProgress(items, roomId, t);
    if (p.share > 0 && (!best || p.share > best.share)) best = p;
  }
  return best;
}

/** The appeal a progress adds: 0 under THEME_BONUS_MIN_SHARE, else at least 1; a finished theme gives the full THEME_APPEAL_MAX. Never above it. */
export function themeAppealBonus(p: ThemeProgress | null): number {
  if (!p || p.share < THEME_BONUS_MIN_SHARE) return 0;
  if (p.complete) return THEME_APPEAL_MAX;
  return Math.min(THEME_APPEAL_MAX, Math.max(1, Math.floor(THEME_APPEAL_MAX * p.share)));
}

/** The badge name of a finished theme, else null. */
export function themeBadge(p: ThemeProgress | null): string | null {
  return p?.complete ? p.theme.badge : null;
}

/** "barrel" -> "barrels", "wall torch or lantern" -> "wall torches or lanterns" (each 'or' part is pluralised). */
export function pluralLabel(noun: string): string {
  return noun
    .split(' or ')
    .map((part) => {
      if (/(s|x|ch|sh)$/.test(part)) return `${part}es`;
      if (/[^aeiou]y$/.test(part)) return `${part.slice(0, -1)}ies`;
      if (/lf$/.test(part)) return `${part.slice(0, -1)}ves`;
      return `${part}s`;
    })
    .join(' or ');
}

/** One line for the Room panel: "Cosy Hearth 60%: needs a rug, 2 more warm lamps". */
export function themeSummary(p: ThemeProgress | null): string {
  if (!p) return 'No theme yet: place a fireplace, bookshelf or plants to start one.';
  if (p.complete) return `${p.theme.name} complete: badge ${p.theme.badge}.`;
  const need = p.missing.slice(0, 3).map((m) => (m.short > 1 ? `${m.short} more ${pluralLabel(m.label.replace(/^an? /, ''))}` : m.label)).join(', ');
  return `${p.theme.name} ${Math.round(p.share * 100)}%: needs ${need}.`;
}
