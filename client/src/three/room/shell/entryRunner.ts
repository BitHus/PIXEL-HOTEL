import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, floorStyleAt, rectInsideFloor, type PaletteName, type Room } from '@pixel-hotel/shared';
import { mat } from '../../kit.ts';

// BIG-TAV-0 (20 Dec): the lozenge yarn is rust, not pure red (madder house rug, ART-TAVERN-STYLE 2).
// Thirteen stitches across, mirrored from the barrel's middle hoop to the other end.
const yarn: Record<string, PaletteName> = { '.': 'crimson', r: 'rust', g: 'gold', b: 'butter', w: 'walnut', o: 'clay' };
const half = [
  '.............',
  '......g......',
  '.....grg.....',
  '....grrrg....',
  '...grrgrrg...',
  '..grrgbgrrg..',
  '...grrgrrg...',
  '....grrrg....',
  '.....grg.....',
  '......g......',
  '.............',
  '.....rrr.....',
  '....rgggr....',
  '...rgggggr...',
  '..rgwogowgr..',
  '.rgwbbbbbwgr.',
  'rgwogooogowgr',
];
const weave = [...half, 'gwoogooogoowg', ...[...half].reverse()];

/** One flat weave through the threshold. Only use the plain mat when this returns false. */
export function buildEntryRunner(room: Room, stat: THREE.Group): boolean {
  if (room.kind !== 'shop' || room.shape !== 'square_shop' || room.floorStyle !== 'bare') return false;
  const x = doorX(room) / BUILD_CELL - 1;
  const z = doorY(room) / BUILD_CELL - 5;
  if (!rectInsideFloor(room, { x: x * BUILD_CELL, y: z * BUILD_CELL, w: 2 * BUILD_CELL, h: 5 * BUILD_CELL })) return false;
  for (let c = x; c < x + 2; c++) for (let r = z; r < z + 5; r++) {
    if (room.floorCells?.[c + ',' + r] !== undefined || floorStyleAt(room, c, r) !== 'bare') return false;
  }

  // Pack runs of thread into coplanar quads. The static palette merge absorbs the thread colours.
  const groups = new Map<PaletteName, number[]>();
  function strip(colour: PaletteName, u: number, v: number, width: number, depth: number) {
    let points = groups.get(colour);
    if (!points) groups.set(colour, points = []);
    const l = u / 10, r = (u + width) / 10, t = v / 8, b = (v + depth) / 8;
    points.push(l, 0, t, l, 0, b, r, 0, t, r, 0, t, l, 0, b, r, 0, b);
  }
  for (const edge of [0, 16]) {
    strip('crimson', edge, 1, 1, 37);
    strip('gold', edge + 1, 1, 1, 37);
    strip('crimson', edge + 2, 1, 1, 37);
  }
  for (const end of [0, 38]) {
    for (let u = 1; u < 19; u += 2) strip('sand', u, end, 1, 1);
    strip('gold', 3, end === 0 ? 1 : 37, 13, 1);
  }
  weave.forEach((row, i) => {
    for (let u = 0; u < row.length;) {
      let next = u + 1;
      while (row[next] === row[u]) next++;
      strip(yarn[row[u]!]!, u + 3, i + 2, next - u, 1);
      u = next;
    }
  });
  for (const [colour, points] of groups) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat(colour));
    mesh.position.set(x + 0.05, 0.009, z + 0.05);
    mesh.receiveShadow = true;
    stat.add(mesh);
  }
  return true;
}
