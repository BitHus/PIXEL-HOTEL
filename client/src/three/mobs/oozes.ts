// MOBS 22 DEC, the crypt's oozes (original). BOG SLIME = a jelly that swallowed a grave: a glossy green gumdrop with an old skull for a
// face and the headstone still sticking out of its back. TWIN OOZE = two pear-shaped heads on one puddle, a big plum one with a horn and
// a small blue one with a tuft, one eye each, that never agree; the small ooze is one of them on its own.
// Walk = a real leap (gather, fly, land); wind-up = it sinks, then rears up like a wave; blow = the wave breaks forward.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { clamp01, ease, fling, lash, lerp, span, tremble, type MobBuilder, type MobKit } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';

/** One leap per beat: how high (0..1) and how stretched (-1 squashed .. 1 long) at time t. */
function leap(t: number, rate: number): { up: number; stretch: number } {
  const u = (((t * rate) % 1) + 1) % 1;
  if (u < 0.3) return { up: 0, stretch: -Math.sin((u / 0.3) * Math.PI) };
  const k = (u - 0.3) / 0.7;
  return { up: Math.sin(k * Math.PI), stretch: Math.cos(k * Math.PI) ** 2 * (k < 0.5 ? 0.8 : 0.45) };
}

/** The shared jelly motion on a body joint: breath, leap, the wave wind-up and its break. Returns how far it has reared up. */
function jelly(o: THREE.Object3D, p: Required<MobPose>, phase: number, reach: number): number {
  const hop = leap(p.t + phase, 1.7);
  const quiet = (1 - p.move) * (1 - span(p.windup, 0, 0.2));
  const breathe = Math.sin(p.t * 3.1 + phase * 3) * 0.045 * quiet;
  const sink = span(p.windup, 0, 0.28) * (1 - span(p.windup, 0.32, 0.62));
  const rear = span(p.windup, 0.32, 0.72);
  const hit = lash(p.strike);
  const tall = 1 + breathe + hop.stretch * 0.24 * p.move - sink * 0.42 + rear * 0.42 - hit * 0.46;
  const wide = 1 - breathe * 0.7 - hop.stretch * 0.12 * p.move + sink * 0.26 - rear * 0.08 + hit * 0.34;
  o.scale.set(o.scale.x * wide, o.scale.y * tall, o.scale.z * wide);
  o.position.y += hop.up * 0.3 * p.move;
  o.rotation.x += -0.26 * rear + 0.12 * hop.stretch * p.move + 0.18 * hit;
  o.position.z += (0.06 * rear + 0.3 * hit) * reach;
  o.position.x += tremble(p.windup, p.t);
  // A flinch runs through it as a wobble.
  o.rotation.z += Math.sin(p.hurt * 14) * 0.22 * p.hurt;
  return rear;
}

/** Death: it bursts wide and flat and lies as a puddle. */
function splat(o: THREE.Object3D, d: number): void {
  if (d <= 0) return;
  const pop = Math.sin(clamp01(d / 0.18) * Math.PI) * 0.25;
  const m = ease((d - 0.12) / 0.4);
  o.scale.set(o.scale.x * (1 + pop * 0.6 + m * 0.7), o.scale.y * Math.max(0.12, 1 + pop - m * 0.9), o.scale.z * (1 + pop * 0.6 + m * 0.7));
  o.rotation.x *= 1 - m;
  o.rotation.z *= 1 - m;
}

/** Wet shine: a long and a short chip of light high on the left. */
function shine(k: MobKit, j: THREE.Group, x: number, y: number, z: number, s: number, tone: PaletteName): void {
  k.lump(j, 0.17 * s, 0.07 * s, 0.08 * s, tone, x, y, z, { layer: 'glow', seg: [6, 4], rot: [0.35, -0.3, 0.55] });
  k.lump(j, 0.06 * s, 0.05 * s, 0.05 * s, tone, x + 0.15 * s, y + 0.06 * s, z + 0.02 * s, { layer: 'glow', seg: [5, 3] });
}

