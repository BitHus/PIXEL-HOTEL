// SQ4 CASTLE FRONT (docs/PLAN-SQUARE-POLISH.md SQ4): the landmark at the top of Castle walk. A GATEHOUSE in the middle of the north wall, the KEEP
// behind it and the Grand Hotel door as the castle's GUEST WING west of the gate. Positions come from the data: the gate at TOWN.exits north, the
// guest wing at square.hotelDoor (L2e D1 moves both by data). Pieces go into the town template and are baked with it (squareBake.ts): the keep lies
// past the wall, so it bakes into the OUTSKIRTS mesh (no shadow). castleFront3d.test.ts counts the triangles. No rules here.
// 24 DEC (the castle sheet): put together from buildingParts3d.ts. Light cool-grey stone with pale corner stones, BLUE SLATE on every castle roof (plum
// is your tavern's colour alone), a deep arch of wedge stones round a light iron portcullis, forked crimson cloths with a mended patch, a stepped keep
// with slate shoulders and a tall crown between two slim turrets. The hotel is its own building now: white limestone under teal tiles, a gabled
// middle bay with a tall round-headed door, a runner out to the square. The courses of loose stone plates are gone (the painted stone draws them).
// 29 DEC (owner: "the castle and the walls are still the same"): gatehouse, drum towers and keep are put together from castleKit3d.ts, one stone, one
// window, one roof. Their stonework is its own mesh (squareWorld3d.ts); wood, iron, glass and the guest wing still bake into the town.
// ALL SIDES (owner 7 Dec): the free camera turns round the town, so backs and sides are finished too and the yard behind the wall has a path, a well,
// barrels, crates, a weapon rack and a hay cart. Original code-built art, palette colours and mixes of them.
import * as THREE from 'three';
import { flameInstanced } from '../fx/flame3d.ts';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { archRing, archWindow, CASTLE, faceFrame, head, plankDoor, portcullis, quoins, roundWindow } from './buildingParts3d.ts';
import { type CastleKit, L, shaded, SURF, TONE } from './castleKit3d.ts';
import { gableSnow, pillow } from './snowCap3d.ts';
import { littleSnow } from './townRoofs3d.ts';
import { boxFaces, cone, disc, material, openBox, plate, poly, shell, STRAW, tint, tube, type Tone } from './townPieces3d.ts';

/** Where the castle front stands (world units): the gate's middle x, the guest wing door's middle x and its width, the town wall's height. */
export interface CastleFrontAt {
  gateX: number;
  doorX: number;
  doorW: number;
  wallH: number;
  snow?: boolean;
}

type V3 = readonly [number, number, number];

/** The gatehouse block (x half-width, height, front face z) and the two drum towers either side of it. */
export const GATEHOUSE = { half: 2.0, h: 5.0, front: 0.22, back: -2.0 } as const;
export const DRUM = { off: 2.15, z: -0.12, r: 0.95, h: 6.0, roofH: 2.5 } as const;
/** The keep behind the gate: lower body (w, h, front z, depth), upper body, roof height, top of the flag. */
export const KEEP = { w: 7.2, h: 6.6, front: -4.2, d: 4.0, upW: 4.2, upH: 2.8, roofH: 3.0, flagTop: 13.6 } as const;
/** The guest wing (half-width, height, front z); its middle bay stands `bay` out and is 2 * bayHalf wide. */
export const WING = { half: 2.9, h: 5.0, front: 0.16, bay: 0.2, bayHalf: 1.5 } as const;
/** The gate opening: width (its arch ring just fits between the drum towers) and the height where the round head starts. */
const GATE_W = 1.7;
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

/** The two wall torches (world units): where their fire burns (pure; the night pools sit under them). */
export function castleBraziers(gateX: number): { x: number; y: number; z: number }[] {
  const z = DRUM.z + DRUM.r * Math.cos(Math.PI / 12) + 0.15 + 0.96 * Math.sin(TORCH_LEAN);
  return [-1, 1].map((s) => ({ x: gateX + s * DRUM.off, y: BRAZIER_Y - 0.62 + 0.96 * Math.cos(TORCH_LEAN), z }));
}

/** 29 DEC (manager: "still orange cones"): A REAL TORCH on the tower: an iron wall plate with two arms and rings, an ash pole that leans out of them,
 * and a head wound with cloth in two rolls, charred on top. Its fire is the game's own living flame (castleFires, one draw call for both). */
