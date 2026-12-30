// INTRO SET (artist 18 Dec): two lantern posts by the title's stage with a warm light each, the stage's shadow on the paving, and a flurry: soft
// snow from December to February, else embers rising from the lanterns. The town behind them is a photo of the game (30 Dec: it was a tavern
// front and a street of their own that no longer looked like the town). Everything is freed with the title.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { contactShadow } from '../people/contactShadow.ts';

export function introPosts(scene: THREE.Scene): { update(t: number): void; dispose(): void } {
  const geos: THREE.BufferGeometry[] = [];
  const beam = new THREE.MeshStandardMaterial({ color: hex('outline'), roughness: 0.9 });
  const glassHot = new THREE.MeshBasicMaterial({ color: hex('gold'), fog: false });
  const posts = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    posts.add(m);
  };
  const bx = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
  // The stage stands on the paving of the photo: its soft shadow.
  const shade = contactShadow();
  shade.scale.setScalar(3.9);
  shade.position.y = -0.24;
  posts.add(shade);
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
    update(t) {
      lights.forEach((l, i) => (l.intensity = 3.2 * (0.9 + Math.sin(t * 7 + i * 2) * 0.06 + Math.sin(t * 17 + i) * 0.04)));
    },
    dispose() {
      posts.removeFromParent();
      for (const x of geos) x.dispose();
      beam.dispose();
      glassHot.dispose();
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
