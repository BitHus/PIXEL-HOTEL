import * as THREE from 'three';
import { BUILD_CELL, cellOnFloor, doorX, doorY, floorStyleAt, isPublicRoomId, roomApart, type PaletteName, type Room } from '@pixel-hotel/shared';
import { mat } from '../../kit.ts';
import { BEAM, BOARD_LIT, INLAY, RAIL } from './tones.ts';

/** The inlay's woods (24 Dec: palette walnut and clay drew a purple band round the honey floor). */
const WOODS: Partial<Record<PaletteName, THREE.Material>> = { outline: BEAM, walnut: INLAY, oak: RAIL, clay: BOARD_LIT, tan: BOARD_LIT };

/** Flush marquetry on the original hall boards. All faces join the static palette batch below the runner and player rugs. */
export function buildHallInlay(room: Room, stat: THREE.Group): void {
  if (room.kind !== 'shop' || room.shape !== 'square_shop' || isPublicRoomId(room.id) || room.floorStyle !== 'bare') return;
  const width = room.w / BUILD_CELL;
  const front = doorY(room) / BUILD_CELL - 1;
  const door = doorX(room) / BUILD_CELL;
  const back = roomApart(room);
  const first = back ? (back.zone.y + back.zone.h) / BUILD_CELL : 0;
  const faces = new Map<PaletteName, number[]>();
  const bare = (c: number, r: number) => cellOnFloor(room, c, r) && room.floorCells?.[`${c},${r}`] === undefined && floorStyleAt(room, c, r) === 'bare';

  // Each edge runs clockwise with the hall to its right. Mitres meet on the corner cells' diagonals.
  function edge(x: number, z: number, dx: number, dz: number, length: number, entrance = false): void {
    for (let i = 0; i < length; i++) {
      const ox = x + dx * i, oz = z + dz * i;
      const c = Math.floor(ox + (dx - dz) / 2), r = Math.floor(oz + (dz + dx) / 2);
      if (!bare(c, r)) continue;
      const side = c + 0.5 - door;
      // The centre two cells belong to the existing red doormat.
      if (entrance && Math.abs(side) < 1) continue;
      const sill = entrance && Math.abs(side) < 2;
      const left = (v: number) => i === 0 ? v : 0;
      const right = (v: number) => i === length - 1 ? 1 - v : 1;
      function quad(colour: PaletteName, u0: number, u1: number, v: number, a: number, b: number, w: number) {
        const points = faces.get(colour) ?? [];
        faces.set(colour, points);
        const put = (u: number, t: number) => points.push(ox + dx * u - dz * t, 0.006, oz + dz * u + dx * t);
        if (u0 !== u1) { put(u0, v); put(a, w); put(u1, v); }
        if (a !== b) { put(u1, v); put(a, w); put(b, w); }
      }
      const band = (colour: PaletteName, v: number, w: number) => quad(colour, left(v), right(v), v, left(w), right(w), w);
      band('outline', 0.2, 0.24);
      band('oak', 0.24, 0.3);
      band('walnut', 0.3, 0.34);
      const step = Math.min(i, length - 1 - i);
      const key = sill || (step % 4 === 1 && (!entrance || Math.abs(side) > 3));
      if (key) {
        // Two-tone lozenge cut into the rail, with a matching recess on either side.
        const half = sill ? 0.34 : 0.21;
        const l = 0.5 - half, h = 0.5 + half;
        quad('walnut', 0, 0.5, 0.34, 0, l, 0.45);
        quad('walnut', 0.5, 1, 0.34, h, 1, 0.45);
        quad('walnut', 0, l, 0.45, 0, 0.5, 0.56);
        quad('walnut', h, 1, 0.45, 0.5, 1, 0.56);
        quad(sill ? 'gold' : 'tan', 0.5, 0.5, 0.34, l, h, 0.45);
        quad(sill ? 'oak' : 'clay', l, h, 0.45, 0.5, 0.5, 0.56);
      } else {
        band('walnut', 0.34, 0.56);
      }
      band('oak', 0.56, 0.62);
      band('outline', 0.62, 0.66);
      if (sill) {
        // Brass end caps turn toward the runner without crossing onto the mat.
        const end = side < 0 ? 0.04 : 0.86;
        quad('gold', end, end + 0.1, 0.66, end, end + 0.1, 0.94);
        quad('gold', end, end + 0.1, 0.08, end, end + 0.1, 0.2);
      }
    }
  }
  edge(0, first, 1, 0, width);
  edge(width, first, 0, 1, front + 1 - first);
  edge(width, front + 1, -1, 0, width, true);
  edge(0, front + 1, 0, -1, front + 1 - first);
  for (const [colour, points] of faces) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, WOODS[colour] ?? mat(colour));
    mesh.receiveShadow = true;
    stat.add(mesh);
  }
}
