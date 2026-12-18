// A3. The bar-room window lives inside WALL_WINDOW (x +/-13/32, y 32/32 to 59/32).
// Local +z faces the room. All pieces join the wall's palette and lit-glass batches.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../../kit.ts';
import { slab } from './shellKit.ts';

/** props = the sill prop and its blooms (TAVERN SLICE 5: false on the Low graphics tier, plan section 7). */
export function tavernWindow(group: THREE.Group, i: number, glass: THREE.Material, props = true): void {
  // Window pieces are numbered 2, 6, 10, ... along the wall run.
  const index = Math.floor(i / 4);
  const shutter = (['crimson', 'forest', 'navy', 'plum'] as const)[index % 4] ?? 'crimson';

  // Flat details face inward. Only the solid timbers need a shadow proxy.
  function face(color: PaletteName | THREE.Material, w: number, h: number, x: number, y: number, z: number, angle = 0): void {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof color === 'string' ? mat(color) : color);
    mesh.position.set(x, y, z);
    mesh.rotation.z = angle;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  slab(group, 0.74, 0.68, 0.09, 'walnut', 0, 1.08, 0.005);
  slab(group, 0.8, 0.08, 0.19, 'oak', 0, 1, 0.085);
  slab(group, 0.8, 0.08, 0.14, 'walnut', 0, 1.76, 0.05);
  face('oak', 0.74, 0.027, 0, 1.812, 0.124);
  for (const side of [-1, 1]) {
    const x = side * 0.321;
    slab(group, 0.118, 0.68, 0.105, 'walnut', x, 1.08, 0.055);
    face(shutter, 0.098, 0.64, x, 1.42, 0.111);
    // Brass diamonds echo the leadwork.
    face('gold', 0.055, 0.055, x, 1.42, 0.125, Math.PI / 4);
    for (const y of [1.18, 1.66]) face('dusk', 0.098, 0.038, x, y, 0.121);
  }

  // A lead cross and four diagonal strips enclose a diamond of glowing glass.
  face(glass, 0.5, 0.64, 0, 1.42, 0.054);
  face('dusk', 0.036, 0.65, 0, 1.42, 0.059);
  face('dusk', 0.51, 0.036, 0, 1.42, 0.063);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) face('dusk', 0.23, 0.024, sx * 0.08, 1.42 + sy * 0.08, 0.068, -sx * sy * Math.PI / 4);
  }

  // Two offset blooms above the rim. Keep the centre of the leadwork clear.
  function blooms(x: number, rim: number, petals: PaletteName): void {
    for (const side of [-1, 1]) {
      face('green', 0.026, 0.094, x + side * 0.024, rim + 0.035, 0.13, -side * 0.55);
      face(petals, 0.065, 0.065, x + side * 0.046, rim + 0.076 + side * 0.013, 0.14, Math.PI / 4);
    }
  }

  if (!props) return;
  switch (index % 4) {
    case 0: // earthenware jug
      blooms(-0.15, 1.24, 'butter');
      face('clay', 0.125, 0.115, -0.15, 1.1375, 0.145);
      face('clay', 0.07, 0.05, -0.15, 1.215, 0.145);
      face('tan', 0.095, 0.027, -0.15, 1.24, 0.15);
      break;
    case 1: // flowering herbs
      blooms(0.14, 1.22, 'rose');
      for (const side of [-1, 1]) face('forest', 0.05, 0.13, 0.14 + side * 0.046, 1.226, 0.135 + side * 0.005, -side * 0.69);
      face('rust', 0.12, 0.096, 0.14, 1.128, 0.145);
      face('clay', 0.15, 0.033, 0.14, 1.17, 0.15);
      break;
    case 2: // stub candle
      face('dusk', 0.14, 0.032, 0.15, 1.096, 0.15);
      face('cream', 0.067, 0.098, 0.15, 1.16, 0.145);
      face(glass, 0.044, 0.044, 0.15, 1.24, 0.145, Math.PI / 4);
      break;
    default: // painted window box
      blooms(-0.135, 1.16, 'orange');
      face('forest', 0.175, 0.08, -0.135, 1.12, 0.15);
      face('cream', 0.195, 0.025, -0.135, 1.16, 0.155);
  }
}
