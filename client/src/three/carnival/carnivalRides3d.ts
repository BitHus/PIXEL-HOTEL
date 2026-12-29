// KERMIS 25 DEC (sheet Bladen/kermis.png): the two rides behind the fence: the big wheel (north) and the carousel (south). They are scenery, nothing to
// tap; they turn slowly (still under reduced motion). Each has a baked foot (carnivalWorld3d.ts) and one turning mesh. Looks only.
import * as THREE from 'three';
import { painted } from '../nature/paint3d.ts';
import { bake, bakedGlow, bakedPlain, freeTemplate } from '../square/squareBake.ts';
import { cone, shell, tint, tube, type Tone } from '../square/townPieces3d.ts';
import { beam, BERRY, BLUE, bulb, CORAL, CREAM, DARK, hem, HONEY, IRON, MINT, type P, ringEdge, roundCloth, SNOW, STONE, turnedThing, WOOD_LIGHT } from './carnivalKit3d.ts';

export const WHEEL = { x: 12.9, z: -3.7, y: 3.15, r: 2.35 } as const;
export const CAROUSEL = { x: 13, z: 18.6, r: 2.15 } as const;
const CABINS = 8;

export function wheelFoot(p: P): void {
  const { x, z, y } = WHEEL;
  for (const s of [-1, 1]) {
    const q = z + s * 0.78;
    for (const d of [-1, 1]) {
      painted(shell(p, 0.62, 0.26, 0.5, STONE, x + d * 1.6, 0, q), 'stone');
      beam(p, [x + d * 1.6, 0.2, q], [x + d * 0.06, y, q], 0.24, BLUE);
    }
    beam(p, [x - 1.02, 1.3, q], [x + 1.02, 1.3, q], 0.17, BLUE);
    const cap = painted(tube(p, 0.3, 0.3, 0.2, IRON, 0, 0, 0, 10), 'none');
    cap.rotation.x = Math.PI / 2;
    cap.position.set(x, y, q);
    turnedThing(p, [[0.3, 0], [0.18, 0.1], [0.001, 0.12]], x, y, q + s * 0.08, IRON, 10).rotation.x = (s * Math.PI) / 2;
  }
}

/** Bakes a template that was built 20 up (so no face counts as lying on the ground) round its own middle. */
function turning(t: THREE.Group): { solid: THREE.Mesh; glow: THREE.Mesh | null } {
  const b = bake(t);
  freeTemplate(t);
  b.solid!.translate(0, -20, 0);
  const solid = new THREE.Mesh(b.solid!, bakedPlain);
  solid.castShadow = solid.receiveShadow = true;
  if (!b.glow) return { solid, glow: null };
  b.glow.translate(0, -20, 0);
  return { solid, glow: new THREE.Mesh(b.glow, bakedGlow) };
}

export interface Rides {
  group: THREE.Group;
  turn(t: number): void;
}

