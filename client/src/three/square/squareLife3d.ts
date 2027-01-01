// CS2 SQUARE LIFE in 3D (docs/PLAN-CASTLE-SQUARE.md 1.4): the day's 4-6 browsing townsfolk (guest dolls, looks only) walking between the stall
// sides, the well and the notice board, plus the invisible tap boxes of the notice board and the Grand Hotel front door. Who browses and where
// they go next is pure (shared squareLife.ts squareFolk / folkNext); this only walks them on the square's grid. No rules here.
import * as THREE from 'three';
import {
  barkLine, BUILD_CELL, canChat, carriesCrate, fountainRect, TOWN, SQUARE_BOARD_CELL, SQUARE_ERRAND_CELL, squareTavernArrival, squareTavernDoorRect, folkChat, folkIdleLine, folkNext, folkStops, guestLook, noticeStart, noticeStep, PLAZA_HOUR_CHECK_MS, TOWN_NOTICE_RANGE_PX,
  plazaFolkPool, plazaHourAt, plazaSpots, readingMs, rimSitter, squareFolk, squareGrid, squareHotelDoorRect, squarePath, TOWN_DAY_HOUR, TOWN_NIGHT_HOUR, type CrierNews, type NoticeState, type PlazaHour, type Point,
  type SquareScene, type StallId, BIG_SQUARE_SHAPE, DOG_CORNER_UID,
} from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { reducedMotion, U } from '../kit.ts';
import { weatherOverrideFrom } from '../realm/skyLook.ts';
import { guestWinter } from '../people/guestDress3d.ts';
import type { Look } from '../people/look3d.ts';
import { townLook3d } from './townDress3d.ts';
import { cullDolls } from './squareQuadrants.ts';
import { mergeDollShadows } from './dollShadows3d.ts';
import { createTownBubbles } from './townBubbles3d.ts';
import { createTownNight, townHour } from './townNight3d.ts';
import { rimPigeons } from './fountain3d.ts';
import { townBeasts } from './townNature3d.ts';
import { CARRY_SLOTS, createTownCritters } from './townCritters3d.ts';
import { RIM_SEAT_Y } from './fountainSeats3d.ts';
import { createPlazaRoles } from './plazaRoles3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import type { RoadTavern } from '../realm/roadFolkPlan.ts';
import { createTavernWalk } from './tavernWalk3d.ts';
import { tapRoutes } from './tavernWalk.ts';
import { folkAtStall } from './folkAtStall.ts';

/** A seller waves again to the same player after this long. */
const SELLER_WAVE_MS = 20_000;

export type SquareSpot = 'board' | 'hotel' | 'errand' | 'tavern';

/** THE STARTING TOWN life hooks (all optional): where you are, the sellers (stalls3d sellers()), the seller wave and a sound cue. */
export interface TownLifeHooks {
  me?(): Point;
  sellers?(): { id: StallId; at: Point; root: THREE.Object3D }[];
  /** A seller turns to you and waves (stalls3d greet). */
  greet?(id: StallId): void;
  /** Market sound hook: a seller calls out, or two townsfolk chat. Not wired to audio yet. */
  cue?(kind: 'bark' | 'chatter'): void;
  /** SQ9: the local hour the square shows (null = no clock: the stage's day or night); default = townHour() (?hour=H, the sky clock). */
  hour?(): number | null;
  /** SQ9: what the town crier knows (this week's craving once your guests crave things, the festival); absent = plain town news. */
  news?(): CrierNews;
  /** D25: the line a gate guard hails you with as it salutes (a famous keeper), or null. */
  hail?(): string | null;
  /** TW-NPC: your tavern now (sign, live guest timer, places free; tavernWalk.ts), or null while unknown. */
  tavern?(): RoadTavern | null;
}

/** TK1: a tap within this many world units of a townsperson's body line counts as a tap on them (tap forgiveness). */
export const FOLK_TAP_RADIUS = 0.55;
/** TK1: points up the body (world units above the feet) for the tap test. */
const FOLK_TAP_Y = [0.25, 0.85, 1.45] as const;

/** How often the square looks for who notices you (ms). */
const NOTICE_EVERY_MS = 250;
/** Yaw toward a point (models face +z = 'down', y down). */
const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);

