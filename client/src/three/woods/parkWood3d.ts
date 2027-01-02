// THE PARK'S WOOD in play (24 Dec 2026: pond and wood are one place, was the woodland's own room). Laid over the lakeside place (lakePlay3d.ts),
// like the ducks and the pond's joys: tap or hold a tree to chop it, an ore rock to break it, a patch to pick it; tap the river to fish from the
// bank or the jetty; sit on the logs by the fire and the lawn's benches; the ball; the road to your land; the doors of the mine and the crypt (parkWays3d.ts). What is not the wood's goes on to the
// pond. Every action goes through the GameAPI (woodsApi.ts); no rules here.
import * as THREE from 'three';
import {
  AXE_COOLDOWN_MS, castToward, getMaterialType, isParkRoom, PARK_RESTS, PARK_SEAT_Y, RANK_NAMES, WOODS_CAST_REACH_PX, WOODS_NODES, WOODS_REACH_PX, WOODS_ROCK_COOLDOWN_MS, woodsCast,
  woodsExitRect, woodsGateAt, woodsStands, woodsTool, WOODS_WAYS, woodsWaterAt, woodsWayAt, woodsWayRect, type GameAPI, type MaterialId, type NeededTool, type ParkSeat, type Point, type Room, type WoodsNode, type WoodsTreeKind, type WoodsWay,
} from '@pixel-hotel/shared';
import { HoldControl } from '../../input/holdControl.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { thingCue } from '../core/cueShapes.ts';
import { createDoorWatch, type DoorHere, OUT_RIGHT, OUT_UP } from '../game/doorIntent.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { spawnRoomRewards } from '../game/roomDrops3d.ts';
import { mineLockText } from '../game/lockText.ts';
import { stageLockLine, stageOpen } from '../game/stageStore.ts';
import { tapOnPlane } from '../game/tapPlane.ts';
import { lacksTool, offerTool } from '../game/toolTake3d.ts';
import { U } from '../kit.ts';
import { type DoorMat, matsMesh, roadMat, stepMat } from '../room/doorMats3d.ts';
import { activeParkLife } from '../outdoors/parkLife3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { waitImpact } from '../people/strike.ts';
import { createParkBall, type ParkBall } from './parkBall.ts';
import { wayBoxes } from './parkWays3d.ts';
import { RIVER_Y } from './woodsLand.ts';
import { createWoodsNodes, type WoodsNodes3d } from './woodsNodes.ts';
import { woodsView3d, type WoodsView } from './woodsScene.ts';

export interface ParkWoodHooks {
  api: GameAPI;
  toast: Toast;
  me: OwnAvatar3d;
  popups: GainPopups;
  bagChanged(): void;
  /** Out by the land road. */
  toLand(): void;
  /** In at the mine or the crypt (they ask first: the tool, the level, the lift). */
  toRun(place: 'mine' | 'dungeon'): void;
  /** The sun's shadow box follows the avatar in a place this big (null = back to the room's middle). */
  sunFollow?(at: { x: number; z: number } | null): void;
  /** Nothing open on top (no road button under a panel). */
  playing(): boolean;
}

/** What a kind of tree is like, told once a visit when you first go for one. */
const TREE_LINE: Readonly<Record<WoodsTreeKind, string>> = {
  oak: 'Oak: a big job, a lot of wood.',
  birch: 'Birch: look for hop cones among the leaves.',
  fir: 'Fir: often sticky with resin.',
  elm: 'Elm: look for wild honey in hollow trunks.',
};

const yawTo = (a: Point, b: Point): number => Math.atan2(b.x - a.x, b.y - a.y);