export const bogSlime: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'jelly');
  k.turn(body, [[0.3, 0], [0.47, 0.03], [0.5, 0.11], [0.45, 0.24], [0.4, 0.4], [0.28, 0.55], [0.13, 0.63], [0, 0.65]], 'forest', 0, 0, 0, { sides: 14, to: 'lime' });
  // The foot spreads in uneven lobes.
  for (const [a, r, s] of [[0.5, 0.44, 0.24], [1.9, 0.45, 0.19], [3.0, 0.42, 0.26], [4.3, 0.45, 0.2], [5.5, 0.44, 0.22]] as const)
    k.lump(body, s * 1.2, s * 0.6, s * 1.2, 'forest', Math.sin(a) * r, s * 0.24, Math.cos(a) * r, { seg: [7, 4], to: 'green' });
  shine(k, body, -0.25, 0.44, 0.2, 1, 'white');
  for (const [x, y, z, r] of [[0.33, 0.3, 0.26, 0.07], [-0.36, 0.2, 0.24, 0.055], [0.27, 0.47, -0.18, 0.06]] as const) k.lump(body, r, r, r, 'butter', x, y, z, { seg: [5, 3] });
  // The skull it swallowed is its face.
  const skull = k.joint(k.pose, 'skull', 0, 0, 0);
  k.lump(skull, 0.42, 0.35, 0.36, 'sand', 0, 0.06, 0.06, { n: 2.8, to: 'white' });
  for (const s of [-1, 1]) {
    k.lump(skull, 0.145, 0.15, 0.07, 'outline', s * 0.095, 0.06, 0.225, { seg: [7, 5], outline: false });
    k.lump(skull, 0.07, 0.08, 0.05, 'lime', s * 0.09, 0.055, 0.25, { layer: 'glow', seg: [6, 4], lid: 0.055 });
  }
  k.gem(skull, 0.032, 'outline', 0, -0.03, 0.24);
  const jaw = k.joint(skull, 'jaw', 0, -0.09, 0.02);
  k.lump(jaw, 0.27, 0.12, 0.27, 'tan', 0, -0.02, 0.06, { n: 3, seg: [8, 4], to: 'sand' });
  for (const x of [-0.07, 0, 0.07]) k.box(jaw, 0.045, 0.06, 0.03, 'white', x, 0.04, 0.19, { r: 0, outline: false });
  // Its headstone, askew in its back.
  const stone = k.joint(k.pose, 'stone', 0, 0, 0);
  k.box(stone, 0.32, 0.3, 0.1, 'slate', 0, 0.1, 0, { r: 0.02, to: 'steel' });
  k.lump(stone, 0.32, 0.26, 0.1, 'steel', 0, 0.25, 0, { n: 3, seg: [8, 5], to: 'silver' });
  for (const s of [-1, 1]) {
    k.box(stone, 0.035, 0.18, 0.012, 'night', 0, 0.21, s * 0.054, { outline: false, r: 0 });
    k.box(stone, 0.12, 0.035, 0.012, 'night', 0, 0.245, s * 0.054, { outline: false, r: 0 });
  }
  k.lump(stone, 0.14, 0.06, 0.12, 'forest', -0.11, 0.33, 0, { seg: [6, 3], outline: false, to: 'green' });
  const DEATH = 0.8;
  return {
    height: 0.98, radius: 0.44, tell: 'lime', nap: 0.3, deathS: DEATH, flinch: true,
    animate(p) {
      const rear = jelly(body, p, 0, 1);
      // Swallowed things lag behind the jelly around them.
      const lag = leap(p.t - 0.09, 1.7);
      // They ride on the body (its squash moves them) but keep their own shape.
      const ride = (o: THREE.Object3D, x: number, y: number, z: number): void => void o.position.set(x * body.scale.x, y * body.scale.y, z * body.scale.z).applyEuler(body.rotation).add(body.position);
      ride(skull, 0, 0.34, 0.26);
      ride(stone, 0.03, 0.5, -0.15);
      skull.position.y += (lag.up - 0.4) * 0.07 * p.move;
      skull.rotation.z = Math.sin(p.t * 1.3) * 0.12 + Math.sin(p.hurt * 11) * 0.3 * p.hurt;
      skull.rotation.x = body.rotation.x - 0.2 - 0.05 * rear;
      jaw.rotation.x = 0.62 * rear + 0.25 * Math.max(0, Math.sin(p.t * 2.1) - 0.8) * 5 * (1 - rear) * 0.5;
      stone.rotation.set(body.rotation.x - 0.3 + lag.stretch * 0.22 * p.move, 0.25, -0.2 + Math.sin(p.t * 2.2) * 0.05);
      splat(body, p.death);
      if (p.death > 0) {
        // The jelly bursts from under them: they hop up from where they sat and drop into the puddle.
        skull.position.set(0, 0.34, 0.26);
        stone.position.set(0.03, 0.5, -0.15);
        fling(skull, p.death, DEATH, { z: 0.55, y: 2.2 }, 0.17, { x: 5.5, z: 1.2 });
        fling(stone, p.death, DEATH, { z: -0.2, y: 0.6 }, 0.09, {});
        stone.rotation.x = lerp(stone.rotation.x, -1.45, ease(p.death / 0.5));
      }
    },
  };
};

interface Twin {
  body: THREE.Group;
  lid: THREE.Group;
  mouth: THREE.Group;
  top: THREE.Group;
}