export function createRides(snow: boolean): Rides {
  const group = new THREE.Group();
  group.name = 'carnival-rides';

  // THE WHEEL: two rims, spokes, rods; the cabins hang level (one instanced mesh).
  const w = new THREE.Group();
  const at = (k: number, n: number, r: number, z: number): [number, number, number] => [Math.cos((k / n) * Math.PI * 2) * r, 20 + Math.sin((k / n) * Math.PI * 2) * r, z];
  for (const z of [-0.46, 0.46]) {
    for (let k = 0; k < 16; k++) beam(w, at(k, 16, WHEEL.r, z), at(k + 1.06, 16, WHEEL.r, z), 0.13, BLUE, 'none', 0.2);
    for (let k = 0; k < CABINS; k++) beam(w, at(k, CABINS, 0.1, z), at(k, CABINS, WHEEL.r, z), 0.11, CREAM, 'none');
    for (let k = 0; k < 16; k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), bulb(k % 2 ? 'warm' : 'coral'));
      m.position.set(...at(k + 0.5, 16, WHEEL.r, z * 1.22));
      w.add(m);
    }
  }
  for (let k = 0; k < CABINS; k++) beam(w, at(k, CABINS, WHEEL.r, -0.5), at(k, CABINS, WHEEL.r, 0.5), 0.09, IRON, 'none');
  beam(w, [0, 20, -0.8], [0, 20, 0.8], 0.24, IRON, 'none');
  const wheel = turning(w);
  const spin = new THREE.Group();
  spin.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
  spin.add(wheel.solid);
  if (wheel.glow) spin.add(wheel.glow);
  group.add(spin);

  const c = new THREE.Group();
  const cab = (tone: Tone): void => {
    painted(shell(c, 0.72, 0.4, 0.62, tone, 0, 19.32, 0), 'none');
    painted(shell(c, 0.8, 0.07, 0.7, WOOD_LIGHT, 0, 19.7, 0), 'none');
    for (const s of [-1, 1]) beam(c, [s * 0.32, 19.74, 0], [0, 20.02, 0], 0.05, IRON, 'none');
  };
  cab(CREAM);
  const cg = bake(c).solid!;
  freeTemplate(c);
  cg.translate(0, -20, 0);
  const cabins = new THREE.InstancedMesh(cg, bakedPlain, CABINS);
  cabins.castShadow = true;
  cabins.frustumCulled = false;
  const tones = [CORAL, CREAM, MINT, CREAM].map((m) => (m as THREE.MeshStandardMaterial).color);
  for (let k = 0; k < CABINS; k++) cabins.setColorAt(k, tones[k % tones.length]!);
  group.add(cabins);
  const mx = new THREE.Matrix4();

  // THE CAROUSEL: canopy, mast, six ponies on their poles.
  const r = new THREE.Group();
  const y = 20;
  const R = CAROUSEL.r;
  roundCloth(r, [[R + 0.12, y + 2.05], [R - 0.7, y + 2.36], [R - 1.45, y + 2.75], [0.1, y + 3.3]], 0, 0, 12, [BERRY, CREAM], { steps: 2 });
  roundCloth(r, [[R + 0.1, y + 2.0], [0.2, y + 2.4]], 0, 0, 12, [DARK], { steps: 1, inside: true });
  hem(r, ringEdge(0, 0, R + 0.09, y + 2.05), 12, [MINT, MINT], 0.32, 0.08, 3);
  if (snow) roundCloth(r, [[0.74, y + 2.79], [0.14, y + 3.33]], 0, 0, 12, [SNOW], { steps: 2 });
  turnedThing(r, [[0.1, 0], [0.1, 0.16], [0.2, 0.2], [0.2, 0.32], [0.001, 0.46]], 0, y + 3.24, 0, WOOD_LIGHT, 8);
  roundCloth(r, [[0.42, y + 0.3], [0.34, y + 1.2], [0.46, y + 2.2]], 0, 0, 8, [BLUE, CREAM], { steps: 1 });
  for (let k = 0; k < 6; k++) {
    const g = new THREE.Group();
    const a = (k / 6) * Math.PI * 2;
    g.position.set(Math.sin(a) * 1.5, y + 0.3 + (k % 2) * 0.16, Math.cos(a) * 1.5);
    g.rotation.y = a + Math.PI / 2;
    r.add(g);
    tube(g, 0.032, 0.032, 1.56 - (k % 2) * 0.13, HONEY, 0, 0, 0, 5);
    g.scale.setScalar(1.25);
    pony(g, k % 3 === 0 ? MINT : k % 3 === 1 ? CORAL : BLUE, k);
  }
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), bulb(k % 2 ? 'warm' : 'mint'));
    m.position.set(Math.sin(a) * (R + 0.24), y + 2.14, Math.cos(a) * (R + 0.24));
    r.add(m);
  }
  const round = turning(r);
  const carousel = new THREE.Group();
  carousel.position.set(CAROUSEL.x, 0, CAROUSEL.z);
  carousel.add(round.solid);
  if (round.glow) carousel.add(round.glow);
  group.add(carousel);

  const turn = (t: number): void => {
    const a = 0.2 + t * 0.12;
    spin.rotation.z = a;
    for (let k = 0; k < CABINS; k++) {
      const q = a + (k / CABINS) * Math.PI * 2;
      cabins.setMatrixAt(k, mx.makeTranslation(WHEEL.x + Math.cos(q) * WHEEL.r, WHEEL.y + Math.sin(q) * WHEEL.r, WHEEL.z));
    }
    cabins.instanceMatrix.needsUpdate = true;
    carousel.rotation.y = t * 0.3;
  };
  turn(0);
  return { group, turn };
}

