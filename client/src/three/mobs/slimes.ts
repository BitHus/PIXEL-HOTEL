// The slimes: Bog Slime (a squat jelly cube with a lily pad), Twin Ooze (two violet humps in one puddle; small = one of them),
// Cave Slime (grey-blue with a cap of rocks and crystals). Wind-up: they sink, then SWELL tall and bright before the lunge.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { anticipate, ease, lerp, span, tremble, type MobBuilder, type MobKit } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';

interface Blob {
  body: THREE.Group;
  top: THREE.Group;
}

/** One jelly cube standing on its own foot puddle. `s` scales it. */
function blob(k: MobKit, parent: THREE.Group, name: string, x: number, s: number, skin: PaletteName, deep: PaletteName, light: PaletteName): Blob {
  const body = k.joint(parent, name, x, 0, 0);
  k.box(body, 0.7 * s, 0.13 * s, 0.66 * s, deep, 0, 0.065 * s, 0, { r: 0.065 * s, layer: 'jelly', soft: true });
  k.box(body, 0.6 * s, 0.44 * s, 0.56 * s, skin, 0, 0.27 * s, 0, { r: 0.17 * s, layer: 'jelly', soft: true, taper: 0.84 });
  // A darker heart inside and a wet shine on top-left.
  k.box(body, 0.22 * s, 0.18 * s, 0.2 * s, deep, 0.02 * s, 0.2 * s, -0.04 * s, { outline: false });
  k.box(body, 0.14 * s, 0.035 * s, 0.1 * s, light, -0.12 * s, 0.492 * s, 0.07 * s, { layer: 'glow', r: 0.015 * s });
  k.box(body, 0.05 * s, 0.035 * s, 0.05 * s, light, 0.03 * s, 0.492 * s, 0.12 * s, { layer: 'glow', r: 0.015 * s });
  const top = k.joint(body, `${name}-top`, 0, 0.49 * s, 0);
  return { body, top };
}

/** Hop, squash on landing, and the wind-up shape: first a low squat, then tall and big. */
function jellyScale(o: THREE.Object3D, p: Required<MobPose>, phase: number): number {
  const rate = lerp(3.2, 7.5, p.move);
  const hop = Math.abs(Math.sin(p.t * rate + phase));
  const breathe = Math.sin(p.t * rate * 2 + phase * 2) * 0.04;
  const squat = span(p.windup, 0, 0.3) * (1 - span(p.windup, 0.3, 0.65));
  const swell = span(p.windup, 0.3, 0.75);
  const still = 1 - span(p.windup, 0, 0.2);
  o.scale.set(
    (1 - breathe * still) * (1 + squat * 0.28 + swell * 0.14),
    (1 + breathe * still) * (1 - squat * 0.34 + swell * 0.42),
    (1 - breathe * still) * (1 + squat * 0.28 + swell * 0.14),
  );
  o.rotation.x = -0.22 * swell;
  o.position.x += tremble(p.windup, p.t);
  return hop * 0.13 * p.move * still;
}

/** Death: swell a touch, then melt into a wide puddle. */
function melt(o: THREE.Object3D, d: number): void {
  if (d <= 0) return;
  const m = ease(d / 0.65);
  o.scale.set(o.scale.x * (1 + m * 0.75), o.scale.y * (1 - m * 0.86), o.scale.z * (1 + m * 0.75));
  o.rotation.x *= 1 - m;
}

export const bogSlime: MobBuilder = (k) => {
  const b = blob(k, k.pose, 'jelly', 0, 1.08, 'green', 'forest', 'lime');
  k.eyes(b.body, 0.31, 0.29, 0.13, 0.125, 'white', { tall: 1.15 });
  k.box(b.body, 0.14, 0.035, 0.04, 'pine', 0, 0.18, 0.325, { outline: false });
  // A lily pad worn as a hat, with a bud and a reed.
  k.box(b.top, 0.34, 0.05, 0.3, 'lime', -0.04, 0.05, -0.03, { r: 0.025, rot: [0.08, 0.5, 0.1] });
  k.box(b.top, 0.09, 0.08, 0.09, 'rose', -0.1, 0.11, -0.05);
  k.gem(b.top, 0.035, 'butter', -0.1, 0.17, -0.05);
  k.bar(b.top, [0.14, 0, -0.1], [0.23, 0.2, -0.14], 0.035, 'forest');
  k.box(b.top, 0.06, 0.12, 0.06, 'walnut', 0.235, 0.23, -0.143);
  return {
    height: 0.82, radius: 0.4, tell: 'lime', nap: 0.24,
    animate(p) {
      b.body.position.y += jellyScale(b.body, p, 0);
      b.top.rotation.z = Math.sin(p.t * 3.2) * 0.1;
      melt(b.body, p.death);
      b.top.position.y -= ease(p.death / 0.65) * 0.1;
    },
  };
};

