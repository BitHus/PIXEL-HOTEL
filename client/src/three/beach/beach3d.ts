// SOUTH BEACH in 3D play (owner 24 Dec: a big beach, an adventure): a public data room like the woodland, reached by the castle square's south
// arch and left by its own gate (door intent). The same player, camera, controls, bag and hotbar as everywhere. Tap or hold what lies there to
// dig, scoop or break it; walk over what the tide washed up; swap at Nella's stall; read the bottle on the pier, climb the lighthouse and light
// its lamp; then the sea cave opens at low water. Tap the sea to fish. Rules: shared southBeach.ts and beach.ts, all through the GameAPI
// (craft 'beach:...' behind this scene's gate, beachFish). No rules here.
import { firstHint } from '../core/hintOnce.ts';
import { BEACH_LOOK_AHEAD } from '../outdoors/arrivalView.ts';
import { beachRefusal } from './beachFeedback.ts';
import type * as THREE from 'three';
import {
  AXE_COOLDOWN_MS, BEACH_TIDE_MS, bodyFits, beachBarDist, beachCast, beachDay, beachEvent, beachEventReady, beachHint, beachIsland, beachLampLit, beachSea, beachSecretFound, beachSpotReady, beachSpotTool, beachStands,
  beachTide, beachTideSpots, beachWaterAt, beyondTide, castToward, getFurnitureType, inBeachCave, onSouthBeachExit, SOUTH_BEACH, SOUTH_BEACH_CAST_PX, SOUTH_BEACH_HITS, SOUTH_BEACH_REACH, SOUTH_BEACH_STRONGBOX_HITS,
  SOUTH_BEACH_TOWER_H, beachCell, southBeachArrival, southBeachExit, southBeachGrid, southBeachScene, stickGoal, STICK_LOOK_PX, stormBottleProgress, walkPathSafe, woodsLookup,
  type BeachSecretId, type FurnitureItem, type GameAPI, type NavGrid, type Player, type Point, type Room, type SeenMap,
} from '@pixel-hotel/shared';
import { registerBeachGate } from '../../api/beachGate.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { HoldControl } from '../../input/holdControl.ts';
import { tapOnPlane } from '../game/tapPlane.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { Character } from '../character.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { personCue, thingCue } from '../core/cueShapes.ts';
import { sellerIcon } from '../core/shopPicture.ts';
import { YAW } from '../core/facing.ts';
import { readEffects } from '../core/particles3d.ts';
import { createDoorWatch, OUT_UP, type DoorHere } from '../game/doorIntent.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import type { Place3d } from '../game/places3d.ts';
import { spawnRoomRewards } from '../game/roomDrops3d.ts';
import { lacksTool, offerTool } from '../game/toolTake3d.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { roleLook } from '../people/roles3d.ts';
import { waitImpact } from '../people/strike.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import { matsMesh, roadMat } from '../room/doorMats3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { keeperReply, lighthouseLine, type StormStep } from '../square/beachKeeper.ts';
import { openBeachTrade } from '../square/beachTrade.ts';
import { waveAt } from '../square/shoreWave.ts';
import { createSnowLookout, lookoutPile, lookoutStand } from '../square/snowLookout3d.ts';
import { registerShapeWorld } from '../world.ts';
import { beachShore, feetY, seaY } from './beachLand.ts';
import { beachView3d, buildSouthBeachWorld } from './beachScene3d.ts';
import { createBeachThings, type BeachThings3d } from './beachThings3d.ts';

export interface Beach3dHooks {
  api: GameAPI;
  /** Where Nella's counter opens. */
  ui: HTMLElement;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** Shows a data room: fade, the view, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  /** `swapped` runs in the dark, once the old place has ended: only then this place's rules go on (a refused switch changes nothing). */
  show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void): Promise<boolean>;
  /** Out by the gate: the castle square. */
  leave(): void;
  goTavern(): void;
  hudForPublic(on: boolean): void;
  sunFollow?(at: { x: number; z: number } | null): void;
  pond(): Lake3d['pond'] | null;
  popups?: GainPopups;
  bagChanged(): void;
  /** Nothing open on top. */
  playing(): boolean;
}

const U = 32;
const TRADE_REACH = 1.2;
/** How near (cells) a find of the tide is taken by walking over it. */
const WALK_OVER = 0.8;
/** The first look at the lighthouse: out, a moment there, back (seconds). Any step or press ends it. */
const GLANCE = { out: 2.2, stay: 1.1, back: 1.7 } as const;
const STORY: Record<ReturnType<typeof stormBottleProgress>, string | null> = {
  shore: 'Something glints at the far end of the pier.',
  lighthouse: 'The letter asks for light. Climb the lighthouse in the east.',
  nella: 'The lamp burns! Bring Nella a shell and driftwood.',
  done: null,
};
const minutes = (ms: number): string => {
  const n = Math.max(1, Math.ceil(ms / 60_000));
  return `${n} minute${n === 1 ? '' : 's'}`;
};
const yawTo = (a: Point, x: number, y: number): number => Math.atan2(x * U - a.x, y * U - a.y);