export function carouselFoot(p: P): void {
  const { x, z, r } = CAROUSEL;
  // 29 DEC: a board floor laid in wedges (it was a bare grey-green disc), a red step and a pale stone foot round it.
  roundCloth(p, [[r + 0.2, 0], [r + 0.2, 0.16]], x, z, 18, [STONE], { steps: 1 });
  roundCloth(p, [[r + 0.2, 0.16], [r, 0.17], [r, 0.3]], x, z, 18, [BERRY], { steps: 1 });
  roundCloth(p, [[r, 0.3], [r - 0.16, 0.302]], x, z, 18, [HONEY], { steps: 1 });
  roundCloth(p, [[r - 0.16, 0.302], [0.42, 0.303]], x, z, 18, [BOARD, BOARD_L], { steps: 1 });
}

const [BOARD, BOARD_L] = [tint('oak', 'walnut', 0.3), tint('oak', 'tan', 0.35)];
/** Coat, mane and hooves: a bay, a dapple grey, a black, a chestnut, a cream and a dun. */
const COATS: readonly (readonly [Tone, Tone])[] = [
  [tint('oak', 'walnut', 0.35), tint('outline', 'walnut', 0.4)], [tint('steel', 'silver', 0.45), tint('slate', 'steel', 0.2)], [tint('night', 'slate', 0.4), tint('cream', 'silver', 0.4)],
  [tint('rust', 'oak', 0.5), tint('butter', 'tan', 0.4)], [CREAM, tint('oak', 'tan', 0.4)], [tint('tan', 'oak', 0.4), tint('walnut', 'outline', 0.4)],
];
/** A round little wooden pony, nose along +z, its back at 0.75: a coat of its own, a full mane and tail, a woven blanket under a saddle, a bridle. */
function pony(p: P, saddle: Tone, k: number): void {
  const [CREAM, MANE] = COATS[k % COATS.length]!;
  const body = turnedThing(p, [[0.001, 0], [0.15, 0.05], [0.2, 0.22], [0.17, 0.42], [0.19, 0.6], [0.001, 0.7]], 0, 0.62, -0.36, CREAM, 7);
  body.rotation.x = Math.PI / 2;
  roundCloth(body, [[0.205, 0.24], [0.195, 0.46]], 0, 0, 7, [saddle], { steps: 1 });
  beam(p, [0, 0.66, 0.2], [0, 1.02, 0.36], 0.17, CREAM, 'none', 0.2);
  beam(p, [0, 1.06, 0.26], [0, 0.94, 0.6], 0.18, CREAM, 'none', 0.18);
  beam(p, [0, 0.76, 0.1], [0, 1.2, 0.24], 0.09, MANE, 'none', 0.16);
  beam(p, [0, 1.17, 0.24], [0, 1.1, 0.42], 0.1, MANE, 'none', 0.08);
  beam(p, [0, 0.72, -0.32], [0, 0.6, -0.5], 0.13, MANE, 'none');
  beam(p, [0, 0.64, -0.47], [0, 0.32, -0.52], 0.11, MANE, 'none');
  beam(p, [0, 0.8, 0.02], [0, 0.84, -0.2], 0.24, WOOD_LIGHT, 'none', 0.08);
  beam(p, [0, 0.985, 0.49], [0, 0.965, 0.54], 0.21, HONEY, 'none', 0.21);
  for (const s of [-1, 1]) {
    painted(cone(p, 0.05, 0.13, CREAM, s * 0.06, 1.12, 0.3, 4), 'none');
    beam(p, [s * 0.1, 0.55, 0.2], [s * 0.1, 0.28, 0.4], 0.09, CREAM, 'none');
    beam(p, [s * 0.1, 0.55, -0.22], [s * 0.1, 0.24, -0.38], 0.09, CREAM, 'none');
  }
}
