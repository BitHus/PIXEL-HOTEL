// SQ4 CASTLE FRONT (docs/PLAN-SQUARE-POLISH.md SQ4): the landmark at the top of Castle walk. A GATEHOUSE in the middle of the north wall
// (two 8-sided drum towers with slate cone roofs, arrow slits, barrel banners and wall braziers; a round-headed gate with the PORTCULLIS
// DOWN: the castle is shut until the Great Hall (SQ10) opens; a machicolated parapet with merlons and the barrel crest over the arch), the
// KEEP behind it (a stepped body with a slate hip roof, two corner turrets, a flag and six lit windows) and the Grand Hotel door as the
// castle's GUEST WING west of the gate (honey stone upper floors with a timber band, a front gable with a round lit window, shuttered lit
// windows, the half-open oak door under a crimson canopy, two door lanterns). Positions come from the data: the gate at TOWN.exits north,
// the guest wing at square.hotelDoor (L2e D1 moves both by data, nothing is rebuilt). Pieces go into the town template and are baked with it
// (squareBake.ts): the keep lies past the wall, so it bakes into the OUTSKIRTS mesh (no shadow). Low-poly on purpose: plates, open tubes,
// 8-sided rounds (castleFront3d.test.ts counts the triangles). Original code-built art, palette colours only. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { cone, disc, material, openBox, plate, poly, shell, tube, type Tone } from './townPieces3d.ts';

/** Where the castle front stands (world units): the gate's middle x, the guest wing door's middle x and its width, the town wall's height. */
export interface CastleFrontAt {
  gateX: number;
  doorX: number;
  doorW: number;
  wallH: number;
  snow?: boolean;
}

/** The gatehouse block (x half-width, height, front face z) and the two drum towers either side of it. */
export const GATEHOUSE = { half: 2.0, h: 5.0, front: 0.22, back: -2.0 } as const;
export const DRUM = { off: 2.15, z: -0.12, r: 0.95, h: 6.0, roofH: 2.0 } as const;
/** The keep behind the gate: lower body (w, h, front z, depth), upper body, roof height, top of the flag. */
export const KEEP = { w: 7.2, h: 6.6, front: -4.2, d: 4.0, upW: 4.4, upH: 2.8, roofH: 2.0, flagTop: 13.0 } as const;
/** The guest wing (half-width, height, front z). */
export const WING = { half: 2.9, h: 5.0, front: 0.16 } as const;
/** The gate opening: width and the height where the round head starts. */
const GATE_W = 2.0;
const GATE_SPRING = 2.3;
/** Height of the wall braziers on the drum towers' fronts. */
export const BRAZIER_Y = 1.75;

/** The x ranges the town wall's own merlons leave out (the gatehouse and the guest wing stand there). */
export function castleWallGaps(at: CastleFrontAt): [number, number][] {
  return [
    [at.gateX - DRUM.off - DRUM.r, at.gateX + DRUM.off + DRUM.r],
    [at.doorX - WING.half - 0.1, at.doorX + WING.half + 0.1],
  ];
}

/** The two wall braziers (world units): where their fire hangs (pure; the night pools sit under them). */
export function castleBraziers(gateX: number): { x: number; y: number; z: number }[] {
  const z = DRUM.z + DRUM.r * Math.cos(Math.PI / 8) + 0.32;
  return [-1, 1].map((s) => ({ x: gateX + s * DRUM.off, y: BRAZIER_Y, z }));
}

/** An 8-sided round with a FLAT face toward the square (+z): an open tube (16 triangles). y = its bottom. */
function oct(p: THREE.Object3D, rTop: number, rBottom: number, h: number, color: Tone, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 8, 1, true, Math.PI / 8), material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** An 8-sided cone roof with its flat face toward the square (8 triangles: no underside). y = its bottom. */
function octRoof(p: THREE.Object3D, r: number, h: number, color: Tone, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8, 1, true, Math.PI / 8), material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  p.add(m);
}

/** A plate turned in its own plane (radians), facing +z. */
function tilted(p: THREE.Object3D, w: number, h: number, color: Tone, x: number, y: number, z: number, rot: number): void {
  const m = plate(p, w, h, color, x, y - h / 2, z);
  m.rotation.z = rot;
}

