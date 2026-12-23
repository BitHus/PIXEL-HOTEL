// LANTERN EYE (D-TR9, client only): the tavern NEEDS VIEW. Pure selection: which things get a glowing mark, in which order, at most
// LANTERN_MAX. Reads what the GameAPI returned (TavernView) and the service tags; decides no rule. lanternEye3d.ts draws it.
import { brewReady, GUEST_PATIENCE_WARN_MS, type MaterialId, type TavernView } from '@pixel-hotel/shared';
import type { ServiceTag } from './tavernLooks.ts';

/** At most this many marks: more would be a second clutter. */
export const LANTERN_MAX = 8;
/** The view shows for this long when tapped (a key or button HOLD shows while held). */
export const LANTERN_SHOW_MS = 6000;

export type LanternKind = 'guest' | 'tap' | 'hatch' | 'stove' | 'barrel' | 'mess';

export interface LanternMark {
  /** Stable key: kind + id. */
  key: string;
  kind: LanternKind;
  /** The station uid, the guest id or the mess id. */
  ref: number;
  /** Lower = more urgent. */
  priority: number;
  /** A short label (a few words). */
  label: string;
  /** The product to draw as the icon (null = the kind's plain icon). */
  item: MaterialId | null;
  /** True when this week's craving asks for the item. */
  craved: boolean;
}

export type NeedsView = Pick<TavernView, 'guests' | 'brews' | 'mess' | 'craved'>;

const BASE: Record<LanternKind, number> = { guest: 0, tap: 2, hatch: 2, stove: 3, barrel: 3, mess: 6 };

/** Priority: a guest about to leave first; a station that is out of something a guest wants; a ready stove or barrel; empty before low; mess last. */
export function lanternMarks(view: NeedsView, tags: readonly ServiceTag[], now: number, max: number = LANTERN_MAX): LanternMark[] {
  const out: LanternMark[] = [];
  const craved = new Set<string>(view.craved ?? []);
  const wanted = new Set<string>();
  for (const g of view.guests) if (g.phase === 'order' && g.order) wanted.add(g.order.item);
  const isCraved = (item: MaterialId | null): boolean => item !== null && craved.has(item);
  for (const g of view.guests) {
    if (g.phase !== 'order' || !g.order || g.patienceMs > GUEST_PATIENCE_WARN_MS) continue;
    const c = isCraved(g.order.item);
    out.push({ key: `guest:${g.id}`, kind: 'guest', ref: g.id, priority: BASE.guest + g.patienceMs / GUEST_PATIENCE_WARN_MS - (c ? 0.2 : 0), label: 'Waiting too long', item: g.order.item, craved: c });
  }
  for (const t of tags) {
    const c = isCraved(t.item);
    if (t.kind === 'stove') {
      out.push({ key: `stove:${t.uid}`, kind: 'stove', ref: t.uid, priority: BASE.stove - (c ? 0.5 : 0), label: 'Dish ready', item: t.item, craved: c });
      continue;
    }
    const need = t.item !== null && wanted.has(t.item);
    const what = t.kind === 'tap' ? 'Tap' : 'Food counter';
    const label = t.level === 'empty' ? `${what} is empty` : `${what} is low`;
    const prio = BASE[t.kind] + (t.level === 'empty' ? 0 : 1) - (need ? 1 : 0) - (c ? 0.5 : 0);
    out.push({ key: `${t.kind}:${t.uid}`, kind: t.kind, ref: t.uid, priority: prio, label, item: t.item, craved: c });
  }
  for (const b of view.brews) {
    if (!brewReady(b, now)) continue;
    const c = isCraved(b.drink);
    out.push({ key: `barrel:${b.barrelUid}`, kind: 'barrel', ref: b.barrelUid, priority: BASE.barrel - (c ? 0.5 : 0), label: 'Brew ready', item: b.drink, craved: c });
  }
  for (const m of view.mess) {
    if (m.coins <= 0 && m.gems <= 0 && m.dish === null) continue;
    out.push({ key: `mess:${m.id}`, kind: 'mess', ref: m.id, priority: BASE.mess, label: m.coins > 0 ? 'Gems to take' : 'Table to clear', item: m.dish, craved: false });
  }
  return out.sort((a, b) => a.priority - b.priority || a.key.localeCompare(b.key)).slice(0, Math.max(0, max));
}