function wallTorch(p: THREE.Object3D, x: number, y: number, face: number): void {
  const iron = tint('night', 'slate', 0.35);
  painted(boxFaces(p, 0.24, 0.74, 0.05, iron, x, y - 0.56, face, [0, 1, 4]), 'none');
  const t = new THREE.Group();
  t.position.set(x, y - 0.62, face + 0.15);
  t.rotation.x = TORCH_LEAN;
  p.add(t);
  painted(tube(t, 0.065, 0.045, 0.86, tint('walnut', 'oak', 0.5), 0, 0, 0, 4), 'planks');
  for (const [h, out] of [[0.2, 0.2], [0.56, 0.3]] as const) {
    tube(t, 0.1, 0.1, 0.08, iron, 0, h, 0, 4);
    boxFaces(p, 0.06, 0.07, out, iron, x, y - 0.655 + h * Math.cos(TORCH_LEAN), face + out / 2 + 0.02, [0, 1, 2]);
  }
  // Two rolls of wound cloth, the upper one burnt.
  painted(tube(t, 0.17, 0.08, 0.13, tint('tan', 'walnut', 0.35), 0, 0.72, 0, 4), 'thatch');
  painted(tube(t, 0.14, 0.185, 0.15, tint('walnut', 'outline', 0.4), 0, 0.85, 0, 4), 'thatch');
}
const TORCH_LEAN = 0.3;

/** The fire on both torches: placed by castleBraziers; the caller hides it when the castle side sinks. */
export function castleFires(gateX: number): THREE.InstancedMesh {
  const m = flameInstanced(0.42, 2, 'torch');
  castleBraziers(gateX).forEach((f, i) => m.setMatrixAt(i, new THREE.Matrix4().setPosition(f.x, f.y, f.z)));
  m.name = 'town-castle-fires';
  return m;
}

/** One drum tower of the gate: a round tower with the castle's windows and slits, a forked cloth and a wall torch. */
function drumTower(p: THREE.Object3D, k: CastleKit, x: number, side: 1 | -1): void {
  const { z, r, h } = DRUM;
  k.tower(x, z, r, h, DRUM.roofH);
  k.stump(x, z, r);
  k.flag(x, h + 0.84 + DRUM.roofH, z, 1.05, 0.85);
  const face = r * Math.cos(Math.PI / 12); // the flat of a twelve-sided round
  const turned = (a: number, f: () => void): void => k.at(x, z, a, () => k.at(0, face, 0, f));
  turned((side * Math.PI) / 3, () => k.window(0, 3.3, 0, 0.34, 0.5));
  onFace(p, x, z, (side * Math.PI) / 3, face, (g) => glass(g, 0, 3.3, 0, 0.34, 0.5));
  turned((-side * Math.PI) / 3, () => k.slit(0, 3.2, 0)); // none on the yard side: the castle is sunk before the camera sees it
  turned(0, () => {
    k.slit(0, 5.05 - 0.2, 0);
    k.banner(0, 4.55, 0, 0.62, 1.15);
  });
  wallTorch(p, x, BRAZIER_Y, z + face);
}

/** A template group on a turned face, for the glowing glass (the kit draws the stones round it). */
function onFace(p: THREE.Object3D, x: number, z: number, rotY: number, out: number, f: (g: THREE.Object3D) => void): void {
  const g = new THREE.Group();
  g.position.z = out;
  faceFrame(p, x, z, rotY).add(g);
  f(g);
}

/** The lit glass of a castle window (it bakes into the castle's glow mesh): warm below, a little deeper in its head. */
function glass(p: THREE.Object3D, x: number, y: number, z: number, w = 0.42, h = 0.58): void {
  plate(p, w, h, mat('orange', 1.15), x, y, z + 0.03);
  head(p, w / 2, mat('orange', 0.95), x, y + h, z + 0.03, 4);
}

/** A window with its glass on a face `out` in front of (x, z), turned by rotY. */
function litWindow(p: THREE.Object3D, k: CastleKit, x: number, z: number, rotY: number, out: number, dx: number, y: number, w = 0.42, h = 0.58): void {
  k.at(x, z, rotY, () => k.at(0, out, 0, () => k.window(dx, y, 0, w, h)));
  onFace(p, x, z, rotY, out, (g) => glass(g, dx, y, 0, w, h));
}

/** The keep's windows: the same glass in the flat frame. */
function farLit(p: THREE.Object3D, k: CastleKit, x: number, z: number, rotY: number, out: number, dx: number, y: number, w = 0.42, h = 0.58): void {
  k.at(x, z, rotY, () => k.at(0, out, 0, () => k.farWindow(dx, y, 0, w, h)));
  onFace(p, x, z, rotY, out, (g) => glass(g, dx, y, 0, w, h));
}

