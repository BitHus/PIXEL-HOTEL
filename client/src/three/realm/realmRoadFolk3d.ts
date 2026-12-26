// LW9 GUESTS ON THE PATH + ROAD FOLK in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW9): while you are out on the land and the sign
// says OPEN, the guests the tavern's own timer is about to let in walk the road to the door (a picture of TavernView.arrival, never more
// than 3, nothing decided here), and two road folk stand at fixed stops: a carter with his hand cart by the road and an angler on the
// dock, each with a tiny idle loop and a calm line in a bubble over the head on a tap (npcLines.json road_carter / road_angler; never
// chat). WHO, WHERE and WHEN is roadFolkPlan.ts (pure); this file only draws.
// DRAWING, two tiers: the figure nearest the avatar (ROAD_FULL_MAX per quality tier: High 1, Medium 0; within ROAD_FULL_R) is the game's own blocky
// figure (character.ts: ONE cached baked geometry per look, the shared figure materials, contact shadow only); every other figure is a
// LOW-DETAIL box figure of 6-7 boxes in the same proportions and colours, and the cart and the far rod are boxes too. All boxes ride in
// the critters' instanced mesh (realmCritters3d.ts `extra`): no draw call of their own. Culled per column chunk with the realm's view
// test; Low quality draws nobody; reduced motion = walkers stand at whole steps of the road, the folk stand still.
// Behind REALM_LIFE_ENABLED or `?life=1` (client/src/api/lifeFlags.ts). Draw only: no rule, no save, no money.
import * as THREE from 'three';
import { AWAY_ORDERS_MAX, guestLimitOf, guestLook, NPC_LINES, REALM_CHUNK, type RealmGrid, realmRoadWorld, type TavernView } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { Character, type Look } from '../character.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import type { QualityTier } from '../core/quality3d.ts';
import { U } from '../kit.ts';
import { BLOCKY } from '../people/blocky/proportions.ts';
import { guestLook3d, guestWinter } from '../people/guestDress3d.ts';
import { ramp4 } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';
import { createTownBubbles, type TownBubbles } from '../square/townBubbles3d.ts';
import type { BoxBatch } from './boxBatch.ts';
import {
  type BoxFigureLook, boxFigureParts, CART_PARTS, ROAD_APPEAR_MS, ROAD_FOLK_LINES, ROAD_FULL_MAX, ROAD_TALK_R, ROAD_TAP_PX, ROD_PARTS, type RoadFolkKind, type RoadFolkStop, type RoadLand, type RoadRoute, type RoadTavern,
  type RoadWorld, roadFolkIdle, roadFolkLineIndex, roadFolkOf, roadFullPick, roadLandOf, roadRouteOf, roadWalkersOf,
} from './roadFolkPlan.ts';

/** How often the realm reads the tavern (sign + guest timer) for the walkers (ms; between reads the timer runs on by the API clock). */
export const ROAD_TAVERN_POLL_MS = 2000;
/** The land changes when the player builds: the road and the stops are read again this often (ms). */
export const ROAD_REPLAN_MS = 2000;
/** How many radians the legs of a box figure swing, and how many per block walked. */
const SWING = 0.55;
const STRIDE = 4.2;
/** A full figure farther than this from where it should be is put there at once (blocks). */
const SNAP = 1.5;

/** The looks of the two road folk (existing pieces only): the carter in a wool cap and a clay jerkin, the angler = the fisher role with its rod. */
export function roadFolkLook(kind: RoadFolkKind): Look {
  if (kind === 'angler') return roleLook('fisher');
  return { ...roleLook('farmer'), top: 'jerkin', topColor: ramp4('clay'), bottoms: 'trousers', legsColor: ramp4('walnut'), hat: 'wool_cap', hatDye: ['navy', 'cream'] };
}

/** The box figure's colours of a look: the mid tone of each ramp; a dyed hat its main colour, any other the top's deep tone (close enough far away). */
export function boxLookOf(L: Look): BoxFigureLook {
  return { skin: L.skin[1], top: L.topColor[1], legs: L.legsColor[1], shoes: L.shoes[1], hat: L.hat ? (L.hatDye?.[0] ?? L.topColor[2]) : null };
}

