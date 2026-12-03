// WG8 POND FISH CUE (3D): a few dark fish shadows drift in a stocked pond (one per stocked kind, bigger for rarer kinds). They are flat dark
// ovals just under the water surface (the water is see-through), swimming a slow seeded walk from column to column of THEIR pond. Nothing
// here decides anything: the stock is the shared rules' (shared/src/realm/pondStock.ts); the client asks api.getStockedPonds() now and then.
// The pure part (pondFishPath, shadowAt) is tested in pondFish3d.test.ts. Reduced motion: the shadows stand still.
import * as THREE from 'three';
import { getCatchType, seededRng, type GameAPI } from '@pixel-hotel/shared';
import { WATER_TOP } from './water3d.ts';

/** The walk has this many steps out (then the same back, so the loop has no jump). */
export const FISH_WALK_STEPS = 24;
/** Seconds a fish takes for one step (cell to cell). */
export const FISH_STEP_S = 3.2;
/** Shadow length (blocks) by rank. */
export const FISH_SHADOW_LEN = { common: 0.42, rare: 0.52, ultra_rare: 0.64, legendary: 0.64 } as const;
/** How far under the surface the shadows swim. */
const SHADOW_DEPTH = 0.14;
/** The client asks for the ponds this often (s). */
const REFRESH_S = 2.5;

export interface PondColumn {
  x: number;
  y: number;
  z: number;
}

/** A closed walk over the columns of a pond for fish `seed`: a seeded random walk to neighbouring columns, then back the same way. */
export function pondFishPath(columns: readonly PondColumn[], seed: number): PondColumn[] {
  if (columns.length === 0) return [];
  const rng = seededRng(seed);
  const at = new Map(columns.map((c) => [`${c.x},${c.z}`, c]));
  let cur = columns[Math.floor(rng() * columns.length)]!;
  const out: PondColumn[] = [cur];
  for (let i = 0; i < FISH_WALK_STEPS; i++) {
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => at.get(`${cur.x + dx!},${cur.z + dz!}`)).filter((c): c is PondColumn => !!c);
    if (near.length > 0) cur = near[Math.floor(rng() * near.length)]!;
    out.push(cur);
  }
  return [...out, ...out.slice(1, -1).reverse()];
}

/** Where a fish is at time `t` s: eased between the walk's columns (a smooth swim), with a small side wiggle, and its heading (radians, xz). */
export function shadowAt(path: readonly PondColumn[], t: number, phase = 0): { x: number; y: number; z: number; heading: number } | null {
  if (path.length === 0) return null;
  const u = (t / FISH_STEP_S + phase) % path.length;
  const i = Math.floor(u);
  const a = path[i]!;
  const b = path[(i + 1) % path.length]!;
  const f = u - i;
  const e = f * f * (3 - 2 * f);
  const wig = Math.sin(t * 1.3 + phase * 7) * 0.08;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const x = a.x + 0.5 + dx * e + (dz !== 0 ? wig : 0);
  const z = a.z + 0.5 + dz * e + (dx !== 0 ? wig : 0);
  const moving = dx !== 0 || dz !== 0;
  return { x, y: a.y + (b.y - a.y) * e, z, heading: moving ? Math.atan2(dx, dz) : Math.sin(t * 0.4 + phase) * 0.6 };
}

/** Hash of a fish id and index to a path seed (pure). */
export const fishSeed = (id: string, i: number): number => {
  let h = 0x811c9dc5 ^ i;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 0x01000193);
  return h >>> 0;
};

export interface PondFish3d {
  group: THREE.Group;
  update(t: number): void;
  dispose(): void;
}

export function createPondFish3d(api: Pick<GameAPI, 'getStockedPonds'>, opts: { calm?: boolean } = {}): PondFish3d {
  const group = new THREE.Group();
  group.name = 'pondFish';
  const geo = new THREE.CircleGeometry(0.5, 14);
  geo.rotateX(-Math.PI / 2);
  geo.scale(0.5, 1, 1); // a slim oval, long axis along z
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x0e1a2b), transparent: true, opacity: 0.5, depthWrite: false });
  let fish: { mesh: THREE.Mesh; path: PondColumn[]; phase: number }[] = [];
  let sig = '';
  let nextAsk = 0;
  let asking = false;
  let dead = false;

  async function ask(): Promise<void> {
    asking = true;
    try {
      const ponds = await api.getStockedPonds();
      if (dead) return;
      const next = JSON.stringify(ponds);
      if (next === sig) return;
      sig = next;
      for (const f of fish) group.remove(f.mesh);
      fish = [];
      for (const p of ponds)
        p.kinds.forEach((id, i) => {
          const path = pondFishPath(p.columns, fishSeed(id, i));
          if (path.length === 0) return;
          const len = FISH_SHADOW_LEN[getCatchType(id).rank];
          const mesh = new THREE.Mesh(geo, mat);
          mesh.scale.set(len, 1, len);
          mesh.renderOrder = 2;
          group.add(mesh);
          fish.push({ mesh, path, phase: ((fishSeed(id, i) % 97) / 97) * path.length });
        });
    } finally {
      asking = false;
    }
  }

  return {
    group,
    update(t: number): void {
      if (!asking && t >= nextAsk) {
        nextAsk = t + REFRESH_S;
        void ask();
      }
      for (const f of fish) {
        const s = shadowAt(f.path, opts.calm ? 0 : t, f.phase);
        if (!s) continue;
        f.mesh.position.set(s.x, s.y + WATER_TOP - SHADOW_DEPTH, s.z);
        f.mesh.rotation.y = s.heading;
      }
    },
    dispose(): void {
      dead = true;
      geo.dispose();
      mat.dispose();
    },
  };
}