/** The gatehouse between the drum towers: a deep arch with the portcullis, a lit guard room over it, a parapet on corbels, a plank threshold. */
function gatehouse(p: THREE.Object3D, k: CastleKit, gx: number): void {
  const { half, h, front, back } = GATEHOUSE;
  // 28 DEC (audit: "a flat orange sheet in the gate"): the block has a real opening. Its front is built round the arch, and behind it runs a
  // passage (no vault: nobody can look up): paved floor, stone sides, two oak leaves swung back on their straps, and the light of the hall at its end.
  const [r, deep] = [GATE_W / 2, front - 1.75];
  k.at(gx, (front + back) / 2, Math.PI, () => k.face(L.stone, -half, half, 0, h, (front - back) / 2), gx);
  for (const s of [-1, 1]) k.at(gx, (front + back) / 2, (s * Math.PI) / 2, () => k.face(L.stone, (back - front) / 2, (front - back) / 2, 0, h, half));
  const on = gateOpen ? 1 : 0;
  // Floor, sides and end: lit from the hall, dark at the mouth (the shade lies in the corners).
  const lit = (pts: V3[], light: readonly number[], out: V3, glow: boolean): void => {
    const m = poly(p, glow ? mat('white', 0.8) : 'white', pts, out);
    const [cold, warm] = [new THREE.Color('#3b3a4c'), new THREE.Color(glow ? '#e8a055' : '#c08a5c')];
    const at = m.geometry.getAttribute('position');
    const col: number[] = [];
    for (let i = 0; i < at.count; i++) {
      const j = pts.findIndex((q) => Math.hypot(q[0] - at.getX(i), q[1] - at.getY(i), q[2] - at.getZ(i)) < 1e-3);
      const c = cold.clone().lerp(warm, light[j]!);
      col.push(c.r, c.g, c.b);
    }
    m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (!glow) painted(m, 'stone');
  };
  const SIDES = 9;
  const arc = (i: number, z: number): [number, number, number] => [gx + Math.cos((Math.PI * i) / SIDES) * r, GATE_SPRING + Math.sin((Math.PI * i) / SIDES) * r, z];
  for (const s of [-1, 1]) {
    k.face(L.stone, s < 0 ? gx - half : gx + r, s < 0 ? gx - r : gx + half, 0, h, front);
    lit([[gx + s * r, 0, front], [gx + s * r, GATE_SPRING + r, front], [gx + s * r, GATE_SPRING + r, deep], [gx + s * r, 0, deep]], [0.3, 0.2, on * 0.5, on * 0.9], [-s, 0, 0], false);
    if (!gateOpen) continue;
    // The leaf stands open a little way off the wall; iron straps with a spear end.
    const door = new THREE.Group();
    door.position.set(gx + s * (r - 0.05), 0, front - 0.42);
    door.rotation.y = s * 0.24;
    p.add(door);
    const face = s > 0 ? 'x-' : 'x+';
    painted(plate(door, 0.78, GATE_SPRING, 'oak', 0, 0.03, -0.39, face), 'planks');
    plate(door, 0.07, GATE_SPRING, 'walnut', 0, 0.03, 0, 'z');
    for (const y of [0.42, 1.72]) poly(door, 'night', [[-s * 0.02, y, 0], [-s * 0.02, y + 0.14, 0], [-s * 0.02, y + 0.07, -0.66]], [-s, 0, 0]);
  }
  for (let i = 0; i < SIDES; i++) {
    const [a, b] = [arc(i, front), arc(i + 1, front)];
    k.poly(L.stone, [a, b, [b[0], h, front], [a[0], h, front]], [0, 0, 1]);
  }
  lit([[gx - r, 0.03, front + 0.02], [gx + r, 0.03, front + 0.02], [gx + r, 0.03, deep], [gx - r, 0.03, deep]], [0.12, 0.12, on * 0.85, on * 0.85], [0, 1, 0], false);
  const hall: V3 = [gx, 0.75, deep + 0.01];
  const rim: V3[] = [[r, 0], [r, GATE_SPRING + r], [-r, GATE_SPRING + r], [-r, 0]].map(([x, y]) => [gx + x!, y!, deep + 0.01] as const);
  if (!gateOpen) plate(p, GATE_W, GATE_SPRING + r, 'outline', gx, 0, deep + 0.01);
  else rim.forEach((q, i) => lit([hall, q, rim[(i + 1) % rim.length]!], [1, q[1] < 0.1 ? 0.55 : 0.22, rim[(i + 1) % rim.length]![1] < 0.1 ? 0.55 : 0.22], [0, 0, 1], true));
  portcullis(p, gx, front - 0.108, GATE_W, GATE_SPRING, gateOpen ? GATE_SPRING + 0.12 : 0);
  // The jambs and the ring stand well out of the wall, so the opening lies deep. Three big stones a side.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    k.block(shaded(L.trim, i % 2 ? 0.9 : 1), gx + s * (r + 0.16 + (i % 2 ? 0 : 0.03)), (GATE_SPRING / 3) * i, front + 0.13, i % 2 ? 0.32 : 0.38, GATE_SPRING / 3 - 0.015, 0.26, { chamfer: 0, no: 'bt' });
  k.arch(gx, GATE_SPRING, front, r, 0.34, 0.28, 9);
  litWindow(p, k, gx, front, 0, 0, 0, 3.92, 0.46, 0.36);
  // The parapet stands out on corbels with dark drop holes between them.
  k.face(L.dark, gx - half, gx + half, h - 0.36, h, front + 0.012);
  for (const dx of [-0.96, -0.48, 0, 0.48, 0.96]) k.strip(shaded(L.trim, 0.92), gx + dx - 0.12, gx + dx + 0.12, [[h - 0.44, front], [h - 0.2, front + 0.3], [h, front + 0.34]], true);
  k.strip(L.stone, gx - half, gx + half, [[h, front + 0.4], [h + 0.46, front + 0.4]]);
  const deck = { tone: k.snow ? TONE.snow : shaded(L.foot, 0.95).tone, surf: k.snow ? SURF.none : SURF.dressed };
  k.poly(deck, [[gx - half, h + 0.45, front + 0.4], [gx + half, h + 0.45, front + 0.4], [gx + half, h + 0.45, back - 0.1], [gx - half, h + 0.45, back - 0.1]], [0, 1, 0]);
  k.merlons(gx - 1.3, gx + 1.3, h + 0.46, front + 0.16, 0.46, 0.66, 0.5, 0.32);
  // While the castle side is sunk: a stone lid over both flanks and behind the passage.
  for (const s of [-1, 1]) k.lid(s < 0 ? gx - half : gx + r, s < 0 ? gx - r : gx + half, back, front);
  k.lid(gx - r, gx + r, back, deep);
  // The yard side: its own door, the same parapet.
  plankDoor(faceFrame(p, gx, back, Math.PI), 0, 0, GATE_W, GATE_SPRING - 0.1);
  k.at(gx, back, Math.PI, () => {
    k.strip(L.trim, -half, half, [[h - 0.12, 0], [h, 0.1], [h + 0.1, 0.1]]);
    k.strip(L.stone, -half, half, [[h + 0.1, 0.1], [h + 0.46, 0.1]]);
    k.merlons(-1.3, 1.3, h + 0.46, -0.14, 0.46, 0.66, 0.5, 0.32, { chamfer: 0 });
  });
  // The bridge planks laid down before the gate.
  painted(plate(p, GATE_W + 0.3, 0.8, 'oak', gx, 0.022, front + 0.72, 'y'), 'planks');
}

