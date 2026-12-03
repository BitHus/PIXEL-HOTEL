// REALM LOOKS (B1 S3): the vertex colours of every realm kind. The base kinds (grass, terrain dirt and stone, lava, bedrock) keep the
// prototype's soft Endesga mixes; a placed block ("<id>", stairs "<id>@<f>") takes the colours of its room look (three/blocks/
// blockLooks.ts: top and base), so a block looks the same colour in a room and in the realm. Draws only.
import * as THREE from 'three';
import { isStairKind, PALETTE, PALETTE_NAMES, type PaletteName, R_BEDROCK, R_DIRT, R_GRASS, R_LAVA, R_STONE, realmBlockId, stairFacing } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { REALM_TOY } from '../blocks/heightReads.ts';
import type { BlockColors, MeshLook, Rgb } from './realmMesher.ts';

export function rgb(n: PaletteName): Rgb {
  // THREE.Color reads a hex as sRGB and stores it in the linear working space (what vertex colours need).
  const c = new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!);
  return [c.r, c.g, c.b];
}
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** The base kinds: Endesga 32 colours only (shared/palette.ts), softened by mixing two neighbours of a ramp. */
export const BASE_COLORS: Readonly<Record<number, BlockColors>> = {
  // R4 (2 Dec): the grass top leans to green + butter (was lime + cream) so the oak / birch crowns (forest, green, lime: models/trees.ts LEAF) stand off it.
  [R_GRASS]: { top: mix(mix(mix(rgb('lime'), rgb('green'), 0.22), rgb('butter'), 0.14), rgb('cream'), REALM_TOY.topLift * 0.5), side: mix(rgb('oak'), rgb('clay'), 0.35), sideTile: true },
  [R_DIRT]: { top: mix(rgb('oak'), rgb('sand'), 0.35 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35) },
  [R_STONE]: { top: mix(rgb('steel'), rgb('silver'), 0.25 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.4) },
  [R_LAVA]: { top: rgb('orange'), side: rgb('red') },
  [R_BEDROCK]: { top: mix(rgb('slate'), rgb('night'), 0.4), side: mix(rgb('slate'), rgb('night'), 0.55) },
};

const DIRT_SIDE = mix(rgb('oak'), rgb('clay'), 0.35);
const lift = (c: Rgb, t = 0): Rgb => mix(c, rgb('cream'), t + REALM_TOY.topLift);

/** GEN 2 terrain kinds (shared grid.ts REALM_GEN2_KINDS): their own look, checked BEFORE the break alias (kinds.ts TERRAIN_ALIAS turns sand, path, tilled,
 * moss and heath into dirt, cobble into stone, fence into planks: without this they all drew as dirt). Endesga mixes only. Draws only. */
export const GEN2_COLORS: Readonly<Record<string, BlockColors>> = {
  't:sand': { top: lift(mix(rgb('sand'), rgb('butter'), 0.4), 0.22), side: mix(rgb('sand'), rgb('tan'), 0.45) },
  't:path': { top: lift(mix(rgb('tan'), rgb('sand'), 0.3), 0.08), side: DIRT_SIDE },
  't:tilled': { top: mix(rgb('walnut'), rgb('oak'), 0.42), side: mix(rgb('walnut'), rgb('oak'), 0.6) },
  't:moss': { top: lift(mix(mix(rgb('green'), rgb('forest'), 0.3), rgb('oak'), 0.12)), side: DIRT_SIDE },
  't:heath': { top: lift(mix(mix(rgb('plum'), rgb('green'), 0.4), rgb('orchid'), 0.2)), side: DIRT_SIDE },
  't:cobble': { top: lift(mix(mix(rgb('silver'), rgb('steel'), 0.55), rgb('tan'), 0.12)), side: mix(rgb('steel'), rgb('slate'), 0.5) },
  't:fence': { top: lift(mix(rgb('walnut'), rgb('oak'), 0.55)), side: mix(rgb('walnut'), rgb('oak'), 0.3) },
};

const FALLBACK: BlockColors = BASE_COLORS[R_STONE]!;
const byKind = new Map<string, BlockColors>();

/** The colours of a realm kind (palette string). */
export function kindColors(kind: string): BlockColors {
  let c = byKind.get(kind);
  if (c) return c;
  const id = realmBlockId(kind);
  if (kind === 't:dirt') c = BASE_COLORS[R_DIRT]!;
  else if (kind === 't:stone') c = BASE_COLORS[R_STONE]!;
  else if (kind === 'grass') c = BASE_COLORS[R_GRASS]!;
  else if (kind === 'lava') c = BASE_COLORS[R_LAVA]!;
  else if (kind === 'bedrock') c = BASE_COLORS[R_BEDROCK]!;
  else if (GEN2_COLORS[kind]) c = GEN2_COLORS[kind];
  else if (id === 'dirt') c = BASE_COLORS[R_DIRT]!;
  else if (id === 'stone') c = BASE_COLORS[R_STONE]!;
  else if (id) {
    const look = blockLook(id);
    c = { top: mix(rgb(look.top), rgb('cream'), REALM_TOY.topLift), side: rgb(look.base) };
  } else c = FALLBACK;
  byKind.set(kind, c);
  return c;
}

/** The mesher's look of a grid's palette (read live: the palette grows when a new kind is placed). */
export function meshLookOf(palette: () => readonly string[]): MeshLook {
  return {
    color: (idx) => kindColors(palette()[idx] ?? 'air'),
    stair: (idx) => {
      const k = palette()[idx];
      return k !== undefined && isStairKind(k) ? stairFacing(Number(k.split('@')[1])) : null;
    },
  };
}
