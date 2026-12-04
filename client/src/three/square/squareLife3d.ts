// CS2 SQUARE LIFE in 3D (docs/PLAN-CASTLE-SQUARE.md 1.4): the day's 4-6 browsing townsfolk (guest dolls, looks only) walking between the stall
// sides, the well and the notice board, plus the invisible tap boxes of the notice board and the Grand Hotel front door. Who browses and where
// they go next is pure (shared squareLife.ts squareFolk / folkNext); this only walks them on the square's grid. No rules here.
import * as THREE from 'three';
import {
  barkLine, BUILD_CELL, canChat, fountainRect, TOWN, SQUARE_BOARD_CELL, SQUARE_ERRAND_CELL, squareTavernDoorRect, folkChat, folkIdleLine, folkNext, folkStops, guestLook, noticeStart, noticeStep, readingMs, squareFolk, squareGrid,
  squareHotelDoorRect, squarePath, type NoticeState, type Point, type SquareScene, type StallId,
} from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { reducedMotion, U } from '../kit.ts';
import { weatherOverrideFrom } from '../realm/skyLook.ts';
import { townLook3d } from './townDress3d.ts';
import { cullDolls } from './squareQuadrants.ts';
import { DollLod } from './dollLod3d.ts';
import { mergeDollShadows } from './dollShadows3d.ts';
import { createTownBubbles } from './townBubbles3d.ts';
import { createTownNight } from './townNight3d.ts';
import { CARRY_SLOTS, createTownCritters } from './townCritters3d.ts';

export type SquareSpot = 'board' | 'hotel' | 'errand' | 'tavern';

/** THE STARTING TOWN life hooks (all optional): where you are, the sellers (stalls3d sellers()), the seller wave and a sound cue. */
export interface TownLifeHooks {
  me?(): Point;
  sellers?(): { id: StallId; at: Point; root: THREE.Object3D }[];
  /** A seller turns to you and waves (stalls3d greet). */
  greet?(id: StallId): void;
  /** Market sound hook: a seller calls out, or two townsfolk chat. Not wired to audio yet. */
  cue?(kind: 'bark' | 'chatter'): void;
}

/** How often the square looks for who notices you (ms). */
const NOTICE_EVERY_MS = 250;
/** Yaw toward a point (models face +z = 'down', y down). */
const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);