function twin(k: MobKit, name: string, x: number, s: number, deep: PaletteName, skin: PaletteName, big: boolean): Twin {
  const body = k.joint(k.pose, name, x, 0, 0);
  k.turn(body, [[0.24 * s, 0], [0.38 * s, 0.04 * s], [0.38 * s, 0.15 * s], [0.28 * s, 0.32 * s], [0.24 * s, 0.44 * s], [0.31 * s, 0.6 * s], [0.29 * s, 0.75 * s], [0.17 * s, 0.86 * s], [0, 0.89 * s]], deep, 0, 0, 0, { sides: 12, to: skin });
  shine(k, body, -0.17 * s, 0.75 * s, 0.13 * s, 0.75 * s, 'white');
  // ONE big eye.
  k.lump(body, 0.33 * s, 0.33 * s, 0.17 * s, 'silver', 0, 0.61 * s, 0.25 * s, { seg: [10, 6], to: 'white', lid: 0.61 * s });
  k.lump(body, 0.15 * s, 0.17 * s, 0.07 * s, 'ink', 0.015 * s, 0.6 * s, 0.32 * s, { seg: [8, 5], outline: false, lid: 0.61 * s });
  k.lump(body, 0.05 * s, 0.05 * s, 0.03 * s, 'white', -0.025 * s, 0.645 * s, 0.355 * s, { layer: 'glow', seg: [5, 3], lid: 0.61 * s });
  const lid = k.joint(body, `${name}-lid`, 0, 0.76 * s, 0.26 * s);
  k.box(lid, 0.36 * s, 0.09 * s, 0.17 * s, deep, 0, 0, 0, { r: 0.035 * s, rot: [0.25, 0, big ? 0.16 : -0.16] });
  const mouth = k.joint(body, `${name}-mouth`, 0, 0.36 * s, 0.255 * s);
  k.lump(mouth, 0.2 * s, 0.07 * s, 0.06 * s, 'ink', 0, 0, 0, { seg: [8, 4], outline: false });
  for (const t of big ? [-0.045, 0.05] : [0]) k.spike(mouth, 0.022 * s, 0.055 * s, 'white', t * s, -0.03 * s, 0.03 * s, { sides: 4, outline: false });
  const top = k.joint(body, `${name}-top`, 0, 0.84 * s, 0);
  if (big) k.tube(top, [[0.03, -0.03, 0], [0.08, 0.12, 0], [0.2, 0.2, 0]], [0.075, 0.055, 0.012], 'sand', { sides: 5, to: 'cream' });
  else for (const [dx, h] of [[-0.09, 0.13], [0, 0.2], [0.09, 0.12]] as const) k.tube(top, [[dx * 0.3, -0.02, 0], [dx * s, h * s, 0]], [0.04 * s, 0.02 * s], skin, { sides: 5 });
  return { body, lid, mouth, top };
}

export const twinOoze: MobBuilder = (k, opts) => {
  k.grade = true;
  const twins: Twin[] = [];
  if (opts.small) {
    const blue = (opts.seed ?? 0) % 2 === 1;
    twins.push(twin(k, 'lobe0', 0, 0.62, blue ? 'navy' : 'plum', blue ? 'cyan' : 'rose', !blue));
  } else {
    twins.push(twin(k, 'lobe0', -0.24, 1.08, 'plum', 'rose', true), twin(k, 'lobe1', 0.3, 0.8, 'navy', 'cyan', false));
    const foot = k.joint(k.pose, 'foot');
    k.turn(foot, [[0.3, 0], [0.4, 0.03], [0.36, 0.13], [0.2, 0.18], [0, 0.18]], 'plum', 0.04, 0, 0, { sides: 12 });
  }
  return {
    height: opts.small ? 0.62 : 1.05, radius: opts.small ? 0.28 : 0.56, tell: 'rose', nap: 0.24, deathS: 0.7, flinch: true,
    animate(p) {
      twins.forEach((b, i) => {
        const side = twins.length === 1 ? 0 : i === 0 ? -1 : 1;
        // They take turns: the one drags the other along.
        const rear = jelly(b.body, p, i * 0.3, 1 - Math.abs(side) * 0.25);
        b.body.position.y *= side === 0 ? 1 : 0.6;
        b.body.rotation.z += side * -0.1 + Math.sin(p.t * 1.7 + i * 2.4) * 0.07 - side * 0.34 * rear + side * 0.42 * lash(p.strike);
        b.body.rotation.y = side * -0.18 + Math.sin(p.t * 0.9 + i * 2) * 0.12;
        b.lid.position.y += 0.05 * rear - 0.03 * (0.5 + 0.5 * Math.sin(p.t * 1.1 + i * 3)) - p.hurt * 0.05;
        b.mouth.scale.set(1 + 0.25 * rear, 1 + 2.6 * rear + 1.4 * p.hurt, 1);
        b.top.rotation.z = Math.sin(p.t * 3 + i) * 0.14 * (1 + p.move);
        // Death: they tear apart and go flat, each on its own side.
        b.body.position.x += side * ease(p.death / 0.4) * 0.34;
        splat(b.body, p.death);
      });
    },
  };
};
