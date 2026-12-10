// SQ4 CASTLE FRONT (docs/PLAN-SQUARE-POLISH.md SQ4): the landmark at the top of Castle walk. A GATEHOUSE in the middle of the north wall
// (two 8-sided drum towers with slate cone roofs, arrow slits, barrel banners and wall braziers; a round-headed gate with the PORTCULLIS
// DOWN: the castle is shut until the Great Hall (SQ10) opens; a machicolated parapet with merlons and the barrel crest over the arch), the
// KEEP behind it (a stepped body with a slate hip roof, two corner turrets, a flag and six lit windows) and the Grand Hotel door as the
// castle's GUEST WING west of the gate (honey stone upper floors with a timber band, a front gable with a round lit window, shuttered lit
// windows, the half-open oak door under a crimson canopy, two door lanterns). Positions come from the data: the gate at TOWN.exits north,
// the guest wing at square.hotelDoor (L2e D1 moves both by data, nothing is rebuilt). Pieces go into the town template and are baked with it
// (squareBake.ts): the keep lies past the wall, so it bakes into the OUTSKIRTS mesh (no shadow). Low-poly on purpose: plates, open tubes,
// 8-sided rounds (castleFront3d.test.ts counts the triangles). Original code-built art, palette colours only. No rules here.
// ALL SIDES (owner 7 Dec): the free camera turns round the town, so the keep, the gatehouse and the guest wing are finished on their backs
// and sides too (courses, lit windows, doors, merlons all round, rear turrets) and the castle yard behind the wall has a path, a well,
// barrels, crates, a weapon rack and a hay cart.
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
/** SQ10: the portcullis is UP while the great hall is open to this player (set by square3d.ts before the square's world is built). */
let gateOpen = false;
export function setCastleGateOpen(on: boolean): void {
  gateOpen = on;
}
export const castleGateOpen = (): boolean => gateOpen;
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
function stoneFront(p: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z: number, row: number, seed: number, len = 1.25): void {
  const tones: PaletteName[] = ['steel', 'silver', 'steel', 'slate'];
  let k = 0;
  for (let y = y0; y < y1 - 0.05; y += row, k++) {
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
  // ALL SIDES: two slits on the back faces too (the castle yard side).
  for (const a of [Math.PI * 0.75, -Math.PI * 0.75]) {
    const m = plate(p, 0.09, 0.55, 'outline', x + Math.sin(a) * (face - z + 0.01), 3.3, z + Math.cos(a) * (face - z + 0.01));
    m.rotation.y = a;
  }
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
  // SQ10: open = the portcullis raised into the arch head (only its spiked foot shows) and the warm hall glowing at the end of the passage.
  const foot = gateOpen ? GATE_SPRING - 0.15 : 0;
  if (gateOpen) {
    // MW7: a passage with depth, not one flat orange box: a softer warm round-headed passage, its dark floor, a bright round-headed far
    // doorway of the hall at the end, two crimson hall banners hanging in the passage (a dozen baked triangles, no extra draw call).
    const warm = mat('orange', 0.9);
    plate(p, GATE_W * 0.72, GATE_SPRING, warm, gx, 0, zf + 0.004);
    disc(p, GATE_W * 0.36, warm, gx, GATE_SPRING, zf + 0.004, 8);
    plate(p, GATE_W * 0.72, 0.2, 'walnut', gx, 0, zf + 0.006);
    const far = mat('butter', 1.3);
    plate(p, 0.56, 1.35, far, gx, 0.2, zf + 0.007);
    disc(p, 0.28, far, gx, 1.55, zf + 0.007, 8);
    for (const s of [-1, 1]) {
      plate(p, 0.2, 0.78, 'crimson', gx + s * 0.5, 1.5, zf + 0.008);
      plate(p, 0.2, 0.06, 'gold', gx + s * 0.5, 2.22, zf + 0.009);
    }
  }
  const bars: [number, number][] = [];
  for (let i = 0; i < 5; i++) bars.push([gx - 0.8 + i * 0.4, 0]);
  for (const [bx] of bars) {
    const top = GATE_SPRING + Math.sqrt(Math.max(0, 1 - ((bx - gx) / (GATE_W / 2)) ** 2)) * (GATE_W / 2) - 0.08;
    plate(p, 0.08, top - foot, 'dusk', bx, foot + 0.12, zf + 0.01);
    poly(p, 'dusk', [[bx - 0.06, foot + 0.12, zf + 0.01], [bx + 0.06, foot + 0.12, zf + 0.01], [bx, foot, zf + 0.01]], [0, 0, 1]);
  }
  for (const y of [0.55, 1.2, 1.85, 2.5]) if (y > foot) plate(p, GATE_W - 0.08, 0.08, 'dusk', gx, y, zf + 0.012);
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
  // MW7 (10 Dec): the opening still read as one flat bright yellow block on a phone (orange 1.1 + butter 1.3 bloom together into one
  // yellow): a dimmer warm passage like the castle gate's (orange 0.6), dark reveals down both jambs and a dark lintel so the opening has
  // sides and a top, a smaller and softer far doorway, a lantern hanging in the passage.
  const warm = mat('orange', 0.6);
  plate(p, dw, 2.05, warm, dx, 0, zf + 0.006);
  const head = disc(p, dw / 2, warm, dx, 2.05, zf + 0.006, 8);
  head.scale.y = 0.42;
  for (const s of [-1, 1]) plate(p, dw * 0.14, 2.05, 'dusk', dx + s * (dw / 2 - dw * 0.07), 0, zf + 0.0065);
  plate(p, dw, 0.14, 'dusk', dx, 1.95, zf + 0.0065);
  // The hall floor with a crimson runner, the far round-headed doorway.
  // (the floor seen in perspective: a tall walnut band with the runner running up into the far door).
  plate(p, dw * 0.8, 0.3, 'walnut', dx, 0, zf + 0.007);
  plate(p, dw * 0.22, 0.3, 'crimson', dx, 0, zf + 0.0075);
  for (const s of [-1, 1]) plate(p, 0.035, 0.3, 'gold', dx + s * dw * 0.11, 0, zf + 0.0078);
  const inner = mat('butter', 0.85);
  plate(p, dw * 0.28, 0.95, inner, dx, 0.3, zf + 0.008);
  disc(p, dw * 0.14, inner, dx, 1.25, zf + 0.008, 8);
  // The passage lantern hangs beside the far door, dark iron round a small gold glass (it reads on the orange, not on the butter).
  for (const s of [-1, 1]) {
    const lx = dx + s * dw * 0.22;
    plate(p, 0.03, 0.4, 'night', lx, 1.5, zf + 0.009);
    plate(p, 0.22, 0.28, 'night', lx, 1.24, zf + 0.009);
    plate(p, 0.14, 0.2, mat('gold', 1.4), lx, 1.28, zf + 0.0095);
  }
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

// ---------- ALL SIDES (owner 7 Dec: "the back of the castle is completely square and empty, and you can rotate the camera") ----------

/** A local frame on one face of a body: local +z looks out of that face, local x runs left to right as seen from outside. rotY: 0 the
 * front (south), PI the back (north), PI/2 the east side, -PI/2 the west side. */
function faceFrame(p: THREE.Object3D, x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  p.add(g);
  return g;
}

/** An arched window on a face at local z: a dark frame, warm glass (bakes into the glow mesh) and its round head. (x, y) = sill middle. */
function archWindow(p: THREE.Object3D, x: number, y: number, z: number, lit: boolean): void {
  plate(p, 0.56, 0.86, 'outline', x, y - 0.06, z + 0.01);
  const glass: Tone = lit ? mat('orange', 1.2) : 'night';
  plate(p, 0.38, 0.56, glass, x, y, z + 0.02);
  disc(p, 0.19, glass, x, y + 0.56, z + 0.02, 6);
}

/** A row of merlons along a face's top (local frame): n blocks from x0 to x1 at height y, set `inset` behind the face. */
function merlons(p: THREE.Object3D, x0: number, x1: number, y: number, inset: number, n: number): void {
  // No back and no underside: only the outward face, the top and the ends are ever seen (8 triangles each).
  for (let i = 0; i < n; i++) openBox(p, 0.6, 0.5, 0.55, i % 2 ? 'silver' : 'steel', x0 + ((i + 0.5) * (x1 - x0)) / n, y, -inset);
}

/** A round-headed oak door with iron bands on a face (local frame, z = the face), a stone step before it. */
function oakDoor(p: THREE.Object3D, x: number, z: number, w: number, hgt: number): void {
  plate(p, w + 0.24, hgt + 0.1, 'steel', x, 0, z + 0.008);
  disc(p, w / 2 + 0.12, 'steel', x, hgt + 0.1, z + 0.008, 8);
  plate(p, w, hgt, 'oak', x, 0, z + 0.012);
  disc(p, w / 2, 'oak', x, hgt, z + 0.012, 8);
  for (const y of [0.45, hgt - 0.35]) plate(p, w, 0.08, 'night', x, y, z + 0.016);
  plate(p, 0.04, hgt + w / 2 - 0.05, 'walnut', x, 0.02, z + 0.016);
  shell(p, w + 0.5, 0.12, 0.45, 'silver', x, 0, z + 0.22);
}

/** The keep's back and both sides: stone courses, lit windows, a rear door, merlons all round, two rear turrets; the upper body too. */
function keepBack(p: THREE.Object3D, gx: number, snow: boolean): void {
  const { w, h, front, d, upW, upH } = KEEP;
  const back = front - d;
  const cz = front - d / 2;
  const b = faceFrame(p, gx, back, Math.PI);
  stoneFront(b, -w / 2, w / 2, 0.4, h - 0.1, 0.005, 0.8, 3, 2.2);
  for (const x of [-2.2, 2.2]) archWindow(b, x, 4.4, 0, true);
  archWindow(b, 0, 4.9, 0, false);
  oakDoor(b, 0, 0, 1.1, 1.7);
  merlons(b, -w / 2 + 0.3, w / 2 - 0.3, h, 0.25, 6);
  for (const s of [-1, 1]) {
    const side = faceFrame(p, gx + s * (w / 2), cz, s * (Math.PI / 2));
    stoneFront(side, -d / 2, d / 2, 0.4, h - 0.1, 0.005, 0.8, 4 + s, 2.2);
    archWindow(side, 0, 4.4, 0, s > 0);
    plate(side, 0.09, 0.5, 'outline', -1.2, 1.6, 0.01);
    merlons(side, -d / 2 + 0.6, d / 2 - 0.6, h, 0.25, 3);
  }
  // The upper body: its back and sides get a slate band and lit windows like its front.
  const uz = cz - 0.2;
  const ud = d - 1.2;
  const ub = faceFrame(p, gx, uz - ud / 2, Math.PI);
  plate(ub, upW, 0.12, 'slate', 0, upH - 0.5 + h, 0.005);
  for (const x of [-1.3, 1.3]) archWindow(ub, x, h + 0.9, 0, true);
  for (const s of [-1, 1]) archWindow(faceFrame(p, gx + s * (upW / 2), uz, s * (Math.PI / 2)), 0, h + 0.9, 0, s < 0);
  // Two rear corner turrets (the front pair's twins).
  for (const s of [-1, 1]) {
    const tx = gx + s * (w / 2 - 0.1);
    oct(p, 0.62, 0.62, h + 1.0, 'steel', tx, 0, back + 0.1);
    oct(p, 0.72, 0.62, 0.25, 'silver', tx, h + 1.0, back + 0.1);
    octRoof(p, 0.88, 1.6, snow ? 'white' : 'plum', tx, h + 1.25, back + 0.1);
  }
}

/** The gatehouse seen from the castle yard: stone courses, the yard gate (shut oak leaves), a lit guard window, the parapet's back,
 * merlons on its yard edge. */
function gatehouseBack(p: THREE.Object3D, gx: number): void {
  const { half, h, front, back } = GATEHOUSE;
  const g = faceFrame(p, gx, back, Math.PI);
  stoneFront(g, -half, half, 0.4, h - 0.25, 0.005, 0.75, 5, 2.2);
  oakDoor(g, 0, 0.005, GATE_W - 0.2, GATE_SPRING - 0.1);
  for (const x of [-1.2, 1.2]) archWindow(g, x, 3.2, 0.005, x > 0);
  // The machicolated parapet over the front is open at the back: close it (its back face, seen from the yard).
  const pz = front + 0.3 - 0.08 - 0.31;
  plate(g, half * 2 + 0.36, 0.55, 'steel', 0, h, back - pz);
  merlons(g, -half + 0.1, half - 0.1, h, 0.25, 4);
}

/** The guest wing's back (it stands out past the town wall's yard face) and its sides above the wall: stone ground floor, honey stone
 * upper floors between timber beams, shuttered lit windows, a small back door under a lean-to. */
function guestWingBack(p: THREE.Object3D, dx: number, wallH: number): void {
  const { half, h, front } = WING;
  const back = front - 1.6;
  const b = faceFrame(p, dx, back, Math.PI);
  plate(b, half * 2, 0.32, 'steel', 0, 0, 0.006);
  plate(b, half * 2, h - 2.55, 'sand', 0, 2.55, 0.006);
  for (const y of [2.5, h - 0.12]) plate(b, half * 2 + 0.06, 0.13, 'walnut', 0, y, 0.01);
  for (const s of [-1, 1]) plate(b, 0.12, h - 2.6, 'walnut', s * (half - 0.06), 2.6, 0.01);
  const lit = mat('orange', 1.2);
  for (const x of [-1.95, 0, 1.95]) {
    plate(b, 0.62, 0.82, 'walnut', x, 3.44, 0.012);
    plate(b, 0.48, 0.66, x === 0 ? 'night' : lit, x, 3.52, 0.016);
    for (const s of [-1, 1]) plate(b, 0.22, 0.76, 'forest', x + s * 0.43, 3.47, 0.014);
  }
  archWindow(b, -1.6, 0.95, 0.006, true);
  oakDoor(b, 1.3, 0.006, 0.9, 1.6);
  const lean = shell(b, 1.5, 0.07, 0.7, 'plum', 0, 0, 0);
  lean.position.set(1.3, 2.25, 0.36);
  lean.rotation.x = 0.35;
  // The sides above the town wall: honey stone and the two beams.
  for (const s of [-1, 1]) {
    const side = faceFrame(p, dx + s * half, front - 0.8, s * (Math.PI / 2));
    plate(side, 1.6, h - Math.max(2.55, wallH), 'sand', 0, Math.max(2.55, wallH), 0.006);
    plate(side, 1.66, 0.13, 'walnut', 0, h - 0.12, 0.01);
    plate(side, 0.42, 0.5, s < 0 ? lit : 'night', 0, 3.6, 0.012);
  }
}

/** A little castle-yard life between the town wall and the keep: a flagstone path from the yard gate to the keep, a well, barrels, crates,
 * a weapon rack and a hay cart (all low-poly, baked with the outskirts). */
function castleYard(p: THREE.Object3D, gx: number, snow: boolean): void {
  const z0 = GATEHOUSE.back;
  const z1 = KEEP.front;
  plate(p, 1.5, z0 - z1, snow ? 'white' : 'cream', gx, 0.012, (z0 + z1) / 2, 'y');
  // The well, east of the path.
  const wx = gx + 2.6;
  const wz = (z0 + z1) / 2;
  oct(p, 0.5, 0.55, 0.55, 'silver', wx, 0, wz);
  disc(p, 0.44, 'navy', wx, 0.5, wz, 8).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.1, 'walnut', wx + s * 0.48, 0, wz, 3);
  octRoof(p, 0.72, 0.5, snow ? 'white' : 'plum', wx, 1.1, wz);
  // Barrels and crates against the keep's front corner (west), a weapon rack and a hay cart (east of the well).
  for (const [x, z] of [[-2.9, -3.7], [-2.35, -3.85]] as const) {
    tube(p, 0.26, 0.26, 0.62, 'oak', gx + x, 0, z, 6);
    disc(p, 0.26, 'walnut', gx + x, 0.62, z, 6).rotation.x = -Math.PI / 2;
  }
  for (const [x, z, s] of [[-3.6, -2.6, 0.55], [-3.5, -2.6, 0.38]] as const) shell(p, s, s, s, 'tan', gx + x, x === -3.5 ? 0.55 : 0, z);
  const rx = gx + 4.2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.2, 'walnut', rx + s * 0.55, 0, -2.5, 3);
  plate(p, 1.2, 0.08, 'walnut', rx, 1.0, -2.48);
  for (let i = 0; i < 3; i++) plate(p, 0.05, 1.45, i % 2 ? 'silver' : 'walnut', rx - 0.3 + i * 0.3, 0, -2.44);
  shell(p, 1.1, 0.5, 0.7, 'oak', gx - 4.4, 0.32, -3.3);
  shell(p, 0.95, 0.4, 0.6, snow ? 'white' : 'gold', gx - 4.4, 0.82, -3.3);
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CircleGeometry(0.32, 6), material('walnut'));
    wheel.rotation.y = s * (Math.PI / 2);
    wheel.position.set(gx - 4.4 + s * 0.6, 0.32, -3.3);
    p.add(wheel);
  }
}

/** Builds the whole castle front into the town template `p` (baked by the caller). */
export function buildCastleFront(p: THREE.Object3D, at: CastleFrontAt): void {
  const snow = at.snow ?? false;
  keep(p, at.gateX, snow);
  gatehouse(p, at.gateX);
  drumTower(p, at.gateX - DRUM.off, -1, snow);
  drumTower(p, at.gateX + DRUM.off, 1, snow);
  guestWing(p, at.doorX, at.doorW, snow);
  // Owner 7 Dec ALL SIDES: the backs and sides (the free camera turns round the town) and a little castle-yard life.
  keepBack(p, at.gateX, snow);
  gatehouseBack(p, at.gateX);
  guestWingBack(p, at.doorX, at.wallH);
  castleYard(p, at.gateX, snow);
}