/** What the road reads of a tavern view (read-only): the sign, the timer, the places the rule could still fill while you are out. */
export function roadTavernOf(v: Pick<TavernView, 'open' | 'arrival' | 'guests' | 'night' | 'renown'>): RoadTavern {
  const waiting = v.guests.filter((c) => c.phase !== 'eat' && c.phase !== 'leave').length;
  const room = Math.min(AWAY_ORDERS_MAX - waiting, guestLimitOf(v.renown) - v.guests.length);
  return { open: v.open && !v.night?.lastRound, arrival: v.arrival ?? null, room: Math.max(0, room), leaving: v.guests.filter((c) => c.phase === 'leave').map((c) => c.id) };
}

interface Fig {
  key: string;
  kind: 'walker' | RoadFolkKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Blocks walked (the stride), or 0. */
  dist: number;
  walking: boolean;
  look: Look;
  box: BoxFigureLook;
  seed: number;
  /** Fade-in 0..1. */
  grow: number;
  shown: boolean;
  d: number;
}

const tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), box: new THREE.Box3(), v: new THREE.Vector3() };

export interface RoadFolkHooks {
  /** World point to screen px (taps). */
  toScreen?: (p: THREE.Vector3) => { x: number; y: number };
  /** The quality tier now (default: the game's). */
  tier?: () => QualityTier;
  /** ms clock of bubbles and fades (default performance.now). */
  clock?: () => number;
}

export class RealmRoadFolk3d {
  readonly group = new THREE.Group();
  private readonly on: boolean;
  private grid: RealmGrid | null = null;
  private world: RoadWorld | null = null;
  private land: RoadLand | null = null;
  private route: RoadRoute | null = null;
  private stops: RoadFolkStop[] = [];
  private plannedAt = -Infinity;
  private tavern: RoadTavern | null = null;
  /** The API time the tavern was read at. */
  private tavernAt = 0;
  private figs: Fig[] = [];
  private full = new Set<string>();
  private readonly chars = new Map<string, Character>();
  private readonly looks = new Map<string, { look: Look; box: BoxFigureLook }>();
  private readonly seen = new Map<string, number>();
  private readonly anchors: Record<RoadFolkKind, THREE.Object3D> = { carter: new THREE.Object3D(), angler: new THREE.Object3D() };
  private readonly taps: Record<RoadFolkKind, number> = { carter: 0, angler: 0 };
  private readonly talkYaw: Partial<Record<RoadFolkKind, { yaw: number; until: number }>> = {};
  private bubbles: TownBubbles | null = null;
  private still = false;
  private t = 0;
  private said = 0;
  private boxes = 0;

  constructor(
    parent: THREE.Object3D,
    private readonly hooks: RoadFolkHooks = {},
    on: boolean = lifeFlags().life,
  ) {
    this.on = on;
    this.group.name = 'realmRoadFolk';
    this.group.visible = false;
    this.group.add(this.anchors.carter, this.anchors.angler);
    parent.add(this.group);
  }

  private now(): number {
    return this.hooks.clock?.() ?? performance.now();
  }

  /** The land (null = leaving the realm). Only gen 2 islands have a road. */
  set(g: RealmGrid | null): void {
    this.grid = g && g.gen === 2 ? g : null;
    this.world = this.grid ? realmRoadWorld(this.grid.seed) : null;
    this.land = this.grid ? roadLandOf(this.grid) : null;
    this.plannedAt = -Infinity;
    if (!this.grid) this.drop();
  }

  /** True while the layer wants the tavern read (flag on, on a gen 2 land). */
  get wantsTavern(): boolean {
    return this.on && !!this.grid;
  }

  /** The tavern as just read (TavernView; `at` = its API time). Null = unknown: no walkers. */
  setTavern(v: Pick<TavernView, 'open' | 'arrival' | 'guests' | 'night' | 'at' | 'renown'> | null): void {
    this.tavern = v ? roadTavernOf(v) : null;
    this.tavernAt = v ? v.at : 0;
  }

