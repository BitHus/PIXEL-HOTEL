// THE CELLAR LEDGER's lines (pure, tested): what ripens on the keg racks, what comes first, the beds and who waits upstairs.
// Drawn on the wall by three/tavern/ledgerBoard3d.ts and as a card by ledgerPanel.ts.
import { moneyText } from './moneyWord.ts';
import { brewFans, cellarPartyLine, getMaterialType, plantList, type Bonuses, type Cask, type CaskCap, type CaskTier, type MaterialId, type Room, type SeenMap, type TavernView } from '@pixel-hotel/shared';
import { cookTimeText } from './cookingPanel.ts';
import { caskChoice, tierLabel } from './caskText.ts';

export interface LedgerRow {
  rackUid: number;
  upstairs?: boolean;
  packed?: boolean;
  slot: number;
  drink: MaterialId;
  mugs: number;
  tier: CaskTier;
  /** As good as its rack makes it. */
  best: boolean;
  nextInMs: number;
  /** 'Ready' or 'Aged in 5 min'. */
  say: string;
  value: string;
  fan: string;
}

export interface Ledger {
  party: string;
  /** Ready ones first, then the one that changes soonest. */
  rows: LedgerRow[];
  beds: { ripe: number; growing: number } | null;
  /** Guests upstairs with an open order. */
  waiting: number;
}

export function ledgerTime(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return min > 1 ? `${min} min` : cookTimeText(ms);
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}

export function cellarLedger(casks: readonly Cask[], caps: Readonly<Record<number, CaskCap>>, now: number, room: Pick<Room, 'kind' | 'plants'> | null, guests: TavernView['guests'], skills?: Bonuses, cellarItems?: readonly { uid: number }[], bagItems: readonly { uid: number }[] = [], seen: SeenMap = {}): Ledger {
  const rows = casks.map((c): LedgerRow => {
    const cap = caps[c.rackUid] ?? 'vintage';
    const { now: current, later } = caskChoice(c, now, cap, skills);
    const value = `${moneyText(current.each * c.mugs)} now` + (later ? ` · ${later.each * c.mugs} ${later.tier}` : '');
    const packed = bagItems.some(i => i.uid === c.rackUid);
    const upstairs = !packed && cellarItems !== undefined && !cellarItems.some(i => i.uid === c.rackUid);
    return { rackUid: c.rackUid, upstairs, packed, slot: c.slot, drink: c.drink, mugs: c.mugs, tier: current.tier, best: !later,
      value, fan: brewFans(c.drink, seen), nextInMs: later?.inMs ?? 0, say: later ? `${tierLabel(later.tier)} in ${ledgerTime(later.inMs)}` : 'Ready' };
  }).sort((a, b) => a.nextInMs - b.nextInMs || a.rackUid - b.rackUid || a.slot - b.slot);
  const plants = room?.kind === 'cellar' ? plantList(room as Room).map((p) => p.plant) : null;
  const ripe = plants?.filter((p) => p.readyAt <= now).length ?? 0;
  return {
    rows,
    party: cellarPartyLine(now),
    beds: plants?.length ? { ripe, growing: plants.length - ripe } : null,
    waiting: guests.filter((g) => g.phase === 'order' && g.order !== null).length,
  };
}

export function rowName(r: LedgerRow): string {
  return `${r.mugs} × ${getMaterialType(r.drink).name}${r.packed ? ' · In bag' : r.upstairs ? ' · Go upstairs' : ''}`;
}

export function bedsLine(b: NonNullable<Ledger['beds']>): string {
  const parts = [b.ripe ? `${b.ripe} ripe` : '', b.growing ? `${b.growing} growing` : ''].filter(Boolean);
  return `Beds: ${parts.join(', ')}`;
}
export function waitingLine(n: number): string {
  return `${n} guest${n === 1 ? '' : 's'} waiting`;
}

/** A taste from the cask: one line, never a number. */
export function tasteLine(tier: CaskTier, best: boolean): string {
  if (best) return 'Mmm. This one is ready.';
  return tier === 'fresh' ? 'Still young. Leave it a while.' : 'Good already. It can get better.';
}
