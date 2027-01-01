// REALM LOOKS (B1 S3): the vertex colours of every realm kind. The base kinds (grass, terrain dirt and stone, lava, bedrock) keep the
// prototype's soft Endesga mixes; a placed block ("<id>", stairs "<id>@<f>") takes the colours of its room look (three/blocks/
// blockLooks.ts: top and base), so a block looks the same colour in a room and in the realm. Draws only.
import * as THREE from 'three';
import { isRoofKind, isStairKind, PALETTE, PALETTE_NAMES, type PaletteName, R_BEDROCK, R_DIRT, R_GRASS, R_LAVA, R_STONE, realmBlockId, realmShapeOf, stairFacing } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { REALM_TOY } from '../blocks/heightReads.ts';
import type { BlockColors, MeshLook, Rgb } from './realmMesher.ts';
import { JOIN_GLASS, JOIN_GROUND, JOIN_HEDGE, JOIN_PATH, JOIN_WAY } from './realmJoins.ts';
import { placedFindModel } from './wildFindsPlan.ts';
import { GROUND_EARTH, GROUND_OWN, GROUND_TURF, LAY_EARTH, LAY_GRASS, LAY_HEATH, LAY_LOW, LAY_MOSS } from './realmMeshCore.ts';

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
  [R_GRASS]: { top: mix(mix(rgb('lime'), rgb('green'), 0.22), rgb('butter'), 0.14 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35), sideTile: true },
  [R_DIRT]: { top: mix(rgb('oak'), rgb('sand'), 0.35 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35) },
  [R_STONE]: { top: mix(rgb('steel'), rgb('silver'), 0.25 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.4) },
  [R_LAVA]: { top: rgb('orange'), side: rgb('red') },
  [R_BEDROCK]: { top: mix(rgb('slate'), rgb('night'), 0.4), side: mix(rgb('slate'), rgb('night'), 0.55) },
};

/** Gen 2 terrain kinds (shared/src/realm/kinds.ts TERRAIN_ALIAS used to make them all read as dirt, stone or planks): each its own warm or cool read.
 * Sand = pale, path = warm tan, tilled = dark rich soil, moss = green over stone grey, heath = heather mauve (R22-PLACE; plum with tan read as red brick), cobble = lighter cool stone, fence = planks. */
const GEN2_COLORS: Readonly<Record<string, BlockColors>> = {
  't:sand': { top: mix(rgb('sand'), rgb('cream'), 0.3 + REALM_TOY.topLift), side: mix(rgb('sand'), rgb('tan'), 0.45) },
  't:path': { top: mix(rgb('sand'), rgb('tan'), 0.55 + REALM_TOY.topLift), side: mix(rgb('tan'), rgb('oak'), 0.5) },
  't:tilled': { top: mix(rgb('walnut'), rgb('oak'), 0.3 + REALM_TOY.topLift), side: mix(rgb('walnut'), rgb('oak'), 0.15) },
  't:moss': { top: mix(rgb('forest'), rgb('green'), 0.45 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.4) },
  't:heath': { top: mix(mix(rgb('plum'), rgb('orchid'), 0.35), rgb('silver'), 0.24 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('walnut'), 0.4) },
  't:cobble': { top: mix(rgb('silver'), rgb('steel'), 0.4 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.2) },
};

const FALLBACK: BlockColors = BASE_COLORS[R_STONE]!;
const byKind = new Map<string, BlockColors>();

/** The colours of a realm kind (palette string). */
export function kindColors(kind: string): BlockColors {
  let c = byKind.get(kind);
  if (c) return c;
  const id = realmBlockId(kind);
  if (GEN2_COLORS[kind]) c = GEN2_COLORS[kind]!;
  else if (kind === 't:dirt') c = BASE_COLORS[R_DIRT]!;
  else if (kind === 't:stone') c = BASE_COLORS[R_STONE]!;
  else if (kind === 'grass' || kind === 'dirt@grass') c = BASE_COLORS[R_GRASS]!;
  else if (kind === 'lava') c = BASE_COLORS[R_LAVA]!;
  else if (kind === 'bedrock') c = BASE_COLORS[R_BEDROCK]!;
  else if (id === 'dirt') c = BASE_COLORS[R_DIRT]!;
  else if (id === 'stone') c = BASE_COLORS[R_STONE]!;
  else if (id && isSeeThrough(id)) {
    // SH4: glass reads by its tint, so the sides lean toward the light top colour (a dark side over the ground behind looks muddy).
    const look = blockLook(id);
    // plum over green grass is olive grey: purple glass is a clear violet on the land
    const violet: Rgb | null = id === 'purple_glass' ? [0.42, 0.06, 0.75] : null;
    c = violet ? { top: violet, side: violet } : { top: rgb(look.top), side: mix(rgb(look.base), rgb(look.top), 0.4) };
  } else if (id) {
    const look = blockLook(id);
    c = { top: mix(rgb(look.top), rgb('cream'), REALM_TOY.topLift), side: rgb(look.base) };
  } else c = FALLBACK;
  byKind.set(kind, c);
  return c;
}

