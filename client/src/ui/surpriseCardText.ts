// PURE (surpriseCardText.test.ts): the words and rows of the SURPRISE LADDER card and its odds sheet (V2; vault
// 03 Ontwerp/Verrassingsladder.md section 1 'De kaart', 2 rule 4 'Kansenblad', 5). The odds sheet rows come straight from the
// shared oddsSheet / containerSheet (the same data as the roll), so the card can never show other odds than the rules use.
// Rank colours through shared rarityStyle (one rank set). Never gems, gold or a coin word here.
import {
  type OddsSheet,
  type Rank,
  rankOf,
  rarityStyle,
  setPieceOf,
  type SheetLine,
  SURPRISE_THEMES,
  SURPRISE_TIER_RANK,
  SURPRISE_TIERS,
  surpriseSetOn,
  type SurpriseCarrier,
  type SurpriseLoot,
  type SurpriseTier,
} from '@pixel-hotel/shared';

export const TIER_WORD: Record<SurpriseTier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', diamond: 'Diamond' };
const CARRIER_WORD: Record<SurpriseCarrier, string> = { pouch: 'pouch', chest: 'chest', geode: 'geode' };

/** 'Gold chest', 'Bronze pouch'. */
export function containerTitle(tier: SurpriseTier, carrier: SurpriseCarrier): string {
  return `${TIER_WORD[tier]} ${CARRIER_WORD[carrier]}`;
}

/** The rank of anything out of a container: a set piece by its tier (V6 adds them to clothing.json), else the item's own rank. */
export function lootRank(id: string): Rank {
  const piece = setPieceOf(id);
  return piece ? SURPRISE_TIER_RANK[piece.tier] : rankOf(id);
}

/** What the player had BEFORE this container (the caller reads it before the loot is granted). */
export interface HadBefore {
  /** Ever seen (the Book): false = a NEW dot. */
  seen(id: string): boolean;
  /** Owned a copy already: true = a Spare. */
  owned(id: string): boolean;
}

export interface CardLine {
  id: string;
  name: string;
  qty: number;
  rank: Rank;
  /** Rank colour (hex) for the row's border. */
  color: string;
  isNew: boolean;
  spare: boolean;
  kind: SurpriseLoot['kind'];
}

const RANK_ORDER: Record<Rank, number> = { common: 0, rare: 1, ultra_rare: 2, legendary: 3 };

/** The card's rows: highest rank first, then set pieces before materials, in loot order otherwise. */
export function cardLines(loot: readonly SurpriseLoot[], had: HadBefore, nameOf: (id: string) => string): CardLine[] {
  const rows = loot.map((l, i) => {
    const rank = lootRank(l.item);
    const piece = setPieceOf(l.item);
    return {
      i,
      line: { id: l.item, name: piece?.name ?? nameOf(l.item), qty: l.qty, rank, color: rarityStyle(rank).color, isNew: !had.seen(l.item), spare: l.kind === 'set' && had.owned(l.item), kind: l.kind } satisfies CardLine,
    };
  });
  const setFirst = (k: SurpriseLoot['kind']): number => (k === 'set' ? 0 : k === 'decor' ? 1 : 2);
  rows.sort((a, b) => RANK_ORDER[b.line.rank] - RANK_ORDER[a.line.rank] || setFirst(a.line.kind) - setFirst(b.line.kind) || a.i - b.i);
  return rows.map((r) => r.line);
}

/** The ONE set line ('Old Mooring 2/5'): pieces owned after this container, the new ones counted. */
export function setLine(theme: string, ownedBefore: (id: string) => boolean, loot: readonly SurpriseLoot[]): string | null {
  const t = SURPRISE_THEMES[theme];
  if (!t || !surpriseSetOn(theme)) return null;
  const got = new Set(loot.filter((l) => l.kind === 'set').map((l) => l.item));
  const have = t.pieces.filter((p) => ownedBefore(p.id) || got.has(p.id)).length;
  return `${t.name} ${have}/${t.pieces.length}`;
}

