// THE SLIMES (original; carved anew 24 Dec): lumps of jelly cut like rough gems, each with something it swallowed. BOG SLIME = the crypt's: a moss-green
// gumdrop that ate a grave: the old skull is its face, the headstone sticks out of its back. TWIN OOZE = two pears on one puddle, a big plum one
// with a horn and a small blue one, one eye each, that never agree; the small ooze is one of them on its own. CAVE SLIME = the mine's: stone-blue,
// under a cap of rubble with a crystal in it.
// Walk = a real leap: gather, fly, land, wobble. Wind-up = it sinks, then rears up like a wave. Leap (rush) = long and thin through the air.
// Blow = it lands on you flat as a plate, rings after, and pulls itself together. Death = it bursts wide and what it ate drops out.
import type * as THREE from 'three';
import { blow, clamp01, ease, fling, lerp, span, tremble, type MobBuilder, type MobKit, type Tint } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';
import { HOLLOW, skull } from './undead.ts';

/** One leap per beat: how high (0..1) and how stretched (-1 squashed .. 1 long) at time t. */
function leap(t: number, rate: number): { up: number; stretch: number } {
  const u = (((t * rate) % 1) + 1) % 1;
  if (u < 0.34) return { up: 0, stretch: u < 0.12 ? -Math.sin((u / 0.12) * Math.PI * 0.5) * 1.1 : -Math.cos(((u - 0.12) / 0.22) * Math.PI * 0.5) * 1.1 };
  const k = (u - 0.34) / 0.66;
  return { up: Math.sin(k * Math.PI), stretch: Math.cos(k * Math.PI) ** 2 * (k < 0.5 ? 0.9 : 0.35) * Math.min(1, k * 6) };
}
const RATE = 1.7;

/** The shared jelly motion on a body joint. Returns how far it has reared up and how flat it struck. */
function jelly(o: THREE.Object3D, p: Required<MobPose>, phase: number, reach: number): { rear: number; hit: number } {
  const { w, hit, jar } = blow(p);
  const air = clamp01(p.rush) * (1 - hit);
  const flight = air > 0 ? Math.sin(air * Math.PI) : 0;
  const quiet = (1 - p.move) * (1 - w) * (1 - hit);
  const m = p.move * (1 - w) * (1 - hit) * (p.rush > 0 ? 0 : 1);
  const hop = leap(p.t + phase, RATE);
  const breathe = Math.sin(p.t * 3.1 + phase * 3) * 0.05 * quiet;
  const sink = span(p.windup, 0, 0.25) * (1 - span(p.windup, 0.3, 0.55)) * w;
  const rear = span(p.windup, 0.3, 0.62) * w * (1 - Math.min(1, air * 5));
  // After the hit it rings like a pudding.
  const ring = Math.sin((p.strike - 0.3) * 34) * jar * 0.3 + (p.strike > 0.3 ? Math.sin((p.strike - 0.3) * 26) * 0.12 * (1 - p.strike) : 0);
  const tall = 1 + breathe + hop.stretch * 0.27 * m - sink * 0.42 + rear * 0.46 + (air > 0 ? 0.3 * Math.cos(air * Math.PI) : 0) - hit * 0.42 + ring - 0.12 * p.hurt + Math.sin(p.t * 5) * 0.05 * p.dazed;
  o.scale.set(o.scale.x / Math.sqrt(tall), o.scale.y * tall, o.scale.z / Math.sqrt(tall));
  o.position.y += hop.up * 0.34 * m + flight * 0.62;
  o.rotation.x += -0.3 * rear + 0.07 * hop.stretch * m + 0.35 * (air > 0 ? air : 0) + 0.04 * hit;
  // Leaning over, its edge would go into the floor: it rolls on it instead.
  o.position.y += Math.abs(Math.sin(o.rotation.x)) * 0.3 * o.scale.z;
  o.position.z += (-0.08 * rear + 0.26 * hit) * reach;
  o.position.x += tremble(p.windup, p.t);
  o.rotation.z += Math.sin(p.hurt * 14) * 0.24 * p.hurt + Math.sin(p.t * 5) * 0.14 * p.dazed;
  return { rear, hit };
}

/** Death: it swells, bursts wide and flat and lies as a puddle. */
function splat(o: THREE.Object3D, d: number): void {
  if (d <= 0) return;
  const pop = Math.sin(clamp01(d / 0.16) * Math.PI) * 0.3;
  const m = ease((d - 0.1) / 0.32);
  const ring = Math.sin(d * 40) * 0.05 * m * (1 - d);
  o.scale.set(o.scale.x * (1 + pop * 0.6 + m * 0.75 + ring), o.scale.y * Math.max(0.1, 1 + pop - m * 0.9), o.scale.z * (1 + pop * 0.6 + m * 0.75 + ring));
  o.position.y *= 1 - m;
  o.rotation.x *= 1 - m;
  o.rotation.z *= 1 - m;
}

