// L2e TOWN PARK slice 2, the LOOK part (docs/PLAN-TOWN-PARK.md S2): PARK_FOLK townsfolk stroll the park (in by the south gate, to the
// pier, a bench or a spot on the grass, out again), they sit on the benches, four ducks swim the pond, and the BENCHES TAKE A SITTER: the
// player taps one (pickBench) and the place (game/lakePlay3d.ts) walks there and sits. What the folk do next and where the ducks swim is
// pure (parkLife.ts); they walk the lakeside's own walk grid (shared buildWalkGrid + findPath). Look only: no save, no rules, no network.
import { crownHides } from '../game/fishShot.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import * as THREE from 'three';
import { buildWalkGrid, doorX, findPath, guestLook, parkBlockers, parkIdleLine, parkRoom, readingMs, WOODS, type NavGrid, type Point, type Room } from '@pixel-hotel/shared';
import { AnimalHerd } from '../animals/animalHerd.ts';
import { parkAnimals } from './parkAnimals.ts';
import { parkBeasts } from './parkBeasts.ts';
import { Character } from '../character.ts';
import { hex, U } from '../kit.ts';
import { cullDolls } from '../square/squareQuadrants.ts';
import { createTownBubbles } from '../square/townBubbles3d.ts';
import { guestWinter } from '../people/guestDress3d.ts';
import type { Look } from '../people/look3d.ts';
import { townLook3d } from '../square/townDress3d.ts';
import { DUCK_FEED_S, DUCK_SWIM_SPEED, duckAt, duckPaddle, duckPlace, duckShore, DUCKS, FIRE_SEATS, PARK_FOLK, PARK_FOLK_SPEED, parkFirstLeg, parkHash, parkLeg, parkShoreBlockers, type Cell2, type ParkLeg, type ParkLegKind } from './parkLife.ts';
import { PARK_SEAT_Y, parkPlan, type ParkSeat, type ParkSpot } from './parkPlan.ts';

/** The pond's surface height (units; lakeScene WATER_Y, kept here so this file does not pull the scene in). */
const DUCK_Y = -0.14;
/** Who holds a seat: a townsfolk's index, ME (the player), REMOTE (another player online, S2) or nobody. */
const ME = -2;
const NOBODY = -1;
const REMOTE = -3;

export interface ParkBenchPick {
  bench: number;
  /** Nearest free or own seat, null when both are held by others. */
  seat: ParkSeat | null;
  index: number | null;
}

export function pickParkSeat(seats: readonly ParkSeat[], owner: readonly number[], bench: number, tap: Cell2): ParkBenchPick {
  let index: number | null = null;
  let nearest = Infinity;
  seats.forEach((seat, i) => {
    if (seat.bench !== bench || (owner[i] !== NOBODY && owner[i] !== ME)) return;
    const distance = Math.hypot(seat.x - tap.x, seat.z - tap.z);
    if (distance < nearest || (distance === nearest && owner[i] === ME)) {
      index = i;
      nearest = distance;
    }
  });
  return { bench, seat: index === null ? null : seats[index]!, index };
}

