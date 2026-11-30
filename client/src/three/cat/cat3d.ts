// THE CAT in 3D (parity with the 2D game/catLife.ts + render/catView.ts): once adopted at a placed pet basket (GameAPI.useItem on the
// basket, see game/itemUse3d.ts) the cat lives in the room that holds the basket. Its brain is the shared rule (shared/src/pet.ts stepPet:
// wander, sit, sleep in the basket, follow the player; petWorld.ts where it may stand), fed every frame; this file only draws it
// (cat/catModel.ts, posed by catPose.ts), turns it the way it walks, lifts it into the basket, and answers a tap (purr: hearts, a toast
// with Rename). Rename: GameAPI.renamePet through a small box (ui/confirmBuy.ts with a name field). The cat's place is never saved.
import * as THREE from 'three';
import {
  buildNavGrid, PET_NAME_MAX, petBasketPoint, petLivesHere, petTap, petWorldOf, roomBlockers, spawnPet, stepPet, type GameAPI, type PetBrain,
} from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Sfx3d } from '../audio/audioMap3d.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { fadeStep } from '../game/usableFx.ts';
import { buildCat, heartMesh, type CatParts } from './catModel.ts';
import { blendTarget, CAT_BLEND_S, catPose, turnToward, type CatBlend } from './catPose.ts';

/** Cap on one brain step so a stalled frame never teleports the cat (as in 2D). */
const MAX_DT_MS = 100;
/** How often to ask the API whether the cat was adopted (only while a basket stands and no cat yet). */
const ADOPT_POLL_MS = 1000;
/** Within this many world px of the basket rest point the cat climbs in (lifted onto the cushion). */
const BASKET_NEAR_PX = 8;
/** The basket cushion top (units; models/home.ts petBasket). */
const BASKET_LIFT = 0.2;
/** Turn speed (radians per second at most) so the cat swings round smoothly. */
const TURN_RATE = 9;
/** Seconds between purr hearts. */
const HEART_EVERY_S = 0.55;

export interface Cat3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  view: RoomView3d;
  me: OwnAvatar3d;
  ui: HTMLElement;
  toast: Toast;
  sfx(name: Sfx3d): void;
}