/** The keep behind the gatehouse: a broad lower hall with slate shoulders and four corner turrets, a tall upper hall under a steep stepped roof
 * between two slim turrets, a flag, lit windows on every side. */
function keep(p: THREE.Object3D, k: CastleKit, gx: number): void {
  const { w, h, front, d, upW, upH, roofH } = KEEP;
  const cz = front - d / 2;
  const uz = cz - 0.2;
  const ud = d - 1.2;
  const deck = { tone: k.snow ? TONE.snow : shaded(L.foot, 0.95).tone, surf: k.snow ? SURF.none : SURF.dressed };
  k.poly(deck, [[gx - w / 2, h, front], [gx + w / 2, h, front], [gx + w / 2, h, front - d], [gx - w / 2, h, front - d]], [0, 1, 0]);
  // The four faces of both halls: a battered foot, a string course under the parapet, merlons front and back.
  const sides = [[0, w, d, upW, ud], [Math.PI, w, d, upW, ud], [Math.PI / 2, d, w, ud, upW], [-Math.PI / 2, d, w, ud, upW]] as const;
  sides.forEach(([rot, along, across, upAlong, upAcross], i) => {
    k.at(gx, cz, rot, () => {
      const z = across / 2;
      k.strip(L.foot, -along / 2, along / 2, [[0, z + 0.16], [0.42, z + 0.13], [0.62, z]]);
      k.face(L.stone, -along / 2, along / 2, 0.62, h - 0.36, z);
      k.strip(L.trim, -along / 2, along / 2, [[h - 0.36, z], [h - 0.24, z + 0.13], [h - 0.08, z + 0.13], [h - 0.08, z + 0.1]]);
      k.strip(L.stone, -along / 2, along / 2, [[h - 0.08, z + 0.1], [h + 0.12, z + 0.1]]);
      if (i < 2) k.merlons(-w / 2 + 0.75, w / 2 - 0.75, h + 0.12, z - 0.14, 0.46, 0.68, 0.5, 0.42, { chamfer: 0 });
      else k.poly(deck, [[-along / 2, h + 0.12, z + 0.1], [along / 2, h + 0.12, z + 0.1], [along / 2, h + 0.12, z - 0.1], [-along / 2, h + 0.12, z - 0.1]], [0, 1, 0]);
    });
    k.at(gx, uz, rot, () => {
      const z = upAcross / 2;
      k.face(L.stone, -upAlong / 2, upAlong / 2, h, h + upH - 0.3, z);
      k.strip(L.trim, -upAlong / 2, upAlong / 2, [[h + upH - 0.3, z], [h + upH - 0.16, z + 0.14], [h + upH + 0.02, z + 0.14]]);
    });
  });
  k.squareRoof(gx, uz, upW + 0.7, ud + 0.7, h + upH, roofH);
  k.flag(gx, h + upH + roofH + 0.1, uz, KEEP.flagTop - (h + upH + roofH + 0.1), 1.4);
  for (const s of [-1, 1] as const) {
    // The slate shoulders lean against the upper hall.
    const [x0, x1] = [gx + s * (upW / 2 - 0.02), gx + s * (w / 2 - 0.3)];
    const [z0, z1] = [front - 0.55, front - d + 0.55];
    const [top, low] = [h + 1.5, h + 0.25];
    const run = Math.hypot(x1 - x0, top - low);
    k.poly(L.slate, [[x0, top, z0], [x0, top, z1], [x1, low, z1], [x1, low, z0]], [s, 1, 0], [[z0, run], [z1, run], [z1, 0], [z0, 0]]);
    k.poly(shaded(L.slateLow, 0.75), [[x1, low, z0], [x1, low, z1], [x1, low - 0.12, z1], [x1, low - 0.12, z0]], [s, 0, 0]);
    if (k.snow) littleSnow(p, x0, z0 + 0.03, z1 - 0.03, Math.abs(x1 - x0), top, low, { small: false, lobe: 1.4, thick: 0.18 });
    for (const [z, o] of [[z0, 1], [z1, -1]] as const) k.poly(L.stone, [[x0, h, z], [x1, h, z], [x1, low, z], [x0, top, z]], [0, 0, o]);
    for (const tz of [front - 0.1, front - d + 0.1]) k.tower(gx + s * (w / 2 - 0.1), tz, 0.68, h + 0.75, 1.75, 8, 'plain');
    const [sx, sz] = [gx + s * (upW / 2), uz + ud / 2];
    k.round(L.stone, sx, sz, [[0.42, h], [0.42, h + upH + 0.5]], 8);
    k.round(L.trim, sx, sz, [[0.42, h + upH + 0.5], [0.52, h + upH + 0.66], [0.52, h + upH + 0.8]], 8);
    k.roundRoof(sx, sz, 0.66, h + upH + 0.8, 1.35, 8, 3);
  }
  for (const x of [-1.9, 0, 1.9]) farLit(p, k, gx, front, 0, 0, x, 4.5);
  for (const x of [-1.05, 0, 1.05]) farLit(p, k, gx, uz + ud / 2, 0, 0, x, h + (x === 0 ? 1.12 : 0.95), 0.42, 0.66);
  for (const x of [-2.1, 2.1]) farLit(p, k, gx, front - d, Math.PI, 0, x, 4.4);
  plankDoor(faceFrame(p, gx, front - d - 0.14, Math.PI), 0, 0, 1.2, 1.8);
  farLit(p, k, gx, uz - ud / 2, Math.PI, 0, 0, h + 0.95);
  for (const s of [-1, 1]) {
    farLit(p, k, gx + s * (w / 2), cz, s * (Math.PI / 2), 0, 0, 4.4);
    farLit(p, k, gx + s * (upW / 2), uz, s * (Math.PI / 2), 0, 0, h + 1.72, 0.34, 0.36);
  }
}

