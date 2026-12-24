// ASH BOWMAN (original; carved anew 24 Dec): a tall burnt cloak with nobody in it. A long drooping hood with two embers in the dark, a hem of
// charred rags, bone hands, a bow of two ram horns. Everything on him is ash grey; only the eyes and the arrow burn.
// Walk = it glides, the rags streaming behind. Wind-up = it turns side on, lifts the bow, takes the string and draws it to the hood; the tip
// catches fire. Blow = the string snaps on the rule's moment and the hand flies back. Death = the cloak drops empty, the hood settles on the ash.
import * as THREE from 'three';
import { anticipate, blow, ease, fling, HIT, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { across, grasp, limb } from './mobRig.ts';
import { BONE_DEEP, BONE_LIT, fist, HOLLOW, SHAFT, SHAFT_LIT } from './undead.ts';

const ASH: Tint = [['plum', 'dusk', 0.45], 'night', 0.25];
const ASH_LIT: Tint = [['plum', 'orchid', 0.3], 'steel', 0.25];
const CHAR: Tint = ['night', 'plum', 0.3];
const cloth = { to: ASH_LIT, outline: false } as const;
const DEATH = 0.9;
/** How far the string comes back, and half its length. */
const PULL = 0.36;
const STRING = 0.52;

export const ashBowman: MobBuilder = (k) => {
  k.grade = true;
  const cloak = k.joint(k.pose, 'cloak');
  const skirt = k.joint(cloak, 'skirt');
  k.loft(skirt, [[0.14, 0.7, 0.62], [0.36, 0.55, 0.48], [0.6, 0.42, 0.36], [0.68, 0.36, 0.3]], ASH, { ...cloth, outline: true });
  // The hem: five charred rags, each a cloth of its own.
  const rags = [0, 1.2, 2.45, 3.83, 5.08].map((a, i) => {
    const r = k.joint(skirt, `rag${i}`, Math.sin(a) * 0.33, 0.25, Math.cos(a) * 0.3);
    k.cloth(r, { w: 0.36, foot: 0.44, h: 0.12, rags: i % 2 ? [0.02, 0.11, 0.0] : [0.09, 0.01, 0.08], bow: -0.09, fold: 0.02 }, CHAR, 0, 0, 0, { to: ASH, rot: [0, a, 0] });
    return { r, a };
  });
  const chest = k.joint(cloak, 'chest', 0, 0.6, 0);
  const torso = k.joint(chest, 'torso');
  k.loft(torso, [[-0.02, 0.38, 0.32], [0.16, 0.5, 0.38], [0.34, 0.6, 0.4], [0.44, 0.38, 0.3]], ASH, { ...cloth, outline: true });
  // A shoulder cape, a strap and a plain iron clasp.
  k.loft(torso, [[0.2, 0.72, 0.52], [0.34, 0.66, 0.48], [0.47, 0.36, 0.3]], ['crimson', 'rust', 0.4], { to: ['rust', 'orange', 0.55] });
  k.box(torso, 0.12, 0.12, 0.05, 'steel', 0, 0.3, 0.26, { r: 0, rot: [-0.1, 0, 0.785], to: 'silver' });
  k.loft(chest, [[-0.26, 0.13, 0.13], [0.24, 0.18, 0.17]], SHAFT, { sides: 6, at: [0.02, 0.22, -0.27], rot: [0.05, 0, 0.42], to: SHAFT_LIT });
  for (const [x, y] of [[-0.12, 0.62], [-0.05, 0.66], [-0.17, 0.56]] as const) {
    k.tube(chest, [[-0.07, 0.4, -0.27], [x, y, -0.28]], [0.016, 0.016], 'tan', { sides: 4 });
    k.box(chest, 0.012, 0.13, 0.07, 'silver', x, y, -0.28, { r: 0, rot: [0, 0.4, 0.35] });
  }
  const head = k.joint(chest, 'head', 0, 0.42, 0.04);
  k.loft(head, [[-0.06, 0.4, 0.36, 0, 0.02], [0.12, 0.56, 0.48], [0.34, 0.5, 0.46, 0, -0.01], [0.48, 0.28, 0.3, 0, -0.07]], ASH, { ...cloth, outline: true });
  const tail = k.joint(head, 'tail', 0, 0.42, -0.14);
  k.loft(tail, [[-0.05, 0.27, 0.24], [0.18, 0.16, 0.15, 0, -0.05], [0.36, 0.07, 0.07, 0, -0.18], [0.44, 0.012, 0.012, 0, -0.27]], ASH, { ...cloth, rot: [-0.95, 0, 0] });
  k.loft(head, [[-0.03, 0.26, 0.1], [0.12, 0.37, 0.12], [0.3, 0.32, 0.1], [0.39, 0.16, 0.08]], HOLLOW, { at: [0, 0, 0.215] });
  // The rolled lip of the hood frames the dark.
  k.tube(head, [[-0.14, -0.05, 0.25], [-0.22, 0.13, 0.25], [-0.17, 0.32, 0.24], [0, 0.42, 0.25], [0.17, 0.32, 0.24], [0.22, 0.13, 0.25], [0.14, -0.05, 0.25]], [0.04, 0.05, 0.052, 0.06, 0.052, 0.05, 0.04], ['steel', 'slate', 0.3], { sides: 5, to: 'silver', flat: true });
  for (const s of [-1, 1]) k.box(head, 0.1, 0.06, 0.04, 'orange', s * 0.085, 0.17, 0.275, { layer: 'glow', r: 0, rot: [0, 0, s * 0.42], lid: 0.17, to: 'gold' });

  // ---- arms: wide sleeves, bone hands; they always reach for the bow and the string
  const arms = [-1, 1].map((s) => {
    const a = limb(k, chest, `arm${s}`, [s * 0.27, 0.32, 0.02], 0.23, 0.22, -1);
    k.loft(a.top, [[-0.25, 0.2, 0.2], [0.05, 0.22, 0.22]], ASH, { ...cloth, sides: 6 });
    k.loft(a.mid, [[-0.2, 0.27, 0.25], [-0.13, 0.24, 0.22], [0.05, 0.17, 0.17]], ASH, { ...cloth, sides: 6 });
    fist(k, a.end, 0.06);
    return a;
  });
  const bow = k.joint(k.pose, 'bow', -0.38, 0.62, 0.2);
  for (const s of [-1, 1]) k.tube(bow, [[0, s * 0.05, 0], [0, s * 0.2, 0.05], [0, s * 0.4, -0.02], [0, s * 0.53, -0.12], [0, s * 0.63, -0.1]], [0.045, 0.06, 0.048, 0.032, 0.008], BONE_DEEP, { sides: 5, to: BONE_LIT, flat: true, mat: 'wax' });
  k.loft(bow, [[-0.1, 0.09, 0.09], [0.1, 0.09, 0.09]], SHAFT, { sides: 6, to: SHAFT_LIT });
  const halves = [1, -1].map((s) => {
    const j = k.joint(bow, s > 0 ? 'stringTop' : 'stringLow', 0, s * STRING, -0.12);
    k.box(j, 0.018, STRING, 0.018, 'white', 0, (-s * STRING) / 2, 0, { r: 0 });
    return j;
  });
  const arrow = k.joint(bow, 'arrow', 0.03, 0, -0.12);
  k.tube(arrow, [[0, 0, 0], [0, 0, 0.62]], [0.022, 0.022], 'tan', { sides: 4 });
  const tip = k.joint(arrow, 'tip', 0, 0, 0.64);
  k.loft(tip, [[-0.08, 0.03, 0.03], [0, 0.15, 0.15], [0.2, 0.01, 0.01]], 'orange', { layer: 'glow', sides: 4, rot: [Math.PI / 2, 0, 0], to: 'gold' });
  k.gem(tip, 0.06, 'butter', 0, 0, 0.03, { layer: 'glow' });

  const v = new THREE.Vector3();
  const hand = (i: number, x: number, y: number, z: number): void => grasp(arms[i]!, across(v.set(x, y, z), k.pose, chest, k.pose), i ? [-0.4, 0.3, 0.6] : [0.9, 0.3, -0.2]);
  return {
    height: 1.62, radius: 0.36, tell: 'orange', nap: 0.5, deathS: DEATH, strikeS: 0.55, flinch: true,
    animate(p) {
      const { hit, jar } = blow(p);
      const loose = p.strike >= HIT && p.strike < 1;
      // He stands drawn until the very moment the arrow goes.
      const w = p.strike > 0 && p.strike < 1 ? (loose ? hit : 1) : anticipate(p.windup);
      const pull = loose ? 0 : span(p.windup, 0.15, 0.8) * PULL;
      const m = p.move * (1 - w);
      const sway = Math.sin(p.t * 4.2);
      cloak.position.y += 0.05 + Math.sin(p.t * 1.9) * 0.02 + Math.abs(sway) * 0.03 * m - 0.07 * w;
      cloak.position.z += -0.08 * jar;
      cloak.rotation.x = 0.17 * m - 0.12 * jar - 0.2 * p.hurt;
      cloak.rotation.z = sway * 0.06 * m + Math.sin(p.hurt * 12) * 0.16 * p.hurt;
      chest.rotation.y = 0.95 * w + sway * 0.08 * m;
      chest.rotation.x = 0.05 - 0.08 * w;
      rags.forEach(({ r, a }, i) => {
        // Away from the body at the back when it goes, a slow stir when it stands.
        const lift = 0.1 + 0.05 * Math.sin(p.t * 2.1 + i * 1.9) + m * (0.35 - 0.45 * Math.cos(a) + 0.16 * Math.sin(p.t * 8 + i * 2)) + 0.3 * jar;
        r.rotation.set(-Math.cos(a) * lift, 0, Math.sin(a) * lift);
      });
      head.rotation.y = -0.92 * w + Math.sin(p.t * 0.8) * 0.32 * (1 - w) * (1 - m);
      head.rotation.z = Math.sin(p.t * 1.1) * 0.06 - 0.1 * w;
      head.rotation.x = 0.08 + 0.1 * m + 0.05 * w - 0.45 * p.hurt;
      tail.rotation.x = -0.1 * Math.sin(p.t * 1.9) - 0.5 * m + 0.4 * jar;
      tail.rotation.z = Math.sin(p.t * 2.4) * 0.1 + sway * 0.12 * m;

      // ---- the bow goes from his side to in front of the eyes; both hands follow it
      const shake = tremble(p.windup, p.t, 0.012);
      const lift = cloak.position.y;
      bow.position.set(lerp(-0.4, -0.08, w) + shake, lerp(0.6 + sway * 0.02 * m, 0.93, w) + lift, lerp(0.16 + Math.sin(p.t * 1.9) * 0.01, 0.54, w) - 0.05 * jar);
      bow.rotation.set(lerp(0.35, 0, w) - 0.3 * jar, 0, lerp(-0.25, -0.12, w));
      hand(0, bow.position.x, bow.position.y, bow.position.z);
      const long = Math.hypot(pull, STRING) / STRING;
      halves.forEach((j, i) => {
        const hum = loose ? Math.sin(p.t * 90) * 0.05 * hit : 0;
        j.rotation.x = (i ? -1 : 1) * (Math.atan2(pull, STRING) + hum);
        j.scale.y = long;
        j.visible = p.death < 0.15;
      });
      arrow.position.z -= pull;
      arrow.visible = w > 0.2 && !loose && p.death === 0;
      tip.scale.setScalar(0.4 + p.windup * 0.75 + Math.sin(p.t * 30) * 0.1);
      const take = span(w, 0.1, 0.45);
      const [nx, ny, nz] = [bow.position.x + 0.03, bow.position.y, bow.position.z - 0.12 - pull];
      if (loose) {
        // The hand flies back from where it held the string (0.05 s), then sinks to his side.
        const go = ease((p.strike - HIT) / 0.08);
        hand(1, lerp(nx, lerp(0.36, 0.42, hit), go), lerp(ny, lerp(0.55, 0.98, hit) + lift, go), lerp(nz - PULL, lerp(0.06, -0.3, hit), go));
      }
      else hand(1, lerp(0.36, nx, take), lerp(0.55 + sway * 0.03 * m, ny, take) + lift * (1 - take), lerp(0.06 - sway * 0.05 * m, nz, take));

      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        // The cloth sinks into a heap; the hood stays whole and settles on top, askew; the bow falls beside it.
        cloak.position.y *= 1 - d;
        skirt.scale.set(1 + d * 0.3, lerp(1, 0.26, d), 1 + d * 0.3);
        torso.scale.set(1 + d * 0.2, lerp(1, 0.4, d), 1 + d * 0.2);
        chest.position.y -= 0.46 * d;
        head.position.y -= 0.24 * d;
        head.rotation.x += 0.3 * d;
        head.rotation.z += 0.42 * d;
        for (const [i, a] of arms.entries()) a.top.scale.setScalar(Math.max(0.001, 1 - d * (i ? 0.45 : 0.6)));
        fling(bow, p.death, DEATH, { x: -0.5, y: 1.2 }, 0.06, {});
        bow.rotation.x = lerp(bow.rotation.x, 1.5, d);
        bow.rotation.z = lerp(bow.rotation.z, -1.1, d);
      }
    },
  };
};
