// TAVERN 10 DEC TABLE LIFE (pure, tableLife.test.ts): what seated table guests do between orders, looks only. Guests who came together
// talk (one tells, the others turn to listen and sometimes laugh), a table with two drinks up clinks them now and then, and when the
// house has ROUND_MIN or more drinks up at once the whole room raises them together (the toast round). Deterministic from the
// guest list and the clock (a hash per group and time slot, no rng): the same moment always gives the same beat. No rules, no pay.
import { DRINK_TYPES, type Guest } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { TOAST_RANGE_PX, toastReady } from './ideasToast.ts';

/** One talk turn (s): a new talker (or a quiet moment) every slot. */
export const TALK_SLOT_S = 3.4;
/** Share of talk slots in which someone talks. */
export const TALK_SHARE = 0.75;
/** Share of talk slots that end in a laugh from the listeners (its last LAUGH_S). */
export const LAUGH_SHARE = 0.22;
export const LAUGH_S = 1.3;
/** A table with two drinks up: a chance per slot that they clink (s, share). */
export const TOAST_SLOT_S = 16;
export const TOAST_SHARE = 0.55;
/** One toast (s); people/pose3d.ts TOAST_POSE_S plays it. */
export const TOAST_S = 1.6;
/** THE TOAST ROUND: this many drinks up at table seats at once = the whole room may raise them together, once per slot (s, share). */
export const ROUND_MIN = 3;
export const ROUND_SLOT_S = 28;
export const ROUND_SHARE = 0.6;
/** The most a seated guest turns from the seat's facing (rad): a turn of the shoulders, never a back to the table. */
export const TURN_MAX = 0.6;
/** When in its slot the clink rings (s after the toast starts): the bump of TOAST_POSE_S. */
export const CLINK_AT_S = 0.6;

export type TableGesture = 'talk' | 'toast' | 'laugh';
export interface TableBeat {
  g: TableGesture | null;
  /** Turn from the seat's facing (rad, clamped to +-TURN_MAX). */
  turn: number;
}
export interface TableLife {
  beats: Map<number, TableBeat>;
  /** The toasts that start in this slot: one per table group or one for the round, with where they meet (world px) and a key to ring once. */
  toasts: { key: string; x: number; y: number; n: number; round: boolean; startS: number }[];
}