/** The Grand Hotel as the castle's guest wing: white limestone under teal tiles, a gabled middle bay with a tall round-headed door standing open on a
 * warm passage, lanterns, flower boxes. The drum tower covers its last metre, so everything that counts stands in the bay or west of it. */
function guestWing(p: THREE.Object3D, dx: number, doorW: number, snow: boolean): void {
  const { half, h, front, bay, bayHalf } = WING;
  const wall = tint('white', 'cream', 0.42);
  const stone = tint('silver', 'cream', 0.4);
  const teal = CASTLE.teal();
  const wood = CASTLE.wood();
  const zb = front + bay;
  painted(shell(p, half * 2, h, 1.6, wall, dx, 0, front - 0.8), 'plaster');
  painted(boxFaces(p, bayHalf * 2, h, bay, wall, dx, 0, front + bay / 2, [0, 1, 4]), 'plaster');
  // A stone foot and a string course round wing and bay, pale corner stones.
  const wx = dx - half / 2 - bayHalf / 2;
  const ww = half - bayHalf;
  for (const [y, hh, out, tone] of [[0, 0.5, 0.05, stone], [2.62, 0.13, 0.09, CASTLE.trim()]] as const) {
    if (y === 0) for (const s of [-1, 1]) painted(openBox(p, bayHalf - doorW / 2 + 0.05, hh, out, tone, dx + s * (bayHalf + doorW / 2 + 0.05) / 2, y, zb + out / 2), 'stone');
    else openBox(p, bayHalf * 2 + 0.1, hh, out, tone, dx, y, zb + out / 2);
    painted(openBox(p, ww + 0.05, hh, out, tone, wx - 0.025, y, front + out / 2), y === 0 ? 'stone' : 'none');
  }
  for (const s of [-1, 1] as const) quoins(p, dx + s * bayHalf, zb, s, 0.5, h, 7);
  quoins(p, dx - half, front, -1, 0.5, h, 7);
  // The door: a deep warm passage under a fanlight, a ring of wedge stones, two oak leaves swung out, a step and a crimson runner.
  const dw = Math.min(1.7, doorW - 0.3);
  const spring = 1.62;
  const z = zb + 0.01;
  const warm = mat('orange', 0.6);
  plate(p, dw, spring, warm, dx, 0, z);
  for (const s of [-1, 1]) plate(p, dw * 0.14, spring, 'dusk', dx + s * dw * 0.43, 0, z + 0.008);
  plate(p, dw * 0.8, 0.3, 'walnut', dx, 0, z + 0.012);
  plate(p, dw * 0.26, 0.3, 'crimson', dx, 0, z + 0.016);
  const inner = mat('butter', 0.85);
  plate(p, dw * 0.28, 0.75, inner, dx, 0.3, z + 0.018);
  head(p, dw * 0.14, inner, dx, 1.05, z + 0.018);
  head(p, dw / 2, mat('gold', 0.75), dx, spring, z + 0.01);
  openBox(p, dw, 0.11, 0.1, wood, dx, spring - 0.06, zb + 0.06);
  for (const a of [-0.8, 0, 0.8]) {
    const bar = plate(p, 0.055, dw / 2, wood, 0, 0, 0);
    bar.position.set(dx - Math.sin(a) * (dw / 4), spring + Math.cos(a) * (dw / 4), z + 0.03);
    bar.rotation.z = a;
  }
  archRing(p, dx, spring, zb, dw / 2, dw / 2 + 0.26, 0.17, 7);
  for (const s of [-1, 1]) openBox(p, 0.26, spring, 0.17, CASTLE.trim(), dx + s * (dw / 2 + 0.13), 0, zb + 0.085);
  openBox(p, dw + 0.8, 0.07, 0.42, stone, dx, 0, zb + 0.21);
  plate(p, dw * 0.62, 0.72, 'crimson', dx, 0.024, zb + 0.78, 'y');
  plate(p, dw * 0.62, 0.42, 'crimson', dx, 0.08, zb + 0.21, 'y');
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    painted(shell(leaf, dw / 2, spring - 0.12, 0.08, 'oak', s * (dw / 4), 0, 0), 'planks');
    for (const y of [0.3, 1.1]) plate(leaf, dw / 2 - 0.05, 0.08, 'night', s * (dw / 4), y, 0.05);
    leaf.position.set(dx - s * (dw / 2), 0.07, zb + 0.19);
    leaf.rotation.y = -s * 1.15; // swung OUT toward the square: the open door reads as an invitation
    p.add(leaf);
    // A lantern on each side (glass in the glow mesh).
    const lx = dx + s * (bayHalf - 0.24);
    openBox(p, 0.06, 0.06, 0.3, 'night', lx, 2.05, zb + 0.15);
    openBox(p, 0.2, 0.28, 0.2, mat('gold', 1.6), lx, 1.7, zb + 0.24);
    cone(p, 0.2, 0.16, 'night', lx, 1.98, zb + 0.24, 4);
  }
  // Windows with teal shutters: two over the sign, one over the other west of the bay, flower boxes.
  const win = (x: number, y: number, zz: number, box: boolean): void => {
    archWindow(p, x, y, zz, true, teal, 0.44, 0.6);
    if (!box) return;
    openBox(p, 0.72, 0.17, 0.22, 'walnut', x, y - 0.24, zz + 0.13);
    painted(plate(p, 0.68, 0.2, 'green', x, y - 0.06, zz + 0.13, 'y'), 'leaves');
    for (const [fx, tone] of [[-0.2, 'red'], [0, 'white'], [0.2, 'red']] as const) plate(p, 0.15, 0.14, tone, x + fx, y - 0.1, zz + 0.2);
  };
  for (const s of [-1, 1]) win(dx + s * 0.72, 3.62, zb, false);
  win(dx - 2.15, 3.5, front, true);
  win(dx - 2.15, 1.05, front, false);
  // The roofs: teal tiles on the wing, the bay's gable running back into them (it ends in the valley).
  const [ridge, rz, eave] = [h + 1.5, front - 0.8, 1.06];
  const zAt = (y: number): number => rz + ((ridge - y) / (ridge - h)) * eave;
  const [top, pat] = [teal, 'tiles'] as const;
  const [xl, xr] = [dx - half - 0.2, dx + half];
  for (const s of [-1, 1] as const) {
    const zs = rz + s * eave;
    painted(poly(p, top, [[xl, h, zs], [xr, h, zs], [xr, ridge, rz], [xl, ridge, rz]], [0, 1, s]), pat);
    poly(p, wood, [[xl, h - 0.14, zs], [xr, h - 0.14, zs], [xr, h + 0.01, zs], [xl, h + 0.01, zs]], [0, 0, s]);
    poly(p, wood, [[xl - 0.01, h - 0.14, zs], [xl - 0.01, h + 0.03, zs], [xl - 0.01, ridge + 0.04, rz], [xl - 0.01, ridge - 0.16, rz]], [-1, 0, 0]);
    painted(poly(p, wall, [[dx + s * half, h, front], [dx + s * half, h, front - 1.6], [dx + s * half, ridge - 0.05, rz]], [s, 0, 0]), 'plaster');
  }
  if (snow) {
    const g = new THREE.Group();
    g.position.set((xl + xr) / 2, 0, rz);
    p.add(g);
    gableSnow(g, { len: xr - xl + 0.04, run: eave, yAt: (u) => ridge + 0.02 - ((ridge - h) * u) / eave, seed: 21 });
  } else openBox(p, half * 2 + 0.24, 0.12, 0.2, CASTLE.tealLow(), dx - 0.1, ridge - 0.03, rz);
  const [gw, low, peak, out] = [bayHalf + 0.22, h - 0.12, ridge - 0.08, zb + 0.2];
  for (const s of [-1, 1] as const) {
    painted(poly(p, top, [[dx, peak, out], [dx, peak, zAt(peak) - 0.04], [dx + s * gw, low, zAt(low) - 0.04], [dx + s * gw, low, out]], [s, 1, 0]), pat);
    poly(p, wood, [[dx, peak + 0.05, out + 0.01], [dx + s * gw, low + 0.05, out + 0.01], [dx + s * gw, low - 0.12, out + 0.01], [dx, peak - 0.17, out + 0.01]], [0, 0, 1]);
    poly(p, wood, [[dx + s * gw, low + 0.03, out + 0.01], [dx + s * gw, low + 0.03, front], [dx + s * gw, low - 0.12, front], [dx + s * gw, low - 0.12, out + 0.01]], [s, 0, 0]);
  }
  if (snow) littleSnow(p, dx, out + 0.03, zAt(peak) - 0.04, gw, peak + 0.02, low + 0.02, { small: false, lobe: 1.2, thick: 0.17 });
  painted(poly(p, wall, [[dx - gw + 0.2, h - 0.05, zb], [dx + gw - 0.2, h - 0.05, zb], [dx, peak - 0.08, zb]], [0, 0, 1]), 'plaster');
  roundWindow(p, dx, h + 0.46, zb, 0.27);
  // A chimney on the west end.
  painted(shell(p, 0.5, 1.5, 0.5, stone, dx - half + 0.55, h + 0.5, rz - 0.2), 'stone');
  shell(p, 0.64, 0.14, 0.64, CASTLE.foot(), dx - half + 0.55, h + 2.0, rz - 0.2);
  if (snow) pillow(p, 0.72, 0.72, 0.26, dx - half + 0.55, h + 2.14, rz - 0.2);
}

