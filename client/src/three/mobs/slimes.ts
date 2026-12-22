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
