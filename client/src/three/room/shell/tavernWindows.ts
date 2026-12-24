// A3. The bar-room window lives inside WALL_WINDOW (x +/-13/32, y 32/32 to 59/32).
// Local +z faces the room. All pieces join the wall's palette and lit-glass batches.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../../kit.ts';
import { slab } from './shellKit.ts';
import { IRON, STONE_DARK, STONE_LIT } from './tones.ts';

/** Where the arch springs, the shutters' paint (one red for the whole house) and an iron strap. */
const SPRING = 1.5;
const SHUTTER = mat('crimson');
const STRAP = new THREE.PlaneGeometry(0.17, 0.04);

/**
 * 24 DEC (sheets herberg-zaal, herberg-bar): a little arched window in a ring of grey stones, warm lit panes behind lead, two red shutters that
 * stand open INTO the room (real boards on a hinge, so the window has depth from every angle) and a stub candle on the stone sill.
 * props = the sill prop and its blooms (TAVERN SLICE 5: false on the Low graphics tier, plan section 7).
 */
export function tavernWindow(group: THREE.Group, i: number, glass: THREE.Material, props = true): void {
  // Window pieces are numbered 2, 6, 10, ... along the wall run.
  const index = Math.floor(i / 4);

  // Flat details face inward. Only the solid timbers need a shadow proxy.
  function face(color: PaletteName | THREE.Material, w: number, h: number, x: number, y: number, z: number, angle = 0): void {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof color === 'string' ? mat(color) : color);
    mesh.position.set(x, y, z);
    mesh.rotation.z = angle;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  function round(color: THREE.Material, r: number, z: number): void {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 6, 0, Math.PI), color);
    mesh.position.set(0, SPRING, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  slab(group, 0.8, 0.08, 0.2, STONE_LIT, 0, 1, 0.09);
  round(STONE_DARK, 0.335, 0.02);
  // Five wedges round the crown and three blocks up each side.
  for (let k = 0; k < 5; k++) {
    const a = ((k + 0.5) / 5) * Math.PI;
    face(k % 2 ? STONE_DARK : STONE_LIT, 0.17, 0.09, Math.cos(a) * 0.29, SPRING + Math.sin(a) * 0.29, 0.03, a - Math.PI / 2);
  }
  for (const side of [-1, 1]) for (const [k, h] of [0.15, 0.14, 0.13].entries()) face(k % 2 ? STONE_DARK : STONE_LIT, 0.09, h - 0.012, side * 0.29, 1.08 + k * 0.142 + h / 2, 0.03);
  // The panes and their lead: lit (the windows' own live glass), the cosy points along the wall. Blue panes read as cold holes on a phone.
  round(glass, 0.245, 0.04);
  face(glass, 0.49, SPRING - 1.08, 0, (SPRING + 1.08) / 2, 0.04);
  face(IRON, 0.03, 0.66, 0, 1.41, 0.05);
  face(IRON, 0.49, 0.03, 0, SPRING - 0.02, 0.052);
  for (const s of [-1, 1]) face(IRON, 0.5, 0.018, 0, 1.29, 0.046, s * 0.68);
  // Shutters ajar.
  for (const side of [-1, 1]) {
    const leaf = slab(group, 0.03, 0.5, 0.2, SHUTTER, side * 0.36, 1.1, 0.125);
    leaf.rotation.y = side * 0.32;
    for (const y of [1.2, 1.5]) {
      const strap = new THREE.Mesh(STRAP, IRON);
      strap.position.set(side * 0.342, y, 0.125);
      strap.rotation.y = side * (0.32 - Math.PI / 2);
      strap.receiveShadow = true;
      group.add(strap);
    }
  }

  // Two offset blooms above the rim. Keep the centre of the leadwork clear.
  function blooms(x: number, rim: number, petals: PaletteName): void {
    for (const side of [-1, 1]) {
      face('green', 0.026, 0.094, x + side * 0.024, rim + 0.035, 0.13, -side * 0.55);
      face(petals, 0.065, 0.065, x + side * 0.046, rim + 0.076 + side * 0.013, 0.14, Math.PI / 4);
    }
  }

  if (!props) return;
  /** A stub candle: every evening window has its own small light (the lit glass batch). */
  function candle(x: number): void {
    face(IRON, 0.14, 0.032, x, 1.096, 0.15);
    face('cream', 0.075, 0.1, x, 1.16, 0.145);
    face(glass, 0.05, 0.05, x, 1.245, 0.145, Math.PI / 4);
  }
  switch (index % 4) {
    case 0: // a blue jug of field flowers
      blooms(-0.13, 1.24, 'butter');
      face('navy', 0.125, 0.115, -0.13, 1.1375, 0.145);
      face('navy', 0.07, 0.05, -0.13, 1.215, 0.145);
      face('cream', 0.095, 0.027, -0.13, 1.24, 0.15);
      candle(0.13);
      break;
    case 1: // flowering herbs
      blooms(0.13, 1.22, 'rose');
      face('clay', 0.12, 0.096, 0.13, 1.128, 0.145);
      face('clay', 0.15, 0.033, 0.13, 1.17, 0.15);
      candle(-0.13);
      break;
    case 2:
      candle(0.13);
      break;
    default: // a pot of marigolds
      blooms(-0.13, 1.16, 'orange');
      face('clay', 0.15, 0.08, -0.13, 1.12, 0.15);
      face('clay', 0.17, 0.025, -0.13, 1.16, 0.155);
      candle(0.13);
  }
}