/** The barrel emblem (the game's mark) on a front at z: an oak barrel with two dark hoops and a light stave (5 plates). (x, y) = middle. */
function barrelMark(p: THREE.Object3D, x: number, y: number, z: number, s: number): void {
  plate(p, 0.34 * s, 0.42 * s, 'oak', x, y - 0.21 * s, z);
  plate(p, 0.26 * s, 0.5 * s, 'oak', x, y - 0.25 * s, z + 0.002);
  for (const dy of [-0.12, 0.12]) plate(p, 0.36 * s, 0.05 * s, 'night', x, y + dy * s - 0.025 * s, z + 0.004);
  plate(p, 0.05 * s, 0.36 * s, 'sand', x - 0.08 * s, y - 0.18 * s, z + 0.003);
}

/** A long hanging banner with the barrel mark and a swallow-tail end (on a front at z, top at y). */
function barrelBanner(p: THREE.Object3D, x: number, top: number, z: number, cloth: PaletteName, len: number): void {
  plate(p, 0.72, 0.07, 'walnut', x, top, z + 0.01);
  plate(p, 0.6, len, cloth, x, top - len, z);
  plate(p, 0.62, 0.08, 'gold', x, top - 0.2, z + 0.004);
  barrelMark(p, x, top - len * 0.48, z + 0.006, 1);
  const b = top - len;
  poly(p, cloth, [[x - 0.3, b, z], [x, b, z], [x - 0.3, b - 0.28, z]], [0, 0, 1]);
  poly(p, cloth, [[x, b, z], [x + 0.3, b, z], [x + 0.3, b - 0.28, z]], [0, 0, 1]);
}

/** A flag on a pole (pole from y0, cloth to the east). */
function flag(p: THREE.Object3D, x: number, y0: number, z: number, pole: number, cloth: PaletteName, big = 1): void {
  tube(p, 0.035, 0.045, pole, 'walnut', x, y0, z, 4);
  const top = y0 + pole - 0.08;
  const w = 0.9 * big;
  const h = 0.5 * big;
  poly(p, cloth, [[x, top, z], [x + w, top - h * 0.15, z], [x + w * 0.82, top - h * 0.6, z], [x, top - h, z]], [0, 0, 1]);
  poly(p, cloth, [[x, top, z], [x + w, top - h * 0.15, z], [x + w * 0.82, top - h * 0.6, z], [x, top - h, z]], [0, 0, -1]);
  poly(p, 'gold', [[x + w * 0.25, top - h * 0.3, z + 0.01], [x + w * 0.5, top - h * 0.3, z + 0.01], [x + w * 0.5, top - h * 0.6, z + 0.01], [x + w * 0.25, top - h * 0.6, z + 0.01]], [0, 0, 1]);
}

/** Courses of long stones on a front (z) from x0 to x1, rows of height `row` from y0 to y1 (plates: 2 triangles each). */
function stoneFront(p: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z: number, row: number, seed: number): void {
  const tones: PaletteName[] = ['steel', 'silver', 'steel', 'slate'];
  let k = 0;
  for (let y = y0; y < y1 - 0.05; y += row, k++) {
    const len = 1.25;
    let x = x0 - (k % 2 ? len / 2 : 0);
    let i = 0;
    while (x < x1) {
      const a = Math.max(x, x0);
      const b = Math.min(x + len, x1);
      if (b - a > 0.15) plate(p, b - a - 0.06, Math.min(row, y1 - y) - 0.06, tones[(i * 7 + k * 3 + seed) % tones.length]!, (a + b) / 2, y + 0.03, z);
      x += len;
      i++;
    }
  }
}

