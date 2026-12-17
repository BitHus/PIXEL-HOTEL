// The shore is a 24 x 12 walkable rectangle. Keep the surf, piles and headlands outside it.
import * as THREE from 'three';
import { dressShore, driftAt, snowBeach } from './beachSnow3d.ts';
import { dressBeach } from './beachDress3d.ts';
import { shoreFind } from './shoreFind3d.ts';
import type { beachTide, PaletteName, ThingId } from '@pixel-hotel/shared';
import { ball, box, cyl, mat, reducedMotion } from '../kit.ts';
import { bake, bakedGlow, bakedSolid, freeTemplate } from './squareBake.ts';

export const stormPier = [-4, 9.9] as const;
export const stormLight = [-9.4, -5.3] as const;

export function createBeachScene(scene: THREE.Scene, snow = false) {
  const root = new THREE.Group();
  root.name = 'Town beach';
  scene.add(root);
  const shore = new THREE.Group();
  const sea = new THREE.Group();
  const foam = new THREE.Group();
  const glints = new THREE.Group();
  let seed = 8723;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const part = (x: number, y: number, z: number) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    shore.add(group);
    return group;
  };
  const slab = (p: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, colour: PaletteName) =>
    box(p, w, h, d, colour, x, y, z, 0);
  const stone = (p: THREE.Group, x: number, y: number, z: number, r: number, colour: PaletteName) => {
    // Rounded pebbles and bushes like the park's leafy trees (detail 1), not 20-face gems.
    const rock = ball(p, r, colour, x, y, z, 1);
    rock.scale.set(1.15, 0.76, 1);
    rock.rotation.y = rand() * 3;
    return rock;
  };

  // In the distance the two arms of the cove frame the road. Open water wraps the whole island.
  slab(sea, 0, -1.05, 0, 130, 0.45, 130, 'navy');
  // Deep navy water, one sky-blue band off the beach, cyan shallows: big areas stay calm (STYLE-GUIDE-FIVE R5).
  slab(sea, 0, -0.63, 12.5, 80, 0.22, 9, 'sky');
  // The shallow shelf breaks into short steps around the rocks at either end.
  for (let i = -29; i <= 29; i++) {
    const x = i * 0.5;
    const tip = 8.52 + Math.sin(x * 0.78) * 0.23 + Math.cos(x * 1.65) * 0.11 - Math.max(0, Math.abs(x) - 12) * 0.82;
    slab(sea, x, -0.4, (tip + 4) / 2, 0.5, 0.13, tip - 4, 'cyan');
  }
  dressBeach(shore, part, snow);
  if (snow) snowBeach(shore);
  else slab(shore, 0, -0.62, 0, 25.2, 0.62, 12, 'cream');
  for (let i = 0; i < 50; i++) {
    const x = i * 0.5 - 12.25;
    const edge = 6.22 + 0.13 * Math.sin(x * 1.6) + rand() * 0.09;
    slab(shore, x, -0.44, edge - 0.4, 0.5, 0.4, 0.8, 'sand');
    slab(foam, x, -0.225, edge + 0.35, 0.51, 0.03, 0.31 + rand() * 0.28, 'white');
    if (i % 3 !== 0) slab(foam, x, -0.208, edge + 0.7, 0.23, 0.03, 0.1, 'white');
    if (i % 4) slab(foam, x, -0.24, edge + 1.6 + Math.sin(x) * 0.22, 0.48, 0.035, 0.12, 'white');
  }
  for (let i = 0; i < 200; i++) {
    const x = rand() * 54 - 27;
    const z = rand() * 39 - 20;
    if ((Math.abs(x) < 14 && z > -11 && z < 9) || z < -9 || i % 2) continue;
    slab(glints, x, -0.36, z, 0.35 + rand() * 1.55, 0.018, 0.06 + rand() * 0.09, i % 4 ? 'cyan' : 'white');
  }

  // Small scalloped shell fans, starfish and wind-blown grains. Collectible finds have their own markers.
  for (let i = 0; i < 215; i++) {
    const x = rand() * 24 - 12;
    const z = rand() * 11.6 - 5.8;
    const icy = snow && driftAt(x, z) !== 'cream';
    slab(shore, x, 0.003, z, 0.035 + rand() * 0.13, 0.009, 0.055, icy ? 'silver' : i % 5 ? 'sand' : 'white');
    if (i % 4 === 0) slab(shore, x + 0.14, 0.003, z + 0.09, 0.06, 0.01, 0.05, icy ? 'white' : 'tan');
  }
  for (const [x, z] of [[-9, 4], [-8, -4], [-2, 2.8], [4, -2.4], [8, 4.7], [10, -1], [3, 5.6]] as const) {
    const shell = part(x, 0.015, z);
    shell.rotation.y = rand() * 6;
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.42;
      slab(shell, Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11, 0.075, 0.08 - Math.abs(i) * 0.018, 0.21, i % 2 ? 'skin' : 'white').rotation.y = a;
    }
  }
  for (const [x, z] of [[-10.5, -0.4], [-3.8, 5.45], [3.8, 1], [10.5, 3.6]] as const) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      slab(shore, x + Math.sin(a) * 0.115, 0.012, z + Math.cos(a) * 0.115, 0.09, 0.045, 0.25, 'clay').rotation.y = a;
    }
    cyl(shore, 0.07, 0.11, 0.072, 'orange', x, 0.012, z, 5);
  }

  // Timber jetty with a salt-bleached edge and mooring piles.
  for (const x of [-4.94, -3.06]) {
    slab(shore, x, -0.28, 8.3, 0.17, 0.35, 4.9, 'walnut');
    for (const z of [6.36, 8.45, 10.55]) {
      cyl(shore, 0.15, 0.18, 1.04, 'walnut', x, -0.54, z, 8);
      cyl(shore, 0.16, 0.16, 0.1, 'sand', x, 0.38, z, 8);
      cyl(shore, 0.1, 0.1, 0.02, 'oak', x, 0.5, z, 8);
    }
  }
  for (let i = 0; i < 14; i++) {
    const z = 6.16 + 0.34 * i;
    slab(shore, -4, 0, z, 1.8, 0.11, 0.315, i % 3 ? 'oak' : 'tan');
    for (const x of [-4.72, -3.28]) slab(shore, x, 0.11, z, 0.065, 0.02, 0.065, 'walnut');
  }

  // Stepped green capes, with a pair of tall palms on the outside of each path.
  function palm(x: number, y: number, z: number, height: number) {
    const tree = part(x, y, z);
    tree.rotation.y = rand() * 6;
    for (let i = 0; i < 6; i++) {
      cyl(tree, 0.145, 0.18, height / 6 + 0.02, i % 2 ? 'oak' : 'walnut', i * 0.055, i * height / 6, 0, 7);
    }
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Group();
      tree.add(leaf);
      leaf.position.set(0.3, height - 0.1, 0);
      leaf.rotation.y = i * Math.PI * 2 / 7;
      leaf.rotation.x = i % 2 ? -0.15 : 0.11;
      slab(leaf, 0, 0.12, 0.35, 0.46, 0.14, 0.85, 'forest').rotation.x = -0.41;
      slab(leaf, 0, 0.21, 1, 0.58, 0.15, 0.61, i % 2 ? 'green' : 'lime').rotation.x = 0.32;
      if (snow) {
        slab(leaf, 0, 0.25, 0.37, 0.4, 0.085, 0.75, 'white').rotation.x = -0.41;
        slab(leaf, 0, 0.36, 1, 0.47, 0.08, 0.52, 'white').rotation.x = 0.32;
      }
      slab(leaf, 0, -0.04, 1.48, 0.36, 0.13, 0.55, 'green').rotation.x = 0.78;
    }
    for (const dx of [-0.06, 0.62]) stone(tree, dx, height - 0.23, 0.09, 0.22, 'walnut');
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = side * (3.4 + i * 1.8);
      const h = 1.2 + rand() * 1.6;
      cyl(shore, 2.2, 2.5, h, 'slate', x, -0.52, -8.7, 7);
      cyl(shore, 2.1, 2.28, 0.38, snow ? 'silver' : 'green', x, h - 0.52, -8.7, 7);
      stone(shore, x, h, -8.3, 0.65 + rand(), snow && i % 3 ? 'white' : i % 3 ? 'forest' : 'pine');
      stone(shore, x + side * 0.62, h, -7.7, 0.53, snow ? 'silver' : 'lime');
    }
    for (let i = 0; i < 13; i++) {
      const z = i * 0.95 - 6;
      const x = side * (13.55 + rand() * 0.78);
      const h = 1.21 - 0.065 * i;
      stone(shore, x, 0, z, h + 0.72, i % 2 ? 'steel' : 'slate');
      stone(shore, x, h, z, h + 0.47, snow && i < 10 && i % 3 ? 'white' : i % 3 ? 'forest' : 'green');
      stone(shore, x - side * 1.08, 0.19, z, 0.58, snow && i < 9 ? 'silver' : i % 2 ? 'lime' : 'green');
    }
    palm(side * 12.85, 0.48, 2.9, side > 0 ? 3 : 3.8);
    palm(side * 4.65, 0.72, -6.94, 3.3);
    for (let i = 0; i < 10; i++) {
      const x = side * (2.4 + i);
      stone(shore, x, 0.13, -6.2, 0.51 + rand() * 0.32, snow && i % 3 ? 'white' : i % 3 ? 'green' : 'forest');
      const bloom = snow ? (i % 2 ? 'crimson' : 'gold') : i % 2 ? 'rose' : 'butter';
      stone(shore, x, 0.58, -5.95, 0.17, bloom);
      stone(shore, x + 0.18, 0.46, -5.87, 0.11, bloom);
    }
  }

  // Red-and-cream beacon on the western headland.
  const tower = part(-9.45, 0, -7.92);
  tower.scale.y = 0.83;
  cyl(tower, 1.52, 1.82, 2.54, 'dusk', 0, 0, 0, 10);
  for (let i = 0; i < 4; i++) {
    const r = 1.23 - 0.125 * i;
    cyl(tower, r - 0.125, r, 1.02, i % 2 ? 'cream' : 'rust', 0, 2.54 + i * 1.02, 0, 10);
    slab(tower, 0, 2.79 + i * 1.02, r - 0.04, 0.28, 0.49, 0.17, 'navy');
  }
  cyl(tower, 1.07, 0.78, 0.32, 'night', 0, 6.62, 0, 10);
  cyl(tower, 0.66, 0.66, 0.94, 'navy', 0, 6.94, 0, 8);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    slab(tower, Math.cos(a) * 0.7, 6.93, Math.sin(a) * 0.7, 0.095, 0.97, 0.095, 'dusk');
  }
  cyl(tower, 0.11, 1.02, 0.88, 'crimson', 0, 7.88, 0, 10);
  cyl(tower, 0.06, 0.08, 0.57, 'gold', 0, 8.76, 0, 7);

  // The return boardwalk points north. A gold arrow and crenellated castle mark the exit.
  slab(shore, 0, -0.45, -9, 3.7, 0.44, 6, 'sand');
  for (let i = -2; i <= 2; i++) {
    const z = -12.06 + Math.abs(i) * 0.35;
    stone(shore, i * 0.96, 0.32, z, 1.24, snow ? 'pine' : 'forest');
    stone(shore, i * 0.96 + 0.35, 0.68, z + 0.46, 0.74, snow ? 'white' : 'green');
  }
  for (let i = 0; i < 17; i++) {
    slab(shore, 0, 0.016, -4.25 - i * 0.39, 3.15, 0.036, 0.36, i % 3 ? 'tan' : 'oak');
    for (const side of [-1, 1]) slab(shore, side * 1.36, 0.055, -4.25 - i * 0.39, 0.07, 0.012, 0.07, 'walnut');
  }
  for (const x of [-1.62, 1.62]) {
    slab(shore, x, 0, -6.35, 0.24, 2.67, 0.27, 'walnut');
    slab(shore, x, 2.67, -6.35, 0.34, 0.13, 0.35, 'oak');
    cyl(shore, 0.14, 0.14, 0.4, mat('butter', 0.7), x, 2.8, -6.35, 6);
    cyl(shore, 0.01, 0.25, 0.19, 'navy', x, 3.2, -6.35, 6);
  }
  const sign = part(0, 2.31, -6.4);
  slab(sign, 0, 0, 0, 3.3, 1.16, 0.22, 'walnut');
  slab(sign, 0, 0.11, 0.12, 3.04, 0.94, 0.1, 'navy');
  slab(sign, -0.46, 0.28, 0.19, 1, 0.4, 0.09, 'cream');
  for (const x of [-0.85, -0.46, -0.07]) slab(sign, x, 0.65, 0.19, 0.22, x === -0.46 ? 0.29 : 0.18, 0.09, 'cream');
  slab(sign, -0.46, 0.27, 0.25, 0.2, 0.27, 0.08, 'navy');
  slab(sign, 0.62, 0.29, 0.19, 0.18, 0.57, 0.09, 'gold');
  for (const side of [-1, 1]) slab(sign, 0.62 + side * 0.15, 0.51, 0.19, 0.17, 0.48, 0.09, 'gold').rotation.z = side * 0.79;

  // Nella stands in front at (7,-2), clear of the striped awning and its supports.
  const stall = part(7, 0, -3.64);
  slab(stall, 0, 0, 0, 3.68, 0.13, 1.68, 'walnut');
  slab(stall, 0, 0.15, -0.66, 3.36, 1.68, 0.16, 'oak');
  for (const x of [-1.6, 1.6]) {
    slab(stall, x, 0.12, 0.54, 0.17, 2.22, 0.17, 'walnut');
    slab(stall, x, 1.4, 0.54, 0.21, 0.16, 0.21, 'gold');
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.44;
    const colour = i % 2 ? 'cream' : 'red';
    slab(stall, x, 2.27, 0, 0.44, 0.18, 2.25, colour).rotation.x = 0.23;
    slab(stall, x, 1.87, 1.05, 0.44, 0.31, 0.14, colour);
    slab(stall, x, 1.8, 1.05, 0.31, 0.07, 0.14, colour);
  }
  // Snow settles on the sheltered roof edges, with the fabric stripes still visible.
  if (snow) {
    dressShore(shore, stall, sign);
    cyl(tower, 0.13, 0.86, 0.67, 'white', 0, 8.13, 0, 10);
    slab(sign, 0, 1.15, 0, 3.36, 0.09, 0.34, 'white');
    for (let i = 0; i < 9; i++) {
      const depth = 1.15 + 0.125 * ((i * 3) % 5);
      const z = -1.08 + depth / 2;
      slab(stall, (i - 4) * 0.44, 2.44 - z * 0.234, z, 0.44, 0.085, depth, 'white').rotation.x = 0.23;
    }
  }
  slab(stall, 0, 0.12, 0.38, 3.18, 0.66, 0.64, 'walnut');
  slab(stall, 0, 0.78, 0.37, 3.46, 0.16, 0.82, 'tan');
  for (const x of [-1, 0, 1]) {
    slab(stall, x, 0.24, 0.7, 0.9, 0.46, 0.09, 'oak');
    slab(stall, x, 0.94, 0.36, 0.87, 0.12, 0.64, 'cream');
    for (let i = 0; i < 3; i++)
      stone(stall, x + (i - 1) * 0.23, 1.12, 0.42, 0.155, x < 0 ? 'rose' : x > 0 ? 'gold' : 'sky');
  }
  for (const x of [-2.1, 2.1]) {
    cyl(stall, 0.39, 0.33, 0.88, 'oak', x, 0, 0.16, 9);
    for (const y of [0.16, 0.68]) cyl(stall, 0.4, 0.4, 0.085, 'dusk', x, y, 0.16, 9);
    cyl(stall, 0.29, 0.29, 0.02, 'walnut', x, 0.88, 0.16, 9);
  }

  // The letter and the lit lens change independently of the static shore.
  const letter = new THREE.Group();
  cyl(letter, 0.39, 0.38, 0.82, 'cyan', 0, 0, 0, 8);
  cyl(letter, 0.18, 0.39, 0.22, 'sky', 0, 0.82, 0, 8);
  cyl(letter, 0.19, 0.19, 0.23, 'cyan', 0, 1.04, 0, 8);
  cyl(letter, 0.15, 0.14, 0.16, 'oak', 0, 1.27, 0, 8);
  slab(letter, 0, 0.14, 0.36, 0.45, 0.55, 0.06, 'cream');
  slab(letter, 0, 0.31, 0.4, 0.16, 0.16, 0.06, 'crimson');
  const lens = new THREE.Group();
  cyl(lens, 0.69, 0.69, 0.94, mat('butter', 1.5), 0, 6.94, 0, 8);
  for (const side of [-1, 1]) {
    for (const angle of [-0.48, 0, 0.48]) {
      box(lens, 0.65, 0.12, 0.12, mat('gold', 1.3), side * 1.45, 7.4 + angle * 1.5, 0, 0).rotation.z = angle * side;
    }
  }
  function batch(template: THREE.Group, solid: boolean) {
    const group = new THREE.Group();
    root.add(group);
    const baked = bake(template);
    freeTemplate(template);
    if (baked.solid) {
      const mesh = new THREE.Mesh(baked.solid, bakedSolid);
      mesh.castShadow = solid;
      mesh.receiveShadow = solid;
      group.add(mesh);
    }
    if (baked.glow) group.add(new THREE.Mesh(baked.glow, bakedGlow));
    return group;
  }
  batch(shore, true);
  batch(sea, false);
  const breakers = batch(foam, false);
  const ripples = batch(glints, false);
  const bottle = batch(letter, true);
  bottle.position.set(stormPier[0], 0.12, stormPier[1]);
  const light = batch(lens, false);
  light.position.copy(tower.position);
  light.scale.copy(tower.scale);
  light.visible = bottle.visible = false;
  // Each tide has one of each item. Reposition the same four meshes on refresh.
  const drops = new Map<ThingId, THREE.Group>();
  return {
    finds(wave: ReturnType<typeof beachTide>, spots: readonly (readonly [number, number])[]) {
      for (const drop of drops.values()) drop.visible = false;
      for (const i of wave.slots) {
        const id = wave.items[i]!;
        let drop = drops.get(id);
        if (!drop) {
          drop = batch(shoreFind(id), true);
          drop.name = 'shore-' + id;
          drop.scale.setScalar(1.18);
          drops.set(id, drop);
        }
        const [x, z] = spots[i]!;
        drop.position.set(x, 0, z);
        drop.visible = false;
      }
    },
    reveal(item: ThingId) {
      const drop = drops.get(item);
      if (drop) drop.visible = true;
    },
    storm(onPier: boolean, lit: boolean) {
      bottle.visible = onPier;
      light.visible = lit;
    },
    update(t: number) {
      if (reducedMotion()) return;
      breakers.position.z = Math.sin(t * 1.45) * 0.24;
      ripples.position.x = Math.cos(t * 0.66) * 0.38;
      ripples.position.z = Math.sin(t * 0.94) * 0.27;
    },
    dispose() {
      root.removeFromParent();
      freeTemplate(root);
    },
  };
}
