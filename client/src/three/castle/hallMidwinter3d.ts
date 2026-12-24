// MW7 THE GREAT HALL DRESSED FOR MIDWINTER (FIXLIST MW7): only while the season look is on (api.getSeason, 15 Dec - 5 Jan;
// ?season=midwinter shows it any day), in the same language as the square's festival dressing (squareFestival3d.ts: small dressed
// pines with a gold star, forest + green). Two stockings on the great hearth, two dressed pines by the thrones, two green Midwinter
// banners in the back corners, candle clusters on the four pillars. No garlands, wreaths or sprigs (owner, 24 Dec 2026).
// COST: plain meshes added to the hall's floor / wall groups BEFORE mergeStatic (hallProps3d.ts), so they bake into the one-mesh-per-
// material merge: only the new colours add calls (forest, green, crimson glow, gold glow; about +7 calls, about 3k triangles,
// castleTris.test.ts). No point lights: the bulbs and candle tips glow (emissive), the hearth stays the hall's one real light.
// Looks only: no rules, no numbers, no save. The wall part hides with the cut-away back wall (the wall group).
import type * as THREE from 'three';
import { castleLookup, type CastleScene } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { bx, cy, glow } from '../models/common.ts';

type Mat = THREE.Material;
const PINE = ['forest', 'green'] as const;
/** The bulbs in turn (gold, crimson, butter: the square's festival lights, the hall's own warm butter glow). */
const bulbs = (): Mat[] => [glow('gold', 1.8), glow('crimson', 1.6), glow('butter', 2)];

/** A small dressed pine in a walnut tub: three tiers, bulbs spiralling up, a gold star (the square's pine, sized for the hall). */
function pine(t: THREE.Object3D, x: number, z: number, s: number): void {
  cy(t, 0.24 * s, 0.2 * s, 0.26 * s, 'walnut', x, 0, z, 8);
  cy(t, 0.25 * s, 0.25 * s, 0.04 * s, 'gold', x, 0.2 * s, z, 8);
  const tiers: [number, number, number][] = [[0.5, 0.55, 0.28], [0.38, 0.5, 0.68], [0.25, 0.45, 1.04]];
  tiers.forEach(([r, h, y], k) => cy(t, 0.02, r * s, h * s, PINE[k % 2]!, x, y * s, z, 8));
  const lights = bulbs();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const y = (0.42 + (k / 9) * 0.92) * s;
    const r = (0.42 - (k / 9) * 0.3) * s;
    bx(t, 0.07, 0.07, 0.07, lights[k % lights.length]!, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0);
  }
  // The star: two crossed glowing slabs.
  for (const rz of [0, Math.PI / 4]) bx(t, 0.16 * s, 0.16 * s, 0.05, glow('gold', 1.8), x, 1.48 * s, z, 0).rotation.z = rz;
}

/** A Midwinter banner on the back wall: forest cloth, gold edges and band, a white six-armed star, a swallow tail. top = its rod. */
function banner(t: THREE.Object3D, x: number, top: number, z: number, h: number): void {
  bx(t, 0.9, 0.05, 0.05, 'gold', x, top, z + 0.03, 0);
  bx(t, 0.8, h, 0.03, 'forest', x, top - h, z + 0.05, 0);
  for (const s of [-1, 1]) bx(t, 0.05, h, 0.035, 'gold', x + s * 0.4, top - h, z + 0.05, 0);
  bx(t, 0.8, 0.07, 0.035, 'gold', x, top - 0.17, z + 0.06, 0);
  for (const s of [-1, 1]) bx(t, 0.4, 0.36, 0.03, 'forest', x + s * 0.2, top - h - 0.26, z + 0.05, 0).rotation.z = s * 0.5;
  // The star (snow on a winter night): three crossed bars and a gold heart.
  const cyM = top - h * 0.55;
  for (const rz of [0, Math.PI / 3, -Math.PI / 3]) bx(t, 0.05, 0.42, 0.02, 'white', x, cyM - 0.21, z + 0.075, 0).rotation.z = rz;
  bx(t, 0.08, 0.08, 0.025, 'gold', x, cyM - 0.04, z + 0.085, 0);
}

/** Three candles of different heights with glowing tips (no kit flame: a flame is a draw call each). */
function candles(t: THREE.Object3D, x: number, y: number, z: number): void {
  const set: [number, number, number][] = [[-0.11, 0, 0.26], [0.02, 0.05, 0.36], [0.13, -0.02, 0.18]];
  for (const [dx, dz, h] of set) {
    cy(t, 0.04, 0.045, h, 'cream', x + dx, y, z + dz, 6);
    bx(t, 0.035, 0.07, 0.035, glow('butter', 2), x + dx, y + h, z + dz, 0);
  }
}

/** Midwinter dressing of the hall: `floor` = merged with the floor pieces, `wall` = hides with the cut-away back wall. World units. */
export function dressHallMidwinter(floor: THREE.Object3D, wall: THREE.Object3D, scene: CastleScene): void {
  // The top-left cell of each piece of a type (items hold the anchor in px: the bottom centre of the footprint; these pieces face down).
  const at = (typeId: string): { x: number; z: number }[] => {
    const t = castleLookup(typeId);
    return scene.items.filter((i) => i.typeId === typeId).map((i) => ({ x: (i.x - t.w / 2) / U, z: (i.y - t.d) / U }));
  };
  const dais = at('hall_dais')[0];
  // Two dressed pines either side of the dais, in the free back cells by the armour.
  if (dais) {
    pine(floor, dais.x - 1.5, 0.48, 0.95);
    pine(floor, dais.x + 7.5, 0.48, 0.95);
  }
  // Midwinter banners in the two back corners.
  banner(wall, 0.55, 1.92, 0, 1.05);
  banner(wall, 17.45, 1.92, 0, 1.05);

  // The great hearth: two stockings.
  for (const h of at('hall_hearth')) {
    const cx = h.x + 1.5;
    // The stockings hang in front of the stone jambs (the firebox stays open), toes pointing outward.
    for (const dx of [-1.2, 1.2]) {
      bx(floor, 0.16, 0.3, 0.06, 'crimson', cx + dx, 1.0, 1.07, 0);
      bx(floor, 0.2, 0.08, 0.07, 'white', cx + dx, 1.25, 1.07, 0);
      bx(floor, 0.14, 0.1, 0.06, 'crimson', cx + dx + Math.sign(dx) * 0.08, 1.0, 1.07, 0);
    }
  }
  // The pillars: a candle cluster on the plinth.
  for (const p of at('hall_pillar')) {
    const x = p.x + 0.5;
    const z = p.z + 0.5;
    candles(floor, x - 0.2, 0.32, z + 0.32);
  }
}