/** A stable 0..1 hash of two numbers (no rng: the same group and slot always give the same answer). */
export function hash01(a: number, b: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const isDrink = (id: string): boolean => DRINK_TYPES.some((d) => d.id === id);

/** A guest who may join in: seated at a table (not a bar guest), settled, waiting calmly or eating; never one who had to call out. */
export function joinsIn(g: Guest): boolean {
  return g.seated && g.kind2 !== 'bar' && !g.warned && (g.phase === 'settle' || g.phase === 'order' || g.phase === 'eat');
}
const drinking = (g: Guest): boolean => g.phase === 'eat' && g.order !== null && isDrink(g.order.item);

/** The turn (rad from the seat's facing) that faces `to` from `g`, clamped. */
export function turnToward(g: Guest, to: { x: number; y: number }): number {
  const dx = to.x - g.x;
  const dy = to.y - g.y;
  if (Math.hypot(dx, dy) < 1) return 0;
  let d = Math.atan2(dx, dy) - YAW[g.facing];
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.max(-TURN_MAX, Math.min(TURN_MAX, d));
}

const centre = (gs: readonly Guest[]): { x: number; y: number } => ({ x: gs.reduce((s, g) => s + g.x, 0) / gs.length, y: gs.reduce((s, g) => s + g.y, 0) / gs.length });

export interface TableInvite { startS: number; ids: number[] }

/** One player toast invites the closest party with at least two served drinks. */
export function inviteTable(guests: readonly Guest[], from: { x: number; y: number }, t: number, last: TableInvite | null) {
  if (!toastReady(t * 1000, last ? last.startS * 1000 : null)) return last;
  const near = guests.filter(g => joinsIn(g) && drinking(g) && Math.hypot(g.x - from.x, g.y - from.y) <= TOAST_RANGE_PX);
  const distance = (g: Guest) => Math.hypot(g.x - from.x, g.y - from.y);
  near.sort((a, b) => distance(a) - distance(b) || a.id - b.id);
  for (const guest of near) {
    const party = near.filter(g => g.groupId === guest.groupId);
    if (party.length >= 2) return { startS: t, ids: party.map(g => g.id) };
  }
  return last;
}

/** The beats of every guest who joins in at time `t` (s, any clock). Guests not in the map do their own thing (drink, eat, wait). */
export function tableLife(guests: readonly Guest[], t: number, invite: TableInvite | null = null): TableLife {
  const beats = new Map<number, TableBeat>();
  const toasts: TableLife['toasts'] = [];
  const inn = guests.filter(joinsIn);
  // Recheck the mugs each frame. A reorder or a departure can end the toast early.
  if (invite && t >= invite.startS && t - invite.startS < TOAST_S) {
    const party = inn.filter(g => invite.ids.includes(g.id) && drinking(g));
    if (party.length >= 2) {
      const c = centre(party);
      for (const g of party) beats.set(g.id, { g: 'toast', turn: turnToward(g, c) });
      toasts.push({ key: `player:${invite.startS}`, ...c, n: party.length, round: false, startS: invite.startS });
    }
  }
  // The toast round: the whole room's drinks go up together.
  const up = inn.filter(g => drinking(g) && !beats.has(g.id));
  if (up.length >= ROUND_MIN) {
    const slot = Math.floor(t / ROUND_SLOT_S);
    const into = t - slot * ROUND_SLOT_S;
    if (into < TOAST_S && hash01(slot, 7.7) < ROUND_SHARE) {
      const c = centre(up);
      for (const g of up) beats.set(g.id, { g: 'toast', turn: turnToward(g, c) });
      toasts.push({ key: `round:${slot}`, x: c.x, y: c.y, n: up.length, round: true, startS: slot * ROUND_SLOT_S });
    }
  }
  const groups = new Map<number, Guest[]>();
  for (const g of inn) groups.set(g.groupId, [...(groups.get(g.groupId) ?? []), g]);
  for (const [gid, members] of groups) {
    if (members.length < 2) continue;
    members.sort((a, b) => b.id - a.id);
    // A table clink: two or more drinks up in the group.
    const drinks = members.filter((g) => drinking(g) && !beats.has(g.id));
    if (drinks.length >= 2) {
      const off = hash01(gid, 1.3) * TOAST_SLOT_S;
      const slot = Math.floor((t + off) / TOAST_SLOT_S);
      const into = t + off - slot * TOAST_SLOT_S;
      if (into < TOAST_S && hash01(gid, slot) < TOAST_SHARE) {
        const c = centre(drinks);
        for (const g of drinks) beats.set(g.id, { g: 'toast', turn: turnToward(g, c) });
        toasts.push({ key: `t:${gid}:${slot}`, x: c.x, y: c.y, n: drinks.length, round: false, startS: slot * TOAST_SLOT_S - off });
      }
    }
    // Table talk among the rest.
    const free = members.filter((g) => !beats.has(g.id));
    if (free.length < 2) continue;
    const off = hash01(gid, 2.9) * TALK_SLOT_S;
    const slot = Math.floor((t + off) / TALK_SLOT_S);
    const into = t + off - slot * TALK_SLOT_S;
    if (hash01(gid, slot * 3) >= TALK_SHARE) continue;
    const teller = free[Math.floor(hash01(gid, slot * 3 + 1) * free.length) % free.length]!;
    const laughs = hash01(gid, slot * 3 + 2) < LAUGH_SHARE && into > TALK_SLOT_S - LAUGH_S;
    const others = free.filter((g) => g !== teller);
    beats.set(teller.id, { g: laughs ? 'laugh' : 'talk', turn: turnToward(teller, centre(others)) });
    for (const g of others) beats.set(g.id, { g: laughs ? 'laugh' : null, turn: turnToward(g, teller) });
  }
  return { beats, toasts };
}
