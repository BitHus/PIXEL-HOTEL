// 3D tavern guests: one Character per game Guest (from the GameAPI's guest list), and the mug or plate in front of a guest who
// was served. The small order mark above a guest who wants something is the WORLD MARK FAMILY's (tavernMarks.ts + core/worldMarks3d.ts; markSpot here). The view animates the paths it was given; it decides nothing.
import * as THREE from 'three';
import { EAT_CYCLE_S } from '../people/pose3d.ts';
import { footprintRect, kitchenZone, tavernSeats, type FurnitureItem, type Mess, type Room, ODD_WARM_MS, oddKindOf, waitPosture, walkSpacing, type Guest, type OddGag, type SpacingBody, type WaitPosture } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { reducedMotion, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { heldModel } from '../people/held3d.ts';
import { EMOTE_PERIOD_S } from '../people/emotePoses.ts';
import type { HeldId } from '../people/look3d.ts';
import { guestLook3dOf } from './regularLook3d.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import { BLOCKY } from '../people/blocky/proportions.ts';
import { gestureOf, guestPose, moodOf } from './guestPose.ts';
import type { Gesture } from '../character.ts';
import { CLINK_AT_S, inviteTable, tableLife, turnToward, type TableInvite, type TableLife } from './tableLife.ts';
import { createTableMap3d } from './tableMap3d.ts';
import { catchTurn } from './catchGlance.ts';
import { mapPair } from './tableMapPlan.ts';

/** A tap this close to a guest (world px, on the ground) picks them (tap forgiveness). */
export const GUEST_PICK_PX = 26;
/** RUN 3D-5 #12: draw-only, a standing or walking guest's body keeps at least this far (world px) from the own avatar (avatars never block each other: only the drawing steps aside). */
export const GUEST_BODY_GAP_PX = 18;
/** How fast that side step eases in and out (per second). */
const GAP_RATE = 10;
/** GW-1: how fast a figure eases to the pace the spacing rule asks (per second): holding, following and walking on stay smooth. */
const PACE_RATE = 8;
/** GUEST RAMP C (21 Dec): a guest walking up from the town grows in over this (s), so nobody pops up out of nothing by the door. */
export const GUEST_GROW_IN_S = 0.5;
/** The figure's scale `sinceS` after it appeared (eased 0 -> 1; never exactly 0, so the skeleton stays valid). */
export const growInScale = (sinceS: number): number => { const k = Math.max(0, Math.min(1, sinceS / GUEST_GROW_IN_S)); return Math.max(0.001, k * k * (3 - 2 * k)); };

/** The draw offset (world px) that keeps a guest at `pos` GUEST_BODY_GAP_PX from the avatar; zero when far enough or seated. */
export function guestGapOffset(pos: { x: number; y: number }, avatar: { x: number; y: number } | null, seated: boolean): { x: number; y: number } {
  if (!avatar || seated) return { x: 0, y: 0 };
  const dx = pos.x - avatar.x;
  const dy = pos.y - avatar.y;
  const d = Math.hypot(dx, dy);
  if (d >= GUEST_BODY_GAP_PX) return { x: 0, y: 0 };
  // Exactly on top: step aside sideways (+x), never toward nowhere.
  if (d < 1e-3) return { x: GUEST_BODY_GAP_PX, y: 0 };
  const k = (GUEST_BODY_GAP_PX - d) / d;
  return { x: dx * k, y: dy * k };
}

interface GuestView {
  /** MOMENTS 24 DEC: when the served hop started (visual only). */
  hopAt?: number;
  /** GUEST RAMP C: when a walking-up guest appeared (s); cleared once fully grown. */
  bornAt?: number;
  /** The eased draw offset (world px) of RUN 3D-5 #12. */
  off: { x: number; y: number };
  c: Character;
  pathKey: string;
  doing: 'drink' | 'eat' | null;
  sipUntil?: number;
  /** TAVERN 10 DEC: a short one-off (served cheer, hello and goodbye wave, an answer to the player) over the table beat until `until` (s). */
  moment: { g: Gesture; until: number } | null;
  /** The gesture the figure plays now. */
  shown: Gesture | null;
  /** The seat's facing while seated (the table turn is added to it), null = not seated. */
  seatYaw: number | null;
  phase: Guest['phase'];
  /** True while the figure holds its mug up for a toast (the table's mug is hidden meanwhile). */
  toasting: boolean;
  /** GW-1: the guest's own walking speed (px/s) and the eased share of it the figure walks at now (0 = holds still). */
  speed: number;
  pace: number;
  /** D6: the latest game guest, and the clock (s) its patienceMs was read at (the view counts it down between game updates). */
  g: Guest;
  patAt: number;
  /** D6: the odd guest's gag (guestKinds.json), null = none; when it sat down (s, the wet fisher warms up for ODD_WARM_MS). */
  gag: OddGag | null;
  satAt: number | null;
  /** D6 KNIGHT: the helmet lying on the table while seated (lazy). */
  helmet: THREE.Group | null;
  /** A served guest scans for one record while walking out. */
  admire?: 'search' | { target: FurnitureItem; until: number };
  /** D6 A2: a short look toward a new piece (yaw, until s). */
  look: { yaw: number; until: number } | null;
}

/** D6: a guest who noticed a new piece turns toward it at most this far from the seat's facing (radians) and talks this long (ms). */
const NOTICE_TURN_MAX = 0.9;
export const NOTICE_TALK_MS = 1800;
/** D6 KNIGHT: where the helmet lies: this far in front of the seat and this far to the side of the plate (world units). */
const HELMET_REACH = 0.62;
const HELMET_SIDE = 0.3;
/** The helmet stands this far over the palm (held3d.ts GRIP): on a surface it goes down by it (units). */
const HELMET_LIFT = -0.07;

/** D6: the waiting posture with the patience the view counted down since the last game update (`runs` = the game counts it now). */
export function postureNow(g: Guest, sinceS: number, runs: boolean): WaitPosture | null {
  return waitPosture(runs && sinceS > 0 ? { ...g, patienceMs: g.patienceMs - sinceS * 1000 } : g);
}

/** D6: what a guest does when nothing else plays: the call at the warn mark, the gag, the finger drum; null = the plain idle. */
export function idleGesture(posture: WaitPosture | null, gag: OddGag | null, seated: boolean, sinceSeatS: number | null, phase: Guest['phase']): Gesture | null {
  if (posture === 'call') return 'call';
  if (gag === 'warm' && (phase === 'enter' || phase === 'line' || (seated && sinceSeatS !== null && sinceSeatS * 1000 < ODD_WARM_MS))) return 'warm';
  if (gag === 'knit' && seated) return 'knit';
  return posture === 'fidget' ? 'drum' : null;
}

/** TAVERN 10 DEC moments (ms): a served guest's small cheer, the hello at the door, the goodbye wave. */
export const SERVED_CHEER_MS = 900;
export const HELLO_WAVE_MS = 1100;
export const BYE_WAVE_MS = 1500;
export const RAISED_MUG_MS = 1400;

/** MOMENTS 24 DEC: a perfect pour = the mug goes up, a perfect pour or a dish = a little hop and a "yay"; any other drink keeps the small cheer. */
export function servedMoment(drink: boolean, perfect: boolean): { g: 'toast' | 'cheer'; ms: number; hop: boolean } {
  if (drink && perfect) return { g: 'toast', ms: RAISED_MUG_MS, hop: true };
  return { g: 'cheer', ms: SERVED_CHEER_MS, hop: !drink };
}

export const HOP_S = 0.34;
export const HOP_UNITS = 0.11;
/** Height of the one little hop `since` seconds after it started (0 outside it). */
export const hopHeight = (since: number): number => (since > 0 && since < HOP_S ? Math.sin((since / HOP_S) * Math.PI) * HOP_UNITS : 0);

export function goodbyeGesture(g: Guest, previous: Guest['phase'], reduced: boolean): 'wave' | 'shrug' | null {
  // A missing seat or empty menu can leave the guest without a price reaction.
  if (previous !== 'no_seat' && previous !== 'no_menu' && moodOf(g) !== 'sad') return 'wave';
  return reduced ? null : 'shrug';
}

/** D15: resolve chairs to an actual shared table on guest changes, never by group alone. */
export function tableMapSpot(guests: readonly Guest[], room: Room, items: readonly FurnitureItem[], mess: readonly Mess[]) {
  if (room.kind !== 'shop') return null;
  const pair = mapPair(guests);
  if (!pair) return null;
  const seats = tavernSeats(items, room.id, kitchenZone(room));
  const tableOf = (g: Guest) => seats.find((s) => s.uid === g.seat?.uid && s.index === g.seat.index)?.tableUid;
  const [a, b] = pair;
  const uid = tableOf(a);
  if (uid === undefined || uid !== tableOf(b)) return null;
  const table = items.find((i) => i.uid === uid);
  // These tops have a clear half beside the candle year-round. Other models have built-in mugs or plates.
  if (!table || !['table', 'trestle_table', 'round_table'].includes(table.typeId)) return null;
  if (items.some((i) => i.onItemUid === uid) || guests.some((g) => g !== a && g !== b && tableOf(g) === uid)) return null;
  if (mess.some((m) => seats.some((s) => s.tableUid === uid && s.uid === m.seatUid && s.index === m.seatIndex))) return null;

  const r = footprintRect(table);
  const x = r.x + r.w / 2, y = r.y + r.h / 2;
  const alongX = r.w >= r.h;
  const side = (alongX ? a.x + b.x - 2 * x : a.y + b.y - 2 * y) < 0 ? -1 : 1;
  // Half a cell leaves 0.25 units clear for both the centre candle and the Midwinter sprig.
  const offset = side * U / 2;
  const height = (SURFACE_Y[table.typeId] ?? 0.82) + (table.typeId === 'table' ? 0.02 : 0.01);
  return { pair, x: x + (alongX ? offset : 0), y: y + (alongX ? 0 : offset), height, yaw: alongX ? 0 : Math.PI / 2 };
}

export class GuestViews3d {
  recordNear?: (from: Character['pos'], yaw: number) => FurnitureItem | null;
  mapSpot?: (guests: readonly Guest[]) => ReturnType<typeof tableMapSpot>;
  private mapAt: ReturnType<typeof tableMapSpot> = null;
  private map: THREE.Mesh | null = null;
  private readonly views = new Map<number, GuestView>();
  private readonly root = Object.assign(new THREE.Group(), { name: 'guests3d' });
  /** The height of the seat with this item uid (set by the tavern, which knows the room's items). */
  seatY: (uid: number) => number | undefined = () => undefined;
  /** Midwinter Lights: some guests come in warm clothes (set by the tavern while the season is on; guests already shown keep their look). */
  winter = false;
  /** TAVERN 10 DEC: a guest lifts (true) or puts back (false) the mug on the table for a toast (the tavern hides the table's mug). */
  onToastHold: (id: number, up: boolean) => void = () => {};
  /** TAVERN 10 DEC: mugs meet over (x, y) world px: `n` mugs, `round` = the whole room's toast round. */
  onClink: (x: number, y: number, n: number, round: boolean) => void = () => {};
  /** D6: true while the game counts order patience down (the tavern sets it: false while the first guests are still patient, CR7). */
  patienceRuns = true;
  private guests: readonly Guest[] = [];
  private invited: TableInvite | null = null;
  private avatarToasting = false;
  private now = 0;
  private readonly rung = new Set<string>();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }

  /** Guests show only while the player is in the tavern. */
  setVisible(on: boolean): void {
    this.root.visible = on;
    if (!on) this.invited = null;
    if (!on && this.map) this.map.visible = false;
  }

  /**
   * The player is back in the tavern: only the current place is stepped, so while they were away (a crypt run, the hotel) the
   * figures did not walk. Put every figure where the game state has the guest now (the shared clock kept stepping), then
   * re-pose; else they all stand at the door and queue along old paths.
   */
  snapToState(guests: readonly Guest[]): void {
    for (const g of guests) {
      const v = this.views.get(g.id);
      if (!v) continue;
      v.c.stop();
      v.c.seated = false;
      v.c.pos = { x: g.x, y: g.y };
      v.pathKey = '';
    }
    this.sync(guests);
  }

  /** Shows these guests (call with every 'guests' event and after a refresh). */
  sync(guests: readonly Guest[]): void {
    const seen = new Set<number>();
    for (const g of guests) {
      seen.add(g.id);
      let v = this.views.get(g.id);
      if (!v) {
        const c = new Character(guestLook3dOf(g, this.winter), { x: g.x, y: g.y }, g.speed, undefined, true);
        this.root.add(c.root);
        const gag = oddKindOf(g.odd)?.gag ?? null;
        v = { off: { x: 0, y: 0 }, c, pathKey: '', doing: null, moment: null, shown: null, seatYaw: null, phase: g.phase, toasting: false, speed: g.speed, pace: 1, g, patAt: this.now, gag, satAt: null, helmet: null, look: null };
        this.views.set(g.id, v);
        // TAVERN 10 DEC: a hello wave from the door.
        if (g.phase === 'enter' || g.phase === 'line') this.momentOf(v, 'wave', HELLO_WAVE_MS);
        // GUEST RAMP C: a new arrival walking in grows in (seated guests put down on entering show at once).
        if (g.phase === 'enter' && !reducedMotion()) {
          v.bornAt = this.now;
          c.root.scale.setScalar(growInScale(0));
        }
      }
      // Play the farewell once, even if the exit path changes.
      if (g.phase === 'leave' && v.phase !== 'leave') {
        const bye = goodbyeGesture(g, v.phase, reducedMotion());
        if (bye === 'wave' && (v.phase === 'eat' || v.phase === 'bar_drink') && !reducedMotion()) v.admire = 'search';
        if (bye) this.momentOf(v, bye, bye === 'shrug' ? EMOTE_PERIOD_S.shrug * 1000 : BYE_WAVE_MS);
        else v.moment = null;
      }
      // D6: a new patience reading (or phase) restarts the view's count-down; the same reading again (a redraw) keeps it.
      if (g.patienceMs !== v.g.patienceMs || g.phase !== v.g.phase) v.patAt = this.now;
      v.g = g;
      v.phase = g.phase;
      this.pose(v, g);
      if (v.admire === 'search' && v.c.walking && this.root.visible) {
        const target = this.recordNear?.(v.c.pos, v.c.root.rotation.y);
        if (target) v.admire = { target, until: this.now + 1.15 };
      }
      v.c.setMood(moodOf(g));
      v.doing = gestureOf(g);
      if (!v.doing) v.sipUntil = undefined;
      if (!g.seated) v.seatYaw = null;
    }
    this.guests = guests;
    const previousGroup = this.mapAt?.pair[0].groupId;
    this.mapAt = this.mapSpot?.(guests) ?? null;
    if (this.map && previousGroup !== this.mapAt?.pair[0].groupId) this.map.visible = false;
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      if (v.toasting) this.onToastHold(id, false);
      v.helmet?.removeFromParent();
      this.root.remove(v.c.root);
      v.c.dispose();
      this.views.delete(id);
    }
  }

  private pose(v: GuestView, g: Guest): void {
    const p = guestPose(g);
    const c = v.c;
    if (p.kind === 'walk') {
      const key = p.path.map(q => `${q.x},${q.y}`).join('|');
      // Only a NEW path restarts the walk (the same path read again would pull the guest back to points already passed).
      if (key !== v.pathKey) c.walk([c.pos, ...p.path]);
      v.pathKey = key;
      return;
    }
    v.pathKey = '';
    const far = Math.hypot(c.pos.x - p.at.x, c.pos.y - p.at.y) > 2;
    if (p.kind === 'sit') {
      v.seatYaw = p.yaw;
      if (c.seated && !far) return;
      const y = g.seat ? this.seatY(g.seat.uid) : undefined;
      if (far) {
        // The game can arrive before the figure. Keep its bends and add the seat only once.
        const path = [c.pos, ...c.route];
        const last = path[path.length - 1]!;
        if (last.x !== p.at.x || last.y !== p.at.y) path.push(p.at);
        c.walk(path, () => c.sit(p.at, p.yaw, y));
      } else c.sit(p.at, p.yaw, y);
      return;
    }
    if (far && !c.walking) c.walk([c.pos, p.at], () => c.face(p.yaw));
    else if (!far) {
      if (c.seated) c.pos = { ...p.at };
      c.seated = false;
      c.face(p.yaw);
    }
  }

  /** Animates walking; `avatar` = the own avatar's feet (world px). The order marks are the world mark family's (tavernMarks.ts, drawn by core/worldMarks3d.ts). */
  update(dt: number, t: number, avatar: { x: number; y: number } | null = null, toasting = false): void {
    const ease = Math.min(1, dt * GAP_RATE);
    this.now = t;
    if (toasting && !this.avatarToasting && avatar && this.root.visible && !reducedMotion()) {
      const seated = [...this.views.values()].filter(v => v.c.seated && !v.toasting && !v.moment);
      this.invited = inviteTable(seated.map(v => v.g), avatar, t, this.invited);
    }
    this.avatarToasting = toasting;
    this.tableBeats(t);
    this.spacing(dt);
    for (const v of this.views.values()) {
      const a = v.admire;
      let glance = 0;
      if (a && a !== 'search') {
        if (t >= a.until || !v.c.walking || reducedMotion()) v.admire = undefined;
        else glance = catchTurn(v.c.pos, v.c.root.rotation.y, a.target);
      }
      v.c.update(dt, t, glance);
      const r = v.c.root;
      if (v.hopAt !== undefined) {
        r.position.y += hopHeight(t - v.hopAt);
        if (t - v.hopAt >= HOP_S) v.hopAt = undefined;
      }
      if (v.bornAt !== undefined) {
        const k = growInScale(t - v.bornAt);
        r.scale.setScalar(k);
        if (k >= 1) v.bornAt = undefined;
      }
      // RUN 3D-5 #12: never drawn inside the avatar (the guest's game position is unchanged).
      if (v.c.seated) v.off.x = v.off.y = 0;
      const goal = guestGapOffset(v.c.pos, avatar, v.c.seated);
      v.off.x += (goal.x - v.off.x) * ease;
      v.off.y += (goal.y - v.off.y) * ease;
      if (Math.abs(v.off.x) + Math.abs(v.off.y) > 0.01) {
        r.position.x += v.off.x / U;
        r.position.z += v.off.y / U;
      }
    }
  }

  /**
   * GW-1: the figures follow, hold and give way by the game's own spacing rule (shared guestSpacing.ts walkSpacing) on where they are DRAWN,
   * so two figures never walk into each other between the game's guest updates. A step aside arrives as a new path from the game.
   */
  private spacing(dt: number): void {
    const bodies: SpacingBody[] = [];
    for (const [id, v] of this.views) bodies.push({ id, x: v.c.pos.x, y: v.c.pos.y, path: v.c.route, speed: v.speed, seated: v.c.seated });
    const calls = walkSpacing(bodies);
    for (const [id, v] of this.views) {
      const call = calls.get(id);
      const want = !call || call.side ? 1 : call.factor;
      // Slowing down eases quicker than speeding up again (so a hold lands a body apart, the walk on starts soft).
      v.pace += (want - v.pace) * Math.min(1, dt * (want < v.pace ? PACE_RATE * 2 : PACE_RATE));
      if (want === 0 && v.pace < 0.02) v.pace = 0;
      v.c.speed = v.speed * v.pace;
    }
  }

  private momentOf(v: GuestView, g: Gesture, ms: number): void {
    v.moment = { g, until: this.now + ms / 1000 };
  }

  /** One hand-to-mouth cycle (pose3d), below the table's toast or conversation. */
  sip(id: number): void {
    const v = this.views.get(id);
    if (v?.doing && !v.moment && this.now >= (v.sipUntil ?? 0)) v.sipUntil = this.now + EAT_CYCLE_S;
  }

  /** TAVERN 10 DEC: a guest was just served: a small cheer before the first sip. */
  served(id: number, drink: boolean, perfect = false): void {
    const v = this.views.get(id);
    if (!v) return;
    const m = servedMoment(drink, perfect);
    this.momentOf(v, m.g, m.ms);
    v.hopAt = m.hop && !reducedMotion() ? this.now : undefined;
  }

  /**
   * TAVERN 10 DEC TABLE LIFE (tableLife.ts): who plays what now. A moment wins, then the table beat (talk, laugh, toast with the mug in
   * hand), then a bite or sip; seated guests turn their shoulders toward whom they talk to. A toast rings its clink once.
   */
  private tableBeats(t: number): void {
    const life = tableLife(this.guests, t, this.invited);
    this.readMap(t, life);
    for (const [id, v] of this.views) {
      if (v.moment && t >= v.moment.until) v.moment = null;
      if (v.look && t >= v.look.until) v.look = null;
      // D6: sat down = the gag clock starts (the wet fisher warms up a while).
      if (v.c.seated && v.satAt === null) v.satAt = t;
      else if (!v.c.seated) v.satAt = null;
      const beat = life.beats.get(id);
      const posture = postureNow(v.g, t - v.patAt, this.patienceRuns);
      const idle = idleGesture(posture, v.gag, v.c.seated, v.satAt === null ? null : t - v.satAt, v.phase);
      // A long wait (the call) wins over table talk; a gag or the finger drum only when nothing else plays.
      const first = v.moment?.g ?? (idle === 'call' ? idle : null) ?? beat?.g ?? null;
      if (first) v.sipUntil = undefined; // a sip that was cut off is over: never the second half of one
      const sip = t < (v.sipUntil ?? 0) ? v.doing : null;
      const want: Gesture | null = first ?? sip ?? idle;
      if (want !== v.shown) {
        v.c.gesture((v.shown = want));
        const up = want === 'toast';
        if (up !== v.toasting) {
          v.toasting = up;
          this.onToastHold(id, up);
        }
      }
      v.c.hold(this.heldOf(v, want));
      this.helmetOnTable(v);
      if (v.look && !v.c.walking) v.c.face(v.look.yaw);
      else if (v.c.seated && v.seatYaw !== null) v.c.face(v.seatYaw + (beat?.turn ?? 0));
    }
    if (!this.root.visible) return;
    for (const k of life.toasts) {
      if (this.rung.has(k.key) || t - k.startS < CLINK_AT_S) continue;
      this.rung.add(k.key);
      if (this.rung.size > 64) this.rung.delete(this.rung.values().next().value!);
      this.onClink(k.x, k.y, k.n, k.round);
    }
  }

  /** D15: share one map during the settling pause. An order, reaction or furniture notice takes priority. */
  private readMap(t: number, life: TableLife): void {
    const wasOpen = this.map?.visible;
    if (this.map) this.map.visible = false;
    const at = this.mapAt;
    if (!at || !this.root.visible) return;
    const [a, b] = at.pair;
    // Friends enter four seconds apart. Do not start a blink of a story just before the first order.
    if (!wasOpen && Math.min(a.waitMs, b.waitMs) < 700) return;
    const left = this.views.get(a.id), right = this.views.get(b.id);
    if (!left?.c.seated || !right?.c.seated || left.satAt === null || right.satAt === null) return;
    if (left.moment || right.moment || left.look || right.look) return;
    const elapsed = t - Math.max(left.satAt, right.satAt);
    if (elapsed < 0 || elapsed >= 3) return;
    if (!this.map) {
      this.map = createTableMap3d();
      this.root.add(this.map);
    }
    this.map.visible = true;
    this.map.position.set(at.x / U, at.height, at.y / U);
    this.map.rotation.y = at.yaw;
    life.beats.set(a.id, { g: elapsed < 1.5 ? 'talk' : null, turn: turnToward(a, at) });
    life.beats.set(b.id, { g: elapsed < 1.5 ? null : 'talk', turn: turnToward(b, at) });
  }

  /** D6: what the hand holds: the mug for a toast, the knitting while knitting, the knight's helmet until it lies on the table. */
  private heldOf(v: GuestView, want: Gesture | null): HeldId | null {
    if (want === 'toast') return 'mug';
    if (want === 'knit') return 'knitting';
    return v.gag === 'helmet' && !v.c.seated ? 'helmet' : null;
  }

  /** D6 KNIGHT: seated, the helmet lies on the table beside the plate (at the bar on the bar top); standing, it is in the hand. */
  private helmetOnTable(v: GuestView): void {
    if (v.gag !== 'helmet') return;
    const on = v.c.seated && v.seatYaw !== null;
    if (on && !v.helmet) {
      v.helmet = heldModel('helmet');
      this.root.add(v.helmet);
    }
    if (!v.helmet) return;
    v.helmet.visible = on;
    if (!on) return;
    const yaw = v.seatYaw!;
    const bar = v.g.kind2 === 'bar';
    const top = (bar ? SURFACE_Y.bar : SURFACE_Y.table) ?? 0.82;
    v.helmet.position.set(v.c.pos.x / U + Math.sin(yaw) * HELMET_REACH + Math.cos(yaw) * HELMET_SIDE, top + HELMET_LIFT, v.c.pos.y / U + Math.cos(yaw) * HELMET_REACH - Math.sin(yaw) * HELMET_SIDE);
    v.helmet.rotation.y = yaw + 0.5;
  }

  /** D6 A2: guest `id` noticed a new piece at (x, y) world px: a short turn toward it (within NOTICE_TURN_MAX of the seat) while talking. */
  notice(id: number, at: { x: number; y: number }): void {
    const v = this.views.get(id);
    if (!v) return;
    let yaw = Math.atan2(at.x - v.c.pos.x, at.y - v.c.pos.y);
    if (v.c.seated && v.seatYaw !== null) {
      let d = yaw - v.seatYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw = v.seatYaw + Math.max(-NOTICE_TURN_MAX, Math.min(NOTICE_TURN_MAX, d));
    }
    v.look = { yaw, until: this.now + NOTICE_TALK_MS / 1000 };
    this.momentOf(v, 'talk', NOTICE_TALK_MS);
  }

  /** True while the guests are drawn (the player is in the tavern). */
  get shown(): boolean {
    return this.root.visible;
  }

  /** The guest under the ray, or the nearest one within GUEST_PICK_PX of the ground point (world px). */
  pick(ray: THREE.Raycaster, ground: { x: number; y: number } | null): number | null {
    let best: { id: number; d: number } | null = null;
    for (const [id, v] of this.views) {
      const hit = ray.intersectObject(v.c.root, true)[0];
      if (hit && (!best || hit.distance < best.d)) best = { id, d: hit.distance };
    }
    if (best) return best.id;
    if (!ground) return null;
    let near: { id: number; d: number } | null = null;
    for (const [id, v] of this.views) {
      const d = Math.hypot(v.c.pos.x - ground.x, v.c.pos.y - ground.y);
      if (d <= GUEST_PICK_PX && (!near || d < near.d)) near = { id, d };
    }
    return near?.id ?? null;
  }

  /** Where a guest stands (world units, head height), for effects. */
  /** Where a guest's order mark hangs from (world units): over the head it has now (standing or seated), clear of the hat zone, at the drawn spot. */
  markSpot(id: number, out: THREE.Vector3): THREE.Vector3 | null {
    const v = this.views.get(id);
    if (!v) return null;
    const r = v.c.root.position;
    return out.set(r.x, floatAbove(v.c.headTopY()), r.z);
  }

  /** Where the guests are on the floor (world units); the frog keeps clear of them. */
  spots(): { x: number; z: number }[] {
    return this.root.visible ? [...this.views.values()].map((v) => ({ x: v.c.pos.x / U, z: v.c.pos.y / U })) : [];
  }

  headOf(id: number): THREE.Vector3 | null {
    const v = this.views.get(id);
    return v ? new THREE.Vector3(v.c.pos.x / U, v.c.headTopY() + BLOCKY.headH * 0.4, v.c.pos.y / U) : null;
  }

  /** A small answer to the player's cheer or wave: up to `count` of the nearest idle guests (within `range` px) play `g` for `ms` (A9: 'drum' = tap along to the bard). */
  react(from: { x: number; y: number }, count: number, g: 'cheer' | 'wave' | 'drum', range = 360, ms = 1600): void {
    if (!this.root.visible) return;
    const near = [...this.views.values()]
      .filter((v) => v.doing === null)
      .map((v) => ({ v, d: Math.hypot(v.c.pos.x - from.x, v.c.pos.y - from.y) }))
      .filter((o) => o.d <= range)
      .sort((a, b) => a.d - b.d);
    for (const o of near.slice(0, count)) this.momentOf(o.v, g, ms);
  }

  /** These guests do the same thing together (a group that was served). */
  together(ids: readonly number[], g: 'cheer' | 'wave' | 'drum', ms = 2400): void {
    if (!this.root.visible) return;
    for (const [id, v] of this.views) if (ids.includes(id)) this.momentOf(v, g, ms);
  }

  get count(): number {
    return this.views.size;
  }
}
