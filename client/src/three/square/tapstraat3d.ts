// W1b TAPSTRAAT + TAPPOORT in 3D (vault 02 Spelwereld 'Grote wereld', 'De Tapstraat, de doorgaande weg'; dev word ?world=big only; the plan
// and the cells: shared tapstraat.ts). Looks only, built once into ONE baked mesh (one draw call, big world only):
//   the TAPPOORT: the Watch house's upper floors carried over the passage (two stone piers, a timber lintel, a barrel emblem), the road under it;
//   the BUITENWEG out of the east wall: a packed-earth road with one bend, a milestone with the barrel, a parked hay cart, a shed;
//   the LAND BRIDGE (W8 later) at the road's end with its CLOSED little gate, and past it the road running on to a wooden roadblock with a board.
// World units = cells (x east, z south), y up. Palette colours only. No rules.
import * as THREE from 'three';
import { TAPSTRAAT, TOWN, roofHue, tapGatePassage, townRoad } from '@pixel-hotel/shared';
import { cone, disc, plate, poly, shell, tint, tube, type Tone } from './townPieces3d.ts';
import { tileTone } from './roofTone.ts';
import { FLOOR_H, FLOOR_H0 } from './townHouses3d.ts';

/** The passage's clear height under the gatehouse floor (a doll is about 1.3 tall). */
export const TAPPOORT_CLEAR = FLOOR_H0 + 0.55;