/** A gumdrop cut in eight faces with uneven storeys, a skirt of lobes and two chips of wet light. */
function drop(k: MobKit, j: THREE.Group, s: number, h: number, deep: Tint, skin: Tint): void {
  k.loft(j, [[0, 0.8 * s, 0.76 * s], [0.07 * s, 0.98 * s, 0.92 * s], [0.24 * h, 0.94 * s, 0.86 * s, 0.01], [0.56 * h, 0.78 * s, 0.7 * s, -0.01], [0.84 * h, 0.52 * s, 0.46 * s, 0.01, -0.01], [h, 0.24 * s, 0.2 * s, 0.02, -0.02]], deep, { to: skin, cut: 0.31, outline: true });
  for (const [a, r] of [[0.55, 0.23], [2.1, 0.18], [3.3, 0.25], [4.6, 0.19], [5.7, 0.22]] as const)
    k.loft(j, [[0, r * 1.4 * s, r * 1.4 * s], [r * 0.32 * s, r * 1.25 * s, r * 1.25 * s], [r * 0.6 * s, r * 0.6 * s, r * 0.6 * s]], deep, { sides: 6, at: [Math.sin(a) * 0.46 * s, 0, Math.cos(a) * 0.43 * s], rot: [0, a, 0], to: skin });
  k.box(j, 0.16 * s, 0.045 * s, 0.05 * s, 'white', -0.24 * s, 0.7 * h, 0.27 * s, { layer: 'glow', r: 0, rot: [-0.45, -0.5, 0.5] });
  k.box(j, 0.055 * s, 0.045 * s, 0.05 * s, 'white', -0.12 * s, 0.79 * h, 0.27 * s, { layer: 'glow', r: 0, rot: [-0.45, -0.4, 0.4] });
}

/** Something swallowed rides on the jelly: its squash moves the thing, but does not squeeze it. */
const ride = (o: THREE.Object3D, body: THREE.Object3D, x: number, y: number, z: number): void => void o.position.set(x * body.scale.x, y * body.scale.y, z * body.scale.z).applyEuler(body.rotation).add(body.position);

export const bogSlime: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'jelly');
  drop(k, body, 0.98, 0.66, [['pine', 'forest', 0.5], 'slate', 0.2], [['green', 'forest', 0.35], 'silver', 0.18]);
  const face = k.joint(k.pose, 'face');
  const { head, jaw } = skull(k, face, [0, -0.16, -0.12], { s: 0.42, eye: 'lime', angry: 0.3 });
  const stone = k.joint(k.pose, 'stone');
  k.loft(stone, [[-0.08, 0.34, 0.12], [0.24, 0.34, 0.12], [0.36, 0.24, 0.11], [0.4, 0.12, 0.1]], ['slate', 'steel', 0.45], { mat: 'stone', to: ['silver', 'steel', 0.4], cut: 0.16, outline: true });
  for (const s of [-1, 1]) {
    k.box(stone, 0.04, 0.2, 0.012, 'night', 0, 0.19, s * 0.062, { r: 0 });
    k.box(stone, 0.14, 0.04, 0.012, 'night', 0, 0.23, s * 0.062, { r: 0 });
  }
  const DEATH = 0.9;
  return {
    height: 0.98, radius: 0.44, tell: 'lime', nap: 0.3, deathS: DEATH, strikeS: 0.55, flinch: true,
    animate(p) {
      const { rear, hit } = jelly(body, p, 0, 1);
      // What it swallowed lags behind the jelly around it.
      const lag = leap(p.t - 0.09, RATE);
      const m = p.move * (1 - rear) * (1 - hit);
      ride(face, body, 0, 0.34, 0.3);
      face.position.y = Math.max(face.position.y, 0.24);
      ride(stone, body, 0.04, 0.6, -0.12);
      face.position.y += (lag.up - 0.4) * 0.07 * m;
      face.rotation.set(body.rotation.x - 0.22 - 0.1 * rear - 0.25 * hit, Math.sin(p.t * 0.9) * 0.18 * (1 - m), Math.sin(p.t * 1.3) * 0.12 + Math.sin(p.hurt * 11) * 0.35 * p.hurt);
      jaw.rotation.x = 0.04 + 0.6 * rear + 0.35 * hit + 0.45 * p.hurt + (Math.sin(p.t * 1.1) > 0.85 ? 0.25 : 0);
      stone.rotation.set(body.rotation.x - 0.3 + lag.stretch * 0.22 * m + 0.2 * hit, 0.25, -0.2 + Math.sin(p.t * 2.2) * 0.05);
      splat(body, p.death);
      if (p.death > 0) {
        // The jelly bursts from under them: they hop up from where they sat and drop into the puddle.
        face.position.set(0, 0.34, 0.26);
        stone.position.set(0.03, 0.5, -0.15);
        fling(face, p.death, DEATH, { x: 0.12, z: 0.6, y: 2.3 }, 0.2, {});
        face.rotation.x = lerp(face.rotation.x, Math.PI * 2 + 0.05, 1 - (1 - clamp01(p.death / 0.6)) ** 1.6);
        head.rotation.z = -0.25 * ease(p.death / 0.6);
        fling(stone, p.death, DEATH, { z: -0.2, y: 0.8 }, 0.1, {});
        stone.rotation.x = lerp(stone.rotation.x, -1.45, ease(p.death / 0.5));
      }
    },
  };
};

