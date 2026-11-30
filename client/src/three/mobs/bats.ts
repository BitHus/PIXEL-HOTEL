// Gloom Bat (violet, a cube body with horn ears and wide scalloped wings, red eyes) and Cave Bat (brown, a pale fur ruff, HUGE
// round ears, a pink nose; hidden = hanging asleep upside down, wrapped in its wings). Wind-up (the screech): the wings flare high
// and wide, it rears back and the mouth gapes before the dive.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { anticipate, ease, lerp, tremble, type MobBuilder, type MobKit } from './mobKit.ts';

const FLY_Y = 0.86;
/** Where a sleeping Cave Bat hangs (its body centre). */
export const HANG_Y = 1.75;

interface BatLook {
  fur: PaletteName;
  wing: PaletteName;
  arm: PaletteName;
  eye: PaletteName;
}

function batFrame(k: MobKit, look: BatLook) {
  const body = k.joint(k.pose, 'body', 0, FLY_Y, 0);
  k.box(body, 0.38, 0.36, 0.32, look.fur, 0, 0, 0, { r: 0.14, soft: true });
  for (const s of [-1, 1]) k.box(body, 0.07, 0.12, 0.07, look.arm, s * 0.09, -0.21, -0.02);
  const mouth = k.joint(body, 'mouth', 0, -0.07, 0.162);
  k.box(mouth, 0.16, 0.05, 0.025, 'ink', 0, 0, 0, { r: 0.018, outline: false });
  for (const s of [-1, 1]) k.spike(mouth, 0.022, 0.065, 'white', s * 0.045, 0.01, 0.015, { rot: [Math.PI, 0, 0], sides: 4, outline: false });
  const wings: THREE.Group[] = [];
  const tips: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = k.joint(body, `wing${s}`, s * 0.17, 0.05, -0.02);
    k.bar(w, [0, 0.06, 0], [s * 0.3, 0.17, 0], 0.07, look.arm);
    // The membrane stands a little upright so it reads from the fixed camera.
    k.box(w, 0.3, 0.27, 0.045, look.wing, s * 0.16, -0.03, -0.005, { r: 0.02 });
    k.spike(w, 0.075, 0.14, look.wing, s * 0.1, -0.15, -0.005, { rot: [Math.PI, 0, 0], sides: 4 });
    const tip = k.joint(w, `tip${s}`, s * 0.3, 0.15, 0);
    k.bar(tip, [0, 0.02, 0], [s * 0.3, -0.06, 0], 0.055, look.arm);
    k.box(tip, 0.25, 0.22, 0.04, look.wing, s * 0.12, -0.15, -0.005, { r: 0.018, rot: [0, 0, -s * 0.22] });
    k.spike(tip, 0.07, 0.22, look.wing, s * 0.25, -0.13, -0.005, { rot: [0, 0, s * 2.55], sides: 4 });
    k.spike(tip, 0.065, 0.13, look.wing, s * 0.07, -0.24, -0.005, { rot: [Math.PI, 0, 0], sides: 4 });
    k.spike(tip, 0.025, 0.09, 'cream', s * 0.3, -0.05, 0, { rot: [0, 0, -s * 0.9], sides: 4, outline: false });
    wings.push(w);
    tips.push(tip);
  }
  const shadow = k.shade(0.24);
  return { body, mouth, wings, tips, shadow, look };
}

