// INTRO STREET (artist 23 Dec, owner: "the intro is only phone sized when I open the game on a PC"): what a WIDE screen sees round the
// title's stage. A village evening: sky with a moon glow, hills and a far castle, a cobbled road running back between timber houses with
// lit windows, pines, lantern posts with light pools, a fence and barrels. Snow months: snow on ground, roofs and trees.
// Built only when the window is wide (title3d.ts), so a phone in portrait pays nothing. Cheap: everything is baked into FOUR meshes
// (solid, lit glass, glow, sky) and one star cloud, no lights of its own. Freed with the title. No game rules.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { createBaker, type Baker } from './introBake.ts';

/** Where the ground lies: the foot of the plank stage. */
const GROUND = -0.2;
/** The evening haze: far things melt into it (the wide title's fog colour). */
export const STREET_HAZE = '#28304f';

interface HouseSpec {
  x: number;
  z: number;
  turn: number;
  w: number;
  h: number;
  d: number;
  wall: string;
  roof: string;
}

const HOUSES: readonly HouseSpec[] = [
  // Left of the road, from near to far.
  { x: -11.6, z: -5.2, turn: 0.55, w: 3.6, h: 2.7, d: 3.4, wall: '#8a5a54', roof: '#33304f' },
  { x: -11.2, z: -11.5, turn: 0.4, w: 3.4, h: 2.4, d: 3.2, wall: '#75647a', roof: '#4a2a35' },
  { x: -13.4, z: -17.5, turn: 0.35, w: 3.6, h: 2.6, d: 3, wall: '#80585c', roof: '#33304f' },
  // Between the road and the tavern.
  { x: -4.9, z: -16, turn: -0.35, w: 3, h: 2.1, d: 3, wall: '#8a6350', roof: '#33304f' },
  { x: -7, z: -23, turn: -0.3, w: 3.2, h: 2.2, d: 3, wall: '#75647a', roof: '#4a2a35' },
  // Right of the tavern, then the far ends for very wide screens.
  { x: 8.3, z: -5.6, turn: -0.22, w: 3.5, h: 2.6, d: 3.2, wall: '#75647a', roof: '#4a2a35' },
  { x: 13, z: -5, turn: -0.4, w: 3.8, h: 3, d: 3.2, wall: '#8a5a54', roof: '#33304f' },
  { x: 18, z: -5.6, turn: -0.5, w: 3.6, h: 2.5, d: 3.2, wall: '#75647a', roof: '#4a2a35' },
  { x: -17, z: -4.6, turn: 0.6, w: 3.8, h: 2.9, d: 3.2, wall: '#75647a', roof: '#4a2a35' },
  { x: -22, z: -5.4, turn: 0.6, w: 3.6, h: 2.6, d: 3.2, wall: '#8a6350', roof: '#33304f' },
];

/** x, z, size. */
const PINES: readonly (readonly [number, number, number])[] = [
  [-8.9, -4.1, 1.25], [-9.9, -2.2, 0.9], [-14.2, -4, 1.5], [-14.6, -8.5, 1.7], [-8.4, -15, 1.3], [-2.4, -13.5, 1.2], [-1.4, -10.5, 1.2],
  [6.1, -4.7, 1.2], [6.2, -8.4, 1.9], [10.6, -3.4, 1.2], [10.8, -9, 2], [15.6, -4, 1.4], [-19.4, -3.6, 1.4], [20.5, -4, 1.6], [3.2, -10, 2],
];

/** Lantern posts along the road and in front of the houses: x, z. */
const LAMPS: readonly (readonly [number, number])[] = [[-8, -3.1], [-3.7, -7], [-8.6, -10.5], [6.9, -2.6], [12, -2.2], [-13, -1.9], [-18.5, -1.6]];

/** The road's middle at depth z: from the player's feet, past the stage, away to the left. */
const roadX = (z: number): number => -4.3 - 0.012 * Math.min(0, z - 2) ** 2 + 0.05 * Math.min(0, z);

