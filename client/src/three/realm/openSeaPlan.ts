// R22-PLACE (22 Dec) THE OPEN SEA round your land, the PURE part: the land used to stop as a cut slab in the sky. Now the sea runs on to
// the haze (a flat ring of the same water, openSeaQuads) with small islets in it (isletSpots): bare rocks and sandbanks close by, wooded
// islands (a forest rim) further out, so every camera angle has something behind the coast. Look only: nothing here is terrain, nothing can be
// reached, no save. Everything is a hash of the land's seed. openSea3d.ts draws it.
import { islandGen, type RealmGrid } from '@pixel-hotel/shared';

/** The land's window on the ground. */
export type SeaWindow = Pick<RealmGrid, 'x0' | 'z0' | 'size' | 'seed' | 'gen'>;

export const OPEN_SEA = {
  /** How far the sea runs past the window (the fog is full about 32 blocks behind the avatar; the near side needs the screen's depth). */
  reach: 64,
  /** The ring lies this far under the land's own sea (the wave lifts and drops that one) and runs this far in under it: no crack. */
  sink: 0.05,
  under: 0.6,
  /** One islet about every this many blocks of coast, per ring. */
  nearEvery: 10,
  farEvery: 20,
  /** Triangles of one side's islets (they are drawn only when that side is in view). */
  sideTrisMax: 21_000,
} as const;

export interface SeaQuad {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** The side that meets the land's cliff (a foam line): +x, -x, +z, -z. */
  shore: readonly [number, number, number, number];
}

const NONE = [0, 0, 0, 0] as const;

/** The flat water round the window. An island with its own sea (gen 2 and 4) runs on without a line; an older land gets a foam line at its foot. */
export function openSeaQuads(w: SeaWindow): SeaQuad[] {
  const R = OPEN_SEA.reach;
  const a = w.x0;
  const b = w.x0 + w.size;
  const c = w.z0;
  const d = w.z0 + w.size;
  if (islandGen(w.gen)) {
    const u = OPEN_SEA.under;
    return [
      { x0: a - R, z0: c - R, x1: b + R, z1: c + u, shore: NONE },
      { x0: a - R, z0: d - u, x1: b + R, z1: d + R, shore: NONE },
      { x0: a - R, z0: c + u, x1: a + u, z1: d - u, shore: NONE },
      { x0: b - u, z0: c + u, x1: b + R, z1: d - u, shore: NONE },
    ];
  }
  return [
    { x0: a, z0: c - 1, x1: b, z1: c, shore: [0, 0, 1, 0] },
    { x0: a, z0: d, x1: b, z1: d + 1, shore: [0, 0, 0, 1] },
    { x0: a - 1, z0: c, x1: a, z1: d, shore: [1, 0, 0, 0] },
    { x0: b, z0: c, x1: b + 1, z1: d, shore: [0, 1, 0, 0] },
    ...[a - 1, b].flatMap((x) => [c - 1, d].map((z) => ({ x0: x, z0: z, x1: x + 1, z1: z + 1, shore: NONE }))),
    { x0: a - R, z0: c - R, x1: b + R, z1: c - 1, shore: NONE },
    { x0: a - R, z0: d + 1, x1: b + R, z1: d + R, shore: NONE },
    { x0: a - R, z0: c - 1, x1: a - 1, z1: d + 1, shore: NONE },
    { x0: b + 1, z0: c - 1, x1: b + R, z1: d + 1, shore: NONE },
  ];
}

/** A stable 0..1 hash of whole numbers. */
export function seaHash(seed: number, a: number, b: number): number {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(a | 0, 668265263) + Math.imul(b | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export type IsletKind = 'rock' | 'sand' | 'green' | 'pines';
export interface Islet {
  kind: IsletKind;
  /** Middle column. */
  x: number;
  z: number;
  /** Reach in columns. */
  r: number;
  /** 0 = -z, 1 = +x, 2 = +z, 3 = -x (the side of the land it lies off). */
  side: 0 | 1 | 2 | 3;
  id: number;
}

/** The islets off every side: a near ring of rocks and sandbanks, a far ring of green islands. Never closer than 3 blocks to the land. */
export function isletSpots(w: SeaWindow): Islet[] {
  const out: Islet[] = [];
  let id = 0;
  for (const side of [0, 1, 2, 3] as const) {
    const ring = (every: number, off: (h: number) => number, pick: (h: number) => { kind: IsletKind; r: number }): void => {
      const n = Math.max(2, Math.round((w.size + 16) / every));
      for (let i = 0; i < n; i++) {
        const s = ++id;
        const along = -8 + ((i + 0.2 + 0.6 * seaHash(w.seed, s, 1)) * (w.size + 16)) / n;
        const p = pick(seaHash(w.seed, s, 2));
        const o = Math.round(3 + p.r + off(seaHash(w.seed, s, 3)));
        const [x, z] = side === 0 ? [along, -o] : side === 1 ? [w.size + o, along] : side === 2 ? [along, w.size + o] : [-o, along];
        out.push({ ...p, x: Math.round(w.x0 + x), z: Math.round(w.z0 + z), side, id: s });
      }
    };
    ring(OPEN_SEA.nearEvery, (h) => h * 5, (h) => (h < 0.5 ? { kind: 'rock', r: 1 } : h < 0.8 ? { kind: 'sand', r: 2 } : { kind: 'green', r: 3 }));
    ring(OPEN_SEA.farEvery, (h) => 10 + h * 11, (h) => (h < 0.5 ? { kind: 'green', r: 4 } : { kind: 'pines', r: 5 }));
  }
  return out;
}

/** The height of an islet column (blocks over the water; -1 = open water): a round dome with a ragged edge. */
export function isletHeight(seed: number, i: Islet, dx: number, dz: number): number {
  const n = seaHash(seed, i.id * 64 + dx, dz);
  const d = Math.hypot(dx, dz) / (i.r + 0.35);
  const v = 1 - d * d + (n - 0.5) * 0.3;
  if (i.kind === 'rock') return Math.max(Math.abs(dx), Math.abs(dz)) <= 1 ? 0 : -1; // its room only: openSea3d draws round boulders
  if (dx === 0 && dz === 0) return i.kind === 'sand' ? 1 : 2;
  if (v < 0.1) return -1;
  if (i.kind === 'sand') return v > 0.66 ? 1 : 0; // a cay: a green heart on the sand
  return v > 0.6 ? 2 : v > 0.22 ? 1 : 0;
}
