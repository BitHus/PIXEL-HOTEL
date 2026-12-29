// THE CAT in 3D (parity with the 2D game/catLife.ts + render/catView.ts): once adopted at a placed pet basket (GameAPI.useItem on the
// basket, see game/itemUse3d.ts) the cat lives in the room that holds the basket, and (JOYS D5) she also walks your TAVERN, where she hops
// on an empty stool now and then (shared catStool.ts; a guest taking it sends her down). Its brain is the shared rule (shared/src/pet.ts stepPet:
// wander, sit, sleep in the basket, follow the player; petWorld.ts where it may stand), fed every frame; this file only draws it
// (cat/catModel.ts, posed by catPose.ts), turns it the way it walks, lifts it into the basket, and answers a tap (purr: hearts, a toast
// with Rename). Rename: GameAPI.renamePet through a small box (ui/confirmBuy.ts with a name field). The cat's place is never saved.
import * as THREE from 'three';
import {
  buildNavGrid, catStools, doorY, findPath, PET_NAME_MAX, petBasketPoint, petLivesHere, petPerch, petTap, petWorldOf, roomBlockers, spawnPerch, spawnPet,
  stepCatPerch, stepPet, type CatPerch, type CatStool, type GameAPI, type PetBrain,
} from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Sfx3d } from '../audio/audioMap3d.ts';
import { reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { seatHeight } from '../tavern/guestPose.ts';
import { fadeStep } from '../game/usableFx.ts';
import { Beast } from '../animals/beast3d.ts';
import { applyCatPose, buildCat, heartMesh, type CatParts } from './catModel.ts';
import { blendTarget, CAT_BLEND_S, catBeast, turnToward, type CatBlend } from './catPose.ts';
import { huntPose, huntToys, spawnHunt, stepHunt, type CatHunt, type HuntStep } from './catHunt.ts';
import { napRugs, spawnNap, stepNap, tavernHearthSpot, type CatNap, type NapRug } from './catNap.ts';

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
/** A hop's arc on top of the stool height (units), and the seat height of a stool without its own (units). */
const HOP_ARC = 0.25;
const STOOL_SEAT_Y = 0.5;
/** The long stretch after a sleep (s). */
const STRETCH_S = 1.6;
/** The own avatar this close to a seat point (world px) while seated has that stool. */
const OWN_SEAT_PX = 20;

export interface Cat3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  view: RoomView3d;
  me: OwnAvatar3d;
  ui: HTMLElement;
  toast: Toast;
  sfx(name: Sfx3d): void;
  /** The tavern's guests' seats (kept from the moment they come in): never a stool of theirs. */
  guestSeats(): readonly { uid: number; index: number }[];
  /** True when the tap ray is on a guest: serving them wins over the cat. */
  guestUnder(ray: THREE.Raycaster): boolean;
}

