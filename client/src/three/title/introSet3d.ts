// INTRO SET (artist 18 Dec): the title's backdrop. A timber-framed tavern front (cream plaster, dark oak beams, a jettied upper storey,
// plum roof, warm glowing windows and an open door that backlights the doll, two crimson banners), two lantern posts by the stage with
// a warm light each, and a flurry: soft snow from December to February, else embers rising from the lanterns. Cheap on a phone: about
// 60 small meshes sharing 9 materials, 2 point lights, one Points cloud of 140. Everything is freed with the title.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const FACADE_Z = 0;
/** The front stands back from the stage and a little smaller, so the logo floats in the night sky above its roof. */
const FACADE_AT = new THREE.Vector3(0, -0.2, -4.6);
const FACADE_SCALE = 0.62;
/** WIDE SCREENS (23 Dec): the front stands full size behind the doll and the frog, a house in the street (introStreet3d.ts). */
const FACADE_WIDE_AT = new THREE.Vector3(1.35, -0.2, -5.4);

export function introFacade(scene: THREE.Scene): { update(t: number): void; setWide(on: boolean): void; dispose(): void } {
  const g = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const std = (tone: PaletteName, rough = 0.9): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color: hex(tone), roughness: rough });
    mats.push(m);
    return m;
  };
  // Night: dark warm plaster and near-black oak, so the windows and the door carry the light.
  const plaster = std('clay');
  const beam = std('outline');
  const roof = std('plum');
  const stone = std('slate');
  const banner = std('crimson', 0.8);
  const trim = std('gold', 0.6);
  const glass = new THREE.MeshBasicMaterial({ color: hex('orange'), fog: false });
  const glassHot = new THREE.MeshBasicMaterial({ color: hex('gold'), fog: false });
  const halo = new THREE.MeshBasicMaterial({ color: hex('orange'), transparent: true, opacity: 0.16, depthWrite: false, fog: false });
  mats.push(glass, glassHot, halo);
  let into: THREE.Group = g;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rz = 0): THREE.Mesh => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    into.add(m);
    return m;
  };
  const bx = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
  // Ground floor (stone plinth + plaster), the jettied upper storey a little forward, a plum roof.
  add(bx(7.4, 0.45, 0.5), stone, 0, 0.22, FACADE_Z + 0.05);
  add(bx(7.2, 1.95, 0.3), plaster, 0, 1.4, FACADE_Z);
  add(bx(7.8, 1.6, 0.3), plaster, 0, 3.2, FACADE_Z + 0.25);
  add(bx(8.2, 0.16, 0.5), beam, 0, 2.42, FACADE_Z + 0.2);
  const roofMesh = add(new THREE.CylinderGeometry(1.1, 1.1, 8.6, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roof, 0, 4.35, FACADE_Z + 0.1);
  roofMesh.scale.set(1, 0.7, 1);
  // Beams: posts, rails and two braces on the upper storey.
  for (const x of [-3.5, -1.9, 1.9, 3.5]) add(bx(0.16, 1.95, 0.36), beam, x, 1.4, FACADE_Z + 0.02);
  for (const x of [-3.8, -1.3, 1.3, 3.8]) add(bx(0.16, 1.6, 0.36), beam, x, 3.2, FACADE_Z + 0.27);
  add(bx(7.8, 0.14, 0.36), beam, 0, 3.97, FACADE_Z + 0.27);
  for (const [x, rz] of [[-2.55, 0.62], [2.55, -0.62]] as const) add(bx(0.13, 1.7, 0.34), beam, x, 3.2, FACADE_Z + 0.27, rz);
  // Windows: a warm pane with an oak cross and a soft halo; the doorway glows hotter and backlights the doll.
  const win = (x: number, y: number, w: number, h: number, z: number): void => {
    add(bx(w + 0.9, h + 0.9, 0.01), halo, x, y, z + 0.17);
    add(bx(w, h, 0.05), glass, x, y, z + 0.16);
    add(bx(0.06, h, 0.08), beam, x, y, z + 0.19);
    add(bx(w, 0.06, 0.08), beam, x, y, z + 0.19);
    add(bx(w + 0.2, 0.1, 0.16), beam, x, y - h / 2 - 0.05, z + 0.2);
  };
  win(-2.7, 1.5, 0.8, 0.8, FACADE_Z);
  win(2.7, 1.5, 0.8, 0.8, FACADE_Z);
  win(-2.55, 3.25, 0.62, 0.7, FACADE_Z + 0.25);
  win(0, 3.25, 0.62, 0.7, FACADE_Z + 0.25);
  win(2.55, 3.25, 0.62, 0.7, FACADE_Z + 0.25);
  add(bx(2.2, 2.4, 0.01), halo, 0.55, 1.2, FACADE_Z + 0.17);
  add(bx(1.05, 1.6, 0.05), glassHot, 0.55, 1.0, FACADE_Z + 0.16);
  add(new THREE.CylinderGeometry(0.525, 0.525, 0.05, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), glassHot, 0.55, 1.8, FACADE_Z + 0.16);
  add(bx(0.14, 1.95, 0.4), beam, -0.05, 1.2, FACADE_Z + 0.05);
  add(bx(0.14, 1.95, 0.4), beam, 1.15, 1.2, FACADE_Z + 0.05);
  // Two crimson banners with a gold hem on the upper storey (they sway a little).
  const banners: THREE.Mesh[] = [];
  for (const x of [-1.95, 1.95]) {
    banners.push(add(bx(0.5, 0.95, 0.04), banner, x, 2.95, FACADE_Z + 0.48));
    add(bx(0.56, 0.07, 0.06), trim, x, 3.45, FACADE_Z + 0.48);
    add(bx(0.5, 0.08, 0.05), trim, x, 2.5, FACADE_Z + 0.49);
  }
  g.position.copy(FACADE_AT);
  g.scale.setScalar(FACADE_SCALE);
  scene.add(g);
  const posts = new THREE.Group();
  into = posts;
  // Lantern posts by the stage (full size, on the stage line): an oak post, an arm, a walnut lantern with a hot pane and a warm light.
  const lights: THREE.PointLight[] = [];
  for (const x of [-1.95, 1.95]) {
    add(bx(0.14, 2.3, 0.14), beam, x, 1.15, -0.7);
    add(bx(0.5, 0.08, 0.08), beam, x + (x < 0 ? 0.2 : -0.2), 2.25, -0.7);
    const lx = x + (x < 0 ? 0.38 : -0.38);
    add(bx(0.26, 0.05, 0.26), beam, lx, 2.08, -0.7);
    add(bx(0.18, 0.24, 0.18), glassHot, lx, 1.93, -0.7);
    add(bx(0.24, 0.04, 0.24), beam, lx, 1.79, -0.7);
    const l = new THREE.PointLight(hex('orange'), 3.2, 5.5, 1.5);
    l.position.set(lx, 1.9, -0.45);
    posts.add(l);
    lights.push(l);
  }
  scene.add(posts);
  return {
    setWide(on) {
      g.position.copy(on ? FACADE_WIDE_AT : FACADE_AT);
      g.scale.setScalar(on ? 1 : FACADE_SCALE);
    },
    update(t) {
      lights.forEach((l, i) => (l.intensity = 3.2 * (0.9 + Math.sin(t * 7 + i * 2) * 0.06 + Math.sin(t * 17 + i) * 0.04)));
      banners.forEach((b, i) => (b.rotation.z = Math.sin(t * 1.3 + i * 1.7) * 0.03));
    },
    dispose() {
      g.removeFromParent();
      posts.removeFromParent();
      for (const x of geos) x.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

const FLAKES = 140;
/** A wide window shows more air: more flakes over a wider strip. */
const FLAKES_WIDE = 420;

/** True in the snow months (December to February; `month` = Date.getMonth()). */
export const snowMonth = (month: number): boolean => month === 11 || month <= 1;

/** Snow in winter, else embers rising from the lanterns. */
export function introFlurry(scene: THREE.Scene, month: number): { update(dt: number, still: boolean): void; setWide(on: boolean, centreX: number, halfW: number): void; dispose(): void } {
  const snow = snowMonth(month);
  const pos = new Float32Array(FLAKES_WIDE * 3);
  const speed = new Float32Array(FLAKES_WIDE);
  let seed = 7;
  let count = FLAKES;
  let midX = 0;
  let wideX = 9;
  let deep = 4;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spawn = (i: number, anywhere: boolean): void => {
    if (snow) pos.set([midX + (rnd() - 0.5) * wideX, anywhere ? rnd() * 6 : 6, 1.4 - (1 - rnd()) * deep], i * 3);
    else pos.set([(rnd() < 0.5 ? -1.57 : 1.57) + (rnd() - 0.5) * 0.3, anywhere ? 1.9 + rnd() * 3 : 1.95, -0.7 + (rnd() - 0.5) * 0.3], i * 3);
    speed[i] = 0.25 + rnd() * 0.35;
  };
  for (let i = 0; i < FLAKES_WIDE; i++) spawn(i, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setDrawRange(0, count);
  const mat = new THREE.PointsMaterial({ color: hex(snow ? 'white' : 'gold'), size: snow ? 4 : 3, sizeAttenuation: false, transparent: true, opacity: snow ? 0.85 : 0.9, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  let t = 0;
  return {
    setWide(on, centreX, halfW) {
      count = on ? FLAKES_WIDE : FLAKES;
      midX = on ? centreX : 0;
      wideX = on ? halfW * 2.6 : 9; // the strip reaches back, where the view is wider
      deep = on ? 7 : 4;
      for (let i = 0; i < count; i++) spawn(i, true);
      geo.setDrawRange(0, count);
      geo.attributes.position!.needsUpdate = true;
    },
    update(dt, still) {
      if (still) return;
      t += dt;
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        if (snow) {
          pos[k + 1] = pos[k + 1]! - speed[i]! * dt;
          pos[k] = pos[k]! + Math.sin(t * 0.9 + i) * 0.12 * dt;
          if (pos[k + 1]! < 0) spawn(i, false);
        } else {
          pos[k + 1] = pos[k + 1]! + speed[i]! * 1.4 * dt;
          pos[k] = pos[k]! + Math.sin(t * 2 + i) * 0.15 * dt;
          if (pos[k + 1]! > 5) spawn(i, false);
        }
      }
      geo.attributes.position!.needsUpdate = true;
    },
    dispose() {
      pts.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
