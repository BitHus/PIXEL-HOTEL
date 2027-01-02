// SOUTH BEACH, the things you use: mounds, pools, crates, the three secrets, the storm bottle, the cave's chest, the event of the day and what the
// tide washes up. Each has its place, its height, a box your finger hits, its look when it is new and when it is used, a shake per hit and a
// small glint now and then while there is something to get (one instanced mesh for all). Draws and picks only; what you get is southBeach.ts / beach.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOUTH_BEACH, type BeachEventId, type ThingId } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, reducedMotion } from '../kit.ts';
import { smooth } from '../fx/insectGait.ts';
import { block, shade, type V3 } from '../square/stallKit3d.ts';
import { boxFaces } from '../square/townPieces3d.ts';
import { findLanding, findPhase, waterline, type Landing } from '../square/shoreWave.ts';
import { shoreFind } from '../square/shoreFind3d.ts';
import { baked, stillAnimal } from './beachLife3d.ts';
import { feetY, groundY, HIGH_SHORE } from './beachLand.ts';
import { DARK, sheet, TIMBER, TIMBER_L } from './beachKit3d.ts';
import { barrel, crate, tone } from './beachModels.ts';

type G = THREE.Group;
export type ThingKey = string;
/** 'new' = there is something to get, 'used' = it was used (its other look), 'gone' = not there at all. */
export type ThingState = 'new' | 'used' | 'gone';

