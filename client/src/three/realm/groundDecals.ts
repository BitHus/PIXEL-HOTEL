// GROUND DECALS (ST3-4, docs/RESEARCH-STYLE-3DEC.md): the PURE part. A few tiny flat things on the top faces of the land (tufts and flower
// specks on grass, pebbles on dirt, sand and stone) so a big green or grey field is not one flat colour. Placement is a hash of (seed, x, z)
// only: it never moves, never reads a clock or Math.random, and the same land always gets the same decals. No decal on paths, tilled soil,
// placed blocks, stairs, under a plant, on or next to a plot (tavern, way down, pond, the doorstep) or where something lies above the
// surface. groundDecals3d.ts turns the list into one merged mesh per chunk. The terrain's own per-block tone jitter is
// blocks/heightReads.ts toneJitter (already in the chunk vertex colours); decals add a per-decal tone on top of that.
import { getCell, R_AIR, R_WATER, REALM_CHUNK, REALM_POND_WATER_TOP, tavernPlot, topSolid, type RealmGrid } from '@pixel-hotel/shared';
import { BANK_AROUND, bankAt } from './landBank.ts';
import { groundOf, layOf } from './realmLooks.ts';
import { LAY_HEATH } from './realmMeshCore.ts';

export type DecalKind = 'tuft' | 'flower' | 'pebble' | 'stone';
export type DecalGround = 'grass' | 'dirt' | 'sand' | 'stone';

export interface Decal {
  kind: DecalKind;
  /** World position of the decal's centre ON the top face (y = the block's top). */
  x: number;
  y: number;
  z: number;
  /** Turn around the vertical axis, radians. */
  rot: number;
  /** Size multiplier 0.8..1.2; a tuft in the middle of a drift grows to 1.9 (tall grass). A shore stone: its radius in blocks. */
  scale: number;
  /** Tone multiplier 0.9..1.1 (a half-step of the ramp). */
  tone: number;
  /** Which of the kind's 3 colours (flower: 0 white, 1 yellow, 2 pink; others: a variant of green or grey). */
  variant: number;
}

/** How often a ground gets a decal (per top face) and the mix of kinds (weights add to 1). Grass about 1 in 6, dirt 1 in 10, stone and sand 1 in 12. */
export const DECAL_RATES: Readonly<Record<DecalGround, { rate: number; mix: readonly (readonly [DecalKind, number])[] }>> = {
  grass: { rate: 1 / 6, mix: [['tuft', 0.55], ['flower', 0.3], ['pebble', 0.15]] },
  dirt: { rate: 1 / 10, mix: [['pebble', 0.6], ['tuft', 0.4]] },
  sand: { rate: 1 / 12, mix: [['pebble', 1]] },
  stone: { rate: 1 / 12, mix: [['pebble', 1]] },
};

/** The decal ground of a realm kind, or null (path, tilled soil, lava, placed blocks, stairs...). The land's own ground has the 't:' prefix
 *  (shared realm/grid.ts; only grass has none); without it the name is a block a player placed, and that stays clean. */
export function decalGround(kind: string): DecalGround | null {
  switch (kind) {
    case 'grass':
    case 't:moss':
    case 't:heath':
      return 'grass';
    case 't:dirt':
      return 'dirt';
    case 't:sand':
      return 'sand';
    case 't:stone':
    case 't:cobble':
      return 'stone';
    default:
      return null;
  }
}

/** A stable 0..1 hash of a cell and a salt (never changes: a decal never moves). */
export function decalHash(seed: number, x: number, z: number, salt: number): number {
  let h = Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 83492791) ^ Math.imul(((seed | 0) + Math.imul(salt, 40503)) | 0, 19349663);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * R22-PLACE MEADOWS: how thick the little things stand on grass at (x, z), 0.15..2.2 with a mean near 1: they grow in drifts of about six
 * blocks with calm grass between them, not evenly like confetti. The rate of DECAL_RATES stays the mean.
 */
