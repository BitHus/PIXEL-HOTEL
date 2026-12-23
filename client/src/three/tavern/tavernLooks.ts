// 3D tavern looks (pure, no THREE): which stations get a small service tag, how full a tap shows, which bottles stand on the bar.
// Reads what the GameAPI returned (TavernView, menu rows); decides no rule. Order details stay in the orders strip: a tag is about a STATION.
import { cookReady, recalled, stashSlotOf, STASH_SLOTS, TAP_CAP, TAP_SLOTS, tapOf, type MaterialId, type MenuRowView, type TavernView } from '@pixel-hotel/shared';

export type TagKind = 'stove' | 'tap' | 'hatch';

/** One small hanging tag over a station that needs the player. */
export interface ServiceTag {
  uid: number;
  kind: TagKind;
  /** The product shown on the tag (null = none known: the tag draws a plain mug or plate). */
  item: MaterialId | null;
  /** 'ready' = collect it, 'low' = nearly out, 'empty' = out. */
  level: 'ready' | 'low' | 'empty';
  /** The fill bar 0..1 (ready = 1). */
  frac: number;
  /** A small number next to the icon (dishes ready, mugs or plates left), 0 = none. */
  count: number;
  /** hatch: true = it is the food counter on the bar. */
  counter?: boolean;
}

type TagView = Pick<TavernView, 'cooks' | 'taps' | 'stash' | 'lowStock' | 'lastLoaded'>;

/** How full a tap's glass shows, 0..1 (a skill can raise the cap: never over 1). */
export function fillFrac(mugs: number, cap: number = TAP_CAP): number {
  return mugs <= 0 ? 0 : Math.min(1, mugs / Math.max(cap, mugs));
}

/** The glass of one tap: its fill and drink (null drink = empty). */
export function tapFill(taps: TavernView['taps'], standUid: number, slot: number): { frac: number; drink: MaterialId | null } {
  const t = tapOf(taps, standUid, slot);
  return t ? { frac: fillFrac(t.mugs), drink: t.drink } : { frac: 0, drink: null };
}

/**
 * The tags to show now: a stove whose batch is ready, a tap stand that is low or dry, a serving hatch that is low or dry, or empty while
 * cooked dishes wait in the bag (`dishesInBag`, `hatchUids` = the hatches in the room). Sorted by uid, then kind, so the set is stable.
 */
export function serviceTags(view: TagView, now: number, dishesInBag: boolean, hatchUids: readonly number[], counterUids: readonly number[] = []): ServiceTag[] {
  const out: ServiceTag[] = [];
  for (const c of view.cooks) {
    if (cookReady(c, now)) out.push({ uid: c.stoveUid, kind: 'stove', item: c.food, level: 'ready', frac: 1, count: c.qty + (c.bonus ?? 0) });
  }
  for (const m of view.lowStock) {
    const empty = m.level === 'empty';
    if (m.kind === 'tap') {
      const slots = Array.from({ length: TAP_SLOTS }, (_, s) => tapOf(view.taps, m.uid, s));
      const low = slots.filter(t => t !== undefined).sort((a, b) => a.mugs - b.mugs)[0];
      const gone = slots.map((t, s) => t ? undefined : recalled(view.lastLoaded, 'tap', m.uid, s)).find(d => d !== undefined);
      out.push({ uid: m.uid, kind: 'tap', item: empty ? (gone ?? null) : (low?.drink ?? null), level: m.level, frac: empty ? 0 : fillFrac(low?.mugs ?? 0), count: empty ? 0 : (low?.mugs ?? 0) });
    } else {
      const slots = Array.from({ length: STASH_SLOTS }, (_, s) => stashSlotOf(view.stash, m.uid, s));
      const low = slots.filter(s => s !== undefined).sort((a, b) => a.plates - b.plates)[0];
      const gone = slots.map((t, s) => t ? undefined : recalled(view.lastLoaded, 'stash', m.uid, s)).find(d => d !== undefined);
      out.push({ uid: m.uid, kind: 'hatch', item: empty ? (gone ?? null) : (low?.dish ?? null), level: m.level, frac: empty ? 0 : fillFrac(low?.plates ?? 0, 6), count: empty ? 0 : (low?.plates ?? 0) });
    }
  }
  if (dishesInBag) {
    for (const uid of hatchUids) {
      if (out.some((t) => t.uid === uid) || view.stash.some((s) => s.pieceUid === uid && s.plates > 0)) continue;
      out.push({ uid, kind: 'hatch', item: null, level: 'empty', frac: 0, count: 0 });
    }
  }
  for (const t of out) if (counterUids.includes(t.uid)) t.counter = true;
  return out.sort((a, b) => a.uid - b.uid || a.kind.localeCompare(b.kind));
}

/** The bottles on the bar's back edge: one per drink that is ON the menu, in menu order, `perPiece` on each bar piece at most. */
export function bottleDrinks(rows: readonly Pick<MenuRowView, 'id' | 'on'>[], isDrink: (id: MaterialId) => boolean, pieces: number, perPiece = 3): MaterialId[] {
  return rows.filter((r) => r.on && isDrink(r.id)).map((r) => r.id).slice(0, Math.max(0, pieces) * perPiece);
}