/** A sea chest: boards between bands, a round lid; open it shows its dark inside. */
const chest = (g: G, open: boolean, iron: boolean): void => {
  const [a, b, band] = iron ? [shade('#5b6478'), shade('#69738a'), shade('#a9b2c2')] : [TIMBER, TIMBER_L, shade('#c79a45')];
  for (let i = 0; i < 3; i++) block(g, 0.9, 0.145, 0.6, i % 2 ? b : a, 0, i * 0.14, 0);
  for (const x of [-0.34, 0.34]) block(g, 0.11, 0.43, 0.65, band, x, 0, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.42, -0.3);
  lid.rotation.x = open ? -1.15 : 0;
  g.add(lid);
  const arch = (r: number, x: number): V3[] => Array.from({ length: 8 }, (_, k): V3 => [x, Math.sin((k / 7) * Math.PI) * r * 0.8, 0.3 - Math.cos((k / 7) * Math.PI) * r]);
  const out = (m: THREE.Vector3): V3 => [0, m.y + 0.1, m.z - 0.3];
  sheet(lid, [arch(0.31, -0.46), arch(0.31, 0.46)], (_r, k) => (k % 2 ? a : b), out);
  for (const s of [-1, 1]) {
    sheet(lid, [arch(0.31, s * 0.46), arch(0, s * 0.46)], a, () => [s, 0, 0]);
    sheet(lid, [arch(0.345, s * 0.34 - 0.055), arch(0.345, s * 0.34 + 0.055)], band, out);
    for (const e of [-1, 1]) sheet(lid, [arch(0.345, s * 0.34 + e * 0.055), arch(0.3, s * 0.34 + e * 0.055)], band, () => [e, 0, 0]);
  }
  boxFaces(lid, 0.9, 0.02, 0.6, DARK, 0, -0.01, 0.3, [3]);
  if (!open) block(g, 0.18, 0.2, 0.09, band, 0, 0.3, 0.33);
  else boxFaces(g, 0.78, 0.02, 0.48, DARK, 0, 0.41, 0, [2]);
};
const mound = (g: G, used: boolean): void => {
  if (used) {
    // A dug hole: a dark middle, the sand thrown up round it.
    cyl(g, 0.3, 0.3, 0.02, tone('tan', 'walnut', 0.5), 0, 0, 0, 9);
    for (let i = 0; i < 7; i++) ball(g, 0.13, tone('sand', 'cream', 0.2), Math.cos(i * 0.9) * 0.4, 0.01, Math.sin(i * 0.9) * 0.36, 1).scale.y = 0.55;
    return;
  }
  ball(g, 0.46, tone('sand', 'cream', 0.3), 0, 0.02, 0, 1).scale.y = 0.55;
  ball(g, 0.26, tone('sand', 'cream', 0.5), 0.3, 0.02, 0.2, 1).scale.y = 0.5;
  // A stick with a rag marks it: someone meant to come back.
  cyl(g, 0.025, 0.035, 0.75, 'walnut', -0.08, 0.1, -0.05, 5).rotation.z = 0.14;
  box(g, 0.26, 0.17, 0.03, 'red', -0.02, 0.62, -0.05, 0).rotation.z = 0.1;
};
const planksLeft = (g: G): void => {
  for (let i = 0; i < 5; i++) box(g, 0.6, 0.05, 0.13, i % 2 ? 'tan' : 'oak', Math.sin(i * 2.2) * 0.22, 0.01 + i * 0.03, Math.cos(i * 1.7) * 0.2, 0).rotation.y = i * 1.3;
};
const bottle = (g: G): void => {
  const b = new THREE.Group();
  b.rotation.z = 1.2;
  b.position.y = 0.14;
  g.add(b);
  cyl(b, 0.12, 0.12, 0.32, mat('cyan'), 0, 0, 0, 8);
  cyl(b, 0.045, 0.1, 0.14, mat('cyan'), 0, 0.32, 0, 8);
  cyl(b, 0.05, 0.05, 0.08, 'tan', 0, 0.45, 0, 6);
  box(b, 0.1, 0.2, 0.02, 'cream', 0, 0.06, 0.115, 0);
};
const EVENT: Record<BeachEventId, (g: G) => void> = {
  turtle: (g) => stillAnimal(g, 'turtle', 0.8),
  barrel(g) {
    const b = new THREE.Group();
    b.rotation.set(Math.PI / 2, 0, 0.5);
    b.position.set(0, 0.28, -0.3);
    g.add(b);
    barrel(b, 0, 0, 0, 1.05);
    for (let i = 0; i < 4; i++) box(g, 0.3, 0.02, 0.05, 'forest', Math.sin(i * 2) * 0.45, 0.01, Math.cos(i * 2) * 0.4, 0).rotation.y = i;
  },
  seal: (g) => stillAnimal(g, 'seal'),
  crab(g) {
    const big = new THREE.Group();
    big.rotation.y = -Math.PI / 2; // it looks at the water's edge (+z)
    g.add(big);
    stillAnimal(big, 'crab', 2.2);
    cyl(g, 0.08, 0.08, 0.26, mat('cyan'), 0.36, 0.3, 0.32, 7).rotation.z = 0.7;
  },
};
const bell = (g: G, used: boolean): void => {
  if (!used) {
    // The yoke is there, the bell lies split in the sand.
    cyl(g, 0.12, 0.3, 0.34, tone('rust', 'dusk', 0.45), 0.35, -0.02, 0.35, 9).rotation.z = 1.1;
    box(g, 0.3, 0.05, 0.05, 'dusk', 0, 1.5, 0, 0);
    return;
  }
  cyl(g, 0.13, 0.2, 0.2, 'gold', 0, 1.4, 0, 10);
  cyl(g, 0.2, 0.34, 0.26, 'gold', 0, 1.14, 0, 10);
  cyl(g, 0.37, 0.37, 0.06, 'orange', 0, 1.1, 0, 10);
  ball(g, 0.08, 'dusk', 0, 1.06, 0, 1);
};

interface Thing {
  key: ThingKey;
  x: number;
  z: number;
  y: number;
  /** Half the width and the height of the box a finger hits. */
  half: number;
  tall: number;
  yaw: number;
  /** null = drawn by the scene itself (the boat, a pool): only the box and the glint are here. */
  build: ((g: G, used: boolean) => void) | null;
  /** Size of the glint while new (a secret keeps quiet: a smaller one). */
  glint: number;
  state: ThingState | null;
  model: G | null;
  shake: number;
  leave: number;
}
export interface TideFind { slot: number; item: ThingId; x: number; z: number }
interface Find extends TideFind { model: G; landing: Landing }

const GLINTS = 40;
/** A glint flashes this long, once in this many seconds; with reduced motion it stands still, small. */
const GLINT_S = 0.5;
const GLINT_EVERY_S = 2.6;