export interface SquareLife3d {
  /** The notice board or the hotel door under a ray, or null. */
  pick(ray: THREE.Raycaster): SquareSpot | null;
  /** TK1 THE TOWN KNOWS YOU: the townsperson under a ray (a browsing walker, a stander, an hour role; never the errand asker, a seller or
   *  a hidden one), with tap forgiveness (FOLK_TAP_RADIUS around the body), or null. say() turns it to you and shows a bubble. */
  pickFolk(ray: THREE.Raycaster, stallDistance?: number): { say(text: string): void } | null;
  /** TK1 (e2e): the feet of the townsfolk that can be tapped now (px). */
  folkAt(): Point[];
  /** Where the errand asker stands, while an errand is on offer. */
  readonly errandAt: Point | null;
  /** True while this doll's words are on the screen. */
  saying(root: THREE.Object3D): boolean;
  /** D25 LITTLE SECRETS (secrets3d.ts): the crumb the pigeons go for (cells, null = none), the grounded pigeon near a point (cells), and
   *  a seller's wave + bubble line. */
  crumb(at: { x: number; z: number } | null): void;
  pigeonNear(p: { x: number; z: number }, r: number): { x: number; z: number } | null;
  sellerSay(id: StallId, text: string): void;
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
  /** SQ9: the fountain rim seat it sits on (-1 = none); out by the hour table (false = it walks off and hides); hidden now. */
  rim: number;
  on: boolean;
  gone: boolean;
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
  const winter = guestWinter();
  let asker: Character | null = null;
  if (errandSeed !== null) {
    asker = new Character(townLook3d(guestLook(errandSeed), errandSeed, winter), { ...ERRAND_AT }, 0, 900);
    asker.face(YAW.down);
    asker.root.rotation.y = YAW.down;
    asker.root.traverse((o) => void (o.castShadow = false));
    group.add(asker.root);
    cullDolls(asker.root);
    hitBox('errand', ERRAND_AT.x / U - 0.5, ERRAND_AT.y / U - 0.5, 1, 1, 2);
  }

  const grid = squareGrid(scene);
  const stops = folkStops();
  // SQ9: the day's pool is as big as the busiest hour; the hour table (plazaHours.ts) says how many of it are out now.
  const folkLooks: Look[] = [];
  const folk: Folk[] = squareFolk(day, plazaFolkPool()).map((f, i) => {
    // Spread them out: each starts at its own stop of the day.
    const start = folkNext(day, i, -1, -1).stop;
    const look = townLook3d(guestLook(f.look), f.look + i, winter, folkLooks);
    folkLooks.push(look);
    const c = new Character(look, { ...stops[start]!.at }, f.speed, 200 + i, true);
    c.face(YAW[stops[start]!.face]);
    c.root.rotation.y = YAW[stops[start]!.face];
    // Contact shadows only (the dolls' own shadow-map pass would cost about 1.4k triangles each: the square's budget, NOTES CS2).
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    cullDolls(c.root); // TM3: townsfolk out of view are not drawn
    return { c, i, step: 0, stop: start, wait: 1500 + i * 900, arrived: 0, crate: -1, bench: -1, rim: -1, on: true, gone: false };
  });

