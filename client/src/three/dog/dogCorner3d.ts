// MAUD'S CORNER on the castle square (shared dog.ts DOG_CORNER): a kennel with straw and a bowl, Maud, and the town's spaniel waiting for a
// home. Meeting it: the dog enjoys a pat, then the adoption card asks (name and price). Once it is yours the kennel stands empty and Maud
// asks after it. Code, not Blender: straight boards and a gable. No rules here: GameAPI getDog / adoptDog.
import * as THREE from 'three';
import { DOG_CORNER, DOG_DEFAULT_NAMES, guestLook, type DogView, type GameAPI } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import { Character } from '../character.ts';
import { cyl, reducedMotion } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { cullDolls } from '../square/squareQuadrants.ts';
import { IRON, slab, tileRoof, timberPost, WOOD, WOOD_DARK, WOOD_LIGHT } from '../square/streetPieces3d.ts';
import { townLook3d } from '../square/townDress3d.ts';
import { shell, tint, tube } from '../square/townPieces3d.ts';
import { DogBody } from './dogBody3d.ts';
import { dogNameField, dogNameRow, NAME_RULE } from './dogName.ts';

/** Maud's look comes from this guest seed. */
const MAUD = 4;
/** Where things stand in the corner (units from its back-left cell). */
const DOG_AT = { x: 1.35, z: 1.5 };
const MAUD_AT = { x: 2.45, z: 1.1 };

/** The way you look at it from dogCornerFront (half a cell left of the corner). */
export const DOG_YAW = Math.PI / 2;

/** Where your dog starts when it has just been adopted (dog3d.ts takes it once): it walks up to you from the kennel. */
export const dogStart: { at: { x: number; z: number } | null } = { at: null };

/** The kennel, 1.2 wide and 1.15 deep, its door to +z, round (0, 0). */
export function kennel(snow: boolean): THREE.Group {
  const g = new THREE.Group();
  const [w, d, h, rise] = [1.2, 1.15, 0.62, 0.46];
  shell(g, w + 0.12, 0.08, d + 0.12, WOOD_DARK, 0, 0, 0);
  shell(g, w, h, d, WOOD_LIGHT, 0, 0.08, 0);
  slab(g, [[-w / 2, 0], [w / 2, 0], [0, rise]], d, WOOD_LIGHT, 0, 0.08 + h, 0);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) shell(g, 0.1, h + 0.02, 0.1, WOOD, x, 0.08, z);
  const door = (k: number): [number, number][] => [[-0.27 * k, 0], [0.27 * k, 0], [0.27 * k, 0.4], [0.14 * k, 0.4 + 0.16 * k], [-0.14 * k, 0.4 + 0.16 * k], [-0.27 * k, 0.4]];
  slab(g, door(1.25), 0.05, WOOD, 0, 0.08, d / 2 + 0.02);
  slab(g, door(1), 0.03, 'outline', 0, 0.08, d / 2 + 0.045);
  const roof = new THREE.Group();
  roof.rotation.y = Math.PI / 2;
  tileRoof(roof, d + 0.3, w / 2 + 0.16, Math.atan2(rise, w / 2), 0, 0.08 + h + rise + 0.09, 0, snow);
  g.add(roof);
  return g;
}

function corner(snow: boolean): THREE.Group {
  const g = new THREE.Group();
  const k = kennel(snow);
  k.position.set(0.8, 0, 0.62);
  g.add(k);
  // A dark woollen blanket on the straw: the sandy dog stands out against it (its own colours stay as the owner approved them).
  const straw = tint('butter', 'oak', 0.35);
  cyl(g, 0.6, 0.66, 0.03, 'navy', DOG_AT.x, 0, DOG_AT.z, 12);
  cyl(g, 0.52, 0.52, 0.012, 'slate', DOG_AT.x, 0.03, DOG_AT.z, 12);
  cyl(g, 0.44, 0.44, 0.012, 'navy', DOG_AT.x, 0.038, DOG_AT.z, 12);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    shell(g, 0.34, 0.02, 0.035, straw, DOG_AT.x + Math.cos(a) * 0.7, 0.005, DOG_AT.z + Math.sin(a) * 0.62).rotation.y = a * 1.7;
  }
  // The water bowl, and a post with a hook for the lead.
  tube(g, 0.17, 0.13, 0.1, IRON, 2.1, 0, 1.72, 8);
  cyl(g, 0.14, 0.14, 0.015, 'sky', 2.1, 0.085, 1.72, 8);
  timberPost(g, 1.85, 0.3, 0.95, 0.11, 0.24);
  shell(g, 0.06, 0.06, 0.2, IRON, 1.85, 0.8, 0.42);
  return g;
}