export function addParkWood(lake: Lake3d, h: ParkWoodHooks) {
  const { api, toast, me } = h;
  const base = { press: lake.press, move: lake.move, release: lake.release, tap: lake.tap, cues: lake.cues, update: lake.update, waterAt: lake.waterAt, walkedAway: lake.walkedAway, enter: lake.enter, leave: lake.leave };
  let world: WoodsView | null = null;
  let nodes: WoodsNodes3d | null = null;
  let ball: ParkBall | null = null;
  /** The light on the ground at the road to your land (room/doorMats3d.ts; the material is shared). */
  let mats: ReturnType<typeof matsMesh> = null;
  const dropMats = (): void => {
    mats?.removeFromParent();
    mats?.geometry.dispose();
    mats = null;
  };
  /** Counts visits and casts, so an answer that comes late is dropped. */
  let visit = 0;
  let castGen = 0;
  let toolUntil = 0;
  let rest: { seat: ParkSeat; sat: boolean } | null = null;
  /** The way out you just chose: its button stays away until you step off it. */
  let going: string | null = null;
  const told = new Set<WoodsTreeKind>();
  let line: readonly [string] | null = null;
  const tellKind = (kind: WoodsTreeKind | undefined): void => {
    if (!kind || told.has(kind)) return;
    told.add(kind);
    toast((line = [TREE_LINE[kind]]));
  };
  /** One text at a time: the kind's line leaves when the tree falls or something else has to be said. */
  const hushKind = (): void => {
    if (line) toast.clear?.(line);
    line = null;
  };
  const watch = createDoorWatch();
  const landDoor: DoorHere = { key: 'park-land', out: OUT_RIGHT, label: 'To your land', go: () => { going = 'park-land'; h.toLand(); } };
  /** In at the mine or the crypt, or why it is still shut. */
  const goIn = (w: WoodsWay): void => {
    watch.retry(wayDoor[w]);
    void api.getPlayer().then((p) => {
      if (!nodes) return;
      const shut = stageLockLine(w) ?? (w === 'mine' ? mineLockText(p.level) : null);
      if (shut) toast(shut);
      else h.toRun(w === 'mine' ? 'mine' : 'dungeon');
    });
  };
  const wayDoor: Record<WoodsWay, DoorHere> = {
    mine: { key: 'park-mine', out: OUT_UP, label: 'Into the mine', go: () => goIn('mine') },
    crypt: { key: 'park-crypt', out: OUT_UP, label: 'Into the crypt', go: () => goIn('crypt') },
  };
  /** Out of doors no fan of light on the path: only the arrows that point in, pale at the mine, ice blue at the crypt. */
  const wayMat = (w: WoodsWay): DoorMat => {
    const m = stepMat(w === 'mine' ? 'square' : w, woodsWayRect(w), 'up');
    return { ...m, spec: { ...m.spec, fan: 0 } };
  };
  const boxes = WOODS_WAYS.map((w) => ({ w, at: wayBoxes(w) }));
  const hitAt = new THREE.Vector3();
  const pickWay = (ray: THREE.Raycaster): WoodsWay | null => {
    let best: WoodsWay | null = null;
    let near = Infinity;
    for (const { w, at } of boxes) for (const b of at) {
      const d = ray.ray.intersectBox(b, hitAt) ? hitAt.distanceTo(ray.ray.origin) : Infinity;
      if (d < near) [best, near] = [w, d];
    }
    return best;
  };
  /** A tap on the rock or the arch walks to its doorstep and goes in. */
  const walkIn = async (w: WoodsWay): Promise<void> => {
    if (woodsWayAt(me.pos) === w && !me.c.walking) return goIn(w);
    const r = woodsWayRect(w);
    const my = castGen;
    // Off to the button's own silence first: on arrival the question comes, not the button.
    if (!(await walkTo({ x: r.x + r.w / 2 - 16, y: r.y + r.h / 2 }, () => { if (my === castGen) goIn(w); }))) toast('There is no way there.');
    else heading = `park-${w}`;
  };
  let heading: string | null = null;

  const takeHooks = { api, toast, afterTake: () => h.bagChanged() };
  const near = (n: WoodsNode): boolean => Math.hypot(me.pos.x - n.x, me.pos.y - n.y) <= WOODS_REACH_PX - 6;
  const walkTo = async (p: Point, then: (() => void) | null = null): Promise<boolean> => {
    const path = await api.walk(p);
    if (!path) return false;
    me.follow(path, then, false);
    return true;
  };
  /** Walks to the nearest free cell beside a thing. */
  const walkBeside = async (n: WoodsNode, then: (() => void) | null = null): Promise<boolean> => {
    // Nearest first, but rather not behind the thing as the camera sees it: you want to see your own swing.
    const cam = woodsView3d()?.uniforms.uToCam.value;
    const hides = (s: Point): number => (cam ? Math.max(0, (n.x - s.x) * cam.x + (n.y - s.y) * cam.z) * 1.6 : 0);
    const far = (s: Point): number => Math.hypot(s.x - me.pos.x, s.y - me.pos.y) + hides(s);
    for (const s of woodsStands(n, me.pos).sort((a, b) => far(a) - far(b)).slice(0, 4)) if (await walkTo(s, then)) return true;
    return false;
  };

  /** One swing or pick. 'go' = hold on, 'stop' = done or refused, 'walk' = walking to it first. */
  async function use(i: number): Promise<'go' | 'stop' | 'walk' | 'retry'> {
    const n = WOODS_NODES[i];
    const my = visit;
    if (!n || !nodes?.ready(i)) return 'stop';
    if (!near(n)) {
      // A quick tap (the finger is up again): one swing or pick on arrival. A held press goes on by itself.
      if (await walkBeside(n, () => { if (my === visit && !hold.repeating && near(n)) void use(i); })) {
        tellKind(n.tree);
        return 'walk';
      }
      toast('There is no way there.');
      return 'stop';
    }
    const from = { ...me.pos };
    const { result: r, gains } = await api.hitWoods(n.id, from);
    if (my !== visit || !nodes) return 'stop';
    if (r.kind === 'cooldown') return 'retry';
    if (r.kind === 'resting') return 'stop';
    if (r.kind === 'refused') {
      hushKind();
      if (r.problem === 'tool') {
        if (n.tree) told.delete(n.tree); // told again with the axe in hand
        offerTool(takeHooks, woodsTool(n) as NeededTool);
      }
      else if (r.problem === 'reach') return (await walkBeside(n)) ? 'walk' : 'stop';
      else if (r.problem === 'bag') toast('Your bag cannot take that now.');
      return 'stop';
    }
    if (r.kind === 'hit') tellKind(n.tree);
    me.c.face(yawTo(from, n));
    if (n.kind !== 'patch') {
      const tool = n.kind === 'tree' ? 'axe' : 'pickaxe';
      me.c.hold(tool);
      toolUntil = performance.now() + 1500;
      await waitImpact(me.c.strike(n.kind === 'tree' ? AXE_COOLDOWN_MS : WOODS_ROCK_COOLDOWN_MS, { tool, reduced: prefersReducedMotion() }));
      if (my !== visit || !nodes) return 'stop';
    }
    const done = r.kind === 'done';
    nodes.hit(i, done, from, r.kind === 'hit' ? r.hits / r.need : 0);
    audio3d.sfx(n.kind === 'tree' ? (done ? 'treeFall' : 'chop') : n.kind === 'rock' ? (done ? 'break' : 'punch') : 'harvest');
    if (!done) return 'go';
    hushKind();
    if (gains.length > 0) {
      spawnRoomRewards(gains, n);
      h.popups.show(gains);
    }
    for (const id of Object.keys(r.loot) as MaterialId[]) {
      const m = getMaterialType(id);
      // Resin is a fir's everyday extra: its chip over your head says enough.
      if (n.kind === 'tree' && m.rank !== 'common' && id !== 'resin') toast([{ name: m.name, rank: m.rank }, `! (${RANK_NAMES[m.rank]})`]);
    }
    h.bagChanged();
    return 'stop';
  }
  const hold = new HoldControl({ now: () => performance.now(), walking: () => me.c.walking, hit: async (t) => (t.kind === 'woods' ? use(t.index) : 'stop') });

  const restingLine = (n: WoodsNode): string => (n.kind === 'tree' ? 'This tree grows back later.' : n.kind === 'rock' ? 'Only rubble now. New ore shows later.' : 'Picked. It grows back in a few hours.');

  async function fish(target: Point): Promise<void> {
    const { pond } = lake;
    const since = castGen;
    const later = (): void => void (since === castGen && nodes && !lake.fishing && !pond.fishing && fish(target));
    if (!pond.ready()) return;
    if (await lacksTool(api, 'rod')) return offerTool({ ...takeHooks, goOn: later }, 'rod');
    const cast = castToward(me.pos, target, (p) => woodsCast(me.pos, p, WOODS_CAST_REACH_PX))?.cast;
    if (!cast) return toast('There is no way to that water.');
    const my = ++castGen;
    const go = async (): Promise<void> => {
      if (my !== castGen || !nodes) return;
      const bait = pond.bait();
      const s = (await api.woodsFish(cast.bobber, me.pos, bait)) ?? (bait ? await api.woodsFish(cast.bobber, me.pos) : null);
      if (my !== castGen || !nodes || !s) return;
      if (bait) h.bagChanged();
      if (bait && s.bait === undefined) toast('Out of bait: fishing without.');
      pond.castAt({ at: { x: cast.bobber.x / 32, y: RIVER_Y, z: cast.bobber.y / 32 }, baited: s.bait !== undefined, again: () => void fish(target) });
    };
    if (Math.hypot(me.pos.x - cast.spot.x, me.pos.y - cast.spot.y) < 20 && !me.c.walking) return go();
    const path = await api.walk(cast.spot);
    if (my !== castGen || !nodes) return;
    if (!path) return toast('There is no way to that bank.');
    me.follow(path, () => void go(), false);
  }

  /** A log or a bench of the wood under the finger. */
  const hits = new THREE.Group();
  const hitGeo = new THREE.BoxGeometry(1.7, 0.9, 0.9);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  PARK_RESTS.forEach((r, i) => {
    const m = new THREE.Mesh(hitGeo, hitMat);
    m.position.set(r.x, 0.45, r.z);
    m.rotation.y = r.yaw;
    m.userData.rest = i;
    hits.add(m);
  });
  hits.updateMatrixWorld(true);
  const pickSeat = (ray: THREE.Raycaster): ParkSeat | null => {
    const hit = ray.intersectObject(hits, true)[0];
    if (!hit) return null;
    const d = (s: ParkSeat): number => Math.hypot(s.x - hit.point.x, s.z - hit.point.z);
    const seats = PARK_RESTS[hit.object.userData.rest as number]!.seats;
    // A townsperson by the fire keeps its seat; you get the one beside it.
    const free = seats.filter((s) => !activeParkLife()?.restTaken(s));
    return [...(free.length > 0 ? free : seats)].sort((a, b) => d(a) - d(b))[0]!;
  };
  const standPx = (s: ParkSeat): Point => ({ x: s.stand.x * U, y: s.stand.z * U });
  /** Walks to the cell in front of the seat, steps onto it and sits (look only: the API keeps the floor cell). */
  async function sitDown(seat: ParkSeat): Promise<void> {
    if (rest?.sat && rest.seat === seat) return;
    const path = await api.walk(standPx(seat));
    if (!path) return void toast('There is no way there.');
    const mine = { seat, sat: false };
    rest = mine;
    const at = { x: seat.x * U, y: seat.z * U };
    me.follow([...path, at], () => {
      if (rest !== mine) return;
      me.sit(at, seat.yaw, PARK_SEAT_Y);
      mine.sat = true;
    }, true);
  }

  /** The things of the wood stand in the world on screen; a redrawn room gets them again. */
  const build = (): void => {
    nodes?.dispose();
    ball?.dispose();
    world = woodsView3d();
    nodes = world ? createWoodsNodes(world) : null;
    ball = world ? createParkBall(world.group) : null;
    dropMats();
    if (world && (mats = matsMesh([roadMat(woodsExitRect('land'), 'right'), ...WOODS_WAYS.map(wayMat)]))) world.group.add(mats);
    const my = visit;
    if (nodes) void api.getWoods().then((v) => { if (my === visit) nodes?.set(v); });
  };

  lake.press = (s, ray, ground) => {
    if (nodes && !lake.fishing) {
      const i = nodes.pick(ray);
      if (i !== null && nodes.ready(i)) {
        castGen++;
        hold.start({ kind: 'woods', index: i });
        return true;
      }
    }
    return base.press(s, ray, ground);
  };
  lake.move = (s, ray, ground) => {
    if (!hold.repeating || !nodes) return base.move(s, ray, ground);
    const i = nodes.pick(ray);
    if (i !== null && nodes.ready(i)) hold.retarget({ kind: 'woods', index: i });
  };
  lake.release = () => {
    hold.stop();
    base.release();
  };
  lake.waterAt = (p) => base.waterAt(p) || (p !== null && nodes !== null && woodsWaterAt(p));
  lake.walkedAway = () => {
    castGen++;
    base.walkedAway();
    if (!rest) return;
    const r = rest;
    rest = null;
    if (r.sat && me.c.seated) me.c.walk([{ ...me.pos }, standPx(r.seat)]);
  };
  lake.cues = () => {
    if (!nodes) return base.cues?.() ?? [];
    const out = base.cues?.() ?? [];
    WOODS_NODES.forEach((n, i) => {
      if (!nodes?.ready(i)) return;
      const act = n.kind === 'tree' ? 'axe' : n.kind === 'rock' ? 'pickaxe' : 'pick';
      out.push(thingCue(`wood:${n.id}`, n.x / U, n.y / U, 0.5, n.kind === 'tree' ? 1.7 : 1, act, { quiet: true }));
    });
    for (const w of WOODS_WAYS) {
      const r = woodsWayRect(w);
      out.push(thingCue(`way:${w}`, (r.x + r.w / 2) / U, (r.y + r.h / 2) / U, 0.6, 2.4, stageOpen(w) ? 'home' : 'look', stageOpen(w) ? {} : { quiet: true }));
    }
    return out;
  };
  lake.tap = (ray, ground) => {
    if (!nodes) return base.tap(ray, ground);
    if (lake.fishing) {
      const wet = tapOnPlane(ray, RIVER_Y);
      if (!wet || !woodsWaterAt(wet) || !lake.cancelCastWalk()) return base.tap(ray, ground);
      void fish(wet);
      return true;
    }
    castGen++;
    const i = nodes.pick(ray);
    if (i !== null) {
      toast(restingLine(WOODS_NODES[i]!));
      return true;
    }
    const mat = ground && !me.c.walking ? woodsWayAt(ground) : null;
    const way = pickWay(ray) ?? (mat && mat === woodsWayAt(me.pos) ? mat : null);
    if (way) {
      void walkIn(way);
      return true;
    }
    const seat = pickSeat(ray);
    if (seat) {
      void sitDown(seat);
      return true;
    }
    const wet = tapOnPlane(ray, RIVER_Y);
    if (wet && woodsWaterAt(wet)) {
      void fish(wet);
      return true;
    }
    if (ground && woodsGateAt(ground, 24) === 'land') {
      const r = woodsExitRect('land');
      void walkTo({ x: r.x + r.w / 2, y: Math.max(r.y + 16, Math.min(r.y + r.h - 16, ground.y)) });
      return true;
    }
    return base.tap(ray, ground);
  };
  lake.update = (dt, t, yaw) => {
    base.update(dt, t, yaw);
    if (!nodes) return;
    if (woodsView3d() !== world) build();
    hold.tick();
    nodes?.update(dt * 1000);
    const p = me.c.root.position;
    h.sunFollow?.({ x: p.x, z: p.z });
    world?.uniforms.uMe.value.set(p.x, p.y + 0.62, p.z);
    if (ball?.update(dt, { x: p.x, z: p.z })) audio3d.toy('ball', 2);
    if (toolUntil && performance.now() > toolUntil) {
      toolUntil = 0;
      if (!lake.fishing) me.c.hold(null);
    }
    if (rest && ((rest.sat && !me.c.seated) || (!rest.sat && !me.c.walking && !me.c.seated))) {
      // Stood up on the seat itself (a tap on the avatar): step back onto the floor cell in front.
      if (rest.sat && !me.c.walking) me.c.walk([{ ...me.pos }, standPx(rest.seat)]);
      rest = null;
    }
    activeParkLife()?.claimRest(rest?.seat ?? null);
    const way = woodsWayAt(me.pos);
    const door = woodsGateAt(me.pos) === 'land' ? landDoor : way ? wayDoor[way] : null;
    if (going !== door?.key) going = null;
    if (!me.c.walking) heading = null;
    watch.frame(door && door.key !== going && door.key !== heading ? door : null, me.c.walking, dt, !door || (h.playing() && !lake.fishing));
  };
  lake.enter = async (room: Room) => {
    if (isParkRoom(room)) {
      visit++;
      told.clear();
      going = heading = null;
      watch.reset();
      rest = null;
      void api.woodsVisit(true);
      build();
    }
    await base.enter?.(room);
  };
  lake.leave = () => {
    if (nodes) {
      visit++;
      castGen++;
      hold.stop();
      watch.reset();
      nodes.dispose();
      ball?.dispose();
      dropMats();
      nodes = null;
      ball = null;
      world = null;
      rest = null;
      toolUntil = 0;
      h.sunFollow?.(null);
      void api.woodsVisit(false);
    }
    base.leave?.();
  };

  /** e2e: walk to a thing and use it once; fish the river at a point (px). */
  return { use, fish };
}
