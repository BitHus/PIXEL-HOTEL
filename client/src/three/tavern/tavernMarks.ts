// TAVERN MARKS (owner 4 Dec, WORLD MARK FAMILY): every floating mark of the tavern as plain data, ONE per thing: station timers (barrel,
// stove), stock dots (taps, serving hatch), guest orders and the guide's station mark. Pure (no THREE, no DOM): it reads what the GameAPI
// returned and the family's rules (core/worldMarks.ts); it decides no game rule. Drawn by core/worldMarks3d.ts.
import { TAP_SLOTS, getMaterialType, tapOf, type MaterialId, type TavernView } from '@pixel-hotel/shared';
import { guideMark, oneMarkPerThing, orderMark, stationMark, stockMark, type WorldMark } from '../core/worldMarks.ts';
import type { StationRing } from './stationTimer.ts';
import type { ServiceTag } from './tavernLooks.ts';

export interface TavernMarkInput {
  /** The running and ready batches (stationTimer.stationRings). */
  rings: readonly StationRing[];
  /** The stations that need the player (tavernLooks.serviceTags): a ready stove, a low or dry tap stand or hatch. */
  tags: readonly ServiceTag[];
  taps: TavernView['taps'];
  /** The tap stands in the room (uids). */
  tapStands: readonly number[];
  /** True when the avatar stands at this piece (or pours there). */
  near(uid: number): boolean;
  /** The guests with an open wish: what they want, whether the tray holds it and (SV1) their patience left (shared guestPatience). */
  orders: readonly { guestId: number; item: MaterialId; served: boolean; patience?: { frac: number; warn: boolean } }[];
  /** The station the guide points at (null = none). */
  guideUid: number | null;
}

/** The lowest loaded slot of a tap stand (0 = nothing loaded). */
export function tapStandMugs(taps: TavernView['taps'], standUid: number): number {
  let low = Infinity;
  for (let s = 0; s < TAP_SLOTS; s++) {
    const t = tapOf(taps, standUid, s);
    if (t && t.mugs > 0) low = Math.min(low, t.mugs);
  }
  return low === Infinity ? 0 : low;
}

/** The marks to draw now, one per thing at most (guide > ready > busy > info). */
export function tavernMarks(i: TavernMarkInput): WorldMark[] {
  const out: WorldMark[] = [];
  if (i.guideUid !== null) out.push(guideMark(i.guideUid));
  for (const r of i.rings) {
    const m = stationMark(r.uid, r.state, r.fill);
    if (m) out.push(m);
  }
  const tagged = new Set<number>();
  for (const t of i.tags) {
    if (t.kind === 'stove') {
      const m = stationMark(t.uid, 'ready', 1);
      if (m) out.push(m);
      continue;
    }
    tagged.add(t.uid);
    const m = stockMark({ uid: t.uid, level: t.level === 'empty' ? 'empty' : 'low', count: t.count, near: i.near(t.uid), name: t.kind === 'tap' ? 'Tap' : 'Hatch' });
    // The count belongs to the lowest slot. An empty tag can remember a previous dish.
    if (m && t.kind === 'hatch' && t.level === 'low' && t.item && m.count) {
      m.icon = t.item;
      m.label = `Hatch low, ${getMaterialType(t.item).name}, ${m.count} left`;
    }
    if (m) out.push(m);
  }
  // A tap stand that is fine shows its count only while the avatar stands at the taps.
  for (const uid of i.tapStands) {
    if (tagged.has(uid) || !i.near(uid)) continue;
    const m = stockMark({ uid, level: 'ok', count: tapStandMugs(i.taps, uid), near: true, name: 'Tap' });
    if (m) out.push(m);
  }
  for (const o of i.orders) out.push(orderMark(o.guestId, o.item, o.served, o.patience));
  return oneMarkPerThing(out);
}
