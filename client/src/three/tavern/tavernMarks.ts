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
  /** A cask that is as good as its rack makes it, while the cellar door is in this room (null = none). */
  ripe?: { item: MaterialId; count: number } | null;
}

/** The cellar door's mark: not a placed item, so not an 'item:' thing. */
export const CELLAR_MARK = 'door:0';

/** Slot order breaks ties just as it does in serviceTags. Single-drink stands keep their plain dot. */
function tapStock(taps: TavernView['taps'], standUid: number) {
  let low: TavernView['taps'][number] | undefined;
  let mixed = false;
  for (let s = 0; s < TAP_SLOTS; s++) {
    const t = tapOf(taps, standUid, s);
    if (!t || t.mugs <= 0) continue;
    if (low && low.drink !== t.drink) mixed = true;
    if (!low || t.mugs < low.mugs) low = t;
  }
  return { count: low?.mugs ?? 0, icon: mixed ? low?.drink : undefined };
}

/** The lowest loaded slot of a tap stand (0 = nothing loaded). */
export function tapStandMugs(taps: TavernView['taps'], standUid: number): number {
  return tapStock(taps, standUid).count;
}

function identifyDrink(mark: WorldMark, drink: MaterialId | undefined): void {
  if (!drink || !mark.count) return;
  mark.icon = drink;
  mark.label = `Tap${mark.warn ? ' low' : ''}, ${getMaterialType(drink).name}, ${mark.count} left`;
}

/** The marks to draw now, one per thing at most (a batch keeps its timer or tick even during the guide). */
export function tavernMarks(i: TavernMarkInput): WorldMark[] {
  const out: WorldMark[] = [];
  const guide = i.guideUid;
  if (guide !== null && !i.rings.some(r => r.uid === guide && r.state !== 'needs')
      && !i.tags.some(t => t.uid === guide && t.kind === 'stove')) out.push(guideMark(guide));
  for (const r of i.rings) {
    const m = stationMark(r.uid, r.state, r.fill);
    if (m?.look === 'tick' && r.vessel) m.vessel = r.vessel;
    if (m) out.push(m);
  }
  for (const t of i.tags) {
    const plates = t.counter ? 'Food counter' : 'Hatch';
    if (t.kind === 'stove') {
      const m = stationMark(t.uid, 'ready', 1);
      if (m) m.vessel = 'pot';
      if (m) out.push(m);
      continue;
    }
    const m = stockMark({ uid: t.uid, level: t.level === 'empty' ? 'empty' : 'low', count: t.count, near: i.near(t.uid), name: t.kind === 'tap' ? 'Tap' : plates });
    // The count belongs to the lowest slot. An empty tag can remember a previous dish.
    if (m && t.kind === 'hatch' && t.level === 'low' && t.item && m.count) {
      m.icon = t.item;
      m.label = `${plates} low, ${getMaterialType(t.item).name}, ${m.count} left`;
    }
    if (m && t.kind === 'tap' && m.count) identifyDrink(m, tapStock(i.taps, t.uid).icon);
    if (m) out.push(m);
  }
  // CALM SCREEN 20 DEC (owner phone shot: a '6' floated over the taps): a tap stand that is fine shows NOTHING, also while the avatar
  // stands there (the tap card and the bar panel keep the counts); low and empty still say so above.
  // THE TAVERN LOOP: ripe at a glance, also from upstairs: the drink's own picture over the cellar door.
  if (i.ripe) out.push({ thing: CELLAR_MARK, tier: 'info', look: 'order', icon: i.ripe.item, served: true, tappable: false, label: `Ripe in the cellar: ${i.ripe.count} × ${getMaterialType(i.ripe.item).name}` });
  for (const o of i.orders) out.push(orderMark(o.guestId, o.item, o.served, o.patience));
  return oneMarkPerThing(out);
}