/** A chance as the sheet shows it: '35%', '2.5%', '0.4%', '<0.1%'; 1 = 'Always'. */
export function pct(p: number): string {
  if (p >= 0.9995) return 'Always';
  const v = p * 100;
  if (v <= 0) return '0%';
  if (v < 0.1) return '<0.1%';
  if (v < 10) return `${Math.round(v * 10) / 10}%`;
  return `${Math.round(v)}%`;
}

export interface OddsRow {
  id: string;
  name: string;
  /** '1-3' or '1'. */
  qty: string;
  chance: string;
  rank: Rank;
  color: string;
}

/** The tier row of the sheet ('Bronze 72%', ...); a fixed tier (night crate, splice milestone) = one row 'Always'. */
export function tierRows(sheet: OddsSheet | null, fixed: SurpriseTier): { tier: SurpriseTier; word: string; chance: string; color: string }[] {
  const color = (t: SurpriseTier): string => rarityStyle(SURPRISE_TIER_RANK[t]).color;
  if (!sheet) return [{ tier: fixed, word: TIER_WORD[fixed], chance: 'Always', color: color(fixed) }];
  return sheet.tiers.filter((r) => r.p > 0).map((r) => ({ tier: r.tier, word: TIER_WORD[r.tier], chance: pct(r.p), color: color(r.tier) }));
}

/** The contents of one tier with chances (highest rank first, then likeliest). */
export function contentRows(lines: readonly SheetLine[], nameOf: (id: string) => string): OddsRow[] {
  return lines
    .map((l) => {
      const rank = lootRank(l.item);
      return { id: l.item, name: setPieceOf(l.item)?.name ?? nameOf(l.item), qty: l.min === l.max ? `${l.min}` : `${l.min}-${l.max}`, chance: pct(l.p), rank, color: rarityStyle(rank).color, p: l.p };
    })
    .sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank] || b.p - a.p)
    .map(({ p: _p, ...row }) => row);
}

/** The tiers a sheet can open on (every tier with a chance, or the fixed one). */
export function sheetTiers(sheet: OddsSheet | null, fixed: SurpriseTier): SurpriseTier[] {
  if (!sheet) return [fixed];
  return SURPRISE_TIERS.filter((t) => (sheet.tiers.find((r) => r.tier === t)?.p ?? 0) > 0);
}

// ---------- several containers on one card, and where the card stands ----------

/** One list of loot out of several containers (the folded ones of the queue): the same item is one row with the summed count. */
export function mergeLoot(lists: readonly (readonly SurpriseLoot[])[]): SurpriseLoot[] {
  const out: SurpriseLoot[] = [];
  for (const l of lists.flat()) {
    const had = out.find((o) => o.item === l.item);
    if (had) had.qty += l.qty;
    else out.push({ ...l });
  }
  return out;
}

/** How long the card stays by itself (ms): long enough to read every row; opening the odds or touching the card keeps it. */
export function cardStayMs(rows: number): number {
  return 4000 + Math.max(0, rows) * 700;
}

export interface LaneBox { left: number; right: number; top: number; bottom: number }
/** Room between the card and the things around it. */
export const LANE_GAP = 8;
/** The card never gets smaller than this (a tiny screen then scrolls inside the card). */
export const LANE_MIN_H = 170;

/**
 * The free lane for the card (screen px): it stands at the bottom, ABOVE everything in the lower half that shares its width (hotbar,
 * orders, door button, run buttons) and below everything in the upper half (top bar, guide line).
 */
export function cardLane(viewH: number, card: { left: number; right: number }, boxes: readonly LaneBox[]): { bottom: number; maxH: number } {
  let floor = viewH;
  let roof = 0;
  for (const b of boxes) {
    if (b.right <= b.left || b.bottom <= b.top || b.right <= card.left || b.left >= card.right) continue;
    if ((b.top + b.bottom) / 2 > viewH / 2) floor = Math.min(floor, b.top);
    else roof = Math.max(roof, b.bottom);
  }
  return { bottom: viewH - floor + LANE_GAP, maxH: Math.max(LANE_MIN_H, floor - roof - 2 * LANE_GAP) };
}