export interface ParkLife3d {
  readonly group: THREE.Group;
  readonly seats: readonly ParkSeat[];
  /** The bench under a ray (its tap box), or null. */
  pickBench(ray: THREE.Raycaster): ParkBenchPick | null;
  /** The player takes seat i (townsfolk then leave it alone) or gives it back (null). */
  claim(i: number | null): void;
  /** Who holds each seat now (a townsfolk index, -2 the player, -3 another player online, -1 nobody): e2e and debug. */
  owners(): readonly number[];
  /** S2 ONLINE: the seats other players hold now (every frame): a townsfolk on one gets up, nobody else takes it until it is free. */
  remote(held: ReadonlySet<number>): void;
  update(dt: number, t: number, reduced: boolean): void;
  dispose(): void;
  /** JOYS D5: the duck under a ray (its spot, units = cells), or null. */
  pickDuck(ray: THREE.Raycaster): Cell2 | null;
  /** JOYS D5: a handful thrown from `me()`: crumbs fly, the ducks swim up and follow `me()` along the bank for DUCK_FEED_S. */
  feed(me: () => Cell2): void;
  /** Where the ducks are now (e2e, debug). */
  ducks(): readonly Cell2[];
  /** PARK TALK: the stroller under a ray (tap forgiveness PARK_FOLK_TAP_RADIUS round the body; hidden ones never), or null. say() turns
   *  it to `me` (unless it sits) and shows a bubble over its head; a staying figure lingers while it talks. */
  pickFolk(ray: THREE.Raycaster, me: Point | null): { say(text: string): void } | null;
  /** The logs by the campfire (FIRE_SEATS): true when a townsperson sits on this seat or is on the way to it. */
  restTaken(seat: ParkSeat): boolean;
  /** The seat in the wood the player takes (townsfolk leave it alone), null = none. */
  claimRest(seat: ParkSeat | null): void;
  /** PARK TALK (e2e): the feet of the strollers that can be tapped now (px). */
  folkAt(): (Point & { who: number })[];
}

/** PARK TALK: tap forgiveness round a stroller's body (units) and the heights checked along it (as the square's townsfolk). */
const PARK_FOLK_TAP_RADIUS = 0.55;
const PARK_FOLK_TAP_Y = [0.25, 0.85, 1.45] as const;

/** The park on screen, if any (duckFeed3d.ts reaches its ducks through this). */
let current: ParkLife3d | null = null;
export const activeParkLife = (): ParkLife3d | null => current;

interface Folk {
  c: Character;
  who: number;
  n: number;
  leg: ParkLeg;
  phase: 'walk' | 'stay' | 'hidden';
  /** ms left to stay (or to stay out of sight). */
  wait: number;
  seat: number;
  /** Its seat by the campfire (null = none). */
  log: ParkSeat | null;
  /** The floor point the next walk plans from (the stand cell of a seat, the gate when coming back in, else where it stands). */
  anchor: Point;
  /** PARK TALK: stops reached so far (the idle line pick). */
  said: number;
}

const px = (p: ParkSpot): Point => ({ x: p.x * U, y: p.z * U });
const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);

export interface ParkLifeOpts {
  /** F-C WEIGH-IN TALK: a weigh-in line for a seed (shared weighInTalk.ts), or null: every other pier line that is said uses it. */
  weighInLine?: (seed: number) => string | null;
  /** The pet walking with you (parkAnimals.ts). */
  petOut?: () => string | null;
  /** Where you stand (cells): the otter and the badger look up when you come close. */
  me?: () => { x: number; z: number };
}

