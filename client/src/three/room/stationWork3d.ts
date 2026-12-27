// THE WORKSTATIONS AT WORK (24 Dec; models/stations.ts makes them, room/stationWork.ts has the curves). Rest and work of every station of the room:
//   stove   the needle of the dial from cold to the green mark; coals, the lid on / a fire, the lid off, a spoon stirs the bubbling stew / ready: the fire down, the stew open with the spoon in it, the
//           dish beside the pot (tavern/kitchenDishes3d.ts);   brewing tub   open and dry, the lid against its side / lid on, a rocking airlock, the fill band climbs / ready: the lid off, foam over the rim, a full mug on its stool;
//   chopping table   a whole cabbage / half of it and a full bowl (while it helps a cooking stove);   tap stand   the lever comes forward as you pour;
//   pump, anvil, bread oven, chopping table   work when you tap them (room/interactive3d.ts).
// The moving parts are live groups of the models. They are drawn here TOGETHER in one batch: one draw call for all stations, whatever moves.
// Look only: it reads the state of the machines and never changes it. Reduced motion: the states are shown, nothing swings.
import { ANVIL } from '../square/stallMarks.ts';
import * as THREE from 'three';
import { getStall, type MachineState } from '@pixel-hotel/shared';
import type { Particles3d, Preset } from '../core/particles3d.ts';
import { flames, reducedMotion, type Flame } from '../kit.ts';
import { ANVIL_FACE, DIAL_AT, poseBrewLid, PUMP_POOL, PUMP_SPOUT, TAP, type StationPart } from '../models/stations.ts';
import { dripAt, ease, POKE_HITS, POKE_S, pumpFlow, pumpStroke, strike, swell, toward } from './stationWork.ts';
import type { RoomView3d } from './roomView.ts';

const STATIONS: ReadonlySet<string> = new Set(['stove', 'brewing_barrel', 'prep_table', 'grain_mill', 'sink', 'brick_oven', 'anvil', 'tap_stand']);
/** Hot sparks off the anvil; water off the pool. */
export const SPARK: Preset = { count: 10, life: [0.25, 0.5], speed: [0.7, 1.7], rise: [0.7, 1.7], gravity: 6, size: [0.06, 0.02], color: [1, 0.42, 0.08], spread: 0.03 };
const SPLASH: Preset = { count: 6, life: [0.2, 0.35], speed: [0.15, 0.4], rise: [0.4, 0.8], gravity: 5, size: [0.04, 0.03], color: [0.55, 0.75, 0.85], spread: 0.05 };

/** The stove's light at work (models/stations.ts stove; the old light). */
const STOVE_LIGHT = 2.5;

interface Live { o: THREE.Object3D; mesh: THREE.Mesh; work: StationPart; order: number; p: THREE.Vector3; r: THREE.Euler; shown: boolean; id: number; at: THREE.Matrix4 }
interface Station { uid: number; type: string; model: THREE.Group; parts: Live[]; fires: Flame[]; k: number; poke: number; hit: number; phase: number; light: number }

/** The town smith's strokes (the anvil of square/stallModels3d.ts ANVIL, in cells from his stall's corner), at the moments you hear them. */
export function townSparks(pool: Pick<Particles3d, 'one'>, delays: readonly number[]): void {
  const at = getStall('square_anvil')?.cell;
  if (!at || reducedMotion()) return;
  for (const d of delays) setTimeout(() => { for (let i = 0; i < 8; i++) pool.one(SPARK, at.c + ANVIL.x, ANVIL.top + 0.04, at.r + ANVIL.z); }, d * 1000);
}

export interface StationWorkHooks {
  view: Pick<RoomView3d, 'items' | 'model' | 'group' | 'fadingUids'>;
  particles?: Pick<Particles3d, 'one'> | undefined;
  sfx(name: 'poured' | 'chop' | 'splash' | 'pourWater'): void;
  /** What the machines do now: uid to state (missing = cold), and which tables help a cooking stove. */
  machines(): ReadonlyMap<number, MachineState>;
  prepping(): ReadonlySet<number>;
  /** The tap being poured now. */
  pouring(): { standUid: number; slot: number } | null;
  /** How far the brew in this tub is, 0 to 1 (its fill band); absent = half. */
  brewed?(uid: number): number;
  /** The range you stir at close by: another pan stands on it (tavern/panScene3d.ts), only its dial goes on. */
  stirring?(): number | null;
}

export class StationWork3d {
  private readonly stations = new Map<number, Station>();
  private batch: THREE.BatchedMesh | null = null;
  private states: ReadonlyMap<number, MachineState> = new Map();
  private prep: ReadonlySet<number> = new Set();
  private readAt = -Infinity;
  private last = 0;
  private readonly inv = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();

  constructor(private readonly h: StationWorkHooks) {}

