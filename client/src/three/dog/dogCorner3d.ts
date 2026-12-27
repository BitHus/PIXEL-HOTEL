// MAUD'S CORNER on the castle square (shared dog.ts DOG_CORNER): a kennel with straw and a bowl, Maud, and the town's spaniel waiting for a
// home. Meeting it: the dog enjoys a pat, then the adoption card asks (name and price). Once it is yours the kennel stands empty and Maud
// asks after it. Code, not Blender: straight boards and a gable. No rules here: GameAPI getDog / adoptDog.
import * as THREE from 'three';
import { DOG_CORNER, DOG_DEFAULT_NAMES, guestLook, type DogView, type GameAPI } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import { Character } from '../character.ts';
import { thingCue } from '../core/cueShapes.ts';
import type { Cue } from '../core/nearCue.ts';
import { cyl, mat, reducedMotion } from '../kit.ts';
import { bake, bakedSolid, bakeHide } from '../square/squareBake.ts';
import { cullDolls } from '../square/squareQuadrants.ts';
import { IRON, slab, tileRoof, timberPost, WOOD, WOOD_DARK, WOOD_LIGHT } from '../square/streetPieces3d.ts';
import { townLook3d } from '../square/townDress3d.ts';
import { shell, tint, tube } from '../square/townPieces3d.ts';
import { DogBody } from './dogBody3d.ts';
import { dogNameField, dogNameRow, NAME_RULE } from './dogName.ts';

/** Maud's look comes from this guest seed. */
const MAUD = 4;
/** Where things stand in the corner (units from its back-left cell). */
const DOG_AT = { x: 1.4, z: 1.62 };
const MAUD_AT = { x: 2.55, z: 1.05 };
/** Nobody near: it sits three quarters to the square (its ears, chest and tail all show) and looks about. */
const SIT_YAW = 0.8;
/** You this near (units): up on its feet, turned to you, tail going; a little further before it sits again. */
const GREET = 3;
const GREET_END = 3.6;
/** Every so often it sniffs the blanket (s). */
const SNIFF_EVERY = 11;
const SNIFF_FOR = 1.6;

/** The way you look at it from dogCornerFront (half a cell left of the corner). */
export const DOG_YAW = Math.PI / 2;

/** Where your dog starts when it has just been adopted (dog3d.ts takes it once): it walks up to you from the kennel. */
export const dogStart: { at: { x: number; z: number } | null } = { at: null };

/** The kennel, 1.2 wide and 1.15 deep, its door to +z, round (0, 0). */
export function kennel(snow: boolean): THREE.Group {
  const g = new THREE.Group();
  const [w, d, h, rise] = [1.2, 1.15, 0.7, 0.46];
  shell(g, w + 0.12, 0.08, d + 0.12, WOOD_DARK, 0, 0, 0);
  shell(g, w, h, d, WOOD_LIGHT, 0, 0.08, 0);
  slab(g, [[-w / 2, 0], [w / 2, 0], [0, rise]], d, WOOD_LIGHT, 0, 0.08 + h, 0);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) shell(g, 0.1, h + 0.02, 0.1, WOOD, x, 0.08, z);
  const door = (k: number): [number, number][] => [[-0.3 * k, 0], [0.3 * k, 0], [0.3 * k, 0.48], [0.15 * k, 0.48 + 0.16 * k], [-0.15 * k, 0.48 + 0.16 * k], [-0.3 * k, 0.48]];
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
  cyl(g, 0.74, 0.8, 0.03, 'navy', DOG_AT.x, 0, DOG_AT.z, 12);
  for (const [r, c, y] of [[0.66, 'slate', 0.036], [0.58, 'navy', 0.042]] as const) {
    const band = new THREE.Mesh(new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2), mat(c)); // the top alone: nobody sees under a blanket
    band.position.set(DOG_AT.x, y, DOG_AT.z);
    band.receiveShadow = true;
    g.add(band);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.035).rotateX(-Math.PI / 2), straw); // flat: seen from above only
    wisp.position.set(DOG_AT.x + Math.cos(a) * 0.84, 0.025, DOG_AT.z + Math.sin(a) * 0.76);
    wisp.rotation.y = a * 1.7;
    wisp.receiveShadow = true;
    g.add(wisp);
  }
  // The water bowl, and a post with a hook for the lead.
  tube(g, 0.17, 0.13, 0.1, IRON, 2.5, 0, 1.78, 8);
  cyl(g, 0.14, 0.14, 0.015, 'sky', 2.5, 0.085, 1.78, 8);
  timberPost(g, 1.85, 0.3, 0.95, 0.11, 0.24);
  shell(g, 0.06, 0.06, 0.2, IRON, 1.85, 0.8, 0.42);
  return g;
}

export interface DogCornerHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  gems(): number;
  /** Where you stand (units). */
  me(): { x: number; z: number };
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
  // One vertex-coloured mesh like the rest of the town (27 Dec: ten meshes by material before, and the square ran out of draw calls).
  const still = new THREE.Mesh(bake(bakeHide(corner(snow), 'down')).solid!, bakedSolid);
  still.castShadow = true;
  still.receiveShadow = true;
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

  let yaw = SIT_YAW;
  let greeting = false;
  /** Its small life: up and glad when you come, else sitting, a slow look round and now and then a sniff. */
  function live(dt: number, t: number): void {
    if (!dog) return;
    const me = h.me();
    const [dx, dz] = [me.x - world.x, me.z - world.z];
    greeting = Math.hypot(dx, dz) < (greeting ? GREET_END : GREET);
    const calm = reducedMotion();
    const sniffs = !greeting && !calm && t % SNIFF_EVERY < SNIFF_FOR;
    const goal = greeting ? Math.atan2(dx, dz) : SIT_YAW + (calm ? 0 : 0.35 * Math.sin(t * 0.45) * Math.abs(Math.sin(t * 0.45)));
    yaw += Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)) * Math.min(1, dt * 5);
    dog.draw({ x: world.x, y: 0.04, z: world.z, yaw, speed: 0, mode: sniffs ? 'sniff' : greeting ? 'stand' : 'sit', eager: greeting }, dt, t, calm);
  }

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
    /** NEAR CUE: the ring round the dog and 'a home' over it; adopted = only a tap on Maud flashes. */
    cue: (): Cue =>
      dog
        ? thingCue('dog', world.x, world.z, 0.68, 1.25, 'home', { body: { x: DOG_CORNER.col + DOG_CORNER.w / 2, z: DOG_CORNER.row + DOG_CORNER.d / 2, hw: DOG_CORNER.w / 2, hd: DOG_CORNER.d / 2, h: 1.3 } })
        : thingCue('maud', DOG_CORNER.col + MAUD_AT.x, DOG_CORNER.row + MAUD_AT.z, 0.36, 1.72, 'talk', { quiet: true }),
    update(dt: number, t: number): void {
      maud.update(dt, t);
      live(dt, t);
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