/** A flat strip on the ground from a to b (2 triangles), `w` wide, at height y. */
function strip(p: THREE.Object3D, a: readonly [number, number], b: readonly [number, number], w: number, c: Tone, y: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = plate(p, len + w * 0.5, w, c, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 'y');
  m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** The barrel emblem (the tavern's mark): a walnut disc with two gold hoops, facing +z at (x, y, z). */
function barrel(p: THREE.Object3D, x: number, y: number, z: number, r = 0.26): void {
  disc(p, r, 'walnut', x, y, z, 8);
  for (const dy of [-r * 0.45, r * 0.45]) plate(p, r * 1.7, 0.05, 'gold', x, y + dy - 0.025, z + 0.004);
}

/** The Tappoort over the passage cells (the house's south wall stands at row r0). */
function tappoort(p: THREE.Object3D, g: { c0: number; c1: number; r0: number; r1: number }, snow: boolean): void {
  const house = TOWN.buildings.find((b) => b.name === TAPSTRAAT.gateHouse);
  const floors = house?.floors ?? 3;
  const roofTone: Tone = snow ? 'white' : tileTone(roofHue(house?.roof ?? 'slate'));
  const x0 = g.c0 + 0.08, x1 = g.c1 + 1 - 0.02;
  const z0 = g.r0 - 0.2, z1 = g.r1 + 1;
  const w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const top = FLOOR_H0 + (floors - 1) * FLOOR_H;
  // The upper floors carried over the road (plaster with a timber band), its underside a timber ceiling.
  shell(p, w, top - TAPPOORT_CLEAR, d, tint('cream', 'sand', 0.25), mx, TAPPOORT_CLEAR, mz);
  plate(p, w - 0.1, d - 0.1, 'walnut', mx, TAPPOORT_CLEAR - 0.01, mz, 'y').rotation.x = Math.PI;
  for (const y of [TAPPOORT_CLEAR, TAPPOORT_CLEAR + FLOOR_H]) if (y < top) plate(p, w, 0.12, 'walnut', mx, y, z1 + 0.005);
  for (const sx of [x0 + 0.06, x1 - 0.06]) plate(p, 0.12, top - TAPPOORT_CLEAR, 'walnut', sx, TAPPOORT_CLEAR, z1 + 0.006);
  // Two little windows on the face over the road.
  for (const dx of [-w / 4, w / 4]) plate(p, 0.42, 0.4, 'navy', mx + dx, TAPPOORT_CLEAR + 0.4, z1 + 0.008);
  // The roof: a ridge along the road, two slopes.
  const rise = 0.9;
  const e = 0.25;
  poly(p, roofTone, [[x0 - e, top, z1 + e], [x1 + e, top, z1 + e], [x1 + e, top + rise, mz], [x0 - e, top + rise, mz]], [0, 1, 1]);
  poly(p, roofTone, [[x0 - e, top, z0 - e], [x1 + e, top, z0 - e], [x1 + e, top + rise, mz], [x0 - e, top + rise, mz]], [0, 1, -1]);
  for (const x of [x0 - e, x1 + e]) poly(p, tint('cream', 'sand', 0.25), [[x, top, z0], [x, top, z1], [x, top + rise - 0.05, mz]], [x < mx ? -1 : 1, 0, 0]);
  // Stone piers at the passage's south corners and the lintel over the road; the barrel emblem on the lintel.
  for (const sx of [x0 + 0.17, x1 - 0.17]) shell(p, 0.34, TAPPOORT_CLEAR, 0.34, snow ? 'silver' : 'steel', sx, 0, z1 - 0.17);
  shell(p, w, 0.2, 0.3, 'walnut', mx, TAPPOORT_CLEAR - 0.2, z1 - 0.15);
  barrel(p, mx, TAPPOORT_CLEAR + 0.95, z1 + 0.012);
}

/** The road out of the east wall to the land bridge, and what stands along it. */
function buitenweg(p: THREE.Object3D, snow: boolean): void {
  const road = townRoad(TAPSTRAAT.road);
  if (!road) return;
  const pts = road.pts;
  const edge: Tone = snow ? tint('tan', 'white', 0.5) : 'tan';
  const top: Tone = snow ? tint('sand', 'white', 0.6) : tint('sand', 'tan', 0.3);
  for (let i = 0; i + 1 < pts.length; i++) {
    strip(p, pts[i]!, pts[i + 1]!, road.w + 0.5, edge, 0.05);
    strip(p, pts[i]!, pts[i + 1]!, road.w, top, 0.055);
  }
  const end = pts[pts.length - 1]!;
  const prev = pts[pts.length - 2]!;
  const len = Math.hypot(end[0] - prev[0], end[1] - prev[1]);
  const ux = (end[0] - prev[0]) / len, uz = (end[1] - prev[1]) / len;
  // On past the bridge into the haze: the same road, paler, to a roadblock (the way goes on further than you may: W8 opens it).
  const on: [number, number] = [end[0] + ux * 2.4, end[1] + uz * 2.4];
  strip(p, end, on, road.w, snow ? tint('sand', 'white', 0.8) : tint('sand', 'cream', 0.45), 0.055);
  // Every 8 cells something to notice: a milestone with the barrel, a parked hay cart, a shed.
  const mile: [number, number] = [pts[1]![0] - 0.4, pts[1]![1] - 1.7];
  shell(p, 0.5, 0.75, 0.26, 'silver', mile[0], 0, mile[1]);
  cone(p, 0.36, 0.2, 'silver', mile[0], 0.75, mile[1], 4);
  barrel(p, mile[0], 0.45, mile[1] + 0.135, 0.15);
  const cart: [number, number] = [pts[0]![0] + 3.4, pts[0]![1] - 2.2];
  shell(p, 1.7, 0.36, 0.95, 'oak', cart[0], 0.38, cart[1]);
  shell(p, 1.4, 0.42, 0.8, snow ? 'white' : 'butter', cart[0], 0.74, cart[1]);
  for (const sx of [-0.5, 0.5])
    for (const sz of [-0.52, 0.52]) {
      const wheel = tube(p, 0.34, 0.34, 0.08, 'walnut', cart[0] + sx, 0, cart[1] + sz, 6);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.y = 0.34;
    }
  shell(p, 1.1, 0.06, 0.06, 'walnut', cart[0] - 1.35, 0.42, cart[1]);
  const shed: [number, number] = [pts[2]![0] - 2.6, (pts[2]![1] + end[1]) / 2];
  shell(p, 2, 1.3, 1.5, tint('oak', 'walnut', 0.3), shed[0], 0, shed[1]);
  plate(p, 0.7, 1, 'walnut', shed[0], 0, shed[1] + 0.755);
  poly(p, snow ? 'white' : tileTone('brown'), [[shed[0] - 1.15, 1.3, shed[1] + 0.9], [shed[0] + 1.15, 1.3, shed[1] + 0.9], [shed[0] + 1.15, 1.85, shed[1] - 0.9], [shed[0] - 1.15, 1.85, shed[1] - 0.9]], [0, 1, 1]);
  // THE LAND BRIDGE (W8 opens it) and the roadblock past it, in the road's own frame (local +x = along the last leg, +z = its right side).
  const g = new THREE.Group();
  g.position.set(end[0], 0, end[1]);
  g.rotation.y = -Math.atan2(uz, ux);
  p.add(g);
  // A plank deck over a little ditch, rails, and a CLOSED gate at its far end.
  strip(g, [-1.6, 0], [0.8, 0], road.w + 1.2, 'navy', 0.03);
  shell(g, 2.6, 0.16, road.w + 0.5, snow ? tint('oak', 'white', 0.4) : 'oak', -0.4, 0.06, 0);
  for (const sz of [-1, 1]) {
    shell(g, 2.6, 0.08, 0.1, 'walnut', -0.4, 0.62, sz * (road.w / 2 + 0.2));
    for (const sx of [-1.6, -0.4, 0.8]) shell(g, 0.12, 0.62, 0.12, 'walnut', sx, 0.2, sz * (road.w / 2 + 0.2));
  }
  shell(g, 0.08, 0.9, road.w, 'oak', 0.85, 0.22, 0);
  for (const sz of [-1, 1]) shell(g, 0.16, 1.15, 0.16, 'walnut', 0.85, 0, sz * (road.w / 2 + 0.12));
  // The roadblock: two trestles, a striped bar, a board.
  const rx = 1.9;
  for (const sz of [-0.8, 0.8]) shell(g, 0.14, 0.8, 0.5, 'walnut', rx, 0, sz);
  for (let i = 0; i < 4; i++) shell(g, 0.12, 0.16, 0.5, i % 2 ? 'cream' : 'crimson', rx, 0.8, -0.75 + i * 0.5);
  shell(g, 0.1, 1.5, 0.1, 'walnut', rx - 0.3, 0, -1.4);
  shell(g, 0.06, 0.44, 0.8, 'oak', rx - 0.3, 1.05, -1.4);
}

/** Everything of the Tapstraat that the big world draws (into `p`, to be baked). */
export function buildTapstraat(p: THREE.Object3D, snow = false): void {
  const g = tapGatePassage(TOWN.buildings);
  if (g) tappoort(p, g, snow);
  buitenweg(p, snow);
}