export function setupCat3d(h: Cat3dHooks) {
  const { api, view } = h;
  let adopted = false;
  let name = '';
  let lastPoll = -Infinity;
  let polling = false;
  let roomId = -1;
  let cat: { brain: PetBrain; parts: CatParts; blend: CatBlend; yaw: number; inBasket: number; heartT: number } | null = null;
  let grid: ReturnType<typeof buildNavGrid> | null = null;
  let gridItems: unknown = null;
  let gridRoom: unknown = null;
  const hearts: { m: THREE.Mesh; age: number; x: number; y: number; z: number }[] = [];

  const drop = (): void => {
    if (!cat) return;
    h.scene.remove(cat.parts.root);
    cat = null;
  };

  const spawnHeart = (): void => {
    if (!cat) return;
    const m = heartMesh();
    const p = cat.parts.root.position;
    const x = p.x + (Math.random() - 0.5) * 0.15;
    m.position.set(x, p.y + 0.65, p.z);
    h.scene.add(m);
    hearts.push({ m, age: 0, x, y: p.y + 0.65, z: p.z });
  };

  /** Each frame: t = the clock in seconds (the game clock for the brain is t * 1000). */
  function update(dt: number, t: number): void {
    const nowMs = t * 1000;
    for (let i = hearts.length - 1; i >= 0; i--) {
      const k = hearts[i]!;
      k.age += dt;
      k.m.position.set(k.x + Math.sin(k.age * 6) * 0.03, k.y + k.age * 0.45, k.z);
      k.m.scale.setScalar(Math.min(1, k.age * 6));
      (k.m.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - (k.age / 1.2) ** 2);
      if (k.age < 1.2) continue;
      h.scene.remove(k.m);
      k.m.geometry.dispose();
      (k.m.material as THREE.Material).dispose();
      hearts.splice(i, 1);
    }
    if (view.room.id !== roomId) {
      roomId = view.room.id;
      drop(); // the cat stays in its own room: it is made again next to its basket on return
      lastPoll = -Infinity;
    }
    const basket = petBasketPoint(view.items, view.room.id);
    if (!basket) return drop();
    if (!adopted && !polling && nowMs - lastPoll >= ADOPT_POLL_MS) {
      lastPoll = nowMs;
      polling = true;
      void api
        .getPlayer()
        .then((p) => {
          adopted = p.pet !== null && p.pet !== undefined;
          name = p.pet?.name ?? '';
        })
        .finally(() => {
          polling = false;
        });
    }
    if (!petLivesHere(adopted, view.items, view.room.id)) return drop();
    if (view.items !== gridItems || view.room !== gridRoom || !grid) {
      grid = buildNavGrid(view.room, roomBlockers(view.room, view.items));
      gridItems = view.items;
      gridRoom = view.room;
    }
    const w = petWorldOf(grid, { x: h.me.pos.x, y: h.me.pos.y }, basket);
    if (!cat) {
      const parts = buildCat();
      const brain = spawnPet({ x: basket.x, y: basket.y }, nowMs);
      cat = { brain, parts, blend: { walk: 0, sit: 1, sleep: 0 }, yaw: brain.dir > 0 ? Math.PI / 2 : -Math.PI / 2, inBasket: 1, heartT: 0 };
      h.scene.add(parts.root);
    }
    const before = { x: cat.brain.x, y: cat.brain.y };
    cat.brain = stepPet(cat.brain, Math.min(dt * 1000, MAX_DT_MS), nowMs, Math.random, w);
    const dx = cat.brain.x - before.x;
    const dy = cat.brain.y - before.y;
    const moving = Math.hypot(dx, dy) > 0.01;
    if (moving) cat.yaw = turnToward(cat.yaw, Math.atan2(dx, dy), TURN_RATE * dt);
    const target = blendTarget(cat.brain.mode, moving);
    cat.blend = {
      walk: fadeStep(cat.blend.walk, target.walk, dt, CAT_BLEND_S * 0.5),
      sit: fadeStep(cat.blend.sit, target.sit, dt, CAT_BLEND_S),
      sleep: fadeStep(cat.blend.sleep, target.sleep, dt, CAT_BLEND_S * 2),
    };
    // Into the basket: lifted onto the cushion and drawn to the basket's middle.
    const near = Math.hypot(cat.brain.x - basket.x, cat.brain.y - basket.y) < BASKET_NEAR_PX;
    cat.inBasket = fadeStep(cat.inBasket, near ? 1 : 0, dt, 0.3);
    const bUid = view.items.find((i) => i.typeId === 'pet_basket' && i.roomId === view.room.id && i.x === basket.x)?.uid;
    const centre = (bUid !== undefined ? view.centreOf(bUid) : null) ?? basket;
    const px = cat.brain.x + (centre.x - cat.brain.x) * cat.inBasket;
    const py = cat.brain.y + (centre.y - cat.brain.y) * cat.inBasket;
    const purring = nowMs < cat.brain.purrUntilMs;
    if (purring) {
      cat.heartT -= dt;
      if (cat.heartT <= 0) {
        spawnHeart();
        cat.heartT = HEART_EVERY_S;
      }
    } else cat.heartT = 0;
    pose(cat.parts, cat.blend, t, purring);
    cat.parts.root.position.set(px / U, BASKET_LIFT * cat.inBasket, py / U);
    cat.parts.root.rotation.y = cat.yaw;
  }

  /** Child parts of the tilted torso (front legs, head) undo its tilt, so they stay upright in a sit. */
  function pose(p: CatParts, b: CatBlend, t: number, purring: boolean): void {
    const q = catPose(b, t, purring);
    p.torso.rotation.x = q.torsoPitch;
    p.torso.position.y = 0.14 + q.torsoY;
    p.torso.scale.y = q.torsoScaleY;
    p.frontL.rotation.x = -q.torsoPitch + q.frontSwing;
    p.frontR.rotation.x = -q.torsoPitch - q.frontSwing;
    p.frontL.scale.y = p.frontR.scale.y = q.frontScale;
    p.hindL.rotation.x = q.hindFold + q.hindSwing;
    p.hindR.rotation.x = q.hindFold - q.hindSwing;
    p.hindL.scale.y = p.hindR.scale.y = q.hindScale;
    p.head.rotation.set(-q.torsoPitch + q.headPitch, q.headYaw, 0);
    p.tail.rotation.set(q.tailPitch, q.tailYaw, 0);
    p.tailTip.rotation.set(q.tailTip, q.tailYaw * 0.4, 0);
    p.eyes.scale.y = 0.15 + 0.85 * q.eyes;
  }

  /** A tap ray: true when it hit the cat (it wakes, sits and purrs). */
  function tap(ray: THREE.Raycaster): boolean {
    if (!cat || ray.intersectObject(cat.parts.hit, false).length === 0) return false;
    // The brain runs on the frame clock (update's t * 1000), so the tap uses the same clock.
    cat.brain = petTap(cat.brain, clockMs(), Math.random);
    h.sfx('order');
    h.toast(`${name || 'The cat'} purrs.`, { label: 'Rename', run: () => void rename() });
    return true;
  }

  /** The last frame clock in ms (update's t * 1000). */
  let lastT = 0;
  const clockMs = (): number => lastT * 1000;

  /** Asks for a new name (letters, digits, spaces, at most PET_NAME_MAX) and saves it through the GameAPI. */
  async function rename(): Promise<void> {
    if (!adopted) return h.toast('There is no cat to name yet.');
    const field = document.createElement('input');
    field.type = 'text';
    field.className = 'cat-name-field';
    field.maxLength = PET_NAME_MAX;
    field.value = name;
    field.setAttribute('aria-label', 'Cat name');
    field.style.cssText = 'width:100%;box-sizing:border-box;min-height:44px;font:inherit;font-family:var(--font);padding:4px 8px;margin-top:8px';
    field.addEventListener('keydown', (e) => e.key !== 'Enter' && e.key !== 'Escape' && e.stopPropagation());
    const asked = confirmBuy(h.ui, { name: name || 'Your cat', detail: `Letters, digits and spaces, up to ${PET_NAME_MAX}.`, price: null, noPrice: true, title: 'Name your cat', yes: 'Rename', extra: field });
    window.setTimeout(() => field.focus(), 30);
    if ((await asked) !== true) return;
    const next = field.value.replace(/\s+/g, ' ').trim();
    if (!(await api.renamePet(next))) return h.toast('That name will not do: letters, digits and spaces only.');
    name = next;
    h.toast(`Your cat is now called ${name}.`);
  }

  /** The cat was just adopted (itemUse3d): show it at once, no wait for the poll. */
  function setPet(n: string): void {
    adopted = true;
    name = n;
  }

  return {
    update(dt: number, t: number): void {
      lastT = t;
      update(dt, t);
    },
    tap,
    rename,
    setPet,
    /** True while the cat is shown in this room. */
    get shown(): boolean {
      return cat !== null;
    },
  };
}

export type Cat3d = ReturnType<typeof setupCat3d>;