export const twinOoze: MobBuilder = (k, opts) => {
  const lobes: Blob[] = [];
  const skins: [PaletteName, PaletteName][] = [['orchid', 'plum'], ['orchid', 'plum']];
  const make = (x: number, s: number, i: number): void => {
    const [skin, deep] = skins[i]!;
    const b = blob(k, k.pose, `lobe${i}`, x, s, skin, deep, 'rose');
    // Each twin has ONE big eye and its own horn nub: two faces = two to fight.
    k.box(b.body, 0.2 * s, 0.2 * s, 0.05, 'white', 0, 0.31 * s, 0.285 * s, { r: 0.07 * s, outline: false, lid: 0.31 * s });
    k.box(b.body, 0.1 * s, 0.11 * s, 0.035, 'ink', (i ? -0.02 : 0.02) * s, 0.295 * s, 0.285 * s + 0.028, { r: 0.03, outline: false, lid: 0.31 * s });
    k.box(b.body, 0.035 * s, 0.035 * s, 0.012, 'white', -0.025 * s, 0.335 * s, 0.285 * s + 0.05, { layer: 'glow', r: 0, lid: 0.31 * s });
    k.box(b.body, 0.16 * s, 0.035 * s, 0.04, 'ink', 0, 0.155 * s, 0.3 * s, { outline: false });
    k.spike(b.top, 0.07 * s, 0.2 * s, 'rose', 0, -0.03 * s, 0, { rot: [0, 0, (i ? -1 : 1) * 0.42], layer: 'jelly' });
    lobes.push(b);
  };
  if (opts.small) make(0, 0.72, 0);
  else {
    make(-0.27, 1.02, 0);
    make(0.29, 0.86, 1);
    const neck = k.joint(k.pose, 'neck', 0, 0, 0);
    k.box(neck, 0.5, 0.15, 0.42, 'plum', 0, 0.075, 0, { r: 0.07, layer: 'jelly' });
  }
  return {
    height: opts.small ? 0.52 : 0.72, radius: opts.small ? 0.28 : 0.58, tell: 'rose', nap: 0.2,
    animate(p) {
      lobes.forEach((b, i) => {
        const side = lobes.length === 1 ? 0 : i === 0 ? -1 : 1;
        b.body.position.y += jellyScale(b.body, p, i * 1.9);
        const apart = span(p.windup, 0.3, 0.8);
        b.body.position.x += side * apart * 0.1;
        b.body.rotation.z = -side * apart * 0.24 + Math.sin(p.t * 2.4 + i * 2.5) * 0.05;
        // Death: the two tear apart before they melt.
        b.body.position.x += side * ease(p.death / 0.5) * 0.28;
        melt(b.body, p.death);
      });
    },
  };
};

export const caveSlime: MobBuilder = (k) => {
  const b = blob(k, k.pose, 'jelly', 0, 1, 'steel', 'slate', 'white');
  k.eyes(b.body, 0.28, 0.275, 0.12, 0.115, 'white', { tall: 0.9, angry: 0.18 });
  k.box(b.body, 0.12, 0.035, 0.04, 'dusk', 0, 0.16, 0.3, { outline: false });
  // A helmet of cave rubble with two blue crystals.
  k.box(b.top, 0.44, 0.13, 0.4, 'walnut', 0, 0.04, -0.01, { r: 0.05, rot: [0, 0.3, 0.05] });
  k.box(b.top, 0.2, 0.12, 0.2, 'oak', -0.1, 0.13, 0.02, { rot: [0.2, 0.6, 0.2] });
  k.box(b.top, 0.15, 0.11, 0.15, 'clay', 0.12, 0.11, -0.08, { rot: [0.1, 0.2, -0.3] });
  k.spike(b.top, 0.07, 0.26, 'cyan', 0.09, 0.08, 0.02, { rot: [0.1, 0, -0.45] });
  k.spike(b.top, 0.05, 0.18, 'sky', -0.02, 0.11, -0.12, { rot: [-0.5, 0, 0.15] });
  return {
    height: 0.82, radius: 0.38, tell: 'cyan',
    animate(p) {
      b.body.position.y += jellyScale(b.body, p, 0.8);
      b.top.rotation.z = Math.sin(p.t * 2.6) * 0.06;
      melt(b.body, p.death);
      b.top.position.y -= ease(p.death / 0.65) * 0.08;
      b.top.rotation.z += anticipate(p.windup) * tremble(p.windup, p.t, 3);
    },
  };
};