export interface DogCornerHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  gems(): number;
  /** Any panel closed and you still at the square. */
  here(): boolean;
  /** The bag, purse and player are read again (your dog appears: dog3d.ts onPlayer). */
  changed(): void;
}

export function createDogCorner(h: DogCornerHooks, parent: THREE.Object3D, snow: boolean, first: DogView) {
  let view = first;
  let asking = false;
  const group = new THREE.Group();
  group.name = 'dog-corner';
  group.position.set(DOG_CORNER.col, 0, DOG_CORNER.row);
  const still = corner(snow);
  mergeStatic(still);
  const maud = new Character(townLook3d(guestLook(MAUD), MAUD, snow), { x: 0, y: 0 }, 0, 910);
  maud.root.position.set(MAUD_AT.x, 0, MAUD_AT.z);
  const looks = Math.atan2(-0.4, 1);
  maud.face(looks);
  maud.root.rotation.y = looks;
  cullDolls(maud.root);
  const seat = new THREE.Group();
  seat.position.set(MAUD_AT.x, 0, MAUD_AT.z);
  maud.root.position.set(0, 0, 0);
  seat.add(maud.root);
  group.add(still, seat);
  const world = { x: DOG_CORNER.col + DOG_AT.x, z: DOG_CORNER.row + DOG_AT.z };
  let dog: DogBody | null = view.name === null ? new DogBody(true) : null;
  if (dog) parent.add(dog.group);
  parent.add(group);
  const box = new THREE.Box3(new THREE.Vector3(DOG_CORNER.col, 0, DOG_CORNER.row), new THREE.Vector3(DOG_CORNER.col + DOG_CORNER.w, 1.4, DOG_CORNER.row + DOG_CORNER.d));

  /** You stand at the corner: a pat, then the card. */
  async function meet(): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      maud.gesture('wave', 1200);
      view = await h.api.getDog();
      if (view.name !== null) return h.toast(`Maud: "How is ${view.name}? The kennel is so quiet now."`);
      dog?.pat();
      await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 900));
      let name = DOG_DEFAULT_NAMES[Math.floor(Math.random() * DOG_DEFAULT_NAMES.length)]!;
      while (h.here()) {
        const field = dogNameField(name);
        const yes = await confirmBuy(h.ui, {
          name: 'The town spaniel', title: 'Give this dog a home?', yes: 'Adopt', no: 'Not now', price: view.price, gold: h.gems(),
          detail: 'It follows you, rests by your tavern fire, and digs up small things outdoors.', extra: dogNameRow(field),
        });
        if (yes !== true) return;
        name = field.value;
        const r = await h.api.adoptDog(name);
        if ('problem' in r) {
          h.toast(r.problem === 'name' ? NAME_RULE : r.problem === 'gems' ? 'Not enough gems.' : 'The dog already has a home.');
          if (r.problem === 'name') continue;
          return;
        }
        dogStart.at = { ...world };
        dog?.dispose();
        dog = null;
        view = { ...view, name: r.name };
        maud.gesture('cheer', 1400);
        h.changed();
        return h.toast(`${r.name} comes home with you! Tap your dog to pet it.`);
      }
    } finally {
      asking = false;
    }
  }

  return {
    pick: (ray: THREE.Raycaster): boolean => ray.ray.intersectsBox(box),
    meet,
    update(dt: number, t: number): void {
      maud.update(dt, t);
      dog?.draw({ x: world.x, y: 0.02, z: world.z, yaw: 0.35, speed: 0, mode: 'sit' }, dt, t, reducedMotion());
    },
    dispose(): void {
      dog?.dispose();
      maud.dispose();
      group.removeFromParent();
      still.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    },
  };
}
export type DogCorner3d = ReturnType<typeof createDogCorner>;