/** One drum tower with its roof, slits, barrel banner, wall brazier and a pennant. */
function drumTower(p: THREE.Object3D, x: number, side: 1 | -1, snow: boolean): void {
  const z = DRUM.z;
  const r = DRUM.r;
  const face = z + r * Math.cos(Math.PI / 8); // the flat front face
  oct(p, r + 0.06, r + 0.16, 0.55, 'slate', x, 0, z); // the battered plinth
  oct(p, r, r + 0.06, DRUM.h - 0.55, 'steel', x, 0.55, z);
  for (const y of [2.15, 3.95]) oct(p, r + 0.03, r + 0.03, 0.09, 'slate', x, y, z);
  oct(p, r + 0.2, r + 0.02, 0.3, 'silver', x, DRUM.h, z); // corbel ring
  oct(p, r + 0.2, r + 0.2, 0.5, 'steel', x, DRUM.h + 0.3, z); // parapet
  octRoof(p, r + 0.38, DRUM.roofH, snow ? 'white' : 'plum', x, DRUM.h + 0.8, z);
  flag(p, x, DRUM.h + 0.8 + DRUM.roofH - 0.1, z, 1.1, side < 0 ? 'crimson' : 'forest', 0.85);
  // Arrow slits on the two side faces that look at the square (front-left, front-right) and one high on the front.
  for (const s of [-1, 1]) {
    const a = s * (Math.PI / 4);
    const m = plate(p, 0.09, 0.55, 'outline', x + Math.sin(a) * (face - z + 0.01), 2.65, z + Math.cos(a) * (face - z + 0.01));
    m.rotation.y = a;
  }
  plate(p, 0.09, 0.5, 'outline', x, 4.95, face + 0.01);
  // The barrel banner on the front face, below the corbels.
  barrelBanner(p, x, 4.6, face + 0.02, side < 0 ? 'crimson' : 'forest', 1.55);
  // The wall brazier: an iron bracket, a bowl, glowing coals and a flame (the fire bakes into the glow mesh).
  const bz = face + 0.32;
  plate(p, 0.06, 0.42, 'night', x, BRAZIER_Y - 0.42, face + 0.02);
  const arm = tube(p, 0.025, 0.025, 0.34, 'night', x, 0, 0, 4);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(x, BRAZIER_Y - 0.12, face + 0.17);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.13, 0.22, 6, 1, true), material('night'));
  bowl.position.set(x, BRAZIER_Y + 0.11, bz);
  p.add(bowl);
  disc(p, 0.21, mat('orange', 1.4), x, BRAZIER_Y + 0.2, bz, 6).rotation.x = -Math.PI / 2;
  cone(p, 0.21, 0.56, mat('orange', 1.6), x, BRAZIER_Y + 0.18, bz, 4);
  cone(p, 0.11, 0.4, mat('butter', 1.6), x + 0.02, BRAZIER_Y + 0.2, bz + 0.04, 4);
}

/** The gatehouse between the drum towers: stone front, the gate with the portcullis down, the barrel crest, the machicolated parapet. */
function gatehouse(p: THREE.Object3D, gx: number): void {
  const { half, h, front, back } = GATEHOUSE;
  shell(p, half * 2, h, front - back, 'slate', gx, 0, (front + back) / 2);
  stoneFront(p, gx - half, gx + half, 0, h - 0.25, front + 0.005, 0.5, 1);
  const zf = front + 0.012;
  // The gate: a dark opening with a round head, deep jambs and a ring of voussoirs; the portcullis hangs DOWN in it (shut until SQ10).
  plate(p, GATE_W, GATE_SPRING, 'outline', gx, 0, zf);
  disc(p, GATE_W / 2, 'outline', gx, GATE_SPRING, zf, 8);
  const bars: [number, number][] = [];
  for (let i = 0; i < 5; i++) bars.push([gx - 0.8 + i * 0.4, 0]);
  for (const [bx] of bars) {
    const top = GATE_SPRING + Math.sqrt(Math.max(0, 1 - ((bx - gx) / (GATE_W / 2)) ** 2)) * (GATE_W / 2) - 0.08;
    plate(p, 0.08, top, 'dusk', bx, 0.12, zf + 0.01);
    poly(p, 'dusk', [[bx - 0.06, 0.12, zf + 0.01], [bx + 0.06, 0.12, zf + 0.01], [bx, 0, zf + 0.01]], [0, 0, 1]);
  }
  for (const y of [0.55, 1.2, 1.85, 2.5]) plate(p, GATE_W - 0.08, 0.08, 'dusk', gx, y, zf + 0.012);
  for (const s of [-1, 1]) {
    openBox(p, 0.32, GATE_SPRING, 0.3, s < 0 ? 'silver' : 'steel', gx + s * (GATE_W / 2 + 0.16), 0, front + 0.15);
  }
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (k / 6);
    const rr = GATE_W / 2 + 0.17;
    tilted(p, 0.42, 0.34, k === 3 ? 'sand' : k % 2 ? 'silver' : 'steel', gx + Math.cos(a) * rr, GATE_SPRING + Math.sin(a) * rr, front + 0.31, a - Math.PI / 2);
  }
  // The barrel crest over the arch: a crimson shield on a gold rim.
  const cy = GATE_SPRING + GATE_W / 2 + 0.72;
  poly(p, 'gold', [[gx - 0.42, cy + 0.4, zf], [gx + 0.42, cy + 0.4, zf], [gx + 0.42, cy - 0.1, zf], [gx, cy - 0.5, zf]], [0, 0, 1]);
  poly(p, 'gold', [[gx - 0.42, cy + 0.4, zf], [gx, cy - 0.5, zf], [gx - 0.42, cy - 0.1, zf]], [0, 0, 1]);
  poly(p, 'crimson', [[gx - 0.34, cy + 0.33, zf + 0.004], [gx + 0.34, cy + 0.33, zf + 0.004], [gx + 0.34, cy - 0.08, zf + 0.004], [gx, cy - 0.4, zf + 0.004]], [0, 0, 1]);
  poly(p, 'crimson', [[gx - 0.34, cy + 0.33, zf + 0.004], [gx, cy - 0.4, zf + 0.004], [gx - 0.34, cy - 0.08, zf + 0.004]], [0, 0, 1]);
  barrelMark(p, gx, cy - 0.02, zf + 0.008, 0.95);
  // The machicolated parapet: corbels under a projecting walk, dark drop holes between them, merlons on top.
  const pz = front + 0.3;
  plate(p, half * 2 + 0.3, 0.32, 'outline', gx, h - 0.32, front + 0.01);
  for (let i = 0; i < 7; i++) openBox(p, 0.2, 0.32, 0.32, 'silver', gx - half + 0.05 + (i * (half * 2 - 0.1)) / 6, h - 0.32, front + 0.16);
  openBox(p, half * 2 + 0.36, 0.55, 0.62, 'steel', gx, h, pz - 0.08);
  for (let i = 0; i < 5; i++) shell(p, 0.55, 0.48, 0.5, i % 2 ? 'silver' : 'steel', gx - 1.76 + i * 0.88, h + 0.55, pz);
}