/** The park's life for the lakeside room (the park is on): add `group` to the place, call update every frame, dispose on leave. */
export function createParkLife(room: Room, day: number, opts: ParkLifeOpts = {}): ParkLife3d {
  const plan = parkPlan(room.w / U, room.h / U, doorX(room) / U);
  const grid = buildWalkGrid(room, [], parkShoreBlockers(room.w / U, room.h / U, U)); // L1: folk keep off the wet shore
  const group = new THREE.Group();
  group.name = 'park-life';
  /** The whole park's floor (the way from the pond's gate to the campfire). */
  let wide: NavGrid | null = null;
  const wideGrid = (): NavGrid => (wide ??= buildWalkGrid(parkRoom(room), [], parkBlockers()));
  let myRest: ParkSeat | null = null;
  const owner: number[] = plan.seats.map(() => NOBODY);
  const owned: { dispose(): void }[] = [];
  const animals = parkAnimals(group, WOODS.arrival.x - 1, WOODS.arrival.y, opts.petOut);
  const beasts = parkBeasts(group);
  owned.push(animals, beasts);

  // ---------- Bench tap boxes (invisible) ----------
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitGeo = new THREE.BoxGeometry(1.5, 1.0, 0.9);
  owned.push(hitMat, hitGeo);
  const hits = new THREE.Group();
  plan.benches.forEach((b, i) => {
    const m = new THREE.Mesh(hitGeo, hitMat);
    m.position.set(b.x, 0.5, b.z);
    m.rotation.y = b.yaw;
    m.userData.bench = i;
    hits.add(m);
  });
  group.add(hits);

  // ---------- Ducks and ducklings (one instanced skin each, animals/animalHerd.ts) ----------
  const herd = new AnimalHerd(group, DUCKS.length, 'park-ducks');
  owned.push(herd);
  // JOYS D5: each duck swims its loop, or (fed) paddles to you and follows, or paddles back to its loop.
  const swim = DUCKS.map((d) => ({ ...duckAt(d, 0), home: true }));
  let feeding: { me: () => Cell2; left: number; spot: Cell2 | null; look: number } | null = null;
  let backS = 0;
  const steer = (t: number, dt: number): void => {
    if (feeding) {
      feeding.left -= dt;
      feeding.look -= dt;
      if (feeding.look <= 0) {
        feeding.spot = duckShore(feeding.me()) ?? feeding.spot;
        feeding.look = 0.3;
      }
      if (feeding.left <= 0) feeding = null;
    }
    backS = feeding ? 0 : backS + dt;
    DUCKS.forEach((d, i) => {
      const s = swim[i]!;
      const loop = duckAt(d, t);
      if (!feeding && s.home) return void Object.assign(s, loop);
      const to = feeding?.spot ? duckPlace(feeding.spot, i) : loop;
      const far = Math.hypot(to.x - s.x, to.z - s.z);
      // A duck that cannot find its way back round the bank glides straight home after a while.
      const next = !feeding && backS > 12 ? { x: s.x + (to.x - s.x) * Math.min(1, dt * 1.5), z: s.z + (to.z - s.z) * Math.min(1, dt * 1.5) } : duckPaddle(s, to, DUCK_SWIM_SPEED * (i % 3 === 0 ? 1 : 0.85) * dt);
      const moved = Math.hypot(next.x - s.x, next.z - s.z);
      if (moved > 1e-4) s.yaw = Math.atan2(next.x - s.x, next.z - s.z);
      else if (feeding) s.yaw = Math.atan2(feeding.me().x - s.x, feeding.me().z - s.z);
      s.x = next.x;
      s.z = next.z;
      s.home = !feeding && far < 0.12;
    });
  };
  // The thrown grain: a few crumbs on an arc from your hand to the water, then they float a moment and are gone.
  const crumbGeo = new THREE.SphereGeometry(0.04, 5, 4);
  const crumbMat = new THREE.MeshStandardMaterial({ color: hex('gold'), roughness: 0.9 });
  owned.push(crumbGeo, crumbMat);
  const crumbs = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(crumbGeo, crumbMat);
    m.visible = false;
    group.add(m);
    return { m, age: 9, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });
  const moveCrumbs = (dt: number): void => {
    for (const c of crumbs) {
      if (!c.m.visible) continue;
      c.age += dt;
      const k = Math.min(1, Math.max(0, c.age / 0.55));
      c.m.position.lerpVectors(c.from, c.to, k);
      c.m.position.y += Math.sin(k * Math.PI) * 0.8;
      if (c.age > 3) c.m.visible = false;
    }
  };

  const placeDucks = (t: number): void => {
    herd.begin();
    DUCKS.forEach((d, i) => {
      const p = swim[i]!;
      const chick = d.size < 0.9;
      // They paddle; now and then one dips its bill, and fed ducks peck at the crumbs.
      const peck = Math.max(0, Math.sin(t * (feeding ? 4 : 0.5) + i * 2.3) - (feeding ? 0.2 : 0.93)) * (feeding ? 0.9 : 8);
      herd.put(chick ? 'duckling' : 'duck', p.x, DUCK_Y + Math.sin(t * 2.1 + i * 1.7) * 0.012, p.z, p.yaw + Math.sin(t * 1.3 + i) * 0.08, { head: peck, step: Math.sin(t * 6 + i) * 0.5 }, d.size * (chick ? 1.75 : 0.95));
    });
    herd.end();
  };
  placeDucks(0);
  const duckPt = new THREE.Vector3();

  // ---------- PARK TALK: speech bubbles (the square's pool), a clock that runs on under reduced motion ----------
  const bubbles = createTownBubbles(group);
  let nowMs = 0;
  /** Quiet while a line is out: an idle bubble never sits over the bobber and the catch. */
  const quiet = (): boolean => document.querySelector('#ui:is(.fishing, .catch-on)') !== null;
  const idleTalk = (f: Folk, stop: 'pier' | 'bench' | 'stroll' | 'fire'): void => {
    const n = f.said++;
    let line = parkIdleLine(day, f.who, n, stop);
    if (line && stop === 'pier' && n % 2 === 0) line = opts.weighInLine?.(day * 31 + f.who * 7 + n) ?? line; // F-C: word of the weigh-in
    if (line && !quiet() && !bubbles.talking(f.c.root)) bubbles.say(f.c.root, line, nowMs);
  };

  // ---------- Townsfolk ----------
  const gateIn = px(plan.gateIn);
  const inGarden = (p: Point): boolean => p.y < room.h;
  const route = (from: Point, to: Point): Point[] => {
    if (inGarden(from) && inGarden(to)) return findPath(grid, from, to) ?? [from, to];
    if (inGarden(from)) return [...route(from, gateIn), ...route(px(plan.outside), to)];
    if (inGarden(to)) return [...route(from, px(plan.outside)), ...route(gateIn, to)];
    return findPath(wideGrid(), from, to) ?? [from, to];
  };
  const freeSeat = (k: number): number => {
    const free = owner.map((o, i) => (o === NOBODY ? i : -1)).filter((i) => i >= 0);
    return free.length ? free[k % free.length]! : -1;
  };
  const winter = guestWinter();
  const looks: Look[] = [];
  const folk: Folk[] = Array.from({ length: PARK_FOLK }, (_, who) => {
    const seed = Math.abs(day * 7 + who * 131) % 50_000;
    const speed = PARK_FOLK_SPEED[0] + parkHash(day, who, 5) * (PARK_FOLK_SPEED[1] - PARK_FOLK_SPEED[0]);
    const look = townLook3d(guestLook(4000 + seed), seed, winter, looks);
    looks.push(look);
    const c = new Character(look, px(plan.outside), speed, 700 + who, true);
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    cullDolls(c.root);
    const f: Folk = { c, who, n: 1, leg: { kind: parkFirstLeg(who), wait: 0, k: who * 3 }, phase: 'stay', wait: 0, seat: NOBODY, log: null, anchor: px(plan.gateIn), said: 0 };
    // The opening picture: one already on a bench, one at the pier, the third walks in soon.
    const first = parkFirstLeg(who);
    if (first === 'bench') {
      const i = freeSeat(who * 3 + 1);
      if (i >= 0) {
        const s = plan.seats[i]!;
        owner[i] = who;
        f.seat = i;
        f.anchor = px(s.stand);
        c.sit(px(s), s.yaw, PARK_SEAT_Y);
        f.wait = 9_000;
      }
    } else if (first === 'pier') {
      const s = plan.stops[1]!;
      c.pos = px(s);
      f.anchor = px(s);
      c.face(yawTo(c.pos, px(s.look)));
      c.root.rotation.y = yawTo(c.pos, px(s.look));
      f.wait = 7_000;
    } else {
      c.root.visible = false;
      f.phase = 'hidden';
      f.wait = 4_000;
    }
    return f;
  });

  /** Starts the next leg of a townsfolk: where to, by which way, what to do on arrival. */
  const nextLeg = (f: Folk): void => {
    if (f.seat >= 0 && owner[f.seat] === f.who) owner[f.seat] = NOBODY;
    f.seat = NOBODY;
    f.log = null;
    let leg = parkLeg(day, f.who, f.n++);
    let kind: ParkLegKind = leg.kind;
    // Coming back in from the road: never straight out again.
    if (f.phase === 'hidden' && kind === 'out') kind = 'stroll';
    const seatI = kind === 'bench' ? freeSeat(leg.k) : -1;
    if (kind === 'bench' && seatI < 0) kind = 'stroll';
    const logs = kind === 'fire' ? FIRE_SEATS.filter((s) => s !== myRest) : [];
    if (kind === 'fire' && logs.length === 0) kind = 'stroll';
    leg = { ...leg, kind };
    f.leg = leg;
    const lead: Point[] = [];
    if (f.phase === 'hidden') {
      // In from the road beyond the gate.
      f.c.pos = px(plan.outside);
      f.c.root.visible = true;
      lead.push(px(plan.outside));
      f.anchor = kind === 'fire' ? px(plan.outside) : gateIn;
    }
    const from = f.anchor;
    let path: Point[];
    let arrive: () => void;
    if (kind === 'bench') {
      const s = plan.seats[seatI]!;
      owner[seatI] = f.who;
      f.seat = seatI;
      path = [...route(from, px(s.stand)), px(s)];
      arrive = () => {
        f.c.sit(px(s), s.yaw, PARK_SEAT_Y);
        f.anchor = px(s.stand);
        f.phase = 'stay';
        f.wait = leg.wait;
        idleTalk(f, 'bench');
      };
    } else if (kind === 'fire') {
      const s = logs[leg.k % logs.length]!;
      f.log = s;
      path = [...route(from, px(s.stand)), px(s)];
      arrive = () => {
        f.c.sit(px(s), s.yaw, PARK_SEAT_Y);
        f.anchor = px(s.stand);
        f.phase = 'stay';
        f.wait = leg.wait;
        idleTalk(f, 'fire');
      };
    } else if (kind === 'out') {
      path = inGarden(from) ? [...route(from, gateIn), px(plan.outside)] : route(from, px(plan.outside));
      arrive = () => {
        f.c.root.visible = false;
        f.phase = 'hidden';
        f.wait = leg.wait;
      };
    } else {
      const stops = kind === 'pier' ? plan.stops.slice(0, 2) : plan.stops.slice(2);
      const s = stops[leg.k % stops.length]!;
      path = route(from, px(s));
      arrive = () => {
        f.anchor = px(s);
        f.c.face(yawTo(f.c.pos, px(s.look)));
        f.phase = 'stay';
        f.wait = leg.wait;
        idleTalk(f, kind === 'pier' ? 'pier' : 'stroll');
      };
    }
    f.phase = 'walk';
    // The figure walks from where it is (a seat, the road): the plan's first point is its floor anchor.
    f.c.walk([f.c.pos, ...lead.slice(1), ...path], arrive);
  };

  let tAt = 0;
  const life: ParkLife3d = {
    group,
    seats: plan.seats,
    pickBench(ray) {
      const hit = ray.intersectObject(hits, true)[0];
      if (!hit) return null;
      const bench = hit.object.userData.bench as number;
      return pickParkSeat(plan.seats, owner, bench, hit.point);
    },
    owners: () => [...owner],
    claim(i) {
      for (let k = 0; k < owner.length; k++) if (owner[k] === ME) owner[k] = NOBODY;
      if (i !== null && i >= 0 && i < owner.length && owner[i] === NOBODY) owner[i] = ME;
    },
    remote(held) {
      for (let i = 0; i < owner.length; i++) {
        const o = owner[i]!;
        if (held.has(i)) {
          if (o === REMOTE || o === ME) continue; // the server settles a race with the own avatar
          const f = o >= 0 ? folk.find((x) => x.who === o) : undefined;
          owner[i] = REMOTE;
          if (f && f.seat === i) {
            f.seat = NOBODY;
            nextLeg(f);
          }
        } else if (o === REMOTE) owner[i] = NOBODY;
      }
    },
    restTaken: (seat) => folk.some((f) => f.log === seat),
    claimRest(seat) {
      myRest = seat;
    },
    ducks: () => swim.map((s) => ({ x: s.x, z: s.z })),
    folkAt: () => folk.filter((f) => f.phase !== 'hidden' && f.c.root.visible).map((f) => ({ x: f.c.pos.x, y: f.c.pos.y, who: f.who })),
    pickFolk(ray, me) {
      let best: Folk | null = null;
      let bestD = Infinity;
      for (const f of folk) {
        if (f.phase === 'hidden' || !f.c.root.visible) continue;
        f.c.root.getWorldPosition(duckPt);
        const baseY = duckPt.y;
        for (const y of PARK_FOLK_TAP_Y) {
          duckPt.y = baseY + y;
          if (ray.ray.distanceSqToPoint(duckPt) > PARK_FOLK_TAP_RADIUS * PARK_FOLK_TAP_RADIUS) continue;
          const along = ray.ray.origin.distanceTo(duckPt);
          if (along < bestD) {
            bestD = along;
            best = f;
          }
        }
      }
      if (!best) return null;
      const f = best;
      return {
        say(text) {
          if (f.c.walking) f.c.paused = true; // stops for you, walks on when the words are gone
          if (me && !f.c.seated) f.c.face(yawTo(f.c.pos, me));
          if (f.phase === 'stay') f.wait = Math.max(f.wait, readingMs(text));
          bubbles.say(f.c.root, text, nowMs, true); // a tap: never waits (CALM PLACES 20 DEC)
        },
      };
    },
    pickDuck(ray) {
      let best: { x: number; z: number } | null = null;
      let bd = 0.45 ** 2;
      for (const s of swim) {
        const d = ray.ray.distanceSqToPoint(duckPt.set(s.x, DUCK_Y + 0.12, s.z));
        if (d < bd) {
          bd = d;
          best = { x: s.x, z: s.z };
        }
      }
      return best;
    },
    feed(me) {
      const from = me();
      const spot = duckShore(from);
      if (!spot) return;
      feeding = { me, left: DUCK_FEED_S, spot, look: 0.3 };
      animals.greet();
      for (const s of swim) s.home = false;
      crumbs.forEach((c, i) => {
        c.from.set(from.x, 1.0, from.z);
        c.to.set(spot.x + Math.sin(i * 2.4) * 0.35, DUCK_Y + 0.02, spot.z + Math.cos(i * 2.4) * 0.35);
        c.age = -i * 0.03;
        c.m.position.copy(c.from);
        c.m.visible = true;
      });
    },
    update(dt, t, reduced) {
      animals.update(dt, reduced);
      beasts.update(Math.min(dt, 0.1), opts.me?.() ?? null, reduced);
      if (!reduced) tAt = t;
      nowMs += dt * 1000;
      bubbles.update(nowMs);
      steer(tAt, Math.min(dt, 0.1));
      moveCrumbs(Math.min(dt, 0.1));
      placeDucks(tAt);
      const ms = dt * 1000;
      for (const f of folk) {
        if (f.c.paused) f.c.paused = bubbles.talking(f.c.root);
        if (f.phase === 'walk') {
          f.c.update(dt, t);
          continue;
        }
        f.wait -= ms;
        if (f.phase === 'stay') f.c.update(dt, t);
        if (f.wait <= 0) nextLeg(f);
      }
    },
    dispose() {
      for (const f of folk) f.c.dispose();
      bubbles.dispose();
      for (const o of owned) o.dispose();
      group.removeFromParent();
      if (current === life) current = null;
    },
  };
  current = life;
  return life;
}
