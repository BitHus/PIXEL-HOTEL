// SQ9 PLAZA LIFE BY THE HOUR in 3D (docs/PLAN-SQUARE-POLISH.md SQ9): the hour ROLES of the castle square. Two GATE GUARDS flank the south
// arch all day (empty-handed by day, a lantern at night) and salute ONCE when you pass; a town CRIER by the castle gate calls this week's craving and
// the festival when you come close (at most once per PLAZA_CRIER_GAP_MS; informs only); an evening BUSKER plays the lute south of the
// fountain and says a line when you stop by; at dusk a LAMPLIGHTER walks round the plaza lamps. Who is out comes from the pure hour table
// (shared plazaHours.ts); a role that starts or ends its hour walks in from / out to the nearest way in (the arch, the hotel door), never
// pops in view. Reduced motion: no salute wave, no busker sway, no lamp lift. Looks only: no rules here, nothing pays.
import type * as THREE from 'three';
import {
  buskerLine, crierLine, PLAZA_CRIER_GAP_MS, PLAZA_CRIER_HEAR_PX, PLAZA_LAMP_WAIT_MS, TOWN_NOTICE_RANGE_PX,
  type CrierNews, type PlazaHour, type PlazaSpot, type PlazaSpots, type Point,
} from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { TOWN_TOOLS } from '../people/held3d.ts';
import type { Look } from '../people/look3d.ts';
import { cullDolls } from './squareQuadrants.ts';
import { sellerLook } from './townDress3d.ts';
import type { TownBubbles } from './townBubbles3d.ts';

/** Role walking speed (px/s; townsfolk walk 56 to 72). */
const ROLE_SPEED = 58;
/** A guard looks back at the gate walk this long after its salute (ms). */
const SALUTE_HOLD_MS = 2_600;
/** Yaw toward a point (models face +z = 'down', y down). */
const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export interface PlazaRolesInput {
  group: THREE.Object3D;
  spots: PlazaSpots;
  bubbles: TownBubbles;
  path(a: Point, b: Point): Point[] | null;
  me(): Point | null;
  /** What the crier knows (this week's craving once your guests crave things, the festival). */
  news(): CrierNews;
  /** D25: what the saluting guard calls out to a famous keeper (null = only the salute). */
  hail?(): string | null;
  /** The lamplighter has reached this lamp (its point, px): its glow comes up. */
  tend?(lamp: Point): void;
}

export interface PlazaRoles {
  /** Every role doll (for the far figures and the merged contact shadows). */
  readonly dolls: Character[];
  /** The busker's root (the square's notice list: it says a line when you stop by), or null while it is not playing. */
  busker(): Character | null;
  /** Says the busker's line (the notice step picked it). */
  busk(now: number): void;
  /** The lamps in the lamplighter's care while it is out (their points, px), else null. */
  lampRound(): readonly Point[] | null;
  /** Applies an hour row; `instant` = put everybody in place at once (the square just opened). */
  set(r: PlazaHour, instant: boolean): void;
  update(dt: number, t: number, now: number, reduced: boolean): void;
  dispose(): void;
}

type RoleState = 'off' | 'in' | 'at' | 'out';
interface Role {
  c: Character;
  state: RoleState;
  /** Where it works (the lamplighter: its first lamp). */
  post: PlazaSpot | null;
}