  private drop(): void {
    for (const c of this.chars.values()) {
      c.root.removeFromParent();
      c.dispose();
    }
    this.chars.clear();
    this.figs = [];
    this.full = new Set();
    this.seen.clear();
    this.looks.clear();
    this.route = null;
    this.stops = [];
    this.group.visible = false;
    this.boxes = 0;
  }

  private lookOf(key: string, make: () => Look): { look: Look; box: BoxFigureLook } {
    let l = this.looks.get(key);
    if (!l) {
      const look = make();
      l = { look, box: boxLookOf(look) };
      this.looks.set(key, l);
    }
    return l;
  }

  /**
   * Once a frame, BEFORE the critters' update (their mesh carries our boxes). `dt` s, `t` s = the frame clock, `apiNow` ms = the API
   * clock (the tavern timer runs on it), `feet` = the avatar, `needs` = the realm's view test, `still` = reduced motion.
   */
  update(dt: number, t: number, apiNow: number, feet: { x: number; z: number }, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
    const tier = this.hooks.tier?.() ?? activeQuality()?.tier ?? 'high';
    const show = this.on && !!this.grid && !!this.world && !!this.land && tier !== 'low';
    if (!show) {
      if (this.group.visible || this.chars.size > 0) {
        const g = this.grid;
        this.drop();
        if (g) this.plannedAt = -Infinity;
      }
      this.figs = [];
      return;
    }
    this.group.visible = true;
    this.still = still;
    this.t = t;
    const now = this.now();
    if (now - this.plannedAt >= ROAD_REPLAN_MS) {
      this.plannedAt = now;
      this.route = roadRouteOf(this.world!, this.land!);
      this.stops = roadFolkOf(this.world!, this.land!, this.route);
    }
    // The walkers: the timer as read, run on by the API clock since.
    const tv = this.tavern;
    const live: RoadTavern | null = tv?.arrival ? { ...tv, arrival: { inMs: tv.arrival.inMs - Math.max(0, apiNow - this.tavernAt), nextId: tv.arrival.nextId } } : tv;
    const walkers = live ? roadWalkersOf(this.grid!.seed, this.route, live, still) : [];
    const figs: Fig[] = [];
    for (const k of walkers) {
      const key = `w:${k.id}`;
      const l = this.lookOf(key, () => guestLook3d(guestLook(k.id), guestWinter()));
      if (!this.seen.has(key)) this.seen.set(key, now);
      const grow = still ? 1 : Math.min(1, (now - this.seen.get(key)!) / ROAD_APPEAR_MS);
      figs.push({ key, kind: 'walker', x: k.x, y: k.y, z: k.z, yaw: k.yaw, dist: k.dist, walking: k.walking, look: l.look, box: l.box, seed: Math.abs(k.id), grow, shown: true, d: 0 });
    }
    for (const key of [...this.seen.keys()]) if (!figs.some((f) => f.key === key)) this.seen.delete(key);
    for (const s of this.stops) {
      const l = this.lookOf(s.kind, () => roadFolkLook(s.kind));
      const talk = this.talkYaw[s.kind];
      const idle = roadFolkIdle(s.kind, t, still);
      const yaw = talk && now < talk.until ? talk.yaw : s.yaw + idle.turn;
      figs.push({ key: s.kind, kind: s.kind, x: s.x, y: s.y, z: s.z, yaw, dist: 0, walking: false, look: l.look, box: l.box, seed: s.kind === 'carter' ? 7001 : 7002, grow: 1, shown: true, d: 0 });
      this.anchors[s.kind].position.set(s.x, s.y - 0.75, s.z);
    }
    for (const f of figs) {
      f.d = Math.hypot(f.x - feet.x, f.z - feet.z);
      f.shown = !needs || needs(chunkBox(f.x, f.y, f.z), false);
    }
    this.full = roadFullPick(
      figs.filter((f) => f.shown).map((f) => ({ key: f.key, d: f.d })),
      this.full,
      ROAD_FULL_MAX[tier],
    );
    // The full figures.
    for (const [key, c] of [...this.chars]) {
      if (this.full.has(key)) continue;
      c.root.removeFromParent();
      c.dispose();
      this.chars.delete(key);
    }
    for (const f of figs) {
      if (!this.full.has(f.key)) continue;
      const at = { x: f.x * U, y: f.z * U };
      let c = this.chars.get(f.key);
      if (!c) {
        c = new Character({ ...f.look, town: true }, at, ROAD_FULL_SPEED, f.seed);
        // Contact shadow only (a shadow-map pass per figure would cost its triangles again).
        c.root.traverse((o) => void (o.castShadow = false));
        c.root.rotation.y = f.yaw;
        c.face(f.yaw);
        this.group.add(c.root);
        this.chars.set(f.key, c);
      }
      c.groundY = f.y;
      c.root.scale.setScalar(Math.max(0.01, f.grow));
      if (f.walking && Math.hypot(c.pos.x - at.x, c.pos.y - at.y) <= SNAP * U) {
        // Its own walk carries it to where the timer says it is (the stride follows the distance: no sliding feet).
        c.walk([c.pos, at]);
        c.update(dt, t);
      } else {
        c.stop();
        c.pos = at;
        c.face(f.yaw);
        // Reduced motion: one fixed pose (no breath, no blink clock); else the game's own idle.
        if (still) {
          c.root.rotation.y = f.yaw;
          c.update(1, 0);
        } else c.update(dt, t);
      }
    }
    this.figs = figs;
    this.bubbles?.update(now);
  }

