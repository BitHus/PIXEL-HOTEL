// SOUTH BEACH, the things you use: mounds, pools, crates, the three secrets, the storm bottle, the cave's chest, the event of the day and what the
// tide washes up. Each has its place, its height, a box your finger hits, its look when it is new and when it is used, a shake per hit and a
// soft halo while there is something to get (one instanced mesh for all). Draws and picks only; what you get is southBeach.ts / beach.ts.
import * as THREE from 'three';
import { SOUTH_BEACH, type BeachEventId, type ThingId } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, reducedMotion } from '../kit.ts';
import { findLanding, findPhase, waterline, type Landing } from '../square/shoreWave.ts';
import { shoreFind } from '../square/shoreFind3d.ts';
import { baked, crabModel } from './beachLife3d.ts';
import { feetY, groundY, HIGH_SHORE } from './beachLand.ts';
import { barrel, crate, tone } from './beachModels.ts';

type G = THREE.Group;
export type ThingKey = string;
/** 'new' = there is something to get, 'used' = it was used (its other look), 'gone' = not there at all. */
export type ThingState = 'new' | 'used' | 'gone';

const chest = (g: G, open: boolean, iron: boolean): void => {
  const wood = iron ? tone('slate', 'dusk', 0.4) : 'walnut';
  box(g, 0.9, 0.42, 0.6, wood, 0, 0, 0, 0);
  for (const x of [-0.3, 0.3]) box(g, 0.09, 0.44, 0.63, iron ? 'steel' : 'gold', x, 0, 0, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.42, -0.3);
  lid.rotation.x = open ? -1.15 : 0;
  g.add(lid);
  box(lid, 0.92, 0.22, 0.62, wood, 0, 0, 0.3, 0);
  for (const x of [-0.3, 0.3]) box(lid, 0.09, 0.24, 0.65, iron ? 'steel' : 'gold', x, 0, 0.3, 0);
  if (!open) box(g, 0.16, 0.2, 0.08, 'gold', 0, 0.3, 0.32, 0);
  else box(g, 0.76, 0.03, 0.46, 'outline', 0, 0.41, 0, 0);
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
  turtle(g) {
    ball(g, 0.42, 'forest', 0, 0.2, 0, 1).scale.set(1.15, 0.6, 1);
    ball(g, 0.3, 'green', 0, 0.33, 0, 1).scale.set(1.1, 0.55, 1);
    ball(g, 0.17, 'lime', 0.55, 0.24, 0, 1);
    for (const s of [-1, 1]) {
      box(g, 0.03, 0.05, 0.03, 'outline', 0.68, 0.28, s * 0.09, 0);
      box(g, 0.32, 0.07, 0.2, 'lime', 0.26, 0.05, s * 0.42, 0).rotation.y = s * -0.5;
      box(g, 0.24, 0.07, 0.16, 'lime', -0.34, 0.05, s * 0.34, 0).rotation.y = s * 0.6;
    }
  },
  barrel(g) {
    const b = new THREE.Group();
    b.rotation.set(Math.PI / 2, 0, 0.5);
    b.position.set(0, 0.28, -0.3);
    g.add(b);
    barrel(b, 0, 0, 0, 1.05);
    for (let i = 0; i < 4; i++) box(g, 0.3, 0.02, 0.05, 'forest', Math.sin(i * 2) * 0.45, 0.01, Math.cos(i * 2) * 0.4, 0).rotation.y = i;
  },
  seal(g) {
    const c = tone('steel', 'slate', 0.45);
    ball(g, 0.36, c, 0, 0.26, 0, 1).scale.set(1.5, 0.75, 0.95);
    ball(g, 0.24, c, 0.45, 0.5, 0, 1).scale.set(0.95, 1.15, 0.95);
    ball(g, 0.12, tone('silver', 'steel', 0.3), 0.64, 0.46, 0, 1);
    box(g, 0.05, 0.045, 0.06, 'outline', 0.75, 0.49, 0, 0);
    for (const s of [-1, 1]) {
      box(g, 0.045, 0.06, 0.045, 'outline', 0.62, 0.58, s * 0.13, 0);
      box(g, 0.22, 0.05, 0.2, c, 0.2, 0.03, s * 0.36, 0).rotation.y = s * 0.4;
      box(g, 0.24, 0.05, 0.14, c, -0.66, 0.1, s * 0.11, 0).rotation.y = s * 0.45;
    }
  },
  crab(g) {
    const big = new THREE.Group();
    big.scale.setScalar(2.3);
    g.add(big);
    crabModel(big);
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
  /** null = drawn by the scene itself (the boat, a pool): only the box and the halo are here. */
  build: ((g: G, used: boolean) => void) | null;
  /** Hint light while new (a secret keeps quiet: a small glint only). */
  halo: number;
  state: ThingState | null;
  model: G | null;
  shake: number;
  leave: number;
}
export interface TideFind { slot: number; item: ThingId; x: number; z: number }
interface Find extends TideFind { model: G; landing: Landing }

const HALOS = 40;

export function createBeachThings(parent: THREE.Object3D, eventId: BeachEventId) {
  const b = SOUTH_BEACH;
  const root = new THREE.Group();
  root.name = 'beach-things';
  parent.add(root);
  const things = new Map<ThingKey, Thing>();
  const add = (key: ThingKey, at: { x: number; y: number }, build: Thing['build'], o: Partial<Thing> = {}): void =>
    void things.set(key, { key, x: at.x, z: at.y, y: feetY(at.x, at.y), half: 0.62, tall: 0.9, yaw: 0, build, halo: 1, state: null, model: null, shake: 0, leave: 0, ...o });
  for (const s of b.spots) add(`dig:${s.id}`, s, s.kind === 'mound' ? mound : s.kind === 'pool' ? null : (g, used) => (used ? planksLeft(g) : void crate(g, 0, 0, 0, 0.78, 0.3)), s.kind === 'pool' ? { half: 1, tall: 0.4 } : {});
  add('secret:rowboat', b.secrets.rowboat, null, { half: 1, tall: 0.8, halo: 0.45 });
  add('secret:strongbox', b.secrets.strongbox, (g, used) => chest(g, used, true), { yaw: -0.9, halo: 0.6 });
  add('secret:bell', b.secrets.bell, bell, { half: 0.75, tall: 2, yaw: 0.35, halo: 0.6 });
  add('cave', b.chest, (g, used) => chest(g, used, false), { yaw: -Math.PI / 2 });
  add('bottle', b.bottle, (g, used) => (used ? undefined : bottle(g)), { half: 0.6 });
  const ev = b.events.find((e) => e.id === eventId)!;
  add('event', ev, (g, used) => (used ? undefined : EVENT[eventId](g)), { half: 0.75, yaw: 0.5, y: 0 });

  // ---------- halos: one soft disc a thing ----------
  const N = 32;
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2);
    px.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, 1 - r) * 1.7))], (j * N + i) * 4);
  }
  const map = new THREE.DataTexture(px, N, N);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const haloMat = new THREE.MeshBasicMaterial({ color: hex('butter'), map, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haloMat, HALOS);
  halos.frustumCulled = false;
  halos.renderOrder = 2;
  root.add(halos);
  const m4 = new THREE.Matrix4();

  let finds: Find[] = [];
  const freed = (g: G): void => {
    g.removeFromParent();
    g.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
  };
  /** Low things keep only their light disc: a shadow would cost one more draw for each. */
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
      const halo = (x: number, y: number, z: number, size: number): void => {
        if (n >= HALOS || size <= 0) return;
        const s = size * (still ? 1 : 0.92 + 0.12 * Math.sin(t * 1.8 + x));
        halos.setMatrixAt(n++, m4.makeScale(s, 1, s).setPosition(x, y + 0.03, z));
      };
      for (const it of things.values()) {
        if (it.state === 'new' && it.halo > 0) halo(it.x, it.y, it.z, (it.half * 2 + 0.7) * it.halo);
        if (!it.model) continue;
        if (it.shake > 0) it.shake = Math.max(0, it.shake - dt / 0.24);
        it.model.rotation.z = still ? 0 : Math.sin(it.shake * Math.PI * 5) * 0.09 * it.shake;
        if (it.key === 'event' && it.state === 'new' && !still) {
          if (eventId === 'crab') it.model.position.x = it.x + Math.sin(Math.floor(t * 0.8) * 1.9) * 0.25;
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
        if (phase === 'resting' || phase === 'washed') halo(f.x, 0, f.z, 1.2);
      }
      halos.count = n;
      halos.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      for (const t of things.values()) if (t.model) freed(t.model);
      for (const f of finds) freed(f.model);
      halos.dispose();
      halos.geometry.dispose();
      haloMat.dispose();
      map.dispose();
      root.removeFromParent();
    },
  };
}
export type BeachThings3d = ReturnType<typeof createBeachThings>;