export function createPlazaRoles(o: PlazaRolesInput): PlazaRoles {
  const made: Character[] = [];
  const doll = (look: Look, at: Point, seed: number): Character => {
    const c = new Character(look, { ...at }, ROLE_SPEED, seed, true);
    c.setToolShapes(TOWN_TOOLS);
    c.root.traverse((x) => void (x.castShadow = false));
    o.group.add(c.root);
    cullDolls(c.root);
    made.push(c);
    return c;
  };
  const exitNear = (p: Point): Point => o.spots.exits.reduce((a, b) => (dist(a, p) <= dist(b, p) ? a : b), o.spots.exits[0] ?? p);

  // The two gate guards: always there. Empty-handed by day (a held sword is 4 draw calls a guard: the helm and tabard read as a guard
  // already), a lantern at night.
  const { held: _sword, ...guardLook } = sellerLook('guard');
  const guards = o.spots.guards.map((g, i) => {
    const c = doll(guardLook, g.at, 950 + i);
    const home = YAW[g.face];
    c.face(home);
    c.root.rotation.y = home;
    return { c, home, saluted: false, back: 0 };
  });

  const role = (spot: PlazaSpot | null, look: Look | null, seed: number): Role | null => {
    if (!spot || !look) return null;
    const c = doll(look, spot.at, seed);
    c.root.visible = false;
    return { c, state: 'off', post: spot };
  };
  const crier = role(o.spots.crier, { ...sellerLook('merchant'), topColor: sellerLook('noble').topColor }, 960);
  const busker = role(o.spots.busker, sellerLook('bard'), 961);
  const lamps = o.spots.lamps;
  const lampPoints = lamps.map((l) => l.lamp);
  const lighter = role(lamps[0] ?? null, { ...sellerLook('monk'), held: 'lantern' }, 962);

  let crierN = 0;
  let crierLast = Number.NEGATIVE_INFINITY;
  let buskN = 0;
  let lampK = 0;
  let lampWait = 0;
  let now = 0;
  /** D25: a guard has hailed you this visit (the life is built anew each visit). */
  let hailed = false;

  /** Walk a role along a path (or jump there when no path), then run `done`. */
  function go(r: Role, to: Point, done: () => void): void {
    const p = o.path(r.c.pos, to);
    if (!p || p.length < 2) {
      r.c.pos = { ...to };
      done();
      return;
    }
    r.c.walk([{ ...r.c.pos }, ...p.slice(1)], done);
  }

  function settle(r: Role): void {
    r.state = 'at';
    if (r.post) {
      r.c.face(YAW[r.post.face]);
    }
    if (r === lighter) {
      lampWait = 0;
      const l = lamps[lampK];
      if (l) o.tend?.(l.lamp);
    }
  }

  function comeIn(r: Role, instant: boolean): void {
    if (r.state === 'at' || r.state === 'in') return;
    const to = r === lighter ? (lamps[lampK]?.at ?? r.post!.at) : r.post!.at;
    r.c.root.visible = true;
    if (instant) {
      r.c.stop();
      r.c.pos = { ...to };
      settle(r);
      if (r.post) r.c.root.rotation.y = YAW[r.post.face];
      return;
    }
    if (r.state === 'off') r.c.pos = { ...exitNear(to) };
    r.state = 'in';
    go(r, to, () => settle(r));
  }

  function goOut(r: Role, instant: boolean): void {
    if (r.state === 'off' || r.state === 'out') return;
    if (instant) {
      r.c.stop();
      r.state = 'off';
      r.c.root.visible = false;
      return;
    }
    r.state = 'out';
    go(r, exitNear(r.c.pos), () => {
      r.state = 'off';
      r.c.root.visible = false;
    });
  }

  function lampRound(r: Role, reduced: boolean, dtMs: number): void {
    if (r.c.walking || lamps.length === 0) return;
    lampWait += dtMs;
    if (lampWait < PLAZA_LAMP_WAIT_MS) return;
    lampK = (lampK + 1) % lamps.length;
    lampWait = 0;
    const next = lamps[lampK]!;
    go(r, next.at, () => {
      r.c.face(yawTo(r.c.pos, next.lamp));
      o.tend?.(next.lamp);
      if (!reduced) r.c.gesture('cheer', 800);
    });
  }

  return {
    dolls: made,
    busker: () => (busker && busker.state === 'at' ? busker.c : null),
    lampRound: () => (lighter && (lighter.state === 'in' || lighter.state === 'at') ? lampPoints : null),
    busk(at) {
      if (!busker || o.bubbles.talking(busker.c.root)) return;
      o.bubbles.say(busker.c.root, buskerLine(buskN++), at);
    },
    set(r, instant) {
      for (const g of guards) g.c.hold(r.lantern ? 'lantern' : null);
      const want: [Role | null, boolean][] = [
        [crier, r.crier],
        [busker, r.busker],
        [lighter, r.lamplighter],
      ];
      if (instant && lighter && r.lamplighter && lamps.length > 0) lampK = Math.floor(r.from * 7) % lamps.length;
      for (const [x, on] of want) {
        if (!x) continue;
        if (on) comeIn(x, instant);
        else goOut(x, instant);
      }
    },
    update(dt, t, at, reduced) {
      const dtMs = dt * 1000;
      now = at;
      const me = o.me();
      for (const g of guards) {
        if (me && !g.saluted && dist(me, g.c.pos) <= TOWN_NOTICE_RANGE_PX) {
          g.saluted = true; // once a visit (the life is built anew each time you come)
          g.c.face(yawTo(g.c.pos, me));
          if (!reduced) g.c.gesture('wave', 900);
          g.back = SALUTE_HOLD_MS;
          // D25: the first guard to salute a famous keeper calls out (joys2.ts guardHail); the other only salutes.
          const line = hailed ? null : (o.hail?.() ?? null);
          if (line && !o.bubbles.talking(g.c.root)) {
            hailed = true;
            o.bubbles.say(g.c.root, line, now);
          }
        } else if (g.back > 0) {
          g.back -= dtMs;
          if (g.back <= 0) g.c.face(g.home);
        }
        g.c.update(dt, t);
      }
      if (crier && crier.state === 'at' && me && dist(me, crier.c.pos) <= PLAZA_CRIER_HEAR_PX && now - crierLast >= PLAZA_CRIER_GAP_MS && !o.bubbles.talking(crier.c.root)) {
        crierLast = now;
        crier.c.face(yawTo(crier.c.pos, me));
        o.bubbles.say(crier.c.root, crierLine(o.news(), crierN++), now);
        if (!reduced) crier.c.gesture('cheer', 900);
      }
      if (busker && busker.state === 'at' && busker.post) {
        // The busker plays: a slow sway from side to side (still under reduced motion).
        busker.c.face(YAW[busker.post.face] + (reduced ? 0 : Math.sin(now / 520) * 0.2));
      }
      if (lighter && lighter.state === 'at') lampRound(lighter, reduced, dtMs);
      for (const x of [crier, busker, lighter]) if (x && x.state !== 'off') x.c.update(dt, t);
    },
    dispose() {
      for (const c of made) {
        c.root.removeFromParent();
        c.dispose();
      }
    },
  };
}

