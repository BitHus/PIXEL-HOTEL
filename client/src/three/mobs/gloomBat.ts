// MOBS 22 DEC, GLOOM BAT (original): a round violet furball that is mostly ears, with one long pair of ragged wings on finger bones, amber
// eyes and two fangs too big for its mouth. Flight = deep slow beats with the body swinging under them; asleep = it hangs wrapped in its
// wings; wind-up = it climbs, wings flung open, mouth wide; blow = the dive with the wings folded back; death = it spins down.
import type * as THREE from 'three';
import { HANG_Y } from './bats.ts';
import { anticipate, ease, lash, lerp, tremble, type MobBuilder } from './mobKit.ts';

const FLY_Y = 0.92;

export const gloomBat: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'body', 0, FLY_Y, 0);
  k.lump(body, 0.46, 0.44, 0.42, 'plum', 0, 0, 0, { n: 2.3, seg: [12, 8], to: 'orchid' });
  k.lump(body, 0.3, 0.27, 0.12, 'orchid', 0, -0.09, 0.16, { seg: [8, 5], to: 'rose', outline: false });
  // A ragged tuft of fur on the brow.
  for (const [x, r] of [[-0.09, 0.4], [0, 0], [0.09, -0.4]] as const) k.spike(body, 0.055, 0.15, 'plum', x, 0.18, 0.03, { rot: [0.2, 0, r], sides: 4, outline: false });
  const ears = [-1, 1].map((s) => {
    const e = k.joint(body, `ear${s}`, s * 0.13, 0.15, 0);
    k.tube(e, [[0, -0.02, 0], [s * 0.09, 0.15, 0], [s * 0.13, 0.36, -0.02]], [0.095, 0.105, 0.01], 'plum', { sides: 7, to: 'orchid' });
    k.tube(e, [[s * 0.01, 0.03, 0.055], [s * 0.09, 0.15, 0.06], [s * 0.12, 0.27, 0.03]], [0.045, 0.055, 0.008], 'rose', { sides: 5, outline: false });
    return e;
  });
  for (const s of [-1, 1]) {
    k.lump(body, 0.15, 0.13, 0.07, 'gold', s * 0.1, 0.045, 0.185, { layer: 'glow', seg: [8, 5], rot: [0, 0, s * 0.35], to: 'butter', lid: 0.045 });
    k.lump(body, 0.04, 0.09, 0.03, 'ink', s * 0.09, 0.04, 0.222, { layer: 'glow', seg: [5, 4], lid: 0.045 });
  }
  k.lump(body, 0.08, 0.055, 0.05, 'outline', 0, -0.025, 0.21, { seg: [6, 4], outline: false });
  const mouth = k.joint(body, 'mouth', 0, -0.075, 0.2);
  k.lump(mouth, 0.19, 0.06, 0.05, 'ink', 0, 0, 0, { seg: [8, 4], outline: false });
  for (const s of [-1, 1]) k.spike(mouth, 0.03, 0.11, 'white', s * 0.055, 0.015, 0.02, { rot: [Math.PI, 0, 0], sides: 4, outline: false });
  for (const s of [-1, 1]) k.tube(body, [[s * 0.08, -0.18, 0], [s * 0.09, -0.27, 0.02], [s * 0.08, -0.29, 0.07]], [0.03, 0.028, 0.01], 'outline', { sides: 4 });
  // The wings: an arm and a hand, each with its scalloped skin.
  const wings: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = k.joint(body, `wing${s}`, s * 0.17, 0.06, -0.03);
    const m = (o: [number, number][]): [number, number][] => o.map(([x, y]) => [x * s, y]);
    k.sheet(w, m([[0, 0.05], [0.36, 0.17], [0.37, -0.2], [0.25, -0.1], [0.17, -0.27], [0.09, -0.13], [0, -0.17]]), 'plum', 0, 0, 0, { to: 'orchid' });
    k.tube(w, [[0, 0.04, 0], [s * 0.18, 0.13, 0.01], [s * 0.37, 0.18, 0]], [0.04, 0.032, 0.035], 'night', { sides: 5 });
    k.tube(w, [[s * 0.36, 0.17, 0], [s * 0.37, -0.2, 0]], [0.02, 0.01], 'night', { sides: 4, outline: false });
    const h = k.joint(w, `tip${s}`, s * 0.37, 0.17, 0);
    k.sheet(h, m([[0, 0], [0.3, 0.05], [0.47, -0.13], [0.33, -0.12], [0.27, -0.33], [0.16, -0.18], [0.05, -0.38], [0, -0.36]]), 'plum', 0, 0, -0.008, { to: 'rose' });
    k.tube(h, [[0, 0, 0], [s * 0.3, 0.05, 0], [s * 0.47, -0.13, 0]], [0.034, 0.024, 0.006], 'night', { sides: 5 });
    k.tube(h, [[0, 0, 0], [s * 0.16, -0.12, 0], [s * 0.27, -0.33, 0]], [0.02, 0.015, 0.006], 'night', { sides: 4, outline: false });
    k.spike(h, 0.03, 0.11, 'cream', 0, 0.02, 0, { rot: [0, 0, s * 0.2], sides: 4, outline: false });
    wings.push(w);
    hands.push(h);
  }
  const shadow = k.shade(0.26);
  return {
    height: 1.45, radius: 0.38, tell: 'red', deathS: 0.8, flinch: true,
    animate(p) {
      const dive = lash(p.strike);
      const w = anticipate(p.windup) * (1 - dive);
      const beat = p.t * lerp(7.5, 12, p.move);
      const flap = Math.sin(beat);
      const h = ease(p.hidden);
      body.position.y += -flap * 0.07 + Math.sin(p.t * 1.9) * 0.05 + 0.24 * w - 0.38 * dive;
      body.position.x += Math.sin(p.t * 2.9) * 0.06 * p.move + tremble(p.windup, p.t, 0.035);
      body.position.z += -0.2 * w + 0.42 * dive;
      body.rotation.set(0.25 * p.move - 0.45 * w + 0.95 * dive, 0, Math.sin(p.t * 2.9 + 1) * 0.14 * p.move + Math.sin(p.hurt * 12) * 0.5 * p.hurt);
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1;
        wing.rotation.z = s * lerp(lerp(flap * 0.62 + 0.06, 0.78 + Math.sin(p.t * 40) * 0.07, w), 0.35, dive);
        wing.rotation.y = s * lerp(0.16 - Math.cos(beat) * 0.12, 0.95, dive);
        hands[i]!.rotation.z = s * lerp(lerp(Math.sin(beat - 1.0) * 0.62 - 0.08, 0.28, w), -0.5, dive);
        wing.scale.setScalar(1 + 0.14 * w);
      });
      ears.forEach((e, i) => {
        const s = i ? 1 : -1;
        e.rotation.z = s * (0.1 * Math.sin(p.t * 5 + i) * (Math.sin(p.t * 0.9 + i * 2) > 0.6 ? 1 : 0) - 0.16 * w + 0.25 * p.hurt);
        e.rotation.x = -0.35 * p.move - 0.7 * dive + 0.25 * w;
      });
      mouth.scale.set(1 + 0.15 * w, 1 + 1.9 * Math.max(w, dive * 0.8) + p.hurt, 1);
      mouth.position.y -= 0.035 * w;
      shadow.scale.setScalar(1 - 0.25 * w);
      if (h > 0) {
        // Asleep: head down, both wings folded round the front like a cloak.
        body.position.set(body.position.x * (1 - h), lerp(body.position.y, HANG_Y + Math.sin(p.t * 1.7) * 0.015, h), body.position.z * (1 - h));
        body.rotation.set(lerp(body.rotation.x, 0, h), 0, h * (Math.PI + Math.sin(p.t * 1.2) * 0.05));
        wings.forEach((wing, i) => {
          const s = i ? 1 : -1;
          wing.rotation.set(0, lerp(wing.rotation.y, -s * 1.15, h), lerp(wing.rotation.z, -s * 0.12, h));
          wing.position.x += s * 0.05 * h;
          hands[i]!.rotation.set(0, -s * 1.5 * h, lerp(hands[i]!.rotation.z, -s * 0.25, h));
          wing.scale.setScalar(lerp(wing.scale.x, 0.95, h));
        });
        shadow.scale.setScalar(1 - 0.35 * h);
      }
      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        const down = Math.min(1, p.death / 0.55) ** 2;
        body.position.y = lerp(body.position.y, 0.16, down);
        body.rotation.y += (1 - (1 - Math.min(1, p.death / 0.55)) ** 2) * Math.PI * 3;
        body.rotation.x = lerp(body.rotation.x, -1.25, d);
        body.rotation.z = 0;
        wings.forEach((wing, i) => {
          const s = i ? 1 : -1;
          wing.rotation.z = lerp(wing.rotation.z, s * lerp(0.95, -0.05, Math.max(0, d * 2 - 1)), d);
          hands[i]!.rotation.z = lerp(hands[i]!.rotation.z, s * -0.1, d);
        });
        shadow.scale.setScalar(1 + 0.4 * d);
      }
    },
  };
};