function batAnimate(f: ReturnType<typeof batFrame>, p: Parameters<ReturnType<MobBuilder>['animate']>[0], hang: number): void {
  const w = anticipate(p.windup);
  const speed = lerp(9, 17, p.move);
  const flap = Math.sin(p.t * speed);
  f.body.position.y += flap * -0.045 + Math.sin(p.t * 2.3) * 0.05 + 0.18 * w;
  f.body.position.x += Math.sin(p.t * 3.7) * 0.05 * p.move + tremble(p.windup, p.t, 0.035);
  f.body.position.z -= 0.14 * w;
  f.body.rotation.x = 0.22 * p.move - 0.45 * w;
  f.wings.forEach((wing, i) => {
    const s = i ? 1 : -1;
    wing.rotation.z = s * lerp(flap * 0.52, 0.72 + Math.sin(p.t * 40) * 0.06, w);
    wing.rotation.y = s * 0.12 * (1 - w);
    f.tips[i]!.rotation.z = s * lerp(Math.sin(p.t * speed - 0.9) * 0.5, 0.3, w);
    wing.scale.setScalar(1 + 0.16 * w);
  });
  f.mouth.scale.set(1 + 0.15 * w, 1 + 2.6 * w, 1);
  f.mouth.position.y -= 0.03 * w;
  f.shadow.scale.setScalar(1 - 0.2 * w);
  if (hang > 0) {
    const h = ease(hang);
    f.body.position.set(f.body.position.x * (1 - h), lerp(f.body.position.y, HANG_Y + Math.sin(p.t * 1.7) * 0.015, h), f.body.position.z * (1 - h));
    f.body.rotation.x = lerp(f.body.rotation.x, 0, h);
    f.body.rotation.z = h * (Math.PI + Math.sin(p.t * 1.2) * 0.05);
    f.wings.forEach((wing, i) => {
      const s = i ? 1 : -1;
      // Wrapped around the belly like a cloak.
      // Turned half a circle each wing points inward, across the front; one lies just over the other.
      wing.rotation.set(0, lerp(wing.rotation.y, Math.PI, h), lerp(wing.rotation.z, -s * 0.5, h));
      wing.position.x += s * 0.07 * h;
      wing.position.y -= 0.19 * h;
      wing.position.z += (0.22 + i * 0.03) * h;
      f.tips[i]!.rotation.set(0, 0, lerp(f.tips[i]!.rotation.z, -s * 1.15, h));
      f.tips[i]!.scale.setScalar(lerp(1, 0.6, h));
      wing.scale.setScalar(lerp(wing.scale.x, 0.85, h));
    });
    f.shadow.scale.setScalar(1 - 0.35 * h);
  }
  // Death: tumbles out of the air and lies with its wings spread.
  if (p.death > 0) {
    const fallK = Math.min(1, p.death / 0.5) ** 2;
    const d = ease(p.death / 0.5);
    f.body.position.y = lerp(f.body.position.y, 0.17, fallK);
    f.body.rotation.z += d * Math.PI * 2.4;
    f.body.rotation.x = lerp(f.body.rotation.x, -0.9, d);
    f.wings.forEach((wing, i) => {
      wing.rotation.z = lerp(wing.rotation.z, (i ? 1 : -1) * -0.35, d);
      f.tips[i]!.rotation.z = lerp(f.tips[i]!.rotation.z, 0, d);
    });
  }
}

export const gloomBat: MobBuilder = (k) => {
  const f = batFrame(k, { fur: 'plum', wing: 'orchid', arm: 'night', eye: 'red' });
  for (const s of [-1, 1]) {
    k.spike(f.body, 0.09, 0.27, 'plum', s * 0.11, 0.13, 0, { rot: [0, 0, -s * 0.28], sides: 4 });
    k.spike(f.body, 0.045, 0.16, 'rose', s * 0.115, 0.15, 0.04, { rot: [0, 0, -s * 0.28], sides: 4, outline: false });
  }
  k.eyes(f.body, 0.04, 0.165, 0.085, 0.085, 'red', { tall: 0.75, angry: 0.4 });
  return {
    height: 1.35, radius: 0.34, tell: 'red',
    animate(p) {
      batAnimate(f, p, 0);
    },
  };
};

export const caveBat: MobBuilder = (k) => {
  const f = batFrame(k, { fur: 'clay', wing: 'walnut', arm: 'outline', eye: 'butter' });
  for (const s of [-1, 1]) {
    k.box(f.body, 0.21, 0.3, 0.07, 'clay', s * 0.18, 0.27, -0.01, { r: 0.09, rot: [0, 0, -s * 0.42], soft: true });
    k.box(f.body, 0.11, 0.19, 0.03, 'rose', s * 0.18, 0.27, 0.035, { r: 0.05, rot: [0, 0, -s * 0.42], outline: false });
  }
  k.box(f.body, 0.43, 0.11, 0.36, 'sand', 0, -0.13, 0, { r: 0.052 });
  k.box(f.body, 0.1, 0.075, 0.06, 'rose', 0, -0.015, 0.178, { r: 0.03, outline: false });
  const open = k.joint(f.body, 'open', 0, 0.065, 0.164);
  k.eyes(open, 0, 0, 0.095, 0.07, 'butter');
  const shut = k.joint(f.body, 'shut', 0, 0.06, 0.168);
  for (const s of [-1, 1]) k.box(shut, 0.085, 0.022, 0.02, 'outline', s * 0.095, 0, 0, { r: 0, outline: false });
  return {
    height: 1.35, radius: 0.34, tell: 'butter',
    animate(p) {
      open.visible = p.hidden < 0.5 && p.death < 0.2;
      shut.visible = !open.visible;
      batAnimate(f, p, p.hidden);
    },
  };
};
