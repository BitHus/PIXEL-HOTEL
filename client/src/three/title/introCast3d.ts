// INTRO CAST (artist 18 Dec, owner: "the intro is boring and not in theme: a character from the game, a cute little doll, waving"):
// the title's little show in front of a candlelit tavern. A game doll (the real Character, the player's own rig) stands on the plank
// stage and greets you; the guide frog (game/frogModel3d.ts) sits on the PocketBarrel barrel beside it, blinks and puffs its throat.
// Takes for the concept sheet (?introv= on the dev server): 'mug' = the tavern keeper waves, a mug in the other hand (the default; owner
// 18 Dec: the title character WAVES), 'lantern' = a lamplighter waves a lantern (more fantasy). (The sword take was dropped by the owner.)
// Play: the doll cheers and the frog hops up with a heart. No game rules; everything is freed with the title.
import * as THREE from 'three';
import { Character } from '../character.ts';
import { roleLook } from '../people/roles3d.ts';
import { heldModel } from '../people/held3d.ts';
import type { Look } from '../people/look3d.ts';
import { createFrogModel, FROG_STYLE, FROG_STYLES, type FrogModel, type FrogStyle } from '../game/frogModel3d.ts';
import { throatPuff } from '../game/guideFrog.ts';
import { blinkClosed } from '@pixel-hotel/shared';

export type IntroTake = 'mug' | 'lantern';
export const INTRO_TAKES: readonly IntroTake[] = ['mug', 'lantern'];

/** The take from the page words (dev server only: pageSearch honours ?introv there); default 'mug'. */
export function introTake(search: string): IntroTake {
  const v = new URLSearchParams(search).get('introv');
  return (INTRO_TAKES as readonly string[]).includes(v ?? '') ? (v as IntroTake) : 'mug';
}

/** The frog's dress for the concept sheet (?frogv=lamp|wizard|keeper on the dev server); default FROG_STYLE. */
export function introFrogStyle(search: string): FrogStyle {
  const v = new URLSearchParams(search).get('frogv');
  return (FROG_STYLES as readonly string[]).includes(v ?? '') ? (v as FrogStyle) : FROG_STYLE;
}

function takeLook(take: IntroTake): Look {
  if (take === 'lantern') return { ...roleLook('weaver'), held: 'lantern' };
  // The tavern keeper's hat, crimson vest, apron; the right hand is free to wave, the mug goes in the LEFT hand (below).
  const { held: _held, ...keeper } = roleLook('barkeep');
  return keeper;
}

/** The doll's size on the stage (it is the star; the game's dolls are about 1.1 units tall). */
const DOLL_SCALE = 1.75;
/** How often the doll greets (s), and the frog's sit spot on the barrel top (barrel at BARREL_AT, scale BARREL_S). */
const GREET_EVERY_S = 4.2;
export const BARREL_AT = new THREE.Vector3(-1.05, 0.06, -0.35);
export const BARREL_S = 1.05;
const FROG_SIZE = 2.2;

export interface IntroCast {
  readonly doll: Character;
  readonly frog: FrogModel;
  /** Each frame (dt and t in seconds); `still` = reduced motion (no greeting loop, no throat puffs). */
  update(dt: number, t: number, still: boolean): void;
  /** Play was pressed: the doll cheers, the frog hops with a heart. */
  celebrate(): void;
  /** Where the held lantern / mug is now (for a light), null when nothing is held. */
  tip(out: THREE.Vector3): THREE.Vector3 | null;
  dispose(): void;
}

export function createIntroCast(scene: THREE.Scene, take: IntroTake, frogStyle: FrogStyle = FROG_STYLE): IntroCast {
  const holder = new THREE.Group();
  holder.scale.setScalar(DOLL_SCALE);
  holder.position.set(0.25, 0.06, 0.25);
  scene.add(holder);
  const doll = new Character(takeLook(take), { x: 0, y: 0 }, 0, 3);
  holder.add(doll.root);
  doll.face(-0.12); // a little toward the barrel and the frog, still facing you
  doll.setMood('happy');
  // Owner 18 Dec: a friendly wave with a mug in the other hand: the mug rides the left hand bone (the right one waves).
  let leftMug: THREE.Object3D | null = null;
  if (take === 'mug') {
    const hand = doll.root.getObjectByName('handL');
    if (hand) {
      leftMug = heldModel('mug');
      leftMug.scale.x = -1; // the handle on the outside of the left hand
      hand.add(leftMug);
    }
  }

  const frog = createFrogModel(frogStyle);
  frog.root.scale.setScalar(FROG_SIZE);
  frog.root.position.set(BARREL_AT.x, BARREL_AT.y + 0.92 * BARREL_S, BARREL_AT.z);
  frog.root.rotation.y = 0.12; // toward the camera and the doll
  frog.sac.scale.setScalar(0.35);
  scene.add(frog.root);

  let nextGreet = 1.4; // the first greeting right after the logo has dropped in
  let cheerUntil = -1;
  let joyAt = -1;
  let lastNow = 0;

  return {
    doll,
    frog,
    update(dt, t, still) {
      lastNow = t;
      if (cheerUntil < 0 && !still && t >= nextGreet) {
        // A friendly wave; every third time a little cheer (both hands up, the mug too).
        const n = Math.round(nextGreet / GREET_EVERY_S);
        doll.gesture(n % 3 === 2 ? 'cheer' : 'wave', n % 3 === 2 ? 1200 : 1700);
        nextGreet = t + GREET_EVERY_S;
      }
      doll.update(dt, t);
      // The frog: breathes, puffs its throat now and then, blinks, glances at the doll and back; a hop of joy on Play.
      const ms = t * 1000;
      if (!still) frog.sac.scale.setScalar(0.35 + (throatPuff(ms - 900) - 1) * 1.3);
      frog.lift.scale.y = 1 + (still ? 0 : 0.025 * Math.sin(t * 2.4));
      // Follow the keeper's greeting, then turn back to the player. Feet stay on the barrel.
      const beat = (t - 1.4) % GREET_EVERY_S;
      const glance = !still && beat > 0 && beat < 1.8 ? Math.sin(Math.PI * beat / 1.8) ** 2 : 0;
      frog.root.rotation.y = 0.12 + glance * 0.26;
      frog.lift.rotation.z = -glance * 0.07;
      frog.face(t, glance, 0.35 + glance * 0.4, !still && blinkClosed(ms, 11));
      if (joyAt >= 0) {
        const k = Math.min(1, (t - joyAt) / 0.9);
        frog.lift.position.y = Math.max(0, Math.sin(Math.min(1, k / 0.7) * Math.PI)) * 0.3;
        frog.lift.rotation.y = Math.min(1, k / 0.7) * Math.PI * 2;
      }
      frog.tick(performance.now());
    },
    celebrate() {
      cheerUntil = lastNow + 2;
      doll.gesture('cheer', 2000);
      joyAt = lastNow;
      frog.emote('heart', 1500);
    },
    tip(out) {
      return doll.heldTip(out);
    },
    dispose() {
      leftMug?.removeFromParent(); // shared held geometry (held3d.ts): never disposed
      doll.dispose();
      holder.removeFromParent();
      frog.dispose();
    },
  };
}