/** The guest wing's back (it stands out past the town wall's yard face) and its west side above the wall. */
function guestWingBack(p: THREE.Object3D, dx: number, wallH: number): void {
  const { half, h, front } = WING;
  const b = faceFrame(p, dx, front - 1.6, Math.PI);
  openBox(b, half * 2 + 0.06, 0.13, 0.08, CASTLE.trim(), 0, 2.62, 0.04);
  const teal = CASTLE.teal();
  for (const x of [-1.6, 1.6]) archWindow(b, x, 3.5, 0, true, teal, 0.44, 0.6);
  plankDoor(b, 1.3, 0, 0.9, 1.5);
  archWindow(faceFrame(p, dx - half, front - 0.8, -Math.PI / 2), 0, Math.max(3.6, wallH + 0.5), 0, true, teal, 0.4, 0.5);
}

/** A little castle-yard life between the town wall and the keep: a flagstone path from the yard gate to the keep, a well, barrels, crates,
 * a weapon rack and a hay cart (all low-poly, baked with the outskirts). */
function castleYard(p: THREE.Object3D, k: CastleKit, gx: number, snow: boolean): void {
  const z0 = GATEHOUSE.back;
  const z1 = KEEP.front;
  plate(p, 1.5, z0 - z1, snow ? 'white' : 'cream', gx, 0.012, (z0 + z1) / 2, 'y');
  // The well, east of the path.
  const wx = gx + 2.6;
  const wz = (z0 + z1) / 2;
  k.round(L.stone, wx, wz, [[0.56, 0], [0.5, 0.45]], 8);
  k.round(L.trim, wx, wz, [[0.57, 0.45], [0.57, 0.56], [0.4, 0.56]], 8);
  disc(p, 0.44, 'navy', wx, 0.5, wz, 8).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.1, 'walnut', wx + s * 0.48, 0, wz, 3);
  k.roundRoof(wx, wz, 0.78, 1.1, 0.6, 8, 2);
  // Barrels and crates against the keep's front corner (west), a weapon rack and a hay cart (east of the well).
  for (const [x, z] of [[-2.9, -3.7], [-2.35, -3.85]] as const) {
    tube(p, 0.26, 0.26, 0.62, 'oak', gx + x, 0, z, 6);
    disc(p, 0.26, 'walnut', gx + x, 0.62, z, 5).rotation.x = -Math.PI / 2;
  }
  for (const [x, z, s] of [[-3.6, -2.6, 0.55], [-3.5, -2.6, 0.38]] as const) shell(p, s, s, s, 'tan', gx + x, x === -3.5 ? 0.55 : 0, z);
  const rx = gx + 4.2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.2, 'walnut', rx + s * 0.55, 0, -2.5, 3);
  plate(p, 1.2, 0.08, 'walnut', rx, 1.0, -2.48);
  for (let i = 0; i < 3; i++) plate(p, 0.05, 1.45, i % 2 ? 'silver' : 'walnut', rx - 0.3 + i * 0.3, 0, -2.44);
  shell(p, 1.1, 0.5, 0.7, 'oak', gx - 4.4, 0.32, -3.3);
  shell(p, 0.95, 0.4, 0.6, STRAW, gx - 4.4, 0.82, -3.3);
  if (snow) pillow(p, 1, 0.66, 0.2, gx - 4.4, 1.22, -3.3);
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CircleGeometry(0.32, 6), material('walnut'));
    wheel.rotation.y = s * (Math.PI / 2);
    wheel.position.set(gx - 4.4 + s * 0.6, 0.32, -3.3);
    p.add(wheel);
  }
}

/** Builds the whole castle front: the stonework of the gate into the kit `k`, of the keep and its yard into `yard`, wood, cloth, glass and the guest wing into the town template
 * `p` (baked by the caller). */
export function buildCastleFront(p: THREE.Object3D, k: CastleKit, yard: CastleKit, at: CastleFrontAt): void {
  const snow = at.snow ?? false;
  keep(p, yard, at.gateX);
  gatehouse(p, k, at.gateX);
  drumTower(p, k, at.gateX - DRUM.off, -1);
  drumTower(p, k, at.gateX + DRUM.off, 1);
  guestWing(p, at.doorX, at.doorW, snow);
  guestWingBack(p, at.doorX, at.wallH);
  castleYard(p, yard, at.gateX, snow);
}
