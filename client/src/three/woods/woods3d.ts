// R22-PLACE THE WOODLAND in 3D play (owner 22 Dec): a public data room like the castle square (negative id, never saved), reached from the
// Travel map and left by its two roads (door intent: the button on the road's end, or keep walking out). Tap or hold a tree to chop it, an
// ore rock to break it, a patch to pick it; tap the river to fish from the bank or the jetty (the land's pond fishing, lakePlay3d.ts pond).
// Every action goes through the GameAPI (woodsApi.ts); no rules here.
import type * as THREE from 'three';
import {
  AXE_COOLDOWN_MS, getMaterialType, RANK_NAMES, WOODS_CAST_REACH_PX, WOODS_NODES, WOODS_REACH_PX, WOODS_ROCK_COOLDOWN_MS, woodsArrival, woodsCast, woodsExitRect,
  woodsGateAt, woodsLookup, woodsScene, woodsStands, woodsTool, woodsWaterAt, type FurnitureItem, type GameAPI, type MaterialId, type NeededTool, type Point, type Room, type WoodsGate, type WoodsNode,
} from '@pixel-hotel/shared';
import { HoldControl } from '../../input/holdControl.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { YAW } from '../core/facing.ts';
import { readEffects } from '../core/particles3d.ts';
import { createDoorWatch, OUT_DOWN, type DoorHere } from '../game/doorIntent.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import type { Place3d } from '../game/places3d.ts';
import { lacksTool, offerTool } from '../game/toolTake3d.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { waitImpact } from '../people/strike.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { registerShapeWorld } from '../world.ts';
import { RIVER_Y } from './woodsLand.ts';
import { createWoodsNodes, type WoodsNodes3d } from './woodsNodes.ts';
import { buildWoodsWorld, woodsView3d } from './woodsScene.ts';

export interface Woods3dHooks {
  api: GameAPI;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** Shows a data room: fade, the view, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  show(room: Room, items: FurnitureItem[], at: Point): Promise<boolean>;
  /** Out by a road: the castle square or your land. */
  leave(gate: WoodsGate): void;
  /** Like the square: no build button here. */
  hudForPublic(on: boolean): void;
  sunFollow?(at: { x: number; z: number } | null): void;
  /** The fishing (made after the places: asked when needed). */
  pond(): Lake3d['pond'] | null;
  popups?: GainPopups;
  bagChanged?(): void;
  /** Nothing open on top (no road button under a panel). */
  playing(): boolean;
}

const OUT_RIGHT = { x: 1, y: 0 };
const yawTo = (a: Point, b: Point): number => Math.atan2(b.x - a.x, b.y - a.y);