export const caveSlime: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'jelly');
  drop(k, body, 0.8, 0.54, ['slate', 'navy', 0.35], [['steel', 'sky', 0.3], 'silver', 0.25]);
  const face = k.joint(k.pose, 'face');
  for (const s of [-1, 1]) {
    k.loft(face, [[-0.085, 0.1, 0.05], [0, 0.17, 0.07], [0.08, 0.12, 0.05]], ['silver', 'white', 0.6], { layer: 'glow', sides: 6, at: [s * 0.12, 0, 0], rot: [0, s * 0.2, 0] });
    k.box(face, 0.07, 0.1, 0.03, 'ink', s * 0.105, -0.008, 0.045, { layer: 'glow', r: 0, rot: [0, s * 0.2, 0] });
    k.box(face, 0.025, 0.03, 0.02, 'white', s * 0.105 - 0.015, 0.025, 0.06, { layer: 'glow', r: 0 });
  }
  const lids = k.joint(face, 'lids', 0, 0.075, 0.03);
  for (const s of [-1, 1]) k.loft(lids, [[-0.02, 0.21, 0.13], [0.05, 0.15, 0.08, 0, -0.03]], [['slate', 'sky', 0.35], 'steel', 0.4], { layer: 'glow', sides: 4, at: [s * 0.12, 0.01, -0.02], rot: [0, s * 0.2, s * 0.24], to: [['steel', 'sky', 0.3], 'silver', 0.2] });
  const mouth = k.joint(face, 'mouth', 0, -0.14, 0.02);
  k.loft(mouth, [[-0.03, 0.1, 0.05], [0.025, 0.17, 0.05]], HOLLOW, { sides: 4 });
  const cap = k.joint(k.pose, 'cap');
  k.loft(cap, [[-0.05, 0.36, 0.34], [0.04, 0.46, 0.42], [0.13, 0.3, 0.26, 0.02]], ['dusk', 'walnut', 0.25], { mat: 'stone', to: ['steel', 'slate', 0.3], cut: 0.34, rot: [0, 0.35, 0.06], outline: true });
  k.loft(cap, [[0, 0.18, 0.18], [0.09, 0.2, 0.17], [0.16, 0.1, 0.09]], ['slate', 'dusk', 0.3], { mat: 'stone', to: 'steel', sides: 6, at: [-0.11, 0.07, 0.03], rot: [0.15, 0.6, 0.2] });
  for (const [x, z, h, r, rx, rz] of [[0.09, 0.02, 0.32, 0.12, 0.12, -0.4], [0.0, -0.09, 0.22, 0.09, -0.45, 0.1], [0.17, 0.07, 0.17, 0.075, 0.3, -0.85]] as const)
    k.loft(cap, [[0, r * 0.8, r * 0.8], [h * 0.65, r, r], [h, 0.01, 0.01]], ['sky', 'cyan', 0.4], { sides: 6, at: [x, 0.07, z], rot: [rx, 0, rz], to: ['cyan', 'white', 0.45] });
  const DEATH = 0.85;
  return {
    height: 0.82, radius: 0.38, tell: 'cyan', nap: 0.3, deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const { rear, hit } = jelly(body, p, 0.8, 0.9);
      const lag = leap(p.t + 0.8 - 0.1, RATE);
      const m = p.move * (1 - rear) * (1 - hit);
      ride(face, body, 0, 0.27, 0.34);
      face.position.y = Math.max(face.position.y, 0.21);
      face.rotation.set(body.rotation.x - 0.12, 0, Math.sin(p.t * 1.3) * 0.06);
      face.scale.set(1 + 0.12 * rear, 1 + 0.15 * rear - 0.55 * p.hurt, 1);
      lids.position.y += 0.03 * rear - 0.05 * hit - 0.05 * p.hurt - 0.06 * (Math.sin(p.t * 1.7) > 0.988 ? 1 : 0);
      mouth.scale.set(1 + 0.2 * rear, 1 + 1.6 * rear + 1.2 * hit + p.hurt, 1);
      ride(cap, body, 0, 0.55, -0.01);
      cap.position.y += (lag.up - 0.35) * 0.09 * m + 0.05 * rear;
      cap.rotation.set(body.rotation.x + lag.stretch * 0.2 * m + 0.25 * hit, 0, Math.sin(p.t * 2.6) * 0.06 + Math.sin(p.hurt * 12) * 0.2 * p.hurt);
      splat(body, p.death);
      if (p.death > 0) {
        face.scale.multiplyScalar(Math.max(0.001, 1 - ease((p.death - 0.06) / 0.14)));
        cap.position.set(0, 0.5, 0);
        fling(cap, p.death, DEATH, { x: 0.15, z: 0.1, y: 2.1 }, 0.07, { y: 2 });
      }
    },
  };
};