export function introStreet(scene: THREE.Scene, snow: boolean): { setVisible(on: boolean): void; dispose(): void } {
  const g = new THREE.Group();
  const at = new THREE.Matrix4();
  const solid = createBaker(at);
  const glass = createBaker(at);
  const glow = createBaker(at);
  let seed = 23;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const col = new THREE.Color();
  /** One part in one colour, placed in `at` space (the house or prop being built). */
  const put = (into: Baker, geo: THREE.BufferGeometry, tone: string, x: number, y: number, z: number, rot?: THREE.Euler): THREE.BufferGeometry => into.put(geo, tone, x, y, z, rot);
  const box = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
  /** A soft round light: warm in the middle, black (= nothing, it is added) at the rim. */
  const light = (r: number, tone: string, x: number, y: number, z: number, flat: boolean): void => {
    const c = put(glow, new THREE.CircleGeometry(r, 20), tone, x, y, z, flat ? new THREE.Euler(-Math.PI / 2, 0, 0) : undefined).attributes.color!;
    // CircleGeometry, unindexed: every triangle is (rim, rim, middle).
    for (let i = 0; i < c.count; i++) if (i % 3 !== 2) c.setXYZ(i, 0, 0, 0);
  };
  const SNOW = '#aab4cc';
  const BEAM = '#2a1c28';

  const house = (s: HouseSpec): void => {
    at.makeRotationY(s.turn).setPosition(s.x, GROUND, s.z);
    const { w, h, d } = s;
    const rise = w * 0.42;
    put(solid, box(w + 0.16, 0.36, d + 0.16), '#3a4466', 0, 0.18, 0);
    put(solid, box(w, h, d), s.wall, 0, h / 2, 0);
    // The gable faces the street: a wall triangle between two overhanging roof slabs.
    const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
    put(solid, new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }), s.wall, 0, h, -d / 2);
    const lean = Math.atan2(rise, w / 2);
    const slab = Math.hypot(w / 2, rise) + 0.42;
    for (const side of [-1, 1]) {
      const r = new THREE.Euler(0, 0, -side * lean);
      // Middle of the slope, pushed out along its own normal by half a slab.
      const mx = side * (w / 4 + 0.13);
      const my = h + rise / 2 - 0.13 * Math.tan(lean);
      const nx = side * Math.sin(lean);
      const ny = Math.cos(lean);
      put(solid, box(slab, 0.16, d + 0.5), s.roof, mx + nx * 0.08, my + ny * 0.08, 0, r);
      if (snow) put(solid, box(slab - 0.1, 0.12, d + 0.56), SNOW, mx + nx * 0.2, my + ny * 0.2, 0, r);
    }
    // Timber: corner posts, two rails, a king post in the gable.
    const f = d / 2 + 0.03;
    for (const x of [-w / 2 + 0.07, w / 2 - 0.07]) put(solid, box(0.17, h, 0.1), BEAM, x, h / 2, f);
    for (const y of [h * 0.52, h]) put(solid, box(w, 0.15, 0.1), BEAM, 0, y, f);
    put(solid, box(0.15, rise * 0.86, 0.1), BEAM, 0, h + rise * 0.43, f);
    put(solid, box(0.5, 1.1, 0.5), '#4a3a48', w * 0.27, h + rise * 0.75, -d * 0.2);
    if (snow) put(solid, box(0.58, 0.1, 0.58), SNOW, w * 0.27, h + rise * 0.75 + 0.6, -d * 0.2);
    // Door and windows; a dark one now and then, somebody sleeps early.
    const doorX = rnd() < 0.5 ? -w * 0.22 : w * 0.22;
    put(solid, box(0.74, 1.14, 0.12), BEAM, doorX, 0.6, f);
    put(solid, box(0.56, 0.98, 0.14), '#73402f', doorX, 0.55, f + 0.02);
    const windows: [number, number][] = [[-doorX, h * 0.29 + 0.1], [-w * 0.24, h * 0.76], [w * 0.24, h * 0.76]];
    for (const [x, y] of windows) {
      const lit = rnd() < 0.85;
      put(solid, box(0.72, 0.72, 0.1), BEAM, x, y, f + 0.02);
      put(lit ? glass : solid, box(0.54, 0.54, 0.06), lit ? (rnd() < 0.5 ? '#f79a3a' : hex('gold')) : '#2b3357', x, y, f + 0.06);
      put(solid, box(0.05, 0.54, 0.05), BEAM, x, y, f + 0.09);
      put(solid, box(0.54, 0.05, 0.05), BEAM, x, y, f + 0.09);
      if (snow) put(solid, box(0.8, 0.08, 0.2), SNOW, x, y - 0.38, f + 0.06);
      if (lit) light(0.8, '#4a2a12', x, y, f + 0.12, false);
    }
  };

  const pine = (x: number, z: number, s: number): void => {
    at.makeRotationY(rnd() * 3).scale(new THREE.Vector3(s, s, s)).setPosition(x, GROUND, z);
    put(solid, new THREE.CylinderGeometry(0.13, 0.18, 0.6, 7), '#3e2731', 0, 0.3, 0);
    for (const [r, y, hh] of [[0.95, 0.95, 1.1], [0.74, 1.6, 1], [0.5, 2.2, 0.95]] as const) {
      put(solid, new THREE.ConeGeometry(r, hh, 9), '#1d4a48', 0, y, 0);
      if (snow) put(solid, new THREE.ConeGeometry(r * 0.62, hh * 0.62, 9), SNOW, 0, y + hh * 0.22, 0);
    }
  };

  const lamp = (x: number, z: number): void => {
    at.makeTranslation(x, GROUND, z);
    put(solid, box(0.36, 0.16, 0.36), '#3a4466', 0, 0.08, 0);
    put(solid, box(0.13, 1.9, 0.13), '#4a2f35', 0, 1, 0);
    put(solid, box(0.4, 0.07, 0.4), BEAM, 0, 1.95, 0);
    put(glass, box(0.25, 0.34, 0.25), hex('butter'), 0, 2.15, 0);
    for (const cx of [-0.14, 0.14]) for (const cz of [-0.14, 0.14]) put(solid, box(0.05, 0.36, 0.05), BEAM, cx, 2.15, cz);
    put(solid, new THREE.ConeGeometry(0.34, 0.24, 4).rotateY(Math.PI / 4), snow ? SNOW : BEAM, 0, 2.44, 0);
    light(0.95, '#7a4212', 0, 2.15, 0.2, false);
    light(1.7, '#8a4a18', 0, 0.035, 0, true);
  };

  // The ground: one wide sheet, the trodden road with loose cobbles, soft mounds beside it.
  at.makeTranslation(0, GROUND, 0);
  const earth = snow ? '#8890a6' : '#3c5a48';
  put(solid, new THREE.PlaneGeometry(150, 60).rotateX(-Math.PI / 2), earth, 0, 0, -18);
  // The road bed, then the cobbles in staggered rows that follow the bend.
  const ROW = 0.36;
  for (let z = 7.2, row = 0; z > -26; z -= ROW, row++) {
    const bend = new THREE.Euler(0, Math.atan(roadX(z + 0.5) - roadX(z - 0.5)), 0);
    put(solid, box(2.5 + rnd() * 0.24, 0.02, ROW + 0.16), '#4a4a5e', roadX(z), 0.006, z, bend);
    for (let k = 0; k < 6; k++) {
      const off = (k - 2.5) * 0.41 + (row % 2 ? 0.1 : -0.1);
      if (rnd() < 0.07) continue;
      put(solid, box(0.33 + rnd() * 0.05, 0.06, 0.27 + rnd() * 0.04), ['#767c92', '#6a6f86', '#82879a', '#75707f'][Math.floor(rnd() * 4)]!, roadX(z) + off, 0.015 + rnd() * 0.012, z, bend);
    }
  }
  for (let i = 0; i < 46; i++) {
    const z = 3 - rnd() * 24;
    const side = i % 2 ? 1 : -1;
    const x = roadX(z) + side * (1.9 + rnd() * (side > 0 ? 0.9 : 12));
    if (Math.hypot(x, z) < 2.6) continue; // never on the stage
    const r = 0.35 + rnd() * 0.6;
    put(solid, new THREE.SphereGeometry(r, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 0.8), snow ? '#9aa2b8' : '#34604a', x, -0.02, z);
  }
  // A low fence along the left of the road, in front of the houses.
  for (let i = 0; i < 9; i++) {
    const x = -7.6 - i * 0.95;
    const z = -1.7 + i * 0.07;
    put(solid, box(0.14, 0.72, 0.14), '#5a3a36', x, 0.36, z);
    if (snow) put(solid, box(0.2, 0.08, 0.2), SNOW, x, 0.75, z);
    if (i < 8) for (const y of [0.3, 0.55]) put(solid, box(0.95, 0.09, 0.07), '#6b4539', x - 0.475, y, z + 0.03);
  }
  // The tavern front (introSet3d.ts, wide place) gets a chimney, and snow on its roof like its neighbours.
  at.makeTranslation(1.35, GROUND, -5.4);
  put(solid, box(0.7, 1.5, 0.6), '#5a4450', 2.6, 5.1, -0.3);
  if (snow) {
    put(solid, box(0.8, 0.12, 0.7), SNOW, 2.6, 5.9, -0.3);
    const slope = new THREE.Euler(0.88, 0, 0);
    put(solid, box(8.7, 0.14, 1.05), SNOW, 0, 4.72, 0.56, slope);
    // The snow's lower edge hangs down the roof in uneven soft steps, without gaps.
    for (let i = 0; i < 12; i++) {
      const drop = 0.12 + rnd() * 0.3;
      put(solid, box(0.725, 0.14, drop), SNOW, -3.99 + i * 0.725, 4.72 - Math.sin(0.88) * (0.52 + drop / 2), 0.56 + Math.cos(0.88) * (0.52 + drop / 2), slope);
    }
  }
  // Stone feet under the stage's lantern posts (they end at stage height, introSet3d.ts).
  at.makeTranslation(0, GROUND, -0.7);
  for (const x of [-1.95, 1.95]) put(solid, box(0.34, 0.3, 0.34), '#5a6078', x, 0.15, 0);
  HOUSES.forEach(house);
  PINES.forEach(([x, z, s]) => pine(x, z, s));
  LAMPS.forEach(([x, z]) => lamp(x, z));

  // Far away: hills, and the castle over the end of the road (haze does the rest).
  at.makeTranslation(0, GROUND, 0);
  for (const [x, z, r, sy] of [[-30, -34, 13, 0.3], [-12, -38, 14, 0.26], [6, -36, 12, 0.34], [24, -36, 14, 0.36], [44, -38, 14, 0.3], [-50, -38, 14, 0.32]] as const) {
    put(solid, new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, sy, 0.6), '#39456f', x, -0.2, z);
  }
  at.makeTranslation(-10.5, 2.6, -31);
  put(solid, box(7, 2.6, 2), '#39406a', 0, 1.3, 0);
  for (const [x, h] of [[-3.6, 4.4], [3.6, 4.2], [-1.2, 5.6], [1.5, 4.8]] as const) {
    put(solid, new THREE.CylinderGeometry(0.75, 0.8, h, 10), '#39406a', x, h / 2, 0.4);
    put(solid, new THREE.ConeGeometry(1.05, 1.7, 10), '#4a3a6a', x, h + 0.8, 0.4);
    put(glass, box(0.22, 0.42, 0.1), '#e08a3a', x, h * 0.72, 1.2);
  }

  const own: { dispose(): void }[] = [];
  const add = <T extends THREE.Mesh | THREE.Points>(m: T): T => {
    own.push(m.geometry, m.material as THREE.Material);
    g.add(m);
    return m;
  };
  add(solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
  add(glass.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  add(glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

  // The sky: deep blue above, a lighter band over the hills, a wide soft moon glow (colours on a coarse grid, no texture).
  const sky = new THREE.PlaneGeometry(190, 44, 76, 22);
  const sp = sky.attributes.position!;
  const sc = new Float32Array(sp.count * 3);
  const zenith = new THREE.Color('#12172f');
  const band = new THREE.Color('#3a4680');
  const moonlit = new THREE.Color('#5a6cb0');
  for (let i = 0; i < sp.count; i++) {
    const y = sp.getY(i) + 14; // height over the ground
    col.copy(band).lerp(zenith, THREE.MathUtils.smoothstep(y, 0, 19));
    const r = Math.hypot(sp.getX(i) + 11, y - 9);
    col.lerp(moonlit, 0.55 * (1 - THREE.MathUtils.smoothstep(r, 0, 15)));
    col.toArray(sc, i * 3);
  }
  sky.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const dome = add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false })));
  dome.position.set(0, 14, -44);
  dome.renderOrder = -2;

  const pos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) pos.set([(rnd() - 0.5) * 150, 6 + rnd() * 22, -43], i * 3);
  const starGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: hex('butter'), size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.7, depthWrite: false });
  const stars = add(new THREE.Points(starGeo, starMat));
  stars.renderOrder = -1;
  scene.add(g);

  return {
    setVisible: (on) => void (g.visible = on),
    dispose() {
      g.removeFromParent();
      for (const o of own) o.dispose();
    },
  };
}