type BeachHits = { key: string; day: number; n: number };

/** The event uses one picking key even when the tide brings a different object overnight. */
export function nextBeachHit(previous: BeachHits | null, key: string, now: number): BeachHits {
  const day = beachDay(now);
  const same = previous?.key === key && (key !== 'event' || previous.day === day);
  return { key, day, n: same ? previous.n + 1 : 1 };
}

export function setupBeach3d(h: Beach3dHooks) {
  const { api, toast, view, me } = h;
  const B = SOUTH_BEACH;
  registerShapeWorld('south_beach', (room) => buildSouthBeachWorld(room));
  const guard = createPublicGuard(api);
  const watch = createDoorWatch();
  const DOOR: DoorHere = { key: 'beach-town', out: OUT_UP, label: 'To the castle square', go: () => h.leave() };
  const takeHooks = { api, toast, afterTake: () => h.bagChanged() };
  // Trial words (local hosts only): ?tide=low / ?tide=high hold the water there.
  const tideWord = new URLSearchParams(pageSearch()).get('tide');

  let things: BeachThings3d | null = null;
  /** The light on the ground at the ways out (room/doorMats3d.ts; the material is shared). */
  let mats: ReturnType<typeof matsMesh> = null;
  const dropMats = (): void => {
    mats?.removeFromParent();
    mats?.geometry.dispose();
    mats = null;
  };
  let nella: Character | null = null;
  let hobb: Character | null = null;
  let snow: ReturnType<typeof createSnowfall3d> | null = null;
  let lookout: ReturnType<typeof createSnowLookout> = null;
  let release: (() => void) | null = null;
  let trading: (() => void) | null = null;
  let grid: NavGrid | null = null;
  let caveOpen = false;
  let level = 1;
  let visit = 0;
  let castGen = 0;
  let seen: SeenMap = {};
  let tide: ReturnType<typeof beachTide> | null = null;
  let day = -1;
  let wave: number | null = null;
  let hits: BeachHits | null = null;
  let grabbing: number | null = null;
  const tried = new Set<number>();
  let toolUntil = 0;
  let hobbSaid = 0;
  /** The step of the storm bottle he last spoke on, and how often since. */
  let hobbOn: { step: StormStep | null; n: number } = { step: null, n: 0 };
  let hobbWaved = false;
  let glance = -1;
  let glanced = false;
  let oldGround: OwnAvatar3d['ground'] = null;

  const at = (): { x: number; y: number } => ({ x: me.pos.x / U, y: me.pos.y / U });
  const far = (p: { x: number; y: number }): number => Math.hypot(at().x - p.x, at().y - p.y);
  const high = (): boolean => feetY(at().x, at().y) > SOUTH_BEACH_TOWER_H - 0.3;
  const sea = (now = Date.now()): ReturnType<typeof beachSea> => {
    const s = beachSea(now, BEACH_TIDE_MS);
    return tideWord === 'low' ? { ...s, level: 0, low: true } : tideWord === 'high' ? { ...s, level: 1, low: false } : s;
  };

  /** What this scene lets through to the rules: only what you stand beside. */
  const allowed = (action: string): boolean => {
    if (!things) return false;
    if (action.startsWith('beach:swap:')) return trading !== null && far(B.counter) <= TRADE_REACH;
    if (action === 'beach:storm:lighthouse') return high() && far(B.tower) < 2.8;
    if (action === 'beach:storm:shore') return far(B.bottle) <= SOUTH_BEACH_REACH;
    if (action.startsWith('beach:take:')) return grabbing !== null && action === `beach:take:${tide?.id}:${grabbing}`;
    if (action === 'beach:cave') return caveOpen && far(B.chest) <= SOUTH_BEACH_REACH;
    const [, kind, id = ''] = action.split(':');
    const spot = kind === 'dig' ? B.spots.find((s) => s.id === id) : kind === 'secret' ? B.secrets[id as BeachSecretId] : kind === 'event' ? beachEvent(Date.now()) : undefined;
    return spot !== undefined && far(spot) <= SOUTH_BEACH_REACH;
  };

  /** The walk grid with the way to the cave open or under water; every walk of the visit plans on it. */
  function openWay(open: boolean): void {
    caveOpen = open;
    const scene = southBeachScene(open);
    guard.enter(scene, () => me.pos, { lookup: woodsLookup, viewItems: [], anchor: southBeachArrival() });
    const g = southBeachGrid(scene);
    grid = g;
    // The stick asks for a point a few steps ahead: along a rock, a wall or the water you slide instead of walking round it.
    guard.replace('walk', async (to: Point): Promise<Point[] | null> => {
      if (trading || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return null;
      const from = me.pos;
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      const stick = d >= 1 && d <= STICK_LOOK_PX + 6;
      const dir = { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
      // The way is simply clear (nearly always): no search over the whole walk grid for a step of the stick.
      if (stick && bodyFits(g, from, from)) {
        const clear = stickGoal(g, from, dir, d);
        if (Math.hypot(clear.x - to.x, clear.y - to.y) < 0.5) return [{ x: from.x, y: from.y }, clear];
      }
      const path = walkPathSafe(g, from, to, southBeachArrival());
      if (!stick) return path;
      let len = 0;
      path?.forEach((p, i) => (len += i ? Math.hypot(p.x - path[i - 1]!.x, p.y - path[i - 1]!.y) : 0));
      const end = path?.[path.length - 1];
      if (end && len < d * 1.7 && Math.hypot(end.x - to.x, end.y - to.y) < 4) return path;
      const slide = stickGoal(g, from, dir, STICK_LOOK_PX);
      return walkPathSafe(g, from, slide, southBeachArrival());
    });
  }

  const walkTo = async (p: Point, done?: () => void): Promise<boolean> => {
    const path = await api.walk(p);
    if (!path) return false;
    me.follow(path, done ?? null, false);
    return true;
  };
  const walkBeside = async (p: { x: number; y: number }, done?: () => void): Promise<boolean> => {
    for (const s of beachStands(p, me.pos, caveOpen).slice(0, 6)) if (await walkTo(s, done)) return true;
    return false;
  };
  /** Goes beside a thing and then does it (at once when you are there). */
  const beside = async (p: { x: number; y: number }, near: number, run: () => void): Promise<void> => {
    if (far(p) <= near) return run();
    const my = visit;
    if (!(await walkBeside(p, () => my === visit && run()))) toast('There is no way there now.');
  };

  async function refresh(player?: Player): Promise<void> {
    const my = visit;
    const p = player ?? await api.getPlayer().catch(() => null);
    if (!p || my !== visit || !things) return;
    seen = p.seen;
    lookout?.wardrobe(p, me.c.look.hat);
    const now = Date.now();
    const world = beachView3d();
    const next = beachTide(seen, now);
    if (next.id !== tide?.id) tried.clear();
    tide = next;
    const spots = beachTideSpots(next.id);
    things.setFinds(next.slots.map((slot) => ({ slot, item: next.items[slot]!, x: spots[slot]![0], z: spots[slot]![1] })), (next.id * BEACH_TIDE_MS) / 1000);
    for (const s of B.spots) things.set(`dig:${s.id}`, beachSpotReady(seen, s.id, now) ? 'new' : 'used');
    for (const id of Object.keys(B.secrets) as BeachSecretId[]) things.set(`secret:${id}`, beachSecretFound(seen, id) ? 'used' : 'new');
    things.set('event', beachEventReady(seen, now) ? 'new' : 'used');
    things.set('cave', beachSpotReady(seen, 'cave', now) ? 'new' : 'used');
    things.set('bottle', stormBottleProgress(seen) === 'shore' ? 'new' : 'gone');
    world?.setLamp(beachLampLit(seen));
  }

  async function explainRefusal(action: string): Promise<void> {
    const my = visit;
    const near = allowed(action);
    const player = await api.getPlayer().catch(() => null);
    if (my !== visit) return;
    if (!player) return toast('Could not check this find. Try again.');
    void refresh(player);
    if (action === 'beach:cave' && !caveOpen) return caveHint();
    toast(beachRefusal(action, player, Date.now(), near, toolOf(action.slice('beach:'.length))));
  }

  /** Asks the rules; on a yes the find goes into the bag and the shore shows it. */
  async function claim(action: string, line?: string, spot?: Point): Promise<boolean> {
    const my = visit;
    const gains = await api.craft(action).catch(() => null);
    if (my !== visit) return false;
    if (!gains) {
      await explainRefusal(action);
      return false;
    }
    if (gains.length > 0) {
      if (spot) spawnRoomRewards(gains, { x: spot.x * U, y: spot.y * U });
      h.popups?.show(gains);
    }
    h.bagChanged();
    await refresh();
    if (line) toast(line);
    return true;
  }

  const HITS = (key: string): number => {
    if (key === 'secret:strongbox') return SOUTH_BEACH_STRONGBOX_HITS;
    if (key === 'secret:rowboat') return 2;
    const s = B.spots.find((x) => key === `dig:${x.id}`);
    return s ? SOUTH_BEACH_HITS[s.kind] : 1;
  };
  const toolOf = (key: string): 'axe' | 'pickaxe' | null => {
    if (key === 'secret:strongbox') return 'pickaxe';
    const s = B.spots.find((x) => key === `dig:${x.id}`);
    return s && beachSpotTool(s.kind) ? 'axe' : null;
  };
  const DONE: Partial<Record<string, string>> = {
    'secret:rowboat': `Someone hid a treasure under the boat: ${getFurnitureType(B.secrets.rowboat.furniture).name}!`,
    'secret:strongbox': `The captain's strongbox springs open: ${getFurnitureType(B.secrets.strongbox.furniture).name}!`,
    'secret:bell': `The bell rings again over the dunes. ${getFurnitureType(B.secrets.bell.furniture).name} is yours.`,
  };

  function caveHint(): void {
    const s = sea();
    if (!s.low) toast(`The cave opens at low water in ${minutes(s.turnsAt - Date.now())}. The lighthouse must be lit.`);
    else if (!beachLampLit(seen)) toast('Light the lighthouse first. Start with the bottle at the end of the pier.');
    else toast('Wait for the water to recede, then cross to the cave.');
  }

  /** One swing, scoop or push at a thing. 'go' = hold on, 'stop' = done or refused, 'walk' = walking to it first. */
  async function use(key: string, arrived = false): Promise<'go' | 'stop' | 'walk'> {
    const p = things?.where(key);
    const my = visit;
    if (!p || !things?.ready(key)) return 'stop';
    if (key === 'cave' && !caveOpen) {
      caveHint();
      return 'stop';
    }
    const spot = { x: p.x, y: (p as unknown as { z: number }).z };
    if (far(spot) > SOUTH_BEACH_REACH - 0.15) {
      if (arrived) {
        toast('Move closer and tap again.');
        return 'stop';
      }
      // A short tap from afar: you walk up and give it one go; a press still held goes on by itself (HoldControl).
      if (await walkBeside(spot, () => my === visit && !hold.repeating && void use(key, true))) return 'walk';
      toast('There is no way there now.');
      return 'stop';
    }
    const tool = toolOf(key);
    if (tool && (await lacksTool(api, tool))) {
      offerTool(takeHooks, tool);
      return 'stop';
    }
    if (key === 'secret:bell') {
      const bars = (await api.getInventory()).materials.copper_bar ?? 0;
      if (my !== visit) return 'stop';
      if (bars < 1) {
        me.c.face(yawTo(me.pos, spot.x, spot.y));
        things.hit(key);
        toast('The old dune bell is split. A copper bar from a forge would mend it.');
        return 'stop';
      }
    }
    me.c.face(yawTo(me.pos, spot.x, spot.y));
    if (tool) {
      me.c.hold(tool);
      toolUntil = performance.now() + 1500;
      await waitImpact(me.c.strike(AXE_COOLDOWN_MS, { tool, reduced: prefersReducedMotion() }));
      if (my !== visit || !things) return 'stop';
    } else me.c.gesture('punch', 300);
    const now = Date.now();
    const e = beachEvent(now);
    const needed = key === 'event' ? e.taps : HITS(key);
    hits = nextBeachHit(hits, key, now);
    things.hit(key);
    const last = hits.n >= needed;
    audio3d.sfx(key.includes(':p') && key.startsWith('dig') ? 'scoop' : last ? (tool ? 'break' : 'collect') : tool ? 'chop' : 'punch');
    if (!last) {
      toast(`${hits.n} of ${needed}.${firstHint('beach.hold') ? ' Tap again or hold here.' : ''}`);
      return 'go';
    }
    hits = null;
    const ok = await claim(key === 'event' ? `beach:event:${e.id}` : key === 'cave' ? 'beach:cave' : `beach:${key}`, key === 'event' ? e.done : DONE[key], spot);
    if (ok && (key.startsWith('secret') || key === 'cave')) {
      me.c.gesture('cheer', 460);
      audio3d.sfx('findRare');
    }
    if (ok && key === 'event') me.c.gesture('wave', 700);
    return 'stop';
  }
  const KEYS = [...B.spots.map((s) => `dig:${s.id}`), ...Object.keys(B.secrets).map((s) => `secret:${s}`), 'event', 'cave'];
  // Every thing is a 'tree' to the hold (its index in KEYS): the same press, slide and repeat as trees elsewhere.
  const hold = new HoldControl({ now: () => performance.now(), walking: () => me.c.walking, hit: async (t) => (t.kind === 'tree' ? use(KEYS[t.index]!) : 'stop') });

  const story = (): void => {
    const line = STORY[stormBottleProgress(seen)];
    toast(line ?? (sea().low && beachSpotReady(seen, 'cave', Date.now()) ? 'Low water. The way to the sea cave lies dry.' : beachHint(Date.now(), seen)));
  };
  async function readBottle(): Promise<void> {
    if (await claim('beach:storm:shore')) {
      me.c.gesture('cheer', 460);
      audio3d.sfx('findRare');
      story();
    }
  }
  async function lightLamp(): Promise<void> {
    if (!(await claim('beach:storm:lighthouse'))) return;
    me.c.gesture('cheer', 700);
    audio3d.sfx('findUltra');
    toast('The lamp burns again! Its light falls right on the rocks behind the wreck.');
  }
  async function approachNella(): Promise<void> {
    if (far(B.counter) <= TRADE_REACH) return trade();
    const my = visit;
    // The counter is walkable. Generic beach stands can be outside trading reach.
    if (!(await walkTo({ x: B.counter.x * U, y: B.counter.y * U }, () => my === visit && trade()))) toast('There is no way there now.');
  }
  function trade(): void {
    if (trading || !things || far(B.counter) > TRADE_REACH) return;
    me.c.face(YAW.up);
    nella?.gesture('wave', 800);
    trading = openBeachTrade(h.ui, api, () => {
      h.bagChanged();
      void refresh();
    }, () => (trading = null), h.goTavern);
  }
  function talk(): void {
    if (!hobb) return;
    me.c.face(yawTo(me.pos, B.keeper.x, B.keeper.y));
    hobb.face(Math.atan2(at().x - B.keeper.x, at().y - B.keeper.y));
    hobb.gesture('talk', 1400);
    const s = stormBottleProgress(seen);
    if (hobbOn.step !== s) hobbOn = { step: s, n: 0 };
    const own = s === 'done' || hobbOn.n % 3 !== 0;
    toast(keeperReply(s, hobbOn.n++, hobbSaid, beachDay(Date.now())));
    if (own) hobbSaid++;
  }
  function readPost(): void {
    const s = sea();
    const left = minutes(s.turnsAt - Date.now());
    toast(s.low ? `Low water for ${left} more. ${beachLampLit(seen) ? 'The way to the sea cave lies dry.' : ''}`.trim() : `High water. The sea draws back in ${left}.`);
  }
  function buildSnow(): void {
    if (!lookout) return;
    me.c.face(yawTo(me.pos, lookoutPile[0], lookoutPile[1]));
    if (lookout.advance() === 'wave') me.c.gesture('cheer', 460);
    else me.c.gesture('punch', 340);
    toast(`Snowman ${lookout.stage} of 3.${lookout.stage === 3 ? ' Built for this visit!' : ''}`);
  }

  async function fish(tapped: Point): Promise<void> {
    const pond = h.pond();
    if (!pond) return;
    const since = castGen;
    const later = (): void => void (since === castGen && things && !pond.fishing && fish(tapped));
    if (!pond.ready()) return;
    if (await lacksTool(api, 'rod')) return offerTool({ ...takeHooks, goOn: later }, 'rod');
    const aim = castToward(me.pos, tapped, (p) => beachCast(me.pos, p, caveOpen));
    if (!aim) return toast('There is no way to that water.');
    const { at: target, cast: spot } = aim;
    if (pond.fishing) pond.stop();
    const my = ++castGen;
    const go = async (): Promise<void> => {
      if (my !== castGen || !things) return;
      const bait = pond.bait();
      const s = (await api.beachFish(target, me.pos, bait)) ?? (bait ? await api.beachFish(target, me.pos) : null);
      const world = beachView3d();
      if (my !== castGen || !things || !world || !s) return;
      if (bait) h.bagChanged();
      pond.castAt({ beach: true, scene: world.group.parent ?? world.group, at: { x: target.x / U, y: seaY(level), z: target.y / U }, surfaceY: () => seaY(level), baited: s.bait !== undefined, again: () => void fish(target) });
      if (bait && s.bait === undefined) toast('Selected bait unavailable. Fishing without bait.');
    };
    if (Math.hypot(me.pos.x - target.x, me.pos.y - target.y) <= SOUTH_BEACH_CAST_PX && beachCast(me.pos, target, caveOpen, SOUTH_BEACH_CAST_PX) && Math.hypot(me.pos.x - spot.x, me.pos.y - spot.y) < 20 && !me.c.walking) return go();
    const path = await api.walk(spot);
    if (my !== castGen || !things) return;
    if (!path) return toast('There is no way to that water.');
    me.follow(path, () => void go(), false);
  }

  /** People, the lamp and the tide post: what a tap may also mean (a box round each, cells). */
  const BOXES: readonly { key: string; x: number; z: number; y: number; half: number; tall: number; run(): void }[] = [
    { key: 'nella', x: B.nella.x, z: B.nella.y - 0.9, y: 0, half: 1.9, tall: 2.2, run: () => void approachNella() },
    { key: 'hobb', x: B.keeper.x, z: B.keeper.y, y: 0, half: 0.55, tall: 1.8, run: () => void beside(B.keeper, 1.7, talk) },
    { key: 'post', x: 14.5, z: 14.5, y: 0, half: 0.55, tall: 2.4, run: () => void beside({ x: 14.5, y: 14.5 }, 2.2, readPost) },
    { key: 'lamp', x: B.tower.x, z: B.tower.y, y: SOUTH_BEACH_TOWER_H, half: 0.95, tall: 3, run: () => void useLamp() },
    { key: 'snow', x: lookoutPile[0], z: lookoutPile[1], y: 0, half: 0.75, tall: 1.6, run: () => (lookout ? void beside({ x: lookoutStand[0], y: lookoutStand[1] }, 0.9, buildSnow) : undefined) },
  ];
  async function useLamp(): Promise<void> {
    const s = stormBottleProgress(seen);
    if (s === 'shore') return toast('Find the message in a bottle at the far end of the pier first.');
    if (s === 'nella' || s === 'done') return toast(lighthouseLine((beachView3d()?.dark() ?? 0) > 0.5));
    if (high() && far(B.tower) < 2.6) return void lightLamp();
    // Up the stairs to the lamp: the nearest side of it on the terrace.
    const my = visit;
    if (!(await walkTo({ x: (B.tower.x + 1.4) * U, y: (B.tower.y - 0.4) * U }, () => my === visit && void lightLamp()))) toast('There is no way up from here.');
  }
  const pickBox = (ray: THREE.Raycaster): (typeof BOXES)[number] | null => {
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    let best: (typeof BOXES)[number] | null = null;
    let near = Infinity;
    for (const b of BOXES) {
      if (b.key === 'snow' && !lookout) continue;
      let t0 = 0;
      let t1 = Infinity;
      for (const [a, v, lo, hi] of [[o.x, d.x, b.x - b.half, b.x + b.half], [o.y, d.y, b.y, b.y + b.tall], [o.z, d.z, b.z - b.half, b.z + b.half]] as const) {
        const [p, q] = [(lo - a) / (v || 1e-9), (hi - a) / (v || 1e-9)];
        t0 = Math.max(t0, Math.min(p, q));
        t1 = Math.min(t1, Math.max(p, q));
      }
      if (t0 <= t1 && t0 < near) [best, near] = [b, t0];
    }
    // The snowman grows beside the pile, outside its fixed box.
    if (!best && lookout?.hit(ray)) return BOXES.find((b) => b.key === 'snow') ?? null;
    return best;
  };

  const endGlance = (): void => void (glance = -1);
  const place: Place3d = {
    lift: true,
    shade: true,
    focus() {
      if (glance < 0) return null;
      const a = { x: at().x, z: at().y + BEACH_LOOK_AHEAD }; // from and back to the arrival's own picture: the sea above you
      const total = GLANCE.out + GLANCE.stay + GLANCE.back;
      if (glance > total) {
        endGlance();
        return a;
      }
      const e = (v: number): number => v * v * v * (v * (v * 6 - 15) + 10);
      const k = glance < GLANCE.out ? e(glance / GLANCE.out) : glance < GLANCE.out + GLANCE.stay ? 1 : 1 - e((glance - GLANCE.out - GLANCE.stay) / GLANCE.back);
      return { x: a.x + (B.tower.x - a.x) * k, z: a.z + (B.tower.y - a.z) * k };
    },
    cues() {
      const shown = things;
      if (!shown) return [];
      const out = KEYS.filter((k) => (k !== 'cave' || caveOpen) && shown.ready(k)).flatMap((k) => {
        const p = shown.where(k);
        const act = toolOf(k) ?? (k === 'secret:bell' ? 'ring' : k === 'event' ? 'look' : k.startsWith('dig') ? 'dig' : 'open');
        return p ? [thingCue(k, p.x, p.z, k === 'secret:rowboat' ? 0.9 : 0.5, 0.95, act, { y: p.y, quiet: k !== 'event' && k !== 'cave' })] : []; // digs and secrets keep their glint: finding them is the fun
      });
      if (stormBottleProgress(seen) === 'shore') out.push(thingCue('bottle', B.bottle.x, B.bottle.y, 0.4, 0.7, 'open', { y: feetY(B.bottle.x, B.bottle.y) }));
      const counter = { x: B.counter.x * U, y: B.counter.y * U };
      if (nella) out.push(personCue('nella', counter, 'shop', { ...sellerIcon('nella'), over: { x: B.nella.x, z: B.nella.y }, body: { x: B.nella.x, z: B.nella.y - 0.9, hw: 1.9, hd: 1.9, h: 2.2 }, y: feetY(B.counter.x, B.counter.y) }));
      if (hobb) out.push(personCue('hobb', { x: B.keeper.x * U, y: B.keeper.y * U }, 'talk', { y: feetY(B.keeper.x, B.keeper.y), quiet: true }));
      out.push(thingCue('post', 14.5, 14.5, 0.4, 1.8, 'look', { y: feetY(14.5, 14.5), quiet: true }));
      if (high()) out.push(thingCue('lamp', B.tower.x, B.tower.y, 0.95, 1.8, stormBottleProgress(seen) === 'lighthouse' ? 'light' : 'look', { y: SOUTH_BEACH_TOWER_H, quiet: stormBottleProgress(seen) !== 'lighthouse' }));
      if (lookout) out.push(thingCue('snow', lookoutPile[0], lookoutPile[1], 0.7, 1.3, 'build', { y: feetY(lookoutPile[0], lookoutPile[1]), quiet: true }));
      return out;
    },
    claims: (ray) => (things?.pick(ray) ?? null) !== null || pickBox(ray) !== null,
    hands: {
      press(ray) {
        endGlance();
        const pond = h.pond();
        if (pond?.fishing && pond.press()) return true;
        const key = things?.pick(ray);
        const i = key ? KEYS.indexOf(key) : -1;
        if (i < 0 || !things?.ready(key!)) return false;
        castGen++;
        hold.start({ kind: 'tree', index: i });
        return true;
      },
      move(ray) {
        const key = hold.repeating ? things?.pick(ray) : null;
        const i = key ? KEYS.indexOf(key) : -1;
        if (i >= 0 && things?.ready(key!)) hold.retarget({ kind: 'tree', index: i });
      },
      release() {
        const pond = h.pond();
        if (pond?.fishing) pond.release();
        hold.stop();
      },
      holdBlocked: (ground) => !!ground && beachWaterAt(ground),
      walkedAway() {
        endGlance();
        castGen++;
        const pond = h.pond();
        if (pond?.fishing) pond.stop();
      },
    },
    tap(ray, ground) {
      if (!things) return false;
      endGlance();
      const key = things.pick(ray);
      if (key?.startsWith('take:')) {
        const slot = Number(key.slice(5));
        tried.delete(slot);
        const f = things.resting(Date.now() / 1000).find((x) => x.slot === slot);
        if (f) void walkTo({ x: f.x * U, y: f.z * U });
        return true;
      }
      if (key === 'bottle') {
        void beside(B.bottle, SOUTH_BEACH_REACH - 0.2, () => void readBottle());
        return true;
      }
      if (key) {
        // Used already (a new one is the hold's).
        if (key === 'secret:bell') {
          things.hit(key);
          audio3d.joy('clock', 1);
        } else if (key.startsWith('dig:')) toast(key.startsWith('dig:p') ? 'Only the starfish is home. The sea brings something new each day.' : 'Nothing more here today.');
        else if (key === 'cave') toast('Empty now. The sea fills it again by tomorrow.');
        else if (key === 'event') toast('Done for today. Come back tomorrow.');
        else if (key.startsWith('secret:')) toast('Already opened. You found this treasure.');
        return true;
      }
      const box = pickBox(ray);
      if (box) {
        box.run();
        return true;
      }
      if (ground && !caveOpen && (beachIsland(ground.x / U, ground.y / U) < 1.05 || beachBarDist(ground.x / U, ground.y / U) < 1.2)) {
        caveHint();
        return true;
      }
      const wet = tapOnPlane(ray, seaY(level));
      if (wet && beachWaterAt(wet)) {
        void fish(wet);
        return true;
      }
      if (ground && onSouthBeachExit(ground, 24)) {
        const r = southBeachExit();
        void walkTo({ x: Math.max(r.x + 16, Math.min(r.x + r.w - 16, ground.x)), y: r.y + r.h - 24 });
        return true;
      }
      return false; // the router walks (or shows its ring), as in every room
    },
    update(dt, t) {
      if (!things) return;
      const now = Date.now();
      const world = beachView3d();
      if (glance >= 0) glance += dt;
      hold.tick();
      things.update(dt, t, now / 1000);
      const p = me.c.root.position;
      world?.me.set(p.x, p.y + 0.62, p.z);
      snow?.update(dt, t, { x: p.x, y: 0, z: p.z });
      h.sunFollow?.({ x: p.x, z: p.z });

      // The tide: it never cuts you off. While you are past the bar the water waits below it.
      const s = sea(now);
      const beyond = beyondTide(me.pos);
      const want = beyond ? 0 : s.level;
      level += Math.max(-dt * 0.4, Math.min(dt * 0.4, want - level));
      world?.setSea(level);
      const open = beyond || (s.low && level < 0.12 && beachLampLit(seen));
      if (open !== caveOpen) openWay(open);
      world?.setInCave(inBeachCave(p.x, p.z) || (beyond && Math.hypot(p.x - B.cave.x, p.z - B.cave.y) < 3.6));

      if (nella && hobb) {
        // Let the camera frustum clip both residents naturally, even when zoomed out or panning.
        nella.update(dt, t);
        hobb.update(dt, t);
        if (!hobbWaved && far(B.keeper) < 3.4) {
          hobbWaved = true;
          hobb.face(Math.atan2(at().x - B.keeper.x, at().y - B.keeper.y));
          hobb.gesture('wave', 900);
        }
      }
      // Walking over what the tide left takes it, like a block's drop.
      if (tide && grabbing === null && !trading) for (const f of things.resting(now / 1000)) {
        const d = Math.hypot(p.x - f.x, p.z - f.z);
        if (d >= WALK_OVER) tried.delete(f.slot);
        else if (!tried.has(f.slot)) {
          tried.add(f.slot);
          grabbing = f.slot;
          const action = `beach:take:${tide.id}:${f.slot}`;
          const my = visit;
          void api.craft(action).catch(() => null).then((gains) => {
            if (my !== visit) return;
            if (!gains) void explainRefusal(action);
            grabbing = null;
            if (!things) return;
            if (!gains) return;
            things.dropFind(f.slot);
            audio3d.sfx('collect');
            h.popups?.show(gains);
            h.bagChanged();
          });
          break;
        }
      }
      if (tide && now >= tide.nextAt) {
        tide = { ...tide, nextAt: Infinity };
        void refresh();
      }
      if (beachDay(now) !== day) newDay(now);
      const ground = beachCell(Math.floor(p.x), Math.floor(p.z));
      audio3d.underfoot(ground === 'pier' ? 'wood' : ground === 'quay' || ground === 'tower' || ground === 'cave' ? 'stone' : null);
      // The surf you hear is the wave you see.
      const w = waveAt(SHORE, now / 1000, p.x);
      if (w.k !== wave) {
        if (wave !== null && !prefersReducedMotion()) audio3d.surf(Math.max(0, 1 - Math.max(0, SHORE.rest(p.x) - p.z) / 14));
        wave = w.k;
      }
      const pond = h.pond();
      pond?.update(dt, t);
      if (toolUntil && performance.now() > toolUntil) {
        toolUntil = 0;
        me.c.hold(null);
      }
      watch.frame(onSouthBeachExit(me.pos) ? DOOR : null, me.c.walking, dt, h.playing() && !trading && !(pond?.fishing ?? false));
    },
    leave() {
      visit++;
      grabbing = null;
      castGen++;
      endGlance();
      h.pond()?.stop();
      hold.stop();
      watch.reset();
      trading?.();
      trading = null;
      release?.();
      release = null;
      things?.dispose();
      things = null;
      dropMats();
      for (const c of [nella, hobb]) {
        c?.root.removeFromParent();
        c?.dispose();
      }
      nella = hobb = null;
      snow?.dispose();
      snow = null;
      lookout?.dispose();
      lookout = null;
      if (toolUntil) me.c.hold(null);
      toolUntil = 0;
      me.ground = oldGround;
      h.sunFollow?.(null);
      h.hudForPublic(false);
    },
  };
  const SHORE = beachShore(() => level);

  function newDay(now: number): void {
    day = beachDay(now);
    const world = beachView3d();
    if (!world) return;
    things?.dispose();
    things = createBeachThings(world.group, beachEvent(now).id);
    dropMats();
    // On the sand before the gate: under the arch the wall would hide it.
    const out = southBeachExit();
    mats = matsMesh([roadMat({ ...out, y: out.y + 1.7 * U }, 'up', feetY((out.x + out.w / 2) / U, 2.8))]);
    if (mats) (world.group).add(mats);
    void refresh();
  }

  async function enter(): Promise<boolean> {
    if (things) return true;
    const scene = southBeachScene(false);
    const spot = southBeachArrival();
    level = sea().level;
    if (!(await h.show(scene.room, [], spot, () => openWay(false)))) return false;
    const world = beachView3d();
    if (!world) return false;
    oldGround = me.ground;
    me.ground = (p) => feetY(p.x / U, p.y / U);
    await api.beachVisit(true);
    world.setSea(level);
    world.me.set(spot.x / U, 0.62, spot.y / U);
    release = registerBeachGate(api, allowed);
    nella = new Character(roleLook('fisher'), { x: B.nella.x * U, y: B.nella.y * U }, 0);
    hobb = new Character({ ...roleLook('mason'), topColor: roleLook('fisher').topColor }, { x: B.keeper.x * U, y: B.keeper.y * U }, 0);
    nella.face(YAW.down);
    hobb.face(Math.PI * 0.3);
    world.group.add(nella.root, hobb.root);
    if (world.snow) {
      snow = createSnowfall3d((world.group.parent ?? world.group) as THREE.Scene);
      snow.setOn(readEffects() === 'full' && !prefersReducedMotion());
    }
    lookout = createSnowLookout(world.group, world.snow);
    hobbWaved = false;
    newDay(Date.now());
    await refresh();
    me.c.face(YAW.down);
    h.hudForPublic(true);
    if (!glanced && stormBottleProgress(seen) !== 'done' && !prefersReducedMotion()) glance = 0;
    glanced = true;
    story();
    return true;
  }

  return {
    place,
    get inBeach(): boolean {
      return things !== null;
    },
    enter,
    /** Off the beach (another place opens): the props go, the api is the real one again. */
    exit(): void {
      if (!things && !guard.on) return;
      place.leave?.();
      guard.exit();
      void api.beachVisit(false);
    },
    /** e2e: walk to a thing and use it once; fish at a point (px); the walk grid now. */
    use,
    fish,
    grid: (): NavGrid | null => grid,
    where: (key: string) => things?.where(key) ?? null,
  };
}
export type Beach3d = ReturnType<typeof setupBeach3d>;
