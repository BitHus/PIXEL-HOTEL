// WARM LAND 23 DEC: the WAY LANTERN, the one landmark at the arrival point (where: landWelcome.ts lampSpot). A crooked timber post on a stone
// foot, taller than the doll and most trees, with a big hanging lantern under a little roof and a crimson pennant, so it reads from every
// side at phone distance. One vertex-coloured body + the lantern glass (the posts' shared glass: the sky clock dims it) = 2 draw calls and
// one point light, on by dusk (0 by day; none on the low quality tier). Decor only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { softBoxGeometry } from './boxBatch.ts';
import { LANTERN_GLASS } from './realmPieces3d.ts';

/** The lantern's height over the ground and its reach (blocks). */
export const LAMP_LIGHT_Y = 2.55;
const REACH = 11;
/** 25 Dec (never yellow): half of it and warm white; at 26 of orange gold the path under it was one orange sheet. */
const NIGHT = 13;
export const LAND_LAMP = '#ffe2c4';
/** The budget of the whole model (894 bare, 1070 with its snow; one on the whole land). */
export const LAMP_TRIS = 1100;

const col = new THREE.Color();
function part(geo: THREE.BufferGeometry, pal: PaletteName, m: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  col.set(hex(pal));
  const n = g.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

/** The two merged geometries; the hook reaches toward +x. `snow` = caps on the stones, the roof and the hook. */
export function lampGeometry(snow: boolean): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; tip: THREE.Vector3 } {
  const body: THREE.BufferGeometry[] = [];
  const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const cyl = (rt: number, rb: number, h: number, pal: PaletteName, x: number, y: number, z: number, sides = 7): void => void body.push(part(new THREE.CylinderGeometry(rt, rb, h, sides), pal, at(x, y + h / 2, z)));
  const box = (w: number, h: number, d: number, pal: PaletteName, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => void body.push(part(softBoxGeometry(), pal, at(x, y, z, w, h, d, rx, ry, rz)));
  // the foot: a ring of field stones round a packed heart
  cyl(0.24, 0.32, 0.26, 'slate', 0, 0, 0, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const s = 0.24 + (i % 3) * 0.045;
    box(s, s * 0.85, s * 1.1, i % 2 ? 'steel' : 'silver', Math.cos(a) * 0.3, s * 0.36, Math.sin(a) * 0.3, 0.1, -a, 0.12);
    if (snow && i % 2 === 0) box(s * 0.8, 0.05, s * 0.85, 'white', Math.cos(a) * 0.3, s * 0.79, Math.sin(a) * 0.3, 0.1, -a, 0.12);
  }
  // the crooked post and its hook in one bent timber
  const bend = new THREE.CatmullRomCurve3([[0, 0.1, 0], [0.05, 1.1, 0.02], [-0.05, 2.2, -0.02], [0.02, 2.95, 0], [0.3, 3.38, 0], [0.66, 3.4, 0], [0.82, 3.2, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  body.push(part(new THREE.TubeGeometry(bend, 13, 0.095, 5), 'oak', at(0, 0, 0)));
  cyl(0.13, 0.13, 0.1, 'walnut', 0.01, 0.62, 0, 6);
  cyl(0.13, 0.13, 0.1, 'walnut', -0.03, 2.62, 0, 6);
  // a strut under the hook
  box(0.5, 0.08, 0.08, 'walnut', 0.2, 3.0, 0, 0, 0, 0.75);
  if (snow) box(0.44, 0.07, 0.17, 'white', 0.46, 3.52, 0);
  // the lantern: ring, roof, four posts, floor
  const tip = new THREE.Vector3(0.82, LAMP_LIGHT_Y, 0);
  cyl(0.035, 0.035, 0.16, 'outline', tip.x, tip.y + 0.52, 0, 5);
  body.push(part(new THREE.ConeGeometry(0.42, 0.3, 6), snow ? 'white' : 'crimson', at(tip.x, tip.y + 0.41, 0, snow ? 0.88 : 1, 1, snow ? 0.88 : 1)));
  cyl(0.4, 0.43, 0.06, 'walnut', tip.x, tip.y + 0.22, 0, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cyl(0.028, 0.028, 0.46, 'walnut', tip.x + Math.sin(a) * 0.27, tip.y - 0.23, Math.cos(a) * 0.27, 4);
  }
  cyl(0.32, 0.25, 0.09, 'walnut', tip.x, tip.y - 0.31, 0, 6);
  // the pennant: two swallow tails on the post, on the side away from the lantern
  box(0.05, 0.62, 0.3, 'crimson', -0.15, 2.18, 0.0, 0, 0, -0.1);
  box(0.05, 0.3, 0.13, 'crimson', -0.19, 1.78, 0.08, 0.12, 0, -0.1);
  box(0.05, 0.3, 0.13, 'crimson', -0.19, 1.78, -0.08, -0.12, 0, -0.1);
  box(0.07, 0.08, 0.34, 'gold', -0.13, 2.46, 0);
  const glass = new THREE.CylinderGeometry(0.25, 0.21, 0.44, 6).toNonIndexed();
  glass.translate(tip.x, tip.y, 0);
  return { body: mergeGeometries(body)!, glass, tip };
}

/** What a finger can hit (own space): the post with its foot, and the hanging lantern. */
const TAP_BOXES = [
  new THREE.Box3(new THREE.Vector3(-0.35, 0, -0.35), new THREE.Vector3(0.35, 3.5, 0.35)),
  new THREE.Box3(new THREE.Vector3(0.35, LAMP_LIGHT_Y - 0.4, -0.45), new THREE.Vector3(1.3, 3.5, 0.45)),
];

export interface LandLamp {
  /** Stands it at a corner (y = the ground's top), its hook toward (tx, tz); null hides it. */
  place(at: { x: number; y: number; z: number } | null, toward: { x: number; z: number }, snow: boolean): void;
  /** 0 = day .. 1 = night. */
  setDark(k: number): void;
  readonly shown: boolean;
  /** A tap on it: how far along the ray, and the ground cell at its foot on the side of the eye. null = missed. */
  tapped(ray: THREE.Ray): { dist: number; cell: { x: number; y: number; z: number } } | null;
}

export function createLandLamp3d(scene: THREE.Scene, light: () => boolean): LandLamp {
  const group = new THREE.Group();
  group.name = 'wayLantern';
  group.visible = false;
  scene.add(group);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  const body = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const glass = new THREE.Mesh(new THREE.BufferGeometry(), LANTERN_GLASS);
  const lamp = new THREE.PointLight(LAND_LAMP, 0, REACH, 1.3);
  body.castShadow = true;
  // 28 DEC: drawn after the doll (its hidden part is 1, itself 2; core/avatarXray3d.ts), so the post stays in front of who stands behind it.
  // Before, the doll was painted over the whole post and seemed to stand on top of the lantern.
  body.renderOrder = glass.renderOrder = 2.5;
  group.add(body, glass, lamp);
  let made: boolean | null = null;
  return {
    place(at, toward, snow) {
      group.visible = at !== null;
      if (!at) return;
      if (made !== snow) {
        made = snow;
        body.geometry.dispose();
        glass.geometry.dispose();
        const g = lampGeometry(snow);
        body.geometry = g.body;
        glass.geometry = g.glass;
        lamp.position.copy(g.tip);
      }
      group.position.set(at.x, at.y, at.z);
      group.rotation.y = Math.atan2(-(toward.z - at.z), toward.x - at.x);
      lamp.visible = light();
    },
    setDark(k) {
      lamp.intensity = NIGHT * Math.max(0, Math.min(1, k));
    },
    get shown() {
      return group.visible;
    },
    tapped(ray) {
      if (!group.visible) return null;
      group.updateMatrixWorld();
      const own = ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
      const hit = TAP_BOXES.map((b) => own.intersectBox(b, new THREE.Vector3())).find((p) => p !== null);
      if (!hit) return null;
      const { x, y, z } = group.position;
      // The lantern stands on a corner of four cells: the one toward the eye.
      return { dist: own.origin.distanceTo(hit), cell: { x: ray.direction.x > 0 ? x - 1 : x, y: y - 1, z: ray.direction.z > 0 ? z - 1 : z } };
    },
  };
}