export function createBeachThings(parent: THREE.Object3D, eventId: BeachEventId) {
  const b = SOUTH_BEACH;
  const root = new THREE.Group();
  root.name = 'beach-things';
  parent.add(root);
  const things = new Map<ThingKey, Thing>();
  const add = (key: ThingKey, at: { x: number; y: number }, build: Thing['build'], o: Partial<Thing> = {}): void =>
    void things.set(key, { key, x: at.x, z: at.y, y: feetY(at.x, at.y), half: 0.62, tall: 0.9, yaw: 0, build, glint: 1, state: null, model: null, shake: 0, leave: 0, ...o });
  for (const s of b.spots) add(`dig:${s.id}`, s, s.kind === 'mound' ? mound : s.kind === 'pool' ? null : (g, used) => (used ? planksLeft(g) : void crate(g, 0, 0, 0, 0.78, 0.3)), s.kind === 'pool' ? { half: 1, tall: 0.4 } : {});
  add('secret:rowboat', b.secrets.rowboat, null, { half: 1, tall: 0.8, glint: 0.6 });
  add('secret:strongbox', b.secrets.strongbox, (g, used) => chest(g, used, true), { yaw: -0.9, glint: 0.7 });
  add('secret:bell', b.secrets.bell, bell, { half: 0.75, tall: 2, yaw: 0.35, glint: 0.7 });
  add('cave', b.chest, (g, used) => chest(g, used, false), { yaw: -Math.PI / 2 });
  add('bottle', b.bottle, (g, used) => (used ? undefined : bottle(g)), { half: 0.6 });
  const ev = b.events.find((e) => e.id === eventId)!;
  add('event', ev, (g, used) => (used ? undefined : EVENT[eventId](g)), { half: 0.75, yaw: 0.5, y: 0 });

  // ---------- glints: one small star a thing, a short flash now and then (no glow on things, owner 24 Dec) ----------
  const spikes = [[1, 0.16, 0.16], [0.16, 1, 0.16], [0.16, 0.16, 1]].map(([x, y, z]) => new THREE.OctahedronGeometry(0.18).scale(x!, y!, z!));
  const star = mergeGeometries(spikes)!;
  for (const g of spikes) g.dispose();
  const glintMat = new THREE.MeshBasicMaterial({ color: hex('gold'), toneMapped: false });
  const glints = new THREE.InstancedMesh(star, glintMat, GLINTS);
  glints.frustumCulled = false;
  root.add(glints);
  const m4 = new THREE.Matrix4();

  let finds: Find[] = [];
  const freed = (g: G): void => {
    g.removeFromParent();
    g.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
  };
  /** Low things cast no shadow: it would cost one more draw for each. */
  const flat = (g: G): G => {
    g.traverse((o) => void (o.castShadow = false));
    return g;
  };
  const bx = new THREE.Box3();
  const hit = new THREE.Vector3();
  const FIND_HALF = 0.55;

  return {
    /** Shows a thing as it is now; a change of look rebuilds only that thing. */
    set(key: ThingKey, state: ThingState): void {
      const t = things.get(key);
      if (!t || t.state === state) return;
      const left = t.state === 'new' && state === 'used' && key === 'event';
      t.state = state;
      if (left && t.model && !reducedMotion()) return void (t.leave = 1); // the animal goes by itself
      if (t.model) freed(t.model);
      t.model = null;
      if (!t.build || state === 'gone') return;
      t.model = baked(root, (g) => t.build!(g, state === 'used'));
      if (key.startsWith('dig:m')) flat(t.model);
      t.model.position.set(t.x, t.y, t.z);
      t.model.rotation.y = t.yaw;
    },
    ready: (key: ThingKey): boolean => things.get(key)?.state === 'new',
    where: (key: ThingKey): { x: number; y: number; z: number } | null => things.get(key) ?? null,
    hit(key: ThingKey): void {
      const t = things.get(key);
      if (t) t.shake = 1;
    },
    /** The nearest thing under the ray that is there; a find of the tide answers 'take:<slot>'. */
    pick(ray: THREE.Raycaster): ThingKey | null {
      let best: ThingKey | null = null;
      let near = Infinity;
      const test = (key: ThingKey, x: number, y: number, z: number, half: number, tall: number): void => {
        bx.min.set(x - half, y - 0.1, z - half);
        bx.max.set(x + half, y + tall, z + half);
        if (!ray.ray.intersectBox(bx, hit)) return;
        const d = hit.distanceToSquared(ray.ray.origin);
        if (d < near) [best, near] = [key, d];
      };
      for (const t of things.values()) if (t.state === 'new' || t.state === 'used') test(t.key, t.x, t.y, t.z, t.half, t.tall);
      for (const f of finds) if (f.model.visible) test(`take:${f.slot}`, f.x, 0, f.z, FIND_HALF, 0.5);
      return best;
    },
    /** What this tide washed up and is still there. */
    setFinds(list: readonly TideFind[], tideStartS: number): void {
      for (const f of finds) freed(f.model);
      finds = list.map((f) => {
        const model = flat(baked(root, (g) => void g.add(shoreFind(f.item))));
        model.position.set(f.x, 0, f.z);
        return { ...f, model, landing: findLanding(HIGH_SHORE, tideStartS, f.slot, f.x, f.z) };
      });
    },
    /** The finds that lie still on the sand (they can be walked over). */
    resting: (nowS: number): TideFind[] => finds.filter((f) => reducedMotion() || findPhase(f.landing, nowS) === 'resting'),
    dropFind(slot: number): void {
      finds = finds.filter((f) => (f.slot === slot ? (freed(f.model), false) : true));
    },
    update(dt: number, t: number, nowS: number): void {
      const still = reducedMotion();
      let n = 0;
      const glint = (x: number, y: number, z: number, size: number): void => {
        if (n >= GLINTS || size <= 0) return;
        const at = (t + x * 0.73 + z * 0.41) % GLINT_EVERY_S;
        const s = still ? size * 0.6 : at < GLINT_S ? size * Math.sin((at / GLINT_S) * Math.PI) : 0;
        if (s > 0) glints.setMatrixAt(n++, m4.makeScale(s, s, s).setPosition(x + 0.14, y, z + 0.1));
      };
      for (const it of things.values()) {
        if (it.state === 'new' && it.glint > 0) glint(it.x, it.y + it.tall * 0.8, it.z, it.glint);
        if (!it.model) continue;
        if (it.shake > 0) it.shake = Math.max(0, it.shake - dt / 0.24);
        it.model.rotation.z = still ? 0 : Math.sin(it.shake * Math.PI * 5) * 0.09 * it.shake;
        if (it.key === 'event' && it.state === 'new' && !still) {
          if (eventId === 'crab') it.model.position.x = it.x + Math.sin((Math.floor(t * 0.5) + smooth((t * 0.5 - Math.floor(t * 0.5)) * 3)) * 1.9) * 0.25; // a slow sidle, then a wait (it used to jump)
          if (eventId === 'seal') it.model.scale.y = 1 + 0.03 * Math.sin(t * 2.2);
          if (eventId === 'turtle') it.model.rotation.y = it.yaw + 0.08 * Math.sin(t * 2.6);
        }
        if (it.leave > 0) {
          // It turns to the sea and goes: down the sand, under the water.
          it.leave -= dt / 2.6;
          const away = 1 - it.leave;
          it.model.rotation.y = -Math.PI / 2;
          it.model.position.set(it.x - (eventId === 'seal' ? away * 2 : 0), Math.max(-1.4, eventId === 'seal' ? 0.5 * Math.sin(away * 5) - away * 1.6 : groundY(it.x, it.z + away * 6)), it.z + (eventId === 'seal' ? 0 : away * 6));
          if (it.leave <= 0 || eventId === 'barrel') {
            freed(it.model);
            it.model = null;
            it.leave = 0;
          }
        }
      }
      for (const f of finds) {
        const phase = still ? 'resting' : findPhase(f.landing, nowS);
        f.model.visible = phase !== 'away';
        if (phase === 'riding') f.model.position.set(f.x, 0.03 + Math.sin(t * 5) * 0.02, Math.max(f.z, waterline(HIGH_SHORE, nowS, f.x)));
        else f.model.position.set(f.x, 0, f.z);
        if (phase === 'resting' || phase === 'washed') glint(f.x, 0.34, f.z, 1);
      }
      glints.count = n;
      glints.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      for (const t of things.values()) if (t.model) freed(t.model);
      for (const f of finds) freed(f.model);
      glints.dispose();
      star.dispose();
      glintMat.dispose();
      root.removeFromParent();
    },
  };
}
export type BeachThings3d = ReturnType<typeof createBeachThings>;