  // TM10: the standers of the town data: talking pairs (they face each other) and idlers (a guard, a regular, a sweeper ...).
  const standers: Stander[] = [];
  for (const def of TOWN.standers) {
    const pair: Look[] = [];
    const made = def.cells.map((cell, i): Stander | null => {
      try {
        const seed = standerSeed(def.id, i);
        const look = townLook3d(guestLook(2000 + seed), seed, winter, pair);
        pair.push(look);
        const c = new Character(look, { x: (cell[0] + 0.5) * BUILD_CELL, y: (cell[1] + 0.5) * BUILD_CELL }, 0, 600 + standers.length + i, true);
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
  const wx = weatherOverrideFrom(pageSearch())?.weather;
  const cellFree = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < grid.cols && r < grid.rows && !grid.blocked[r * grid.cols + c];
  const night = createTownNight(parent, scene, grid.cols, wx === 'rain' || wx === 'drizzle', cellFree, grid.rows);

  // TN2: animals and carried things. Benches of the town data: the one in the open market holds the cat (28 Dec: the last one lay
  // behind a house, nobody ever saw it), the others can seat a townsfolk.
  const benches = TOWN.props.filter((p) => p.kind === 'bench');
  const catBench = benches.find((b) => b.col === 12 && b.row === 26) ?? null;
  const seats = benches.filter((b) => b !== catBench);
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
    dog: !scene.items.some((i) => i.uid === DOG_CORNER_UID),
    path: (a, b) => squarePath(scene, a, b, grid),
    cat: catBench ? { x: catBench.col + (catBench.w ?? 2) - 0.45, y: 0.43, z: catBench.row + 0.52, yaw: 0.3 } : null,
    beasts: townBeasts(),
    rim: fr ? rimPigeons(fr) : [],
  });
  group.add(critters.group);
  const sweeper = standers.find((x) => !x.mate) ?? null;
  const benchFront = (b: (typeof benches)[number]): Point => ({ x: (b.col + (b.w ?? 2) / 2) * BUILD_CELL, y: (b.row + 1.5) * BUILD_CELL });
  const benchSeat = (b: (typeof benches)[number]): Point => ({ x: (b.col + (b.w ?? 2) / 2) * BUILD_CELL, y: (b.row + 0.56) * BUILD_CELL });

  // SQ9 PLAZA LIFE BY THE HOUR: the hour roles (gate guards, crier, busker, lamplighter), the fountain rim seats, the ways in and out.
  const spots = plazaSpots(scene, grid);
  const roles = createPlazaRoles({ group, spots, bubbles, path: (a, b) => squarePath(scene, a, b, grid), me: () => town.me?.() ?? null, news: () => town.news?.() ?? { craving: null, festival: null }, hail: () => town.hail?.() ?? null, tend: (lamp) => night.tend(lamp) });
  const rimTaken = new Set<number>();
  const crateFree = new Set(Array.from({ length: CARRY_SLOTS }, (_, k) => k));
  let row: PlazaHour | null = null;
  let hourT = 0;
  let sweeping = true;
  const hourNow = (): number => (town.hour ? town.hour() : townHour()) ?? (night.night ? TOWN_NIGHT_HOUR : TOWN_DAY_HOUR);
  const exitFor = (f: Folk, from: Point | null): Point => {
    if (spots.exits.length === 0) return { ...f.c.pos };
    if (!from) return spots.exits[f.i % spots.exits.length]!;
    return spots.exits.reduce((a, b) => (Math.hypot(a.x - from.x, a.y - from.y) <= Math.hypot(b.x - from.x, b.y - from.y) ? a : b));
  };

  /** Applies an hour row: who walks, who sits, the roles. `instant` = the square just opened (no walking in or out). */
  function applyHour(r: PlazaHour, instant: boolean): void {
    row = r;
    roles.set(r, instant);
    sweeping = r.sweeper;
    if (!sweeping) critters.broom(null);
    for (const f of folk) {
      const want = f.i < r.walkers;
      if (instant) {
        f.on = want;
        f.gone = !want;
        f.c.root.visible = want;
        if (!want) {
          f.c.stop();
          standUp(f);
        }
        continue;
      }
      if (want === f.on) continue;
      f.on = want;
      if (want && f.gone) {
        // Out of the arch or the hotel door, then on to a stop.
        f.gone = false;
        f.c.pos = { ...exitFor(f, null) };
        f.c.root.visible = true;
        f.wait = 400 + f.i * 700;
      } else if (!want && !f.c.walking) f.wait = Math.min(f.wait, 600);
    }
  }

  /** Up from a bench or the rim: out onto the cell in front of it. */
  function standUp(f: Folk): void {
    if (f.bench >= 0) {
      f.c.pos = benchFront(seats[f.bench]!);
      f.c.seated = false;
      seatTaken.delete(f.bench);
      f.bench = -1;
    }
    if (f.rim >= 0) {
      f.c.pos = { ...spots.rim[f.rim]!.approach };
      f.c.seated = false;
      rimTaken.delete(f.rim);
      f.rim = -1;
    }
    if (f.crate >= 0) {
      f.c.carry(false);
      critters.carry(f.crate, null);
      crateFree.add(f.crate);
      f.crate = -1;
    }
  }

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
    // TOWN 19 DEC B: about one idle line in three fits the hour (dusk: the lamplighter; night: the guards' lanterns).
    const line = folkIdleLine(day, f.i, n, (row ?? plazaHourAt(hourNow())).key);
    if (line) bubbles.say(f.c.root, line, now);
  }

  /** The sellers you stood near on the last look, and when each last waved. */
  let bySellers: StallId[] = [];
  const wavedAt = new Map<StallId, number>();
  /** 24 DEC: every seller you walk up to waves, without a word (speech stays one at a time for the whole square: lookAround). */
  function sellersWave(sellers: readonly { id: StallId; at: Point }[], me: Point, now: number): void {
    const near = sellers.filter((s) => Math.hypot(s.at.x - me.x, s.at.y - me.y) <= TOWN_NOTICE_RANGE_PX).map((s) => s.id);
    for (const id of near) {
      if (bySellers.includes(id) || now - (wavedAt.get(id) ?? -Infinity) < SELLER_WAVE_MS) continue;
      wavedAt.set(id, now);
      town.greet?.(id);
    }
    bySellers = near;
  }

  /** Who notices you: a seller you come close to calls out and waves; a standing townsfolk you pass turns and waves. */
  function lookAround(): void {
    const me = town.me?.();
    if (!me) return;
    const sellers = town.sellers?.() ?? [];
    sellersWave(sellers, me, now);
    const busk = roles.busker();
    const who = [
      ...sellers.map((s) => ({ key: s.id as string, at: s.at })),
      ...folk.filter((f) => f.on && !f.gone && !f.c.walking).map((f) => ({ key: `folk:${f.i}`, at: f.c.pos })),
      // TM10: idlers notice you too (a pair is busy talking).
      ...standers.filter((x) => !x.mate).map((x) => ({ key: x.key, at: x.c.pos })),
      // SQ9: the evening busker says a line when you stop by.
      ...(busk ? [{ key: 'busker', at: busk.pos }] : []),
    ];
    const r = noticeStep(notice, who, me, now);
    notice = r.state;
    if (r.noticed === null) return;
    if (r.noticed === 'busker') {
      roles.busk(now);
      return;
    }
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
    // Up from a bench or the rim: step out to the cell in front of it first.
    standUp(f);
    if (!f.on) {
      // SQ9: its hour is over: out by the nearest way, then gone until the table wants it again.
      const out = exitFor(f, f.c.pos);
      const path = squarePath(scene, f.c.pos, out, grid);
      const hide = (): void => {
        f.gone = true;
        f.c.root.visible = false;
      };
      if (!path || path.length < 2) hide();
      else f.c.walk([{ ...f.c.pos }, ...path.slice(1)], hide);
      return;
    }
    const n = folkNext(day, f.i, f.step++, f.stop);
    // SQ9: an evening rim sitter takes a free seat on the fountain rim (facing out) and stays a while.
    const r = row ?? plazaHourAt(TOWN_DAY_HOUR);
    let rimPick = -1;
    if (rimSitter(r, f.i, f.step) && spots.rim.length > 0) {
      for (let k = 0; k < spots.rim.length && rimPick < 0; k++) {
        const idx = (f.i * 3 + f.step + k) % spots.rim.length;
        if (!rimTaken.has(idx)) rimPick = idx;
      }
    }
    // TN3: every third trip a townsfolk sits down on a free bench instead, and some walks carry a crate to the next stop.
    const pickBench = seats.findIndex((_b, k) => !seatTaken.has(k) && (k + f.i + f.step) % seats.length === 0);
    const sit = rimPick < 0 && pickBench >= 0 && (f.i + f.step) % 3 === 1;
    const to: Point = rimPick >= 0 ? spots.rim[rimPick]!.approach : sit ? benchFront(seats[pickBench]!) : stops[n.stop]!.at;
    const path = squarePath(scene, f.c.pos, to, grid);
    f.wait = rimPick >= 0 ? 24_000 + ((f.i * 3700) % 16_000) : sit ? 9000 + (f.i * 1700) % 5000 : n.waitMs;
    if (!path || path.length < 2) {
      f.stop = n.stop;
      return;
    }
    if (!sit && rimPick < 0) f.stop = n.stop;
    // SQ9: the hour sets how many walks carry a crate (early: most; night: none), one of the CARRY_SLOTS crates each.
    const slot = !sit && rimPick < 0 && carriesCrate(r, f.i, f.step) ? (crateFree.values().next().value ?? -1) : -1;
    f.crate = slot;
    if (f.crate >= 0) {
      crateFree.delete(f.crate);
      f.c.carry(true);
    }
    if (sit) seatTaken.add(pickBench);
    if (rimPick >= 0) rimTaken.add(rimPick);
    f.c.walk([{ ...f.c.pos }, ...path.slice(1)], () => {
      if (f.crate >= 0) {
        f.c.carry(false);
        critters.carry(f.crate, null);
        crateFree.add(f.crate);
        f.crate = -1;
      }
      if (rimPick >= 0) {
        const s = spots.rim[rimPick]!;
        f.rim = rimPick;
        f.c.sit(s.seat, YAW[s.face], RIM_SEAT_Y);
        return;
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

  // TW-NPC: the guests on their way to your tavern's door, and a passer-by at the closed door (tavernWalk3d.ts; looks only).
  // W1c BIG WORLD (?world=big, shared tapstraat.ts): walkers follow the Tapstraat: from a way into town to the fountain ring, then down the
  // street to your door (two ways in three), or in from the land bridge under the Tappoort (one in three: wayIndex on the guest's id).
  const streetRoutes = scene.room.shape === BIG_SQUARE_SHAPE ? tapRoutes(spots.exits, (a, b) => squarePath(scene, a, b, grid)) : undefined;
  const tavernWalk = createTavernWalk({
    group,
    ways: spots.exits,
    ...(streetRoutes ? { streetRoutes } : {}),
    front: squareTavernArrival(),
    inside: { x: tav.x + tav.w / 2, y: tav.y + tav.h / 2 },
    path: (a, b) => squarePath(scene, a, b, grid),
    tavern: () => town.tavern?.() ?? null,
    me: () => town.me?.() ?? null,
    say: (who, text) => bubbles.say(who, text, now),
    reduced: reducedMotion,
    seed: day,
  });
  parent.add(group);
  const dolls = [...tavernWalk.dolls, ...(asker ? [asker] : []), ...folk.map((f) => f.c), ...standers.map((s) => s.c), ...roles.dolls];
  // SQ3: the townsfolk's contact shadows are ONE instanced mesh (dollShadows3d.ts).
  // SQ9: the hour's people stand in place from the first frame (no walking in on opening).
  applyHour(plazaHourAt(hourNow()), true);
  const shadows = mergeDollShadows(group, dolls.map((c) => c.root));
  // TK1: who can be tapped for a line (the asker has its own errand tap box; sellers are the stalls' taps).
  const talkers = [
    ...folk.map((f) => ({ c: f.c, f, st: null as Stander | null })),
    ...standers.map((st) => ({ c: st.c, f: null as Folk | null, st })),
    ...roles.dolls.map((c) => ({ c, f: null as Folk | null, st: null as Stander | null })),
  ];
  const wp = new THREE.Vector3();
  const shown = (o: THREE.Object3D): boolean => {
    for (let x: THREE.Object3D | null = o; x && x !== parent; x = x.parent) if (!x.visible) return false;
    return true;
  };
  return {
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.spot as SquareSpot | undefined) ?? null;
    },
    // D25 LITTLE SECRETS hooks (square/secrets3d.ts): the crumb and the pigeons, a seller's greeting (wave + bubble).
    crumb: (at) => critters.crumb(at),
    pigeonNear: (p, r) => critters.pigeonNear(p, r),
    sellerSay(id, text) {
      const s = (town.sellers?.() ?? []).find((x) => x.id === id);
      if (!s) return;
      town.greet?.(id);
      bubbles.say(s.root, text, now, true); // CALM PLACES 20 DEC: a greeting to you never waits
    },
    errandAt: asker ? ERRAND_AT : null,
    saying: (root) => bubbles.saying(root),
    folkAt() {
      return talkers.filter((t) => !t.f?.gone && shown(t.c.root)).map((t) => ({ ...t.c.pos }));
    },
    pickFolk(ray, stallDistance) {
      let best: (typeof talkers)[number] | null = null;
      let bestD = Infinity;
      const visible = talkers.filter((t) => !t.f?.gone && shown(t.c.root));
      if (stallDistance !== undefined) best = folkAtStall(ray, stallDistance, visible);
      else for (const t of visible) {
        t.c.root.getWorldPosition(wp);
        const baseY = wp.y;
        for (const y of FOLK_TAP_Y) {
          wp.y = baseY + y;
          if (ray.ray.distanceSqToPoint(wp) > FOLK_TAP_RADIUS * FOLK_TAP_RADIUS) continue;
          const along = ray.ray.origin.distanceTo(wp);
          if (along < bestD) {
            bestD = along;
            best = t;
          }
        }
      }
      if (!best) return null;
      const t = best;
      return {
        say(text: string) {
          const me = town.me?.() ?? null;
          if (t.c.walking) t.c.paused = true; // stops for you, walks on when the words are gone
          if (me && !t.c.seated) t.c.face(yawTo(t.c.pos, me));
          // A standing walker lingers while it talks; an idler waits before its next look round (a pair keeps its own rhythm).
          if (t.f && !t.f.c.walking) t.f.wait = Math.max(t.f.wait, readingMs(text));
          if (t.st && !t.st.mate) t.st.wait = Math.max(t.st.wait, readingMs(text));
          bubbles.say(t.c.root, text, now, true); // a tap: never waits (CALM PLACES 20 DEC)
        },
      };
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
      for (const { c } of talkers) if (c.paused) c.paused = bubbles.talking(c.root);
      asker?.update(dt, t);
      const reduced = reducedMotion();
      // SQ9: the hour table, read at once on opening (everybody in place) and then every PLAZA_HOUR_CHECK_MS (walk in / out).
      hourT += dt * 1000;
      if (row === null || hourT >= PLAZA_HOUR_CHECK_MS) {
        hourT = 0;
        const r = plazaHourAt(hourNow());
        if (r !== row) applyHour(r, row === null);
      }
      roles.update(dt, t, now, reduced);
      for (const st of standers) {
        if (st === sweeper && sweeping) {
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
      const me = town.me?.() ?? null;
      for (const f of folk) {
        if (f.gone) continue;
        // SQ9: a sitter makes room when you come to its seat (the square's seat rule does not know the townsfolk).
        if (me && (f.rim >= 0 || f.bench >= 0)) {
          const seat = f.rim >= 0 ? spots.rim[f.rim]!.seat : benchSeat(seats[f.bench]!);
          if (Math.hypot(me.x - seat.x, me.y - seat.y) < BUILD_CELL * 0.9) f.wait = 0;
        }
        if (!f.c.walking) {
          f.wait -= dt * 1000;
          if (f.wait <= 0) next(f);
        }
        f.c.update(dt, t);
        if (f.crate >= 0) critters.carry(f.crate, { x: f.c.pos.x, y: f.c.pos.y, h: 0.78, yaw: f.c.root.rotation.y });
      }
      tavernWalk.update(dt, t);
      critters.update(dt, t, town.me?.() ?? null, reduced);
      night.update(dt, t, reduced, roles.lampRound());
      shadows.sync();
    },
    dispose() {
      group.removeFromParent();
      bubbles.dispose();
      night.dispose();
      shadows.dispose();
      critters.dispose();
      roles.dispose();
      asker?.dispose();
      tavernWalk.dispose();
      for (const st of standers) st.c.dispose();
      for (const f of folk) f.c.dispose();
      for (const o of owned) o.dispose();
    },
  };
}

/** Where to stand to read the board: the cell in front of its right half. */
export const boardFront = (): Point => ({ x: (BOARD.x + 1) * BUILD_CELL + BUILD_CELL / 2, y: (BOARD.z + BOARD.d) * BUILD_CELL + BUILD_CELL / 2 });
