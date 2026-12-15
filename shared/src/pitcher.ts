// D22 BUSY NIGHT SERVING (ROADMAP D22; IDEAS TCH14 pitcher round + F-TR6 bigger tray). Pure rules on plain data: no rng, no time.
//
// THE PITCHER: from renown rank PITCHER_RANK, the pour for a table guest whose WHOLE group (PITCHER_MIN or more table guests) ordered the
// same drink and waits for it fills a pitcher: ONE hold, the group's mugs come off ONE tap and stand on the tray as mugs tagged with the
// group (TrayMug.pitcher = groupId; each still takes a tray slot). One carry to the table serves every member (pitcherServe.ts). Every mug
// keeps its own price, pour tip (the one hold's grade goes on each mug) and renown; nothing extra is paid: it only saves the waiter time.
// THE BIG TRAY: from renown rank BIG_TRAY_RANK the tray holds BIG_TRAY_MAX (before: TRAY_MAX + the Steady hands skill, never past it).

import { BIG_TRAY_MAX, BIG_TRAY_RANK, PITCHER_ENABLED, PITCHER_MIN, PITCHER_RANK, SERVE_QUEUE_MAX } from './config.ts';
import type { GameState } from './gameState.ts';
import { isDrinkId } from './materials.ts';
import { renownRankOf } from './renown.ts';
import { riddleOpen } from './riddle.ts';
import { bonusesOf, trayMaxOf } from './skillRules.ts';
import type { Guest, TavernState } from './tavern.ts';
import type { TrayMug } from './tray.ts';

const rankOf = (t: Pick<TavernState, 'renown'>): number => renownRankOf(t.renown ?? 0);

/** True once the tavern's renown reached the big tray's rank. */
export function bigTrayUnlocked(t: Pick<TavernState, 'renown'>): boolean {
  return rankOf(t) >= BIG_TRAY_RANK;
}

/** How many mugs or dishes the tray holds now: BIG_TRAY_MAX from the rank, else TRAY_MAX + the skill (capped by BIG_TRAY_MAX). */
export function trayMaxFor(state: Pick<GameState, 'player' | 'tavern'>): number {
  const skill = Math.min(BIG_TRAY_MAX, trayMaxOf(bonusesOf(state.player)));
  return bigTrayUnlocked(state.tavern) ? Math.max(BIG_TRAY_MAX, skill) : skill;
}

/** How many orders may wait in the serve queue: SERVE_QUEUE_MAX, or the tray's size when that is bigger (the pour queue follows the big tray). */
export function serveQueueMaxFor(state: Pick<GameState, 'player' | 'tavern'>): number {
  return Math.max(SERVE_QUEUE_MAX, trayMaxFor(state));
}

/** True once the pitcher round is unlocked (kill switch on and the renown rank reached). */
export function pitcherUnlocked(t: Pick<TavernState, 'renown'>, enabled = PITCHER_ENABLED): boolean {
  return enabled && rankOf(t) >= PITCHER_RANK;
}

/**
 * The guests one pitcher pour for `guestId` serves (guestId first, then the others in guest order), or null for a single mug. A pitcher needs:
 * unlocked; a TABLE guest with an open, plain (no open riddle) order for a DRINK; every table guest of the group still in the tavern waits for
 * that same drink (at least PITCHER_MIN); no other open order of that drink is left short by it (mugs of it already on the tray go to other
 * guests first); `trayFree` slots and `tapMugs` mugs on the one tap for the whole group.
 */
export function pitcherGroup(t: Pick<TavernState, 'guests' | 'tray' | 'renown'>, guestId: number, tapMugs: number, trayFree: number, enabled = PITCHER_ENABLED): number[] | null {
  if (!pitcherUnlocked(t, enabled)) return null;
  const g = t.guests.find((x) => x.id === guestId);
  const item = g?.order?.item;
  if (!g || !item || g.kind2 === 'bar' || g.phase !== 'order' || riddleOpen(g.order) || !isDrinkId(item)) return null;
  const group = t.guests.filter((x) => x.groupId === g.groupId && x.kind2 !== 'bar' && x.phase !== 'leave');
  const waits = (x: Guest): boolean => x.phase === 'order' && x.order?.item === item && !riddleOpen(x.order);
  if (group.length < PITCHER_MIN || !group.every(waits)) return null;
  if (group.length > trayFree || group.length > tapMugs) return null;
  // The mugs of that drink already on the tray belong to other guests first: the pitcher must not leave any of them short.
  const open = t.guests.filter(waits).length;
  const onTray = t.tray.filter((m) => m.item === item).length;
  if (onTray + group.length > open) return null;
  return [g.id, ...group.filter((x) => x.id !== g.id).map((x) => x.id)];
}

/** The pitcher's mugs on the tray: `n` mugs of `item`, tagged with the group. */
export function pitcherMugs(item: TrayMug['item'], n: number, groupId: number): TrayMug[] {
  return Array.from({ length: n }, () => ({ item, pitcher: groupId }));
}

/** The grade of ONE hold goes on the mugs that pour put on the tray (the last `n`: one for a mug, the whole pitcher for a pitcher). */
export function gradeLastPour(tray: readonly TrayMug[], n: number, perfect: boolean): TrayMug[] {
  const from = tray.length - Math.max(1, n);
  return tray.map((m, i) => (i >= from ? { ...m, perfect } : m));
}

/** The groups that have a pitcher on the tray (each once, in tray order). */
export function pitchersOnTray(tray: readonly TrayMug[]): number[] {
  return [...new Set(tray.filter((m) => m.pitcher !== undefined).map((m) => m.pitcher!))];
}

/** The pitcher on the tray that serves this guest (their group's, of their ordered item), or null. */
export function pitcherFor(t: Pick<TavernState, 'guests' | 'tray'>, guestId: number): number | null {
  const g = t.guests.find((x) => x.id === guestId);
  if (!g?.order || g.phase !== 'order' || g.kind2 === 'bar') return null;
  return t.tray.some((m) => m.pitcher === g.groupId && m.item === g.order!.item) ? g.groupId : null;
}