interface Twin {
  body: THREE.Group;
  eye: THREE.Group;
  pupil: THREE.Group;
  lid: THREE.Group;
  mouth: THREE.Group;
  top: THREE.Group;
  s: number;
}

function twin(k: MobKit, name: string, x: number, s: number, deep: Tint, skin: Tint, big: boolean): Twin {
  const body = k.joint(k.pose, name, x, 0, 0);
  k.loft(body, [[0, 0.56 * s, 0.54 * s], [0.06 * s, 0.76 * s, 0.72 * s], [0.18 * s, 0.7 * s, 0.66 * s], [0.38 * s, 0.48 * s, 0.46 * s], [0.6 * s, 0.62 * s, 0.56 * s], [0.78 * s, 0.52 * s, 0.46 * s], [0.89 * s, 0.24 * s, 0.22 * s]], deep, { to: skin, cut: 0.31, outline: true });
  k.box(body, 0.13 * s, 0.04 * s, 0.04 * s, 'white', -0.17 * s, 0.77 * s, 0.19 * s, { layer: 'glow', r: 0, rot: [-0.6, -0.4, 0.45] });
  // ONE big eye, set deep.
  const eye = k.joint(body, `${name}-eye`, 0, 0.6 * s, 0.25 * s);
  k.loft(eye, [[-0.17 * s, 0.2 * s, 0.08 * s], [-0.07 * s, 0.35 * s, 0.13 * s], [0.07 * s, 0.35 * s, 0.13 * s], [0.17 * s, 0.2 * s, 0.08 * s]], ['silver', 'steel', 0.25], { layer: 'glow', to: 'white', cut: 0.3 });
  const pupil = k.joint(eye, `${name}-pupil`, 0, 0, 0.07 * s);
  k.loft(pupil, [[-0.09 * s, 0.08 * s, 0.03 * s], [0, 0.16 * s, 0.04 * s], [0.09 * s, 0.08 * s, 0.03 * s]], 'ink', { layer: 'glow', sides: 4 });
  k.box(pupil, 0.045 * s, 0.045 * s, 0.02 * s, 'white', -0.035 * s, 0.045 * s, 0.025 * s, { layer: 'glow', r: 0 });
  const lid = k.joint(eye, `${name}-lid`, 0, 0.175 * s, 0.01 * s);
  k.loft(lid, [[-0.04 * s, 0.4 * s, 0.2 * s], [0.07 * s, 0.32 * s, 0.15 * s, 0, -0.03 * s]], deep, { sides: 4, rot: [0, 0, big ? 0.18 : -0.18], to: skin });
  const mouth = k.joint(body, `${name}-mouth`, 0, 0.33 * s, 0.225 * s);
  k.loft(mouth, [[-0.035 * s, 0.13 * s, 0.05 * s], [0.03 * s, 0.22 * s, 0.05 * s]], HOLLOW, { sides: 4 });
  for (const t of big ? [-0.055, 0.05] : [0.02]) k.spike(mouth, 0.026 * s, 0.07 * s, 'white', t * s, 0.03 * s, 0.03 * s, { sides: 4, rot: [Math.PI, 0, 0], outline: false });
  const top = k.joint(body, `${name}-top`, 0, 0.86 * s, 0);
  if (big) k.tube(top, [[0.02, -0.04, 0], [0.06, 0.1, 0], [0.17, 0.2, 0], [0.3, 0.2, 0]], [0.09, 0.07, 0.045, 0.006], ['tan', 'steel', 0.45], { sides: 5, to: 'cream', flat: true });
  else for (const [dx, h] of [[-0.1, 0.14], [0, 0.22], [0.1, 0.13]] as const) k.spike(top, 0.055 * s, h * s, skin, dx * 0.5 * s, -0.02 * s, 0, { sides: 4, rot: [0, 0, -dx * 4], outline: false });
  return { body, eye, pupil, lid, mouth, top, s };
}