  /** The batch (tests, the e2e hook). */
  get drawn(): THREE.BatchedMesh | null {
    return this.batch;
  }

  /** The triangles the batch draws now (tests). */
  get tris(): number {
    let n = 0;
    for (const s of this.stations.values()) for (const p of s.parts) if (p.shown) n += p.mesh.geometry.attributes.position!.count / 3;
    return n;
  }

  /** A tap on a piece: it works for a moment. False = not one of these. A tap while it still moves changes nothing. */
  poke(uid: number): boolean {
    const s = this.stations.get(uid);
    if (!s || POKE_S[s.type] === undefined) return false;
    if (s.poke < 0) { s.poke = 0; s.hit = 0; }
    if (s.type === 'sink') this.h.sfx('pourWater');
    return true;
  }

  update(nowMs: number): void {
    const dt = this.last === 0 ? 0 : Math.min(0.1, Math.max(0, (nowMs - this.last) / 1000));
    this.last = nowMs;
    if (nowMs - this.readAt > 200) {
      this.readAt = nowMs;
      this.collect();
      this.states = this.h.machines();
      this.prep = this.h.prepping();
    }
    const still = reducedMotion();
    const pour = this.h.pouring();
    for (const s of this.stations.values()) {
      if (s.poke >= 0) {
        s.poke += dt;
        this.hits(s, still);
        if (s.poke >= POKE_S[s.type]!) s.poke = -1;
      }
      this.pose(s, nowMs / 1000 + s.phase, dt, still, pour);
    }
    this.mirror();
  }