export function setupWoods3d(h: Woods3dHooks) {
  const { api, toast, view, me } = h;
  registerShapeWorld('woodland', (room) => buildWoodsWorld(room));
  const guard = createPublicGuard(api);
  let nodes: WoodsNodes3d | null = null;
  /** Falling snow while the town has it (Effects Full, motion not reduced). */
  let snow: ReturnType<typeof createSnowfall3d> | null = null;
  /** Counts visits and casts, so an answer that comes late is dropped. */
  let visit = 0;
  let castGen = 0;
  let toolUntil = 0;
  const watch = createDoorWatch();
  const gateDoor = (g: WoodsGate): DoorHere =>
    g === 'town'
      ? { key: 'woods-town', out: OUT_DOWN, label: 'To the castle square', go: () => h.leave('town') }
      : { key: 'woods-land', out: OUT_RIGHT, label: 'To your land', go: () => h.leave('land') };

  const takeHooks = { api, toast, afterTake: () => h.bagChanged?.() };
  const near = (n: WoodsNode): boolean => Math.hypot(me.pos.x - n.x, me.pos.y - n.y) <= WOODS_REACH_PX - 6;
  const walkTo = async (p: Point): Promise<boolean> => {
    const path = await api.walk(p);
    if (!path) return false;
    me.follow(path, null, false);
    return true;
  };
  /** Walks to the nearest free cell beside a thing. */
  const walkBeside = async (n: WoodsNode): Promise<boolean> => {
    // Nearest first, but rather not behind the thing as the camera sees it: you want to see your own swing.
    const cam = woodsView3d()?.uniforms.uToCam.value;
    const hides = (s: Point): number => (cam ? Math.max(0, (n.x - s.x) * cam.x + (n.y - s.y) * cam.z) * 1.6 : 0);
    const far = (s: Point): number => Math.hypot(s.x - me.pos.x, s.y - me.pos.y) + hides(s);
    for (const s of woodsStands(n, me.pos).sort((a, b) => far(a) - far(b)).slice(0, 4)) if (await walkTo(s)) return true;
    return false;
  };

  /** One swing or pick. 'go' = hold on, 'stop' = done or refused, 'walk' = walking to it first. */
  async function use(i: number): Promise<'go' | 'stop' | 'walk'> {
    const n = WOODS_NODES[i];
    const my = visit;
    if (!n || !nodes?.ready(i)) return 'stop';
    if (!near(n)) {
      if (await walkBeside(n)) return 'walk';
      toast('There is no way there.');
      return 'stop';
    }
    const from = { ...me.pos };
    const { result: r, gains } = await api.hitWoods(n.id, from);
    if (my !== visit || !nodes) return 'stop';
    if (r.kind === 'cooldown') return 'go';
    if (r.kind === 'resting') return 'stop';
    if (r.kind === 'refused') {
      if (r.problem === 'tool') offerTool(takeHooks, woodsTool(n) as NeededTool);
      else if (r.problem === 'reach') return (await walkBeside(n)) ? 'walk' : 'stop';
      else if (r.problem === 'bag') toast('Your bag cannot take that now.');
      return 'stop';
    }
    me.c.face(yawTo(from, n));
    if (n.kind !== 'patch') {
      const tool = n.kind === 'tree' ? 'axe' : 'pickaxe';
      me.c.hold(tool);
      toolUntil = performance.now() + 1500;
      await waitImpact(me.c.strike(n.kind === 'tree' ? AXE_COOLDOWN_MS : WOODS_ROCK_COOLDOWN_MS, { tool, reduced: prefersReducedMotion() }));
      if (my !== visit || !nodes) return 'stop';
    }
    const done = r.kind === 'done';
    nodes.hit(i, done, from);
    audio3d.sfx(n.kind === 'tree' ? (done ? 'treeFall' : 'chop') : n.kind === 'rock' ? (done ? 'break' : 'punch') : 'harvest');
    if (!done) return 'go';
    if (gains.length > 0) h.popups?.show(gains);
    for (const id of Object.keys(r.loot) as MaterialId[]) {
      const m = getMaterialType(id);
      if (n.kind === 'tree' && m.rank !== 'common') toast([{ name: m.name, rank: m.rank }, `! (${RANK_NAMES[m.rank]})`]);
    }
    h.bagChanged?.();
    return 'stop';
  }
  // Every thing is a 'tree' to the hold (its index in WOODS_NODES): the same press, slide and repeat as the park's trees.
  const hold = new HoldControl({ now: () => performance.now(), walking: () => me.c.walking, hit: async (t) => (t.kind === 'tree' ? use(t.index) : 'stop') });

  const restingLine = (n: WoodsNode): string => (n.kind === 'tree' ? 'This tree grows back later.' : n.kind === 'rock' ? 'Only rubble now. New ore shows later.' : 'Picked. It grows back in a few hours.');

  async function fish(target: Point): Promise<void> {
    const pond = h.pond();
    if (!pond) return;
    if (await lacksTool(api, 'rod')) return offerTool(takeHooks, 'rod');
    const cast = woodsCast(me.pos, target, WOODS_CAST_REACH_PX);
    if (!cast) return toast('Too far out. Tap the water nearer the bank.');
    if (pond.fishing) pond.stop();
    const my = ++castGen;
    const go = async (): Promise<void> => {
      if (my !== castGen || !nodes) return;
      const bait = pond.bait();
      const s = (await api.woodsFish(cast.bobber, me.pos, bait)) ?? (bait ? await api.woodsFish(cast.bobber, me.pos) : null);
      const world = woodsView3d();
      if (my !== castGen || !nodes || !world || !s) return;
      if (bait) h.bagChanged?.();
      pond.castAt({ scene: world.group.parent ?? world.group, at: { x: cast.bobber.x / 32, y: RIVER_Y, z: cast.bobber.y / 32 }, baited: s.bait !== undefined, again: () => void fish(target) });
    };
    if (Math.hypot(me.pos.x - cast.spot.x, me.pos.y - cast.spot.y) < 20 && !me.c.walking) return go();
    const path = await api.walk(cast.spot);
    if (my !== castGen || !nodes) return;
    if (!path) return toast('There is no way to that bank.');
    me.follow(path, () => void go(), false);
  }

  const place: Place3d = {
    claims: (ray) => (nodes?.pick(ray, me.pos) ?? null) !== null,
    hands: {
      press(ray) {
        const pond = h.pond();
        if (pond?.fishing && pond.press()) return true;
        if (!nodes) return false;
        const i = nodes.pick(ray, me.pos);
        if (i === null || !nodes.ready(i)) return false;
        castGen++;
        hold.start({ kind: 'tree', index: i });
        return true;
      },
      move(ray) {
        if (!hold.repeating || !nodes) return;
        const i = nodes.pick(ray, me.pos);
        if (i !== null && nodes.ready(i)) hold.retarget({ kind: 'tree', index: i });
      },
      release() {
        const pond = h.pond();
        if (pond?.fishing) pond.release();
        hold.stop();
      },
      holdBlocked: (ground) => !!ground && woodsWaterAt(ground),
      walkedAway() {
        castGen++;
        const pond = h.pond();
        if (pond?.fishing) pond.stop();
      },
    },
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!nodes) return false;
      const i = nodes.pick(ray, me.pos);
      if (i !== null) {
        toast(restingLine(WOODS_NODES[i]!));
        return true;
      }
      if (ground && woodsWaterAt(ground)) {
        void fish(ground);
        return true;
      }
      if (ground) {
        const g = woodsGateAt(ground, 24);
        if (g) {
          const r = woodsExitRect(g);
          void walkTo({ x: Math.max(r.x + 16, Math.min(r.x + r.w - 16, ground.x)), y: Math.max(r.y + 16, Math.min(r.y + r.h - 16, ground.y)) });
          return true;
        }
      }
      return false; // the router walks (or shows its ring), as in every room
    },
    update(dt, t) {
      if (!nodes) return;
      hold.tick();
      nodes.update(dt * 1000);
      const p = me.c.root.position;
      snow?.update(dt, t, { x: p.x, y: 0, z: p.z });
      h.sunFollow?.({ x: p.x, z: p.z });
      woodsView3d()?.uniforms.uMe.value.set(p.x, p.y + 0.62, p.z);
      const pond = h.pond();
      pond?.update(dt, t);
      if (toolUntil && performance.now() > toolUntil) {
        toolUntil = 0;
        me.c.hold(null);
      }
      const g = woodsGateAt(me.pos);
      watch.frame(g ? gateDoor(g) : null, me.c.walking, dt, h.playing() && !(pond?.fishing ?? false));
    },
    leave() {
      visit++;
      castGen++;
      h.pond()?.stop();
      hold.stop();
      watch.reset();
      nodes?.dispose();
      nodes = null;
      snow?.dispose();
      snow = null;
      if (toolUntil) me.c.hold(null);
      toolUntil = 0;
      h.sunFollow?.(null);
      h.hudForPublic(false);
    },
  };

  async function enter(from: WoodsGate = 'town'): Promise<boolean> {
    if (nodes) return true;
    const scene = woodsScene();
    const at = woodsArrival(from);
    guard.enter(scene, () => me.pos, { lookup: woodsLookup, viewItems: [], anchor: woodsArrival() });
    if (!(await h.show(scene.room, [], at))) {
      guard.exit();
      return false;
    }
    const world = woodsView3d();
    if (!world) return false;
    nodes = createWoodsNodes(world);
    if (world.dress.snow) {
      snow = createSnowfall3d((world.group.parent ?? world.group) as THREE.Scene);
      snow.setOn(readEffects() === 'full' && !prefersReducedMotion());
    }
    world.uniforms.uMe.value.set(at.x / 32, 0.62, at.y / 32);
    nodes.set(await api.woodsVisit(true));
    me.c.face(from === 'land' ? YAW.left : YAW.up);
    h.hudForPublic(true);
    return true;
  }

  return {
    place,
    get inWoods(): boolean {
      return nodes !== null;
    },
    enter,
    /** Out of the wood (another place opens): the props go, the api is the real one again. */
    exit(): void {
      if (!nodes && !guard.on) return;
      place.leave?.();
      guard.exit();
      void api.woodsVisit(false);
    },
    /** e2e: walk to a thing and use it once; fish at a point (px). */
    use,
    fish,
  };
}
export type Woods3d = ReturnType<typeof setupWoods3d>;