/** The keep behind the gatehouse: a stepped body, corner turrets, a hip roof, a flag and six lit windows (bakes into the outskirts). */
function keep(p: THREE.Object3D, gx: number, snow: boolean): void {
  const { w, h, front, d, upW, upH, roofH } = KEEP;
  const cz = front - d / 2;
  shell(p, w, h, d, 'slate', gx, 0, cz);
  stoneFront(p, gx - w / 2, gx + w / 2, 2.6, h - 0.1, front + 0.005, 0.8, 2);
  for (let i = 0; i < 7; i++) shell(p, 0.6, 0.5, 0.55, i % 2 ? 'silver' : 'steel', gx - w / 2 + 0.4 + (i * (w - 0.8)) / 6, h, front - 0.25);
  // The upper body (a step back) with its slate hip roof and the flag.
  const uz = cz - 0.2;
  shell(p, upW, upH, d - 1.2, 'steel', gx, h, uz);
  plate(p, upW, 0.12, 'slate', gx, h + upH - 0.5, uz + (d - 1.2) / 2 + 0.005);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, roofH, 4, 1, true, Math.PI / 4), material(snow ? 'white' : 'plum'));
  roof.scale.set(upW + 0.5, 1, d - 0.6);
  roof.position.set(gx, h + upH + roofH / 2, uz);
  p.add(roof);
  flag(p, gx, h + upH + roofH - 0.15, uz, KEEP.flagTop - (h + upH + roofH - 0.15), 'crimson', 1.25);
  // Two corner turrets on the front corners.
  for (const s of [-1, 1]) {
    const tx = gx + s * (w / 2 - 0.1);
    oct(p, 0.62, 0.62, h + 1.0, 'steel', tx, 0, front - 0.1);
    oct(p, 0.72, 0.62, 0.25, 'silver', tx, h + 1.0, front - 0.1);
    octRoof(p, 0.88, 1.6, snow ? 'white' : 'plum', tx, h + 1.25, front - 0.1);
  }
  // Six lit windows (arched: a dark frame, warm glass that bakes into the glow mesh).
  const lit = mat('orange', 1.2);
  const windows: [number, number, number][] = [
    [gx - 2.0, 4.4, front], [gx, 4.9, front], [gx + 2.0, 4.4, front],
    [gx - 1.3, h + 0.9, uz + (d - 1.2) / 2], [gx, h + 0.9, uz + (d - 1.2) / 2], [gx + 1.3, h + 0.9, uz + (d - 1.2) / 2],
  ];
  for (const [x, y, z] of windows) {
    plate(p, 0.56, 0.86, 'outline', x, y - 0.06, z + 0.01);
    plate(p, 0.38, 0.56, lit, x, y, z + 0.02);
    disc(p, 0.19, lit, x, y + 0.56, z + 0.02, 6);
  }
}