  /** Finds the stations of the room; a model that was built again is taken up again. */
  private collect(): void {
    let changed = false;
    const keep = new Set<number>();
    for (const item of this.h.view.items) {
      if (!STATIONS.has(item.typeId)) continue;
      const model = this.h.view.model(item.uid);
      if (!model) continue;
      keep.add(item.uid);
      const had = this.stations.get(item.uid);
      if (had?.model === model) continue;
      const parts: Live[] = [];
      for (const o of model.children) {
        if (o.userData.work === undefined) continue;
        const mesh = o.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh);
        if (mesh) parts.push({ o, mesh, work: o.userData.work as StationPart, order: o.userData.order as number, p: o.position.clone(), r: o.rotation.clone(), shown: false, id: -1, at: new THREE.Matrix4() });
      }
      this.stations.set(item.uid, { uid: item.uid, type: item.typeId, model, parts, fires: flames.filter((f) => f.mesh.parent === model), light: STOVE_LIGHT, k: had?.k ?? 0, poke: -1, hit: 0, phase: (item.uid % 7) * 0.83 });
      changed = true;
    }
    for (const uid of [...this.stations.keys()]) if (!keep.has(uid)) { this.stations.delete(uid); changed = true; }
    if (changed || (this.batch && this.batch.parent !== this.h.view.group)) this.rebuild();
  }

  private rebuild(): void {
    this.batch?.removeFromParent();
    this.batch?.dispose();
    this.batch = null;
    const parts = [...this.stations.values()].flatMap((s) => s.parts);
    if (!parts.length) return;
    const geos = new Map<THREE.BufferGeometry, number>();
    let verts = 0;
    for (const p of parts) if (!geos.has(p.mesh.geometry)) { geos.set(p.mesh.geometry, -1); verts += p.mesh.geometry.attributes.position!.count; }
    const b = new THREE.BatchedMesh(parts.length, verts, 0, parts[0]!.mesh.material as THREE.Material);
    b.name = 'stationWork';
    b.sortObjects = false;
    b.frustumCulled = false;
    b.receiveShadow = true;
    b.userData.dynamic = true;
    b.raycast = () => {};
    for (const p of parts) {
      let g = geos.get(p.mesh.geometry)!;
      if (g < 0) geos.set(p.mesh.geometry, (g = b.addGeometry(p.mesh.geometry)));
      p.id = b.addInstance(g);
      p.shown = false;
      p.at.elements.fill(Number.NaN);
      b.setVisibleAt(p.id, false);
    }
    this.h.view.group.add(b);
    this.batch = b;
  }

  /** Copies where the parts stand into the batch; the originals draw nothing (their layer is off, so a part of a see-through piece can draw itself). */
  private mirror(): void {
    const b = this.batch;
    if (!b) return;
    this.h.view.group.updateWorldMatrix(true, false);
    this.inv.copy(this.h.view.group.matrixWorld).invert();
    const stirred = this.h.stirring?.() ?? null;
    let any = false;
    for (const s of this.stations.values()) {
      let there = !this.h.view.fadingUids.has(s.uid);
      for (const p of s.parts) if (there || s.uid === stirred) p.mesh.layers.disable(0); else p.mesh.layers.enable(0);
      for (let o: THREE.Object3D | null = s.model; o && there; o = o.parent) if (!o.visible) there = false;
      for (const p of s.parts) {
        const on = there && p.o.visible && (s.uid !== stirred || p.work === 'needle');
        if (on !== p.shown) b.setVisibleAt(p.id, (p.shown = on));
        if (!on) continue;
        any = true;
        p.mesh.updateWorldMatrix(true, false);
        this.m.multiplyMatrices(this.inv, p.mesh.matrixWorld);
        if (!this.m.equals(p.at)) b.setMatrixAt(p.id, p.at.copy(this.m));
      }
    }
    b.visible = any;
  }

  private burst(s: Station, preset: Preset, p: readonly [number, number, number], n: number): void {
    s.model.localToWorld(this.v.set(...p));
    for (let i = 0; i < n; i++) this.h.particles?.one(preset, this.v.x, this.v.y, this.v.z);
  }

  private hits(s: Station, still: boolean): void {
    const at = POKE_HITS[s.type]?.[s.hit];
    if (at === undefined || s.poke < at) return;
    s.hit++;
    if (s.type === 'anvil') {
      this.h.sfx('poured');
      if (!still) this.burst(s, SPARK, ANVIL_FACE, SPARK.count);
    } else if (s.type === 'prep_table') this.h.sfx('chop');
    else if (!still) this.burst(s, SPLASH, [PUMP_SPOUT[0], PUMP_POOL + 0.02, PUMP_SPOUT[2]], SPLASH.count);
  }

  private pose(s: Station, t: number, dt: number, still: boolean, pour: { standUid: number; slot: number } | null): void {
    const state = this.states.get(s.uid);
    const cooking = state === 'cooking';
    const poked = s.poke >= 0;
    switch (s.type) {
      case 'stove': {
        // The pot stays open while the stew is there: it boils, then it stands ready with the spoon in it.
        s.k = toward(s.k, state === undefined || state === 'cold' ? 0 : 1, dt, 0.55, still);
        const k = ease(s.k);
        // Rest = coals and a low light, work = the fire, ready = the fire is down again. Someone else (closing time dims every fire,
        // tavern/moments3d.ts) may hold the light: then it is left alone.
        const glow = STOVE_LIGHT * (0.55 + 0.45 * ease(s.k * (state === 'ready' ? 0.4 : 1)));
        for (const f of s.fires) {
          f.mesh.visible = cooking;
          if (f.base === s.light) f.base = s.light = glow;
        }
        for (const p of s.parts) {
          if (p.work === 'lid') {
            // Up, back, and down on its rim behind the pot (you look into the stew from the front).
            p.o.position.set(p.p.x, p.p.y + Math.sin(k * Math.PI) * 0.3 - 0.06 * k, p.p.z - 0.36 * k);
            p.o.rotation.x = -1.22 * k;
          } else if (p.work === 'pot') {
            // It stands.
          } else if (p.work === 'chunk') {
            p.o.visible = s.k > 0.35;
            p.o.position.y = p.p.y + (still || !cooking ? 0 : Math.sin(t * 2.3 + p.order * 1.9) * 0.018);
            if (cooking && !still) p.o.rotation.set(Math.sin(t * 1.7 + p.order) * 0.16, p.r.y + t * 0.35, 0);
          } else if (p.work === 'needle') {
            const want = DIAL_AT[state === 'cooking' ? 'cooking' : state === 'ready' ? 'ready' : 'cold'] + (cooking && !still ? Math.sin(t * 1.3) * 0.12 : 0);
            p.o.rotation.z = still ? want : p.o.rotation.z + (want - p.o.rotation.z) * Math.min(1, dt * 3);
          } else if (p.work === 'spoon') {
            // It stirs in a slow round, leaning over the rim; ready = it rests on the rim.
            p.o.visible = s.k > 0.6;
            const a = cooking && !still ? t * 1.9 : 0.6;
            p.o.position.set(p.p.x + Math.cos(a) * 0.07, p.p.y, p.p.z + Math.sin(a) * 0.07);
            p.o.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42);
          } else {
            const b = still ? 0.6 : swell(t, p.order, 0.85 + p.order * 0.17);
            p.o.visible = cooking && s.k > 0.35 && b > 0.05;
            p.o.scale.setScalar(Math.max(0.01, b));
          }
        }
        return;
      }
      case 'brewing_barrel': {
        // k = how far the lid is off. It goes on when the brew starts, and comes off when it is ready.
        s.k = toward(s.k, cooking ? 0 : 1, dt, 0.7, still);
        const off = ease(s.k);
        for (const p of s.parts) {
          if (p.work === 'lid') poseBrewLid(p.o, off);
          else if (p.work === 'airlock') {
            const in_ = Math.max(0, 1 - s.k * 5);
            p.o.visible = in_ > 0.02;
            p.o.scale.setScalar(Math.max(0.01, in_));
            // Each bubble gives it a little nudge.
            p.o.rotation.z = still || !cooking ? 0 : Math.sin(t * 5.2) * 0.07 * Math.max(0, Math.sin(t * 1.7));
          } else if (p.work === 'foam') {
            // It wells up once the lid is clear of the rim; the domes breathe, the drips hang still.
            const up = state === 'ready' ? ease(Math.min(1, Math.max(0, (s.k - 0.45) / 0.55))) : 0;
            const b = still || p.order > 5 ? 1 : 1 + Math.sin(t * (1.1 + p.order * 0.13) + p.order * 2.1) * 0.05;
            p.o.visible = up > 0.02;
            p.o.scale.set(Math.max(0.01, up), Math.max(0.01, up * b), Math.max(0.01, up));
          } else {
            const want = cooking ? 0.06 + 0.9 * Math.min(1, Math.max(0, this.h.brewed?.(s.uid) ?? 0.5)) : state === 'ready' ? 1 : 0.01;
            p.o.visible = want > 0.02 || p.o.scale.y > 0.02;
            p.o.scale.y = still ? want : p.o.scale.y + (want - p.o.scale.y) * Math.min(1, dt * 1.6);
          }
        }
        return;
      }
      case 'prep_table': {
        const work = this.prep.has(s.uid) || poked || cooking;
        for (const p of s.parts) {
          if (p.work === 'whole') p.o.visible = !work;
          else if (p.work === 'cut') p.o.visible = work;
          else if (!work) { p.o.position.copy(p.p); p.o.rotation.copy(p.r); } else {
            // It stands in the cabbage; three chops when you tap.
            const up = still ? 0 : poked ? strike(s.poke, POKE_HITS.prep_table!) : cooking ? strike((t * 0.8) % 1.5, POKE_HITS.prep_table!) : 0; // kneading and cutting go on
            p.o.position.set(-0.32, 1.09 + up * 0.26, 0.0);
            p.o.rotation.set(0, 0, 0.42 - up * 0.5);
          }
        }
        return;
      }
      case 'grain_mill': {
        // The upper stone goes round while it grinds; the bowl under the spout fills and stays full until you collect.
        s.k = toward(s.k, cooking ? 1 : 0, dt, 0.5, still);
        for (const p of s.parts) {
          if (p.work === 'stone') { if (!still) p.o.rotation.y -= dt * 2.6 * ease(s.k); }
          else {
            p.o.visible = cooking || state === 'ready';
            const want = state === 'ready' ? 1 : 0.55;
            p.o.scale.y = still ? want : p.o.scale.y + (want - p.o.scale.y) * Math.min(1, dt * 0.8);
          }
        }
        return;
      }
      case 'sink': {
        const down = poked && !still ? pumpStroke(s.poke) : 0;
        const flow = poked ? (still ? 1 : pumpFlow(s.poke)) : 0;
        for (const p of s.parts) {
          if (p.work === 'lever') p.o.rotation.z = 0.5 * down;
          else if (p.work === 'water') {
            p.o.visible = flow > 0.02;
            const w = flow * (still ? 1 : 0.92 + 0.08 * Math.sin(t * 31));
            p.o.scale.set(Math.max(0.01, w), 1, Math.max(0.01, w));
          } else this.drip(p, poked || still ? null : dripAt(t, 3.4, PUMP_SPOUT[1] - PUMP_POOL - 0.02));
        }
        return;
      }
      case 'brick_oven': {
        s.k = toward(s.k, cooking || (poked && s.poke < POKE_S.brick_oven! - 0.6) ? 1 : 0, dt, 0.45, still);
        for (const f of s.fires) f.mesh.visible = s.k > 0.05;
        for (const p of s.parts) p.o.rotation.y = -2.5 * ease(s.k);
        return;
      }
      case 'anvil': {
        const up = poked && !still ? strike(s.poke, POKE_HITS.anvil!) : 0;
        for (const p of s.parts) {
          if (p.work === 'bar') p.o.visible = poked;
          else {
            p.o.position.copy(p.p);
            p.o.rotation.copy(p.r);
            if (!poked) continue;
            p.o.position.y += 0.05 + up * 0.16;
            p.o.rotation.set(0, p.r.y, -1.0 * up);
          }
        }
        return;
      }
      case 'tap_stand': {
        for (const p of s.parts) {
          const want = pour !== null && pour.standUid === s.uid && pour.slot === p.order ? TAP.lever.pulled : TAP.lever.rest;
          p.o.rotation.x = still ? want : p.o.rotation.x + (want - p.o.rotation.x) * Math.min(1, dt * 14);
        }
      }
    }
  }

  private drip(p: Live, d: { size: number; drop: number } | null): void {
    p.o.visible = d !== null;
    if (!d) return;
    p.o.position.y = p.p.y - d.drop;
    p.o.scale.setScalar(d.size);
  }
}