export interface SquareLife3d {
  /** The notice board or the hotel door under a ray, or null. */
  pick(ray: THREE.Raycaster): SquareSpot | null;
  /** SQ3: townsfolk farther than ~14 cells from your ground point (cells) draw their far figure (dollLod3d.ts). */
  lod(me: { x: number; z: number }): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

interface Folk {
  c: Character;
  i: number;
  step: number;
  stop: number;
  /** ms left to linger at the stop (counts down only while standing). */
  wait: number;
  /** Arrivals so far (idle line picks). */
  arrived: number;
  /** TN3: the crate slot it carries while it walks (-1 = nothing in the hands), and the bench it sits on (-1 = none). */
  crate: number;
  bench: number;
}

/** TM10 (docs/PLAN-TOWN-CITY.md 7): a townsfolk who stands (a talking pair's half, or an idler). Looks only. */
interface Stander {
  c: Character;
  key: string;
  /** Its partner (a pair) or null (an idler). */
  mate: Stander | null;
  /** The way it looks when at rest. */
  home: number;
  /** ms until its next small idle (a look round) or, for a pair's first half, the next chat. */
  wait: number;
  n: number;
}
/** A pair chats every 12 to 20 s (only while you are near enough to see it); an idler looks round every 5 to 9 s. */
export const PAIR_CHAT_MS: readonly [number, number] = [12_000, 20_000];
export const IDLE_LOOK_MS: readonly [number, number] = [5_000, 9_000];
/** Pairs stay quiet while you are farther than this (px): their bubbles would only use up the three on screen. */
export const PAIR_HEAR_PX = 14 * BUILD_CELL;
/** A stable whole number from a stander's id (its look, its rhythm). */
export function standerSeed(id: string, i = 0): number {
  let h = 2166136261;
  for (const ch of `${id}|${i}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 50_000;
}
const between = (range: readonly [number, number], k: number): number => range[0] + (k % 1000) * ((range[1] - range[0]) / 1000);

/** Board footprint (its data cell, 2 x 1) and its height, world units. */
const BOARD = { x: SQUARE_BOARD_CELL.col, z: SQUARE_BOARD_CELL.row, w: 2, d: 1, h: 2.2 };

/** GP3-13: where the errand townsfolk stands (its data cell: by the south gate, left of the arrival) and the cell to walk to (just below). */
const ERRAND_AT: Point = { x: SQUARE_ERRAND_CELL.col * BUILD_CELL + BUILD_CELL / 2, y: SQUARE_ERRAND_CELL.row * BUILD_CELL + BUILD_CELL / 2 };
export const errandFront = (): Point => ({ x: ERRAND_AT.x, y: ERRAND_AT.y + BUILD_CELL });

export function buildSquareLife(parent: THREE.Object3D, scene: SquareScene, day: number, errandSeed: number | null = null, town: TownLifeHooks = {}): SquareLife3d {
  const group = new THREE.Group();
  const bubbles = createTownBubbles(group);
  /** ms since the square opened (bubbles, chats, notices). */
  let now = 0;
  let chats = 0;
  let barks = 0;
  let notice: NoticeState = noticeStart();
  let noticeT = 0;
  const pending: { at: number; who: THREE.Object3D; text: string }[] = [];
  const hits = new THREE.Group();
  group.add(hits);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const owned: { dispose(): void }[] = [hitMat];
  const hitBox = (spot: SquareSpot, x: number, z: number, w: number, d: number, h: number): void => {
    const geo = new THREE.BoxGeometry(w, h, d);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set(x + w / 2, h / 2, z + d / 2);
    m.userData.spot = spot;
    hits.add(m);
  };
  hitBox('board', BOARD.x, BOARD.z, BOARD.w, BOARD.d, BOARD.h);
  const door = squareHotelDoorRect();
  hitBox('hotel', door.x / U - 0.35, -0.2, door.w / U + 0.7, 0.6, 2.6);
  // TOWN MAP slice 1: your tavern's door on its facade (the one house you can walk into).
  const tav = squareTavernDoorRect();
  hitBox('tavern', tav.x / U - 0.3, tav.y / U - 0.6, tav.w / U + 0.6, 0.6, 2.4);

  // The errand asker: one doll standing still by the gate (only while an errand is on offer), tap box on it.
  let asker: Character | null = null;
  if (errandSeed !== null) {
    asker = new Character(townLook3d(guestLook(errandSeed), errandSeed), { ...ERRAND_AT }, 0, 900);
    asker.face(YAW.down);
    asker.root.rotation.y = YAW.down;
    asker.root.traverse((o) => void (o.castShadow = false));
    group.add(asker.root);
    cullDolls(asker.root);
    hitBox('errand', ERRAND_AT.x / U - 0.5, ERRAND_AT.y / U - 0.5, 1, 1, 2);
  }

  const grid = squareGrid(scene);
  const stops = folkStops();
  const folk: Folk[] = squareFolk(day).map((f, i) => {
    // Spread them out: each starts at its own stop of the day.
    const start = folkNext(day, i, -1, -1).stop;
    const c = new Character(townLook3d(guestLook(f.look), f.look + i), { ...stops[start]!.at }, f.speed, 200 + i);
    c.face(YAW[stops[start]!.face]);
    c.root.rotation.y = YAW[stops[start]!.face];
    // Contact shadows only (the dolls' own shadow-map pass would cost about 1.4k triangles each: the square's budget, NOTES CS2).
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    cullDolls(c.root); // TM3: townsfolk out of view are not drawn
    return { c, i, step: 0, stop: start, wait: 1500 + i * 900, arrived: 0, crate: -1, bench: -1 };
  });

  // TM10: the standers of the town data: talking pairs (they face each other) and idlers (a guard, a regular, a sweeper ...).
  const standers: Stander[] = [];
  for (const def of TOWN.standers) {
    const made = def.cells.map((cell, i): Stander | null => {
      try {
        const seed = standerSeed(def.id, i);
        const c = new Character(townLook3d(guestLook(2000 + seed), seed), { x: (cell[0] + 0.5) * BUILD_CELL, y: (cell[1] + 0.5) * BUILD_CELL }, 0, 600 + standers.length + i);
        c.root.traverse((o) => void (o.castShadow = false));
        group.add(c.root);
        cullDolls(c.root);
        return { c, key: `stand:${def.id}:${i}`, mate: null, home: YAW[def.face ?? 'down'], wait: 2000 + (seed % 5000), n: seed };
      } catch (e) {
        console.warn('town stander', def.id, e);
        return null;
      }
    }).filter((x): x is Stander => x !== null);
    if (made.length === 2) {
      made[0]!.mate = made[1]!;
      made[1]!.mate = made[0]!;
      made[0]!.home = yawTo(made[0]!.c.pos, made[1]!.c.pos);
      made[1]!.home = yawTo(made[1]!.c.pos, made[0]!.c.pos);
      made[1]!.wait = Infinity; // the first half of a pair keeps the rhythm
    }
    for (const m of made) {
      m.c.face(m.home);
      m.c.root.rotation.y = m.home;
      standers.push(m);
    }
  }

  // TN1: the night glow (baked quads, stage light tint) and, under ?weather=rain, puddles.
  const wx = typeof location !== 'undefined' ? weatherOverrideFrom(location.search)?.weather : undefined;
  const cellFree = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < grid.cols && r < grid.rows && !grid.blocked[r * grid.cols + c];
  const night = createTownNight(parent, scene, grid.cols, wx === 'rain' || wx === 'drizzle', cellFree, grid.rows);

  // TN2: animals and carried things. Benches of the town data: the last one holds the cat, the others can seat a townsfolk.
  const benches = TOWN.props.filter((p) => p.kind === 'bench');
  const catBench = benches.length > 1 ? benches[benches.length - 1]! : null;
  const seats = catBench ? benches.slice(0, -1) : benches;
  const seatTaken = new Set<number>();
  const fr = fountainRect();
  const roosts: { x: number; z: number }[] = [];
  if (fr) {
    for (let a = 0; a < 10; a++) {
      const x = fr.c + fr.w / 2 + Math.cos((a / 10) * Math.PI * 2) * (fr.w / 2 + 2.3);
      const z = fr.r + fr.h / 2 + Math.sin((a / 10) * Math.PI * 2) * (fr.h / 2 + 2.3);
      if (cellFree(Math.floor(x), Math.floor(z))) roosts.push({ x, z });
    }
  }
  const critters = createTownCritters({
    roosts,
    stops: stops.map((s) => s.at),
    path: (a, b) => squarePath(scene, a, b, grid),
    cat: catBench ? { x: catBench.col + (catBench.w ?? 2) - 0.45, y: 0.43, z: catBench.row + 0.52, yaw: 0.3 } : null,
  });
  group.add(critters.mesh);
  const sweeper = standers.find((x) => !x.mate) ?? null;
  const benchFront = (b: (typeof benches)[number]): Point => ({ x: (b.col + (b.w ?? 2) / 2) * BUILD_CELL, y: (b.row + 1.5) * BUILD_CELL });
  const benchSeat = (b: (typeof benches)[number]): Point => ({ x: (b.col + (b.w ?? 2) / 2) * BUILD_CELL, y: (b.row + 0.56) * BUILD_CELL });

  /** A stander's small idle: a pair chats (a line, its answer, now and then a laugh); an idler looks round and back. */
  function idle(st: Stander): void {
    const k = st.n++;
    if (st.mate) {
      st.wait = between(PAIR_CHAT_MS, standerSeed(st.key, k));
      const me = town.me?.();
      if (me && Math.hypot(me.x - st.c.pos.x, me.y - st.c.pos.y) > PAIR_HEAR_PX) return;
      if (bubbles.talking(st.c.root) || bubbles.talking(st.mate.c.root)) return;
      const first = k % 2 === 0 ? st : st.mate;
      const second = first === st ? st.mate : st;
      const [a, b] = folkChat(day, 100 + (st.n % 7), 200 + (st.n % 5), chats++);
      first.c.face(first.home);
      second.c.face(second.home);
      bubbles.say(first.c.root, a, now);
      pending.push({ at: now + readingMs(a), who: second.c.root, text: b });
      pending.sort((x, y) => x.at - y.at);
      if (k % 3 === 2) second.c.gesture('cheer', 900);
      town.cue?.('chatter');
      return;
    }
    st.wait = between(IDLE_LOOK_MS, standerSeed(st.key, k));
    // Look to one side, and back at the next idle; every fourth idle a small wave at nobody in particular is left out: calm.
    st.c.face(k % 2 === 0 ? st.home + (k % 4 === 0 ? 0.7 : -0.7) : st.home);
  }

  /** On arriving at a stop: chat with a townsfolk standing close (both quiet), else now and then an idle line. */
  function arrive(f: Folk): void {
    const n = f.arrived++;
    if (bubbles.talking(f.c.root)) return;
    const mate = folk.find((o) => o !== f && !o.c.walking && !bubbles.talking(o.c.root) && canChat(o.c.pos, f.c.pos));
    if (mate) {
      const [a, b] = folkChat(day, f.i, mate.i, chats++);
      f.c.face(yawTo(f.c.pos, mate.c.pos));
      mate.c.face(yawTo(mate.c.pos, f.c.pos));
      bubbles.say(f.c.root, a, now);
      // Both linger until the answer has been read.
      mate.wait = Math.max(mate.wait, readingMs(a) + readingMs(b));
      f.wait = Math.max(f.wait, readingMs(a) + readingMs(b));
      pending.push({ at: now + readingMs(a), who: mate.c.root, text: b });
      town.cue?.('chatter');
      return;
    }
    const line = folkIdleLine(day, f.i, n);
    if (line) bubbles.say(f.c.root, line, now);
  }

  /** Who notices you: a seller you come close to calls out and waves; a standing townsfolk you pass turns and waves. */
  function lookAround(): void {
    const me = town.me?.();
    if (!me) return;
    const sellers = town.sellers?.() ?? [];
    const who = [
      ...sellers.map((s) => ({ key: s.id as string, at: s.at })),
      ...folk.filter((f) => !f.c.walking).map((f) => ({ key: `folk:${f.i}`, at: f.c.pos })),
      // TM10: idlers notice you too (a pair is busy talking).
      ...standers.filter((x) => !x.mate).map((x) => ({ key: x.key, at: x.c.pos })),
    ];
    const r = noticeStep(notice, who, me, now);
    notice = r.state;
    if (r.noticed === null) return;
    const seller = sellers.find((s) => s.id === r.noticed);
    if (seller) {
      town.greet?.(seller.id);
      bubbles.say(seller.root, barkLine(seller.id, day, barks++), now);
      town.cue?.('bark');
      return;
    }
    const st = standers.find((x) => x.key === r.noticed);
    if (st) {
      st.c.face(yawTo(st.c.pos, me));
      st.c.gesture('wave', 1200);
      st.wait = Math.max(st.wait, 2600);
      return;
    }
    const f = folk.find((x) => `folk:${x.i}` === r.noticed);
    if (!f || f.c.walking) return;
    f.c.face(yawTo(f.c.pos, me));
    f.c.gesture('wave', 1200);
    f.wait = Math.max(f.wait, 1400);
  }

  function next(f: Folk): void {
    // Up from a bench: step out to the cell in front of it first.
    if (f.bench >= 0) {
      f.c.pos = benchFront(seats[f.bench]!);
      f.c.seated = false;
      seatTaken.delete(f.bench);
      f.bench = -1;
    }
    const n = folkNext(day, f.i, f.step++, f.stop);
    // TN3: every third trip a townsfolk sits down on a free bench instead, and some walks carry a crate to the next stop.
    const pickBench = seats.findIndex((_b, k) => !seatTaken.has(k) && (k + f.i + f.step) % seats.length === 0);
    const sit = pickBench >= 0 && (f.i + f.step) % 3 === 1;
    const to: Point = sit ? benchFront(seats[pickBench]!) : stops[n.stop]!.at;
    const path = squarePath(scene, f.c.pos, to, grid);
    f.wait = sit ? 9000 + (f.i * 1700) % 5000 : n.waitMs;
    if (!path || path.length < 2) {
      f.stop = n.stop;
      return;
    }
    if (!sit) f.stop = n.stop;
    f.crate = !sit && f.i % 2 === 0 && f.step % 2 === 0 && f.i / 2 < CARRY_SLOTS ? f.i / 2 : -1;
    if (f.crate >= 0) f.c.carry(true);
    if (sit) seatTaken.add(pickBench);
    f.c.walk([{ ...f.c.pos }, ...path.slice(1)], () => {
      if (f.crate >= 0) {
        f.c.carry(false);
        critters.carry(f.crate, null);
        f.crate = -1;
      }
      if (sit) {
        f.bench = pickBench;
        f.c.sit(benchSeat(seats[pickBench]!), YAW.down, 0.4);
        return;
      }
      const s = stops[f.stop]!;
      f.c.face(YAW[s.face]);
      arrive(f);
    });
  }

  parent.add(group);
  const dolls = [...(asker ? [asker] : []), ...folk.map((f) => f.c), ...standers.map((s) => s.c)];
  const lods = dolls.map((c) => new DollLod(c));
  // SQ3: the townsfolk's contact shadows are ONE instanced mesh (dollShadows3d.ts).
  const shadows = mergeDollShadows(group, dolls.map((c) => c.root));
  return {
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.spot as SquareSpot | undefined) ?? null;
    },
    lod(me) {
      for (const d of lods) d.set(me);
    },
    update(dt, t) {
      now += dt * 1000;
      while (pending.length > 0 && pending[0]!.at <= now) {
        const p = pending.shift()!;
        bubbles.say(p.who, p.text, now);
      }
      noticeT += dt * 1000;
      if (noticeT >= NOTICE_EVERY_MS) {
        noticeT = 0;
        lookAround();
      }
      bubbles.update(now);
      asker?.update(dt, t);
      const reduced = reducedMotion();
      for (const st of standers) {
        if (st === sweeper) {
          // TN3: the sweeper works the cobbles in front of it: the body turns a little each way, the broom swings on the ground.
          const sw = reduced ? 0 : Math.sin(now / 340) * 0.45;
          st.c.face(st.home + sw * 0.5);
          critters.broom({ x: st.c.pos.x, y: st.c.pos.y, yaw: st.home, sweep: sw });
        } else {
          st.wait -= dt * 1000;
          if (st.wait <= 0) idle(st);
        }
        st.c.update(dt, t);
      }
      for (const f of folk) {
        if (!f.c.walking) {
          f.wait -= dt * 1000;
          if (f.wait <= 0) next(f);
        }
        f.c.update(dt, t);
        if (f.crate >= 0) critters.carry(f.crate, { x: f.c.pos.x, y: f.c.pos.y, h: 0.78, yaw: f.c.root.rotation.y });
      }
      critters.update(dt, t, town.me?.() ?? null, reduced);
      night.update(dt, t, reduced);
      shadows.sync();
    },
    dispose() {
      group.removeFromParent();
      bubbles.dispose();
      night.dispose();
      shadows.dispose();
      critters.dispose();
      asker?.dispose();
      for (const st of standers) st.c.dispose();
      for (const f of folk) f.c.dispose();
      for (const o of owned) o.dispose();
    },
  };
}

/** Where to stand to read the board: the cell in front of its right half. */
export const boardFront = (): Point => ({ x: (BOARD.x + 1) * BUILD_CELL + BUILD_CELL / 2, y: (BOARD.z + BOARD.d) * BUILD_CELL + BUILD_CELL / 2 });
