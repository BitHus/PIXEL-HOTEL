// D22 THE PITCHER MODEL (artist, 15 Dec): a small hand-made serving pitcher in the carry family (carryModels3d.ts: chunky low-poly
// cylinders, light top). 24 Dec (owner's sheet): a round oxblood belly on a brass foot, a brass band, a narrow neck, a flared brass
// lip with a pinched spout to -x and a fat loop handle to +x (the carry contract: handle to +x). The DRINK shows at the lip: a disc of
// the drink's body colour (its bag icon ramp, drinkCharmOf) just under the rim, with a foam cap when the drink has one.
// Built in model units (about 0.62 tall, like the old clay_jug furniture) so PITCHER_JUG_SCALE 0.4 puts it at about 0.25 on the tray.
// Stands on y = 0. CH8 budget: under 500 triangles (carry props).
import * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { TONE } from '../models/craft.ts';
import { drinkCharmOf } from './carryModels3d.ts';

const own = new Map<string, THREE.Material>();
function solid(hex: string, rough: number): THREE.Material {
  const key = `${hex}:${rough}`;
  let m = own.get(key);
  if (!m) own.set(key, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough })));
  return m;
}

function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, drink = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  if (drink) mesh.userData.drink = true;
  g.add(mesh);
  return mesh;
}
/** A cylinder standing on y (its bottom). */
const cy = (g: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, y: number, sides = 10, drink = false, open = false): THREE.Mesh =>
  put(g, new THREE.CylinderGeometry(rt, rb, h, sides, 1, open), m, 0, y + h / 2, 0, drink);

/** The pitcher of `item` (its drink colour at the lip). Without an item: root-ale amber. */
export function pitcherModel(item?: MaterialId): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pitcher-model';
  const glaze = solid(TONE.oxblood, 0.55);
  const brass = solid(TONE.brass, 0.45);
  const rim = solid('#dcb95e', 0.45);
  const ramp = drinkCharmOf((item ?? 'root_ale') as MaterialId).ramp;
  const body = solid(ramp.m, 0.35);
  // Foot, belly (wide low, rounded by a short taper above and below), the glaze band.
  // Joints hidden inside the next part are open-ended (no caps: the triangle budget).
  cy(g, 0.17, 0.15, 0.04, brass, 0, 10, false, true);
  cy(g, 0.23, 0.17, 0.1, glaze, 0.04, 12, false, true);
  cy(g, 0.2, 0.23, 0.14, glaze, 0.14, 12, false, true);
  const band = put(g, new THREE.TorusGeometry(0.225, 0.022, 3, 12), brass, 0, 0.15, 0);
  band.rotation.x = Math.PI / 2;
  // Shoulder into the neck, then the flared lip (an open rust ring so the drink reads from above).
  cy(g, 0.13, 0.2, 0.12, glaze, 0.28, 10, false, true);
  cy(g, 0.12, 0.13, 0.08, glaze, 0.4, 10, false, true);
  cy(g, 0.17, 0.12, 0.07, brass, 0.48, 10, false, true);
  const lip = put(g, new THREE.TorusGeometry(0.16, 0.025, 3, 12), rim, 0, 0.55, 0);
  lip.rotation.x = Math.PI / 2;
  // THE DRINK at the lip: a disc of its colour just under the rim, and a foam cap when the drink has foam.
  cy(g, 0.155, 0.155, 0.015, body, 0.535, 12, true);
  if (ramp.a) {
    const foam = put(g, new THREE.SphereGeometry(0.11, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), solid(ramp.a, 0.6), 0.02, 0.545, 0.01, true);
    foam.scale.y = 0.35;
  }
  // The pinched spout to -x: a short open funnel widening up and out, with the drink colour in its groove.
  const spout = put(g, new THREE.CylinderGeometry(0.065, 0.03, 0.13, 6, 1, true), brass, -0.19, 0.53, 0);
  spout.rotation.z = Math.PI / 2 - 0.5;
  spout.scale.z = 0.7;
  put(g, new THREE.BoxGeometry(0.08, 0.012, 0.04), body, -0.18, 0.555, 0, true).rotation.z = -0.5;
  // The fat loop handle to +x, from the neck down to the belly.
  const handle = put(g, new THREE.TorusGeometry(0.12, 0.032, 4, 8, Math.PI * 1.15), brass, 0.18, 0.34, 0);
  handle.rotation.z = -Math.PI / 2 - 0.08;
  return g;
}