/** The Grand Hotel as the castle's guest wing: stone ground floor, honey stone upper floors, a front gable, the door, lanterns. */
function guestWing(p: THREE.Object3D, dx: number, doorW: number, snow: boolean): void {
  const { half, h, front } = WING;
  const zf = front + 0.006;
  shell(p, half * 2, h, 1.6, 'silver', dx, 0, front - 0.8);
  plate(p, half * 2, 0.32, 'steel', dx, 0, zf);
  // Honey stone upper floors between two timber beams, timber posts, stone quoins at the corners.
  plate(p, half * 2, h - 2.55, 'sand', dx, 2.55, zf);
  for (const y of [2.5, h - 0.12]) plate(p, half * 2 + 0.06, 0.13, 'walnut', dx, y, zf + 0.004);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) plate(p, k % 2 ? 0.34 : 0.5, 0.3, k % 2 ? 'steel' : 'silver', dx + s * (half - (k % 2 ? 0.17 : 0.25)), 0.4 + k * 0.52, zf + 0.004);
    plate(p, 0.12, h - 2.6, 'walnut', dx + s * (half - 0.06), 2.6, zf + 0.004);
  }
  // The door: a warm lit opening with a low segmental head, a step, two oak leaves standing half open, a crimson canopy.
  const dw = Math.max(1.8, doorW - 0.1);
  const lit0 = mat('orange', 1.2);
  plate(p, dw + 0.36, 2.2, 'steel', dx, 0, zf + 0.002);
  const warm = mat('orange', 1.1);
  plate(p, dw, 2.05, warm, dx, 0, zf + 0.006);
  const head = disc(p, dw / 2, warm, dx, 2.05, zf + 0.006, 8);
  head.scale.y = 0.42;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (k / 4);
    tilted(p, 0.42, 0.24, k === 2 ? 'sand' : k % 2 ? 'silver' : 'steel', dx + Math.cos(a) * (dw / 2 + 0.12), 2.05 + Math.sin(a) * (dw * 0.21 + 0.1), zf + 0.01, a - Math.PI / 2);
  }
  shell(p, dw + 0.5, 0.08, 0.42, 'silver', dx, 0, front + 0.2);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    shell(leaf, dw / 2, 2.0, 0.07, 'oak', s * (dw / 4), 0, 0);
    for (const y of [0.45, 1.5]) plate(leaf, dw / 2 - 0.05, 0.08, 'night', s * (dw / 4), y, 0.04);
    plate(leaf, 0.04, 1.95, 'walnut', s * (dw / 4), 0.02, 0.041);
    leaf.position.set(dx - s * (dw / 2), 0, front + 0.06);
    leaf.rotation.y = -s * 1.05; // swung OUT toward the square: the open door reads as an invitation
    p.add(leaf);
  }
  const canopy = shell(p, dw + 0.7, 0.08, 0.85, 'crimson', 0, 0, 0);
  canopy.position.set(dx, 2.42, front + 0.42);
  canopy.rotation.x = 0.28;
  for (let i = 0; i < 6; i++) plate(p, (dw + 0.6) / 6 - 0.03, 0.15, i % 2 ? 'gold' : 'crimson', dx - (dw + 0.6) / 2 + ((i + 0.5) * (dw + 0.6)) / 6, 2.18, front + 0.84);
  // Two door lanterns on short arms (glass in the glow mesh).
  for (const s of [-1, 1]) {
    const lx = dx + s * (dw / 2 + 0.55);
    shell(p, 0.22, 0.3, 0.22, mat('gold', 1.6), lx, 1.55, front + 0.24);
    cone(p, 0.2, 0.16, 'night', lx, 1.85, front + 0.24, 4);
    plate(p, 0.05, 0.3, 'night', lx, 1.62, zf + 0.008);
  }
  // Two small lit windows on the stone ground floor, with a stone sill.
  for (const s of [-1, 1]) {
    const x = dx + s * 2.05;
    plate(p, 0.5, 0.66, 'outline', x, 0.92, zf + 0.008);
    plate(p, 0.36, 0.5, lit0, x, 1.0, zf + 0.012);
    plate(p, 0.04, 0.5, 'walnut', x, 1.0, zf + 0.016);
    plate(p, 0.6, 0.08, 'silver', x, 0.86, zf + 0.012);
  }
  // Shuttered lit windows on the upper floor (the middle one over the sign), flower boxes under the outer two.
  const lit = mat('orange', 1.2);
  for (const ox of [-1.95, 0, 1.95]) {
    const x = dx + ox;
    const y = 3.5;
    plate(p, 0.62, 0.82, 'walnut', x, y - 0.06, zf + 0.008);
    plate(p, 0.48, 0.66, lit, x, y + 0.02, zf + 0.012);
    plate(p, 0.05, 0.66, 'walnut', x, y + 0.02, zf + 0.016);
    plate(p, 0.48, 0.05, 'walnut', x, y + 0.33, zf + 0.016);
    for (const s of [-1, 1]) plate(p, 0.22, 0.76, 'crimson', x + s * 0.43, y - 0.03, zf + 0.01);
    if (ox !== 0) {
      openBox(p, 0.7, 0.18, 0.2, 'oak', x, y - 0.26, front + 0.1);
      for (const [fx, tone] of [[-0.2, 'red'], [0, 'butter'], [0.2, 'orchid']] as const) plate(p, 0.14, 0.14, tone, x + fx, y - 0.1, front + 0.17);
    }
  }
  // The front gable over the door bay with a round lit window, its barge boards, and the wing's slate roof.
  const gy = h;
  const gh = 1.65;
  const gw = 1.75;
  poly(p, 'sand', [[dx - gw, gy, zf], [dx + gw, gy, zf], [dx, gy + gh, zf]], [0, 0, 1]);
  disc(p, 0.36, 'walnut', dx, gy + 0.62, zf + 0.004, 8);
  disc(p, 0.26, lit, dx, gy + 0.62, zf + 0.008, 8);
  const slope = Math.atan2(gh, gw);
  const len = Math.hypot(gh, gw) + 0.2;
  for (const s of [-1, 1]) tilted(p, len, 0.14, 'walnut', dx + s * gw / 2, gy + gh / 2 + 0.07, zf + 0.012, -s * slope);
  const roofTone: PaletteName = snow ? 'white' : 'plum';
  const back = front - 1.6;
  const ridge = h + 1.05;
  const rz = front - 0.8;
  poly(p, roofTone, [[dx - half - 0.15, h, front + 0.25], [dx + half + 0.15, h, front + 0.25], [dx + half + 0.15, ridge, rz], [dx - half - 0.15, ridge, rz]], [0, 1, 1]);
  poly(p, roofTone, [[dx - half - 0.15, h, back - 0.1], [dx + half + 0.15, h, back - 0.1], [dx + half + 0.15, ridge, rz], [dx - half - 0.15, ridge, rz]], [0, 1, -1]);
  for (const s of [-1, 1]) poly(p, 'silver', [[dx + s * half, h, front], [dx + s * half, h, back], [dx + s * half, ridge, rz]], [s, 0, 0]);
  // The gable's own roof runs back from its barge boards into the main roof.
  for (const s of [-1, 1]) poly(p, roofTone, [[dx + s * (gw + 0.12), gy - 0.05, front + 0.3], [dx, gy + gh + 0.1, front + 0.3], [dx, gy + gh + 0.1, rz], [dx + s * (gw + 0.12), gy - 0.05, rz]], [s, 1, 0]);
  // A chimney on the west end.
  shell(p, 0.42, 1.1, 0.42, 'steel', dx - half + 0.6, h + 0.35, rz - 0.1);
  shell(p, 0.52, 0.12, 0.52, 'slate', dx - half + 0.6, h + 1.45, rz - 0.1);
}

/** Builds the whole castle front into the town template `p` (baked by the caller). */
export function buildCastleFront(p: THREE.Object3D, at: CastleFrontAt): void {
  const snow = at.snow ?? false;
  keep(p, at.gateX, snow);
  gatehouse(p, at.gateX);
  drumTower(p, at.gateX - DRUM.off, -1, snow);
  drumTower(p, at.gateX + DRUM.off, 1, snow);
  guestWing(p, at.doorX, at.doorW, snow);
}