export function meadowShare(seed: number, x: number, z: number): number {
  const S = 6;
  const gx = Math.floor(x / S);
  const gz = Math.floor(z / S);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const fx = ease(x / S - gx);
  const fz = ease(z / S - gz);
  const at = (i: number, j: number): number => decalHash(seed, i, j, 77);
  const a = at(gx, gz) + (at(gx + 1, gz) - at(gx, gz)) * fx;
  const b = at(gx, gz + 1) + (at(gx + 1, gz + 1) - at(gx, gz + 1)) * fx;
  const n = a + (b - a) * fz;
  return 0.15 + 2.05 * ease(Math.max(0, Math.min(1, (n - 0.3) / 0.45)));
}

/** The decals of ONE top face (0 or 1: at most one per cell keeps it calm). `y` = the block's top height. */
export function decalsForCell(seed: number, x: number, z: number, y: number, ground: DecalGround): Decal[] {
  const spec = DECAL_RATES[ground];
  if (decalHash(seed, x, z, 1) >= spec.rate * (ground === 'grass' ? meadowShare(seed, x, z) : 1)) return [];
  let r = decalHash(seed, x, z, 2);
  let kind: DecalKind = spec.mix[spec.mix.length - 1]![0];
  for (const [k, w] of spec.mix) {
    if (r < w) {
      kind = k;
      break;
    }
    r -= w;
  }
  return [
    {
      kind,
      x: x + 0.2 + decalHash(seed, x, z, 3) * 0.6,
      y,
      z: z + 0.2 + decalHash(seed, x, z, 4) * 0.6,
      rot: decalHash(seed, x, z, 5) * Math.PI * 2,
      scale: 0.8 + decalHash(seed, x, z, 6) * 0.4 + (kind === 'tuft' ? Math.max(0, meadowShare(seed, x, z) - 1.2) * 0.7 : 0),
      tone: 0.9 + decalHash(seed, x, z, 7) * 0.2,
      variant: Math.min(2, Math.floor(decalHash(seed, x, z, 8) * 3)),
    },
  ];
}

/**
 * Every decal of one column chunk. `plantHosts` = the realm's plant keys ("x,y,z" of the host block): a planted cell stays bare.
 * Pure on the grid; the same grid always gives the same list, in x then z order.
 */
export function decalsForChunk(g: RealmGrid, cx: number, cz: number, plantHosts: ReadonlySet<string>): Decal[] {
  const out: Decal[] = [];
  const plots = tavernPlot({ gen: g.gen, seed: g.seed, size: g.size });
  const blocked = (x: number, z: number): boolean => {
    for (const r of [plots.tavern, plots.shaft, plots.pond]) if (x >= r.x0 - 1 && x < r.x0 + r.w + 1 && z >= r.z0 - 1 && z < r.z0 + r.d + 1) return true;
    return Math.abs(x - plots.door.x) <= 2 && Math.abs(z - plots.door.z) <= 2;
  };
  for (let x = cx * REALM_CHUNK; x < (cx + 1) * REALM_CHUNK; x++) {
    for (let z = cz * REALM_CHUNK; z < (cz + 1) * REALM_CHUNK; z++) {
      if (x < g.x0 || z < g.z0 || x >= g.x0 + g.size || z >= g.z0 + g.size) continue;
      const y = topSolid(g, x, z);
      if (y < 0 || getCell(g, x, y + 1, z) !== R_AIR) continue;
      const ground = decalGround(g.palette[getCell(g, x, y, z)] ?? '');
      if (!ground || plantHosts.has(`${x},${y},${z}`) || blocked(x, z)) continue;
      out.push(...decalsForCell(g.seed, x, z, y + 1, ground));
    }
  }
  return out;
}

/**
 * LAND GROUND 26 DEC (sheet landgrond.png): round stones in a row along the waterline where grass, moss or heath runs into still water
 * (landBank.ts draws that slope; a stone lies exactly where it goes under). A sandy shore stays a beach: only now and then one small stone.
 * Pure on the grid and its seed, like the decals: a dug or filled cell only changes its own shore.
 */
