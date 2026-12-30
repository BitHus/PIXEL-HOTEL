// INTRO SET: what the title's two stand among on the cobbles of the town photo (30 Dec: a round plank stage with lantern posts and candles did not
// match): soft shadows at their feet, one iron lantern with a warm light, and a flurry: soft snow from December to February, else embers that rise
// from the lantern. Everything is freed with the title.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { Craft } from '../models/craft.ts';
import { contactShadow } from '../people/contactShadow.ts';
import { BARREL_AT, BARREL_S } from './introCast3d.ts';

/** In front of the dolls, on bare cobbles: farther back a flower box of the photo stood behind it, with its foot lower on the screen, and the
 *  lantern seemed to float (owner 30 Dec). */
const LANTERN_AT = new THREE.Vector3(1.15, 0, 1.5);
const LANTERN_S = 1.3;

export function introGround(scene: THREE.Scene): { update(t: number): void; dispose(): void } {
  const g = new THREE.Group();
  for (const [at, size] of [[BARREL_AT, 0.95 * BARREL_S], [LANTERN_AT, 0.72]] as const) {
    const s = contactShadow();
    s.position.set(at.x, 0.005, at.z);
    s.scale.setScalar(size);
    g.add(s);
  }
  // The lantern: an iron foot and cap, four bars, a hot flame-yellow glass, a ring to carry it by.
  const lantern = new THREE.Group();
  lantern.position.copy(LANTERN_AT);
  lantern.rotation.y = 0.5;
  lantern.scale.setScalar(LANTERN_S);
  const c = new Craft();
  c.board(0.24, 0.05, 0.24, 'ironDark', 0, 0, 0, { edge: 0.012 });
  c.board(0.24, 0.035, 0.24, 'ironDark', 0, 0.285, 0, { edge: 0.012 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.board(0.03, 0.24, 0.03, 'ironDark', x * 0.095, 0.048, z * 0.095, { edge: 0.006 });
  c.turn([[0.12, 0], [0.05, 0.08], [0.025, 0.1], [0, 0.1]], 4, 'ironDark', 0, 0.318, 0, { rot: [0, Math.PI / 4, 0] });
  c.tube([[-0.05, 0.41, 0], [-0.045, 0.47, 0], [0, 0.5, 0], [0.045, 0.47, 0], [0.05, 0.41, 0]], 0.011, 'ironDark');
  c.finish(lantern);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.236, 0.165), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  glass.position.y = 0.167;
  lantern.add(glass);
  const light = new THREE.PointLight(hex('gold'), 2.2, 4, 1.5);
  light.position.set(LANTERN_AT.x, 0.5, LANTERN_AT.z + 0.35);
  g.add(lantern, light);
  scene.add(g);
  return {
    update(t) {
      light.intensity = 2.2 * (0.9 + Math.sin(t * 7) * 0.06 + Math.sin(t * 17) * 0.04);
    },
    dispose() {
      g.removeFromParent();
      lantern.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      glass.material.dispose();
    },
  };
}

const FLAKES = 140;
const EMBERS = 22;
/** A wide window shows more air: more flakes over a wider strip. */
const FLAKES_WIDE = 420;

/** True in the snow months (December to February; `month` = Date.getMonth()). */
export const snowMonth = (month: number): boolean => month === 11 || month <= 1;

/** Snow in winter, else embers rising from the lantern. */
export function introFlurry(scene: THREE.Scene, month: number): { update(dt: number, still: boolean): void; setWide(on: boolean, centreX: number, halfW: number): void; dispose(): void } {
  const snow = snowMonth(month);
  const pos = new Float32Array(FLAKES_WIDE * 3);
  const speed = new Float32Array(FLAKES_WIDE);
  let seed = 7;
  let count = snow ? FLAKES : EMBERS;
  let midX = 0;
  let wideX = 9;
  let deep = 4;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spawn = (i: number, anywhere: boolean): void => {
    if (snow) pos.set([midX + (rnd() - 0.5) * wideX, anywhere ? rnd() * 6 : 6, 1.4 - (1 - rnd()) * deep], i * 3);
    else pos.set([LANTERN_AT.x + (rnd() - 0.5) * 0.3, anywhere ? 0.7 + rnd() * 1.6 : 0.75, LANTERN_AT.z + (rnd() - 0.5) * 0.3], i * 3);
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
      count = snow ? (on ? FLAKES_WIDE : FLAKES) : EMBERS;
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
          if (pos[k + 1]! > 1.7 + (i % 7) * 0.1) spawn(i, false);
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