  /** The box tier: every shown figure that is not a full one, the cart, the far angler's rod. Called by the critters' mesh (`extra`). */
  fill(batch: BoxBatch): void {
    const from = batch.count;
    if (this.group.visible) {
      const { m, q, e, p, s } = tmp;
      for (const f of this.figs) {
        if (!f.shown || this.full.has(f.key)) continue;
        const idle = f.kind === 'walker' ? null : roadFolkIdle(f.kind, this.t, this.still);
        e.set(0, f.yaw, 0);
        m.compose(p.set(f.x, f.y, f.z), q.setFromEuler(e), s.setScalar(Math.max(0.01, f.grow)));
        const swing = f.walking ? Math.sin(f.dist * STRIDE) * SWING : 0;
        const bob = f.walking ? Math.abs(Math.cos(f.dist * STRIDE)) * 0.02 : (idle?.bob ?? 0);
        for (const pt of boxFigureParts(BLOCKY, f.box, swing, bob)) batch.part(m, pt);
        if (f.kind === 'angler') for (const pt of ROD_PARTS) batch.part(m, { ...pt, rx: (pt.rx ?? 0) + (pt.rx ? (idle?.rod ?? 0) : 0) });
      }
      const cart = this.stops.find((st) => st.kind === 'carter')?.cart;
      const carter = this.figs.find((f) => f.kind === 'carter');
      if (cart && carter?.shown) {
        e.set(0, cart.yaw, 0);
        m.compose(p.set(cart.x, cart.y, cart.z), q.setFromEuler(e), s.setScalar(1));
        for (const pt of CART_PARTS) batch.part(m, pt);
      }
    }
    this.boxes = batch.count - from;
  }

  /** NEAR CUE (core/nearCue.ts): the two who have something to say (the walkers only pass by). */
  talkers(): { id: string; x: number; y: number; z: number; talking: boolean }[] {
    if (!this.group.visible) return [];
    return this.figs.filter((f) => f.kind !== 'walker' && f.shown)
      .map((f) => ({ id: f.kind, x: f.x, y: f.y, z: f.z, talking: this.bubbles?.talking(this.anchors[f.kind as RoadFolkKind]) ?? false }));
  }