export function shoreStonesForChunk(g: RealmGrid, cx: number, cz: number): Decal[] {
  const out: Decal[] = [];
  const kinds = g.palette.map((k) => (groundOf(k) ? (layOf(k) >= LAY_HEATH ? 2 : 1) : 0));
  for (let x = cx * REALM_CHUNK; x < (cx + 1) * REALM_CHUNK; x++)
    for (let z = cz * REALM_CHUNK; z < (cz + 1) * REALM_CHUNK; z++) {
      if (x < g.x0 || z < g.z0 || x >= g.x0 + g.size || z >= g.z0 + g.size) continue;
      for (let y = 1; y < g.h - 1; y++) {
        if (getCell(g, x, y, z) !== R_WATER || getCell(g, x, y + 1, z) !== R_AIR) continue;
        const near = BANK_AROUND.map(([dx, dz]) => kinds[getCell(g, x + dx, y, z + dz)] ?? 0);
        if (!near.some(Boolean)) continue;
        const land = near.map(Boolean);
        const at4 = (dx: number, dz: number): boolean => land[BANK_AROUND.findIndex(([p, q]) => p === dx && q === dz)]!;
        /** A ditch one block wide: small stones with gaps, or the two rows would hide the water. */
        const tight = (at4(1, 0) && at4(-1, 0)) || (at4(0, 1) && at4(0, -1));
        /** A stone on the way from the point (u, v) at the land's edge, along (du, dv), where the bank meets the water. */
        const put = (u: number, v: number, du: number, dv: number, salt: number, r: number): void => {
          for (let d = 0.02; d < 0.62; d += 0.03) {
            if (bankAt(land, x, z, u + du * d, v + dv * d, REALM_POND_WATER_TOP).out < 0) continue;
            const k = d - 0.03 + (decalHash(g.seed, x, z, salt) - 0.5) * 0.08;
            out.push({ kind: 'stone', x: x + u + du * k, y: y + REALM_POND_WATER_TOP, z: z + v + dv * k, rot: decalHash(g.seed, x, z, salt + 1) * Math.PI * 2, scale: r, tone: 0.92 + decalHash(g.seed, x, z, salt + 2) * 0.16, variant: Math.min(2, Math.floor(decalHash(g.seed, x, z, salt + 3) * 3)) });
            return;
          }
        };
        BANK_AROUND.forEach(([dx, dz], i) => {
          const h = (n: number): number => decalHash(g.seed, x, z, 100 + i * 20 + n);
          if (!near[i]) return;
          const beach = near[i] === 1;
          if (dx && dz) {
            // a corner of the land sticks out into this cell
            if (!at4(dx, 0) && !at4(0, dz) && !beach) put(dx > 0 ? 1 : 0, dz > 0 ? 1 : 0, -dx * 0.707, -dz * 0.707, 101 + i * 20, 0.15 + 0.05 * h(9));
            return;
          }
          if (beach) {
            if (h(0) < 0.12) put(dx ? (dx > 0 ? 1 : 0) : 0.3 + 0.4 * h(1), dz ? (dz > 0 ? 1 : 0) : 0.3 + 0.4 * h(1), -dx, -dz, 102 + i * 20, 0.09 + 0.05 * h(2));
            return;
          }
          let at = 0.02 + 0.08 * h(3);
          for (let n = 0; n < 4; n++) {
            const r = (0.1 + 0.1 * h(4 + n)) * (tight ? 0.55 : 1);
            at += r * 0.9;
            if (at > 0.98) break;
            if (h(12 + n) > (tight ? 0.45 : 0.1)) put(dx ? (dx > 0 ? 1 : 0) : at, dz ? (dz > 0 ? 1 : 0) : at, -dx, -dz, 104 + i * 20 + n * 4, r);
            at += r * 0.9;
          }
        });
      }
    }
  return out;
}