export function setupCat3d(h: Cat3dHooks) {
  const { api, view } = h;
  let adopted = false;
  let name = '';
  let lastPoll = -Infinity;
  let polling = false;
  let roomId = -1;
  /** Built once: every room she comes back in shows the same model. */
  let model: CatParts | null = null;
  /** 29 DEC: the striped tom from a file (animals/beastRig.ts); the small one above stands in until he is here. */
  let tom: Beast | null = null;
  /** Waking up he stretches first: seconds left. */
  let stretchS = 0;
  let cat: { brain: PetBrain; parts: CatParts; blend: CatBlend; yaw: number; inBasket: number; loved: boolean; perch: CatPerch; hunt: CatHunt; nap: CatNap } | null = null;
  /** Your tavern's room id (she walks there too). */
  let tavernId: number | null = null;
  let stools: CatStool[] = [];
  /** D25 LITTLE SECRETS: the mouse plushes on this room's floor (catHunt.ts). */
  let toys: ReturnType<typeof huntToys> = [];
  /** D25 LITTLE SECRETS: this room's rugs, the warmest first (catNap.ts). */
  let rugs: NapRug[] = [];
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
    const inShop = view.room.kind === 'shop';
    if (!basket && !inShop) return drop();
    if ((!adopted || (inShop && tavernId === null)) && !polling && nowMs - lastPoll >= ADOPT_POLL_MS) {
      lastPoll = nowMs;
      polling = true;
      void api
        .getPlayer()
        .then((p) => {
          tavernId = p.shopRoomId;
          adopted = p.pet !== null && p.pet !== undefined;
          name = p.pet?.name ?? '';
        })
        .finally(() => {
          polling = false;
        });
    }
    const inTavern = inShop && adopted && view.room.id === tavernId;
    if (!inTavern && !petLivesHere(adopted, view.items, view.room.id)) return drop();
    if (view.items !== gridItems || view.room !== gridRoom || !grid) {
      grid = buildNavGrid(view.room, roomBlockers(view.room, view.items));
      stools = catStools(view.items, view.room.id);
      toys = huntToys(view.items, view.room.id);
      // Tester 18 Dec: the tavern's own built-in hearth (west wall) warms its rugs too, not only placed lights and the stove.
      rugs = napRugs(view.items, view.room.id, view.room.kind === 'shop' ? [tavernHearthSpot(doorY(view.room), U)] : []);
      gridItems = view.items;
      gridRoom = view.room;
    }
    const w = petWorldOf(grid, { x: h.me.pos.x, y: h.me.pos.y }, basket);
    if (!cat) {
      const parts = (model ??= buildCat());
      if (!tom) {
        const small = parts.torso.parent!;
        tom = new Beast('cat', parts.root, 1, () => (small.visible = false));
      }
      // In the tavern without a basket she comes in beside you.
      const brain = spawnPet(basket ?? { x: h.me.pos.x, y: h.me.pos.y }, nowMs);
      cat = { brain, parts, blend: { walk: 0, sit: 1, sleep: 0 }, yaw: brain.dir > 0 ? Math.PI / 2 : -Math.PI / 2, inBasket: basket ? 1 : 0, loved: false, perch: spawnPerch(nowMs, Math.random), hunt: spawnHunt(nowMs, Math.random), nap: spawnNap(nowMs, Math.random) };
      h.scene.add(parts.root);
    }
    const before = { x: cat.brain.x, y: cat.brain.y };
    const dtMs = Math.min(dt * 1000, MAX_DT_MS);
    let lift = 0;
    let onPerch = false;
    if (inTavern) {
      const seats = h.guestSeats();
      const mine = h.me.c.seated ? h.me.c.root.position : null;
      const was = cat.perch.phase;
      const step = stepCatPerch(cat.perch, cat.brain, {
        nowMs,
        dtMs,
        rng: Math.random,
        stools,
        taken: (s) => seats.some((g) => g.uid === s.uid && g.index === s.index) || (mine !== null && Math.hypot(mine.x * U - s.x, mine.z * U - s.y) < OWN_SEAT_PX),
        approach: (from, s) => findPath(grid!, from, s),
      });
      cat.perch = step.perch;
      onPerch = step.perch.phase !== 'floor';
      if (onPerch || was !== 'floor') {
        cat.brain = { ...cat.brain, x: step.x, y: step.y, mode: step.moving ? 'walk' : 'sit', untilMs: nowMs + 2000 };
        if (step.perch.phase !== 'floor') lift = step.lift * (seatHeight(step.perch.stool.typeId) ?? STOOL_SEAT_Y) + step.arc * HOP_ARC;
      }
    }
    // D25 LITTLE SECRETS: a mouse plush on the floor near her = now and then a stalk, a wiggle, a pounce and a few swats (catHunt.ts).
    let hunting: HuntStep | null = null;
    if (!onPerch) {
      const free = cat.inBasket < 0.05 && cat.brain.mode !== 'sleep' && nowMs >= cat.brain.purrUntilMs;
      const hs = stepHunt(cat.hunt, { nowMs, dtMs, rng: Math.random, cat: { x: cat.brain.x, y: cat.brain.y }, free, toys, approach: (a, b) => findPath(grid!, a, b), reduced: reducedMotion() });
      cat.hunt = hs.hunt;
      if (hs.active) {
        hunting = hs;
        cat.brain = { ...cat.brain, x: hs.x, y: hs.y, tx: hs.x, ty: hs.y, mode: hs.moving ? 'walk' : 'sit', untilMs: nowMs + 2000 };
      }
    }
    // D25 LITTLE SECRETS: now and then she walks to the warmest rug (nearest the room's lights) and naps there (catNap.ts).
    let napping = false;
    if (!onPerch && !hunting) {
      const free = cat.inBasket < 0.05 && nowMs >= cat.brain.purrUntilMs && cat.hunt.phase === 'rest' && (cat.nap.phase !== 'rest' || cat.brain.mode !== 'sleep');
      const ns = stepNap(cat.nap, { nowMs, dtMs, rng: Math.random, cat: { x: cat.brain.x, y: cat.brain.y }, free, rugs, approach: (a, b) => findPath(grid!, a, b) });
      const was = cat.nap.phase;
      cat.nap = ns.nap;
      if (ns.active) {
        napping = true;
        cat.brain = { ...cat.brain, x: ns.x, y: ns.y, tx: ns.x, ty: ns.y, mode: ns.asleep ? 'sleep' : ns.moving ? 'walk' : 'sit', untilMs: nowMs + 2000 };
      } else if (was === 'sleep' && cat.brain.mode === 'sleep') cat.brain = { ...cat.brain, mode: 'sit', untilMs: nowMs + 2000 }; // awake again
    } else if (cat.nap.phase !== 'rest') cat.nap = spawnNap(nowMs, Math.random); // a stool or a hunt took her: the nap is off
    if (!onPerch && !hunting && !napping) cat.brain = stepPet(cat.brain, dtMs, nowMs, Math.random, w);
    const dx = cat.brain.x - before.x;
    const dy = cat.brain.y - before.y;
    const moving = Math.hypot(dx, dy) > 0.01;
    if (moving) cat.yaw = turnToward(cat.yaw, Math.atan2(dx, dy), TURN_RATE * dt);
    else if (hunting?.look) cat.yaw = turnToward(cat.yaw, Math.atan2(hunting.look.x - cat.brain.x, hunting.look.y - cat.brain.y), TURN_RATE * dt);
    // A hunt stands low (no sit), a stalk walks slow.
    const target = hunting ? { walk: moving ? 0.6 : 0, sit: 0, sleep: 0 } : blendTarget(cat.brain.mode, moving);
    cat.blend = {
      walk: fadeStep(cat.blend.walk, target.walk, dt, CAT_BLEND_S * 0.5),
      sit: fadeStep(cat.blend.sit, target.sit, dt, CAT_BLEND_S),
      sleep: fadeStep(cat.blend.sleep, target.sleep, dt, CAT_BLEND_S * 2),
    };
    // Into the basket: lifted onto the cushion and drawn to the basket's middle.
    const near = basket !== null && !onPerch && Math.hypot(cat.brain.x - basket.x, cat.brain.y - basket.y) < BASKET_NEAR_PX;
    cat.inBasket = fadeStep(cat.inBasket, near ? 1 : 0, dt, 0.3);
    const bUid = basket ? view.items.find((i) => i.typeId === 'pet_basket' && i.roomId === view.room.id && i.x === basket.x)?.uid : undefined;
    const centre = (bUid !== undefined ? view.centreOf(bUid) : null) ?? basket ?? cat.brain;
    const px = cat.brain.x + (centre.x - cat.brain.x) * cat.inBasket;
    const py = cat.brain.y + (centre.y - cat.brain.y) * cat.inBasket;
    const purring = nowMs < cat.brain.purrUntilMs;
    if (purring) {
      // One heart per petting (28 Dec); the purr and the lean say the rest.
      if (!cat.loved) spawnHeart();
      cat.loved = true;
    } else cat.loved = false;
    const hp = huntPose(hunting ?? { crouch: 0, wiggle: 0, leap: 0, bat: 0 }, t);
    if (tom?.here) {
      if (cat.blend.sleep > 0.9) stretchS = STRETCH_S;
      else if (target.walk > 0 || hunting || onPerch) stretchS = 0;
      else if (cat.blend.sleep < 0.1) stretchS = Math.max(0, stretchS - dt);
      const still = reducedMotion();
      tom.pose(catBeast(cat.blend, t, { purring, hunt: hp, stretch: still ? 0 : Math.sin((1 - stretchS / STRETCH_S) * Math.PI) * (stretchS > 0 ? 1 : 0), speed: dt > 0 ? Math.hypot(dx, dy) / U / dt : 0 }, still), dt, t, still);
    } else {
      applyCatPose(cat.parts, cat.blend, t, purring);
      cat.parts.torso.position.y -= hp.drop;
      cat.parts.torso.rotation.z = hp.roll;
      cat.parts.frontR.rotation.x += hp.paw;
      cat.parts.tail.rotation.y += hp.tail;
    }
    lift += hp.lift;
    cat.parts.root.position.set(px / U, BASKET_LIFT * cat.inBasket + lift, py / U);
    cat.parts.root.rotation.y = cat.yaw;
  }

  /** A tap ray: true when it hit the cat (it wakes, sits and purrs). */
  function tap(ray: THREE.Raycaster): boolean {
    if (!cat || ray.intersectObject(cat.parts.hit, false).length === 0 || h.guestUnder(ray)) return false;
    // The brain runs on the frame clock (update's t * 1000), so the tap uses the same clock.
    cat.brain = petTap(cat.brain, clockMs(), Math.random);
    cat.perch = petPerch(cat.perch, clockMs());
    h.sfx('purr');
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
    if (!(await api.renamePet(next))) return h.toast('Letters, digits and spaces only.');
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
    /** e2e / debug: what she is doing with the stools ('floor' when not) and where she stands (world px). */
    get spot(): { phase: CatPerch['phase']; x: number; y: number } | null {
      return cat ? { phase: cat.perch.phase, x: cat.brain.x, y: cat.brain.y } : null;
    },
    /** True while the cat is shown in this room. */
    get shown(): boolean {
      return cat !== null;
    },
  };
}

export type Cat3d = ReturnType<typeof setupCat3d>;