  /**
   * A tap at screen `at`: a road folk under it, with the avatar within ROAD_TALK_R blocks, says its next line in a bubble over its
   * head (reading pace; a tap while it talks is swallowed). True = the tap was used.
   */
  press(at: { x: number; y: number }, feet: { x: number; z: number }): boolean {
    if (!this.group.visible || !this.hooks.toScreen) return false;
    let best: Fig | null = null;
    let bestD = ROAD_TAP_PX;
    for (const f of this.figs) {
      if (f.kind === 'walker' || !f.shown || f.d > ROAD_TALK_R) continue;
      const c = this.hooks.toScreen(tmp.v.set(f.x, f.y + 0.7, f.z));
      const d = Math.hypot(c.x - at.x, c.y - at.y);
      if (d <= bestD) {
        best = f;
        bestD = d;
      }
    }
    if (!best) return false;
    const kind = best.kind as RoadFolkKind;
    const anchor = this.anchors[kind];
    this.bubbles ??= createTownBubbles(this.group);
    if (this.bubbles.talking(anchor)) return true;
    const lines = NPC_LINES[ROAD_FOLK_LINES[kind]];
    const now = this.now();
    const line = lines[roadFolkLineIndex(this.grid?.seed ?? 0, kind, Math.floor(Date.now() / 86_400_000), this.taps[kind]++, lines.length)]!;
    this.bubbles.say(anchor, line, now, true); // a tap: never waits (CALM PLACES 20 DEC)
    this.said++;
    // He turns to you while he talks (reduced motion: at once, then back; it is one turn, not a loop).
    this.talkYaw[kind] = { yaw: Math.atan2(feet.x - best.x, feet.z - best.z), until: now + 2500 };
    return true;
  }

  /** Leaving the realm. */
  clear(): void {
    this.set(null);
    this.tavern = null;
    this.bubbles?.dispose();
    this.bubbles = null;
  }

  /** Draw cost now: the full figures' meshes and triangles (the boxes are counted by the critters' mesh), a bubble sprite each. */
  cost(): { fullCalls: number; fullTris: number; boxTris: number } {
    let calls = 0;
    let tris = 0;
    for (const c of this.chars.values())
      c.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.visible) return;
        const g = mesh.geometry;
        const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
        if (n <= 0) return;
        tris += n;
        calls += Array.isArray(mesh.material) ? Math.max(1, g.groups.filter((x) => x.count > 0).length) : 1;
      });
    return { fullCalls: calls, fullTris: tris, boxTris: this.boxes * 12 };
  }

  /** e2e / perf: flag, road length, who is out, how they are drawn, lines said. */
  stats(): { on: boolean; road: number; walkers: number; folk: string[]; full: string[]; boxes: number; said: number; fullCalls: number; fullTris: number; spots: { key: string; x: number; y: number; z: number; shown: boolean }[] } {
    const c = this.cost();
    return {
      on: this.on && this.group.visible,
      road: this.route?.len ?? 0,
      walkers: this.figs.filter((f) => f.kind === 'walker').length,
      folk: this.stops.map((s) => s.kind),
      full: [...this.full],
      boxes: this.boxes,
      said: this.said,
      fullCalls: c.fullCalls,
      fullTris: c.fullTris,
      spots: this.figs.map((f) => ({ key: f.key, x: f.x, y: f.y, z: f.z, shown: f.shown })),
    };
  }
}

/** A full figure catches up with its place at this speed (px/s: a little faster than the walk, so it never lags). */
const ROAD_FULL_SPEED = 3.3 * U;

const boxA = new THREE.Vector3();
const boxB = new THREE.Vector3();
/** The chunk box a figure is culled with (its column chunk, padded, two blocks up). */
function chunkBox(x: number, y: number, z: number): THREE.Box3 {
  const cx = Math.floor(x / REALM_CHUNK);
  const cz = Math.floor(z / REALM_CHUNK);
  return tmp.box.set(boxA.set(cx * REALM_CHUNK - 2, y - 1, cz * REALM_CHUNK - 2), boxB.set((cx + 1) * REALM_CHUNK + 2, y + 3, (cz + 1) * REALM_CHUNK + 2));
}

