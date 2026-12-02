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
  [R_GRASS]: { top: mix(rgb('lime'), rgb('cream'), 0.12 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35), sideTile: true },
  [R_DIRT]: { top: mix(rgb('oak'), rgb('sand'), 0.35 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35) },
  [R_STONE]: { top: mix(rgb('steel'), rgb('silver'), 0.25 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.4) },
  [R_LAVA]: { top: rgb('orange'), side: rgb('red') },
  [R_BEDROCK]: { top: mix(rgb('slate'), rgb('night'), 0.4), side: mix(rgb('slate'), rgb('night'), 0.55) },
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