const PLUM: readonly [Tint, Tint] = [[['plum', 'night', 0.35], 'slate', 0.15], [['orchid', 'rose', 0.2], 'steel', 0.35]];
const BLUE: readonly [Tint, Tint] = [[['navy', 'slate', 0.35], 'night', 0.15], [['sky', 'cyan', 0.3], 'silver', 0.35]];

export const twinOoze: MobBuilder = (k, opts) => {
  k.grade = true;
  const twins: Twin[] = [];
  if (opts.small) {
    const blue = (opts.seed ?? 0) % 2 === 1;
    twins.push(twin(k, 'lobe0', 0, 0.62, ...(blue ? BLUE : PLUM), !blue));
  } else {
    twins.push(twin(k, 'lobe0', -0.24, 1.08, ...PLUM, true), twin(k, 'lobe1', 0.3, 0.8, ...BLUE, false));
    const foot = k.joint(k.pose, 'foot');
    k.loft(foot, [[0, 0.84, 0.66], [0.05, 0.92, 0.74], [0.16, 0.5, 0.42]], PLUM[0], { at: [0.03, 0, 0], cut: 0.34, to: PLUM[1] });
  }
  return {
    height: opts.small ? 0.62 : 1.05, radius: opts.small ? 0.28 : 0.56, tell: 'rose', nap: 0.24, deathS: 0.8, strikeS: 0.55, flinch: true,
    animate(p) {
      twins.forEach((b, i) => {
        const side = twins.length === 1 ? 0 : i === 0 ? -1 : 1;
        // They take turns: the one drags the other along; in a real leap they go together.
        const { rear, hit } = jelly(b.body, p, i * 0.3, 1 - Math.abs(side) * 0.25);
        const calm = (1 - rear) * (1 - hit);
        if (p.rush === 0) b.body.position.y *= side === 0 ? 1 : 0.6;
        b.body.rotation.z += side * -0.1 + Math.sin(p.t * 1.7 + i * 2.4) * 0.07 - side * 0.3 * rear + side * 0.3 * hit;
        // Now and then they glare at each other.
        const spat = side === 0 ? 0 : span(Math.sin(p.t * 0.7), 0.6, 0.85) * calm * (1 - p.move);
        b.body.rotation.y = side * -0.18 + Math.sin(p.t * 0.9 + i * 2) * 0.12 - side * 0.7 * spat;
        b.pupil.position.x += b.s * (0.05 * Math.sin(p.t * 1.3 + i * 2) * calm - side * 0.05 * spat);
        b.pupil.scale.setScalar(1 - 0.3 * rear + 0.25 * p.hurt);
        const blink = Math.sin(p.t * 1.1 + i * 3) > 0.995 ? 1 : 0;
        b.lid.position.y += b.s * (0.05 * rear - 0.03 * (0.5 + 0.5 * Math.sin(p.t * 1.1 + i * 3)) - p.hurt * 0.12 - 0.05 * spat - 0.03 * hit);
        b.eye.scale.y = 1 - 0.88 * blink;
        b.mouth.scale.set(1 + 0.25 * rear, 1 + 2 * rear + 1.4 * p.hurt + 1.2 * hit + 0.6 * spat * Math.abs(Math.sin(p.t * 9 + i)), 1);
        b.top.rotation.z = Math.sin(p.t * 3 + i) * 0.14 * (1 + p.move) + 0.3 * hit;
        if (p.death > 0) {
          // They tear apart and go flat, each on its own side.
          b.body.position.x += side * ease(p.death / 0.4) * 0.34;
          b.eye.scale.setScalar(Math.max(0.001, 1 - ease((p.death - 0.08) / 0.2)));
          b.mouth.scale.setScalar(Math.max(0.001, 1 - ease((p.death - 0.05) / 0.15)));
        }
        splat(b.body, p.death);
      });
    },
  };
};