/** SH4: a block id drawn see-through (its look is the glass pattern with opacity under 1: clear glass and the stained glass). */
export function isSeeThrough(id: string): boolean {
  const l = blockLook(id);
  return l.pattern === 'glass' && l.opacity < 1;
}

/** The mesher's look of a grid's palette (read live: the palette grows when a new kind is placed). */
export function meshLookOf(palette: () => readonly string[]): MeshLook {
  return {
    color: (idx) => kindColors(palette()[idx] ?? 'air'),
    // SH4: clear and stained glass (the room look's glass pattern, see-through) mesh into the realm's transparent glass list.
    glass: (idx) => {
      const id = realmBlockId(palette()[idx] ?? 'air');
      return id !== null && isSeeThrough(id);
    },
    stair: (idx) => {
      const k = palette()[idx];
      return k !== undefined && isStairKind(k) ? stairFacing(Number(k.split('@')[1])) : null;
    },
    // SPLICE TREE S4: a grown slab ("<id>@h") is a half block, a post a pillar
    shape: (idx) => {
      const k = palette()[idx];
      if (k === undefined) return null;
      const sh = realmShapeOf(k);
      return sh === 'find' && !placedFindModel(k) ? null : sh; // BIG-LAND-4: a placed find draws as its model (wildFinds3d.ts)
    },
  };
}

const PATH_BLOCKS = new Set(['pale_gravel', 'cobblestone', 'grit']);
const WAY_KINDS = new Set(['t:path', 't:cobble']);
const GROUND_KINDS = new Set(['grass', 'dirt@grass', 'dirt', 't:dirt', 't:sand', 't:moss', 't:heath', 't:tilled']);

/** LAND BANK 25 DEC: the natural ground kinds and what their sides show. */
const BANK_KINDS: Readonly<Record<string, number>> = {
  grass: GROUND_EARTH, 'dirt@grass': GROUND_TURF, dirt: GROUND_OWN, 't:dirt': GROUND_EARTH, 't:path': GROUND_EARTH, 't:tilled': GROUND_EARTH, 't:moss': GROUND_TURF, 't:heath': GROUND_TURF,
  't:sand': GROUND_OWN, 't:clay': GROUND_OWN, 't:stone': GROUND_OWN,
};
/** LAND GROUND 26 DEC: the land's own ground in the order it lies over each other (groundLip.ts). Tilled soil keeps its straight beds. */
const LAY: Readonly<Record<string, number>> = {
  grass: LAY_GRASS, 'dirt@grass': LAY_GRASS, 't:moss': LAY_MOSS, 't:heath': LAY_HEATH, 't:path': LAY_EARTH, 't:dirt': LAY_EARTH, 't:sand': LAY_LOW, 't:clay': LAY_LOW, 't:stone': LAY_LOW, 't:cobble': LAY_LOW,
};
export const layOf = (kind: string): number => LAY[kind] ?? 0;
export const groundOf = (kind: string): number => BANK_KINDS[kind] ?? 0;
/** The sand under water. */
export const BED_COLOR: Rgb = mix(rgb('sand'), rgb('tan'), 0.35);

/** The frame round a pane: clear glass and ice in pale cut glass, stained glass in lead, a window in its own wood (like their painted faces). */
function glassFrame(id: string): Rgb {
  if (id === 'window_pane') return mix(rgb('walnut'), rgb('oak'), 0.45);
  return id === 'glass' || id === 'ice_crystal' ? mix(rgb('white'), rgb('sky'), 0.22) : mix(rgb('steel'), rgb('slate'), 0.4);
}

/** LAND JOINS 23 DEC (realmJoins.ts): how a kind joins its neighbours, and the colour of its frame, kerb or boards. */
export function joinOf(kind: string): { join: number; trim: Rgb } {
  const wood = mix(rgb('walnut'), rgb('oak'), 0.45);
  if (isRoofKind(kind)) return { join: 0, trim: kind.startsWith('slate_roof') ? mix(rgb('steel'), rgb('silver'), 0.35) : wood };
  if (WAY_KINDS.has(kind)) return { join: JOIN_WAY, trim: wood };
  if (GROUND_KINDS.has(kind)) return { join: JOIN_GROUND, trim: wood };
  if (PATH_BLOCKS.has(kind)) return { join: JOIN_PATH, trim: mix(rgb('silver'), rgb('steel'), 0.45) };
  if (kind === 'hedge_block' || kind === 't:hedge_block' || kind === 'firefly_hedge') return { join: JOIN_HEDGE, trim: wood };
  const id = kind.includes('@') || kind.startsWith('t:') ? null : realmBlockId(kind);
  return { join: id !== null && isSeeThrough(id) && realmShapeOf(kind) === null ? JOIN_GLASS : 0, trim: id && isSeeThrough(id) ? glassFrame(id) : wood };
}
