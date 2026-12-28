// TAVERN 24 DEC (sheets herberg-zaal, herberg-bar): the materials of the ONE medieval tavern. In-between shades (allowed for 3D materials):
// deep brown beams, a brown oak panelling, honey boards and cool grey fieldstone, so floor, wall, timber and stone are told apart at a glance.
// Everything used to be walnut, oak and tan: one red-orange family. Plain materials: they fold into the room's one house batch
// (houseMaterial.ts) and `pat` says what is painted on them, so a tone costs no draw call and no triangle.
import * as THREE from 'three';
import { PAT } from '../../nature/paint3d.ts';

export function tone(color: string, pat = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
  m.userData.pat = pat;
  return m;
}

/** Old oak timber: posts, wall plates, mantels. */
export const BEAM = tone('#69462f', PAT.planks);
/** The rail over the panelling, frames, shelves: the same oak, worn lighter. */
export const RAIL = tone('#94683f', PAT.planks);
/** The panelling under the rail: old brown oak, a step lighter than the beams (28 Dec: the red elm jumped out). */
export const PANEL = tone('#745039', PAT.planks);
/** Window shutters: the same oak with the last of a dull red paint. */
export const SHUTTER = tone('#6e463a', PAT.planks);
/** Door leaves and other joinery. */
export const BOARD = tone('#8a5a38', PAT.planks);
export const BOARD_LIT = tone('#a87446', PAT.planks);
/** Fieldstone: footings, hearth, door arches, window surrounds. */
export const STONE = tone('#8e8e90', PAT.stone);
export const STONE_LIT = tone('#a8a7a6');
/** The kitchen's own wall foot (24 Dec): brown sandstone, one with its floor; the grey one went blue away from the fire. */
export const SANDSTONE = tone('#957a5c', PAT.stone);
export const SANDSTONE_LIT = tone('#ae9372');
/** The foundation under a room with land round it (27 Dec): it lies in the room's blue shade, so it is painted much warmer than it shows. */
export const FOOTING = tone('#d3b48a', PAT.stone);
export const STONE_DARK = tone('#74747a');
/** Fired red stone: the ring of the cellar's stair door, nothing else. */
export const BRICK = tone('#8a4a3a');
export const BRICK_LIT = tone('#a05c48');
/** Blackened iron: bands, hinges, brackets. */
export const IRON = tone('#474c5a');
export const IRON_LIT = tone('#7d8494');
/** Inlay in the hall floor. */
export const INLAY = tone('#7d5638');
