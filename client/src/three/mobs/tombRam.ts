// TOMB RAM (original; carved anew 24 Dec): a barrow beast that is all shoulder. A wedge of a body, high in front and low behind, under a shaggy
// slate-grey fleece; a bare bone mask; two horns like curled doorposts, as wide as he is long; an old grave slab chained over his back.
// Walk = a heavy trot with the head nodding against the step. Wind-up = the head goes down until the horns point at you, he digs one hoof,
// the hind quarters come up. Blow = he is off (the rule's charge: a gallop with the head low), and the butt throws the horns up. Dazed = he sits
// down on his tail. Death = the front knees give way, then he rolls onto his side.
import { blow, clamp01, ease, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, limb, paceOf, reach, stepAt, turnTo, type Gait } from './mobRig.ts';
import { BONE, BONE_DEEP, BONE_LIT, bone, HOLLOW, iron, IRON } from './undead.ts';

const FLEECE: Tint = ['dusk', 'slate', 0.35];
const FLEECE_LIT: Tint = ['steel', 'silver', 0.15];
const HIDE: Tint = [['outline', 'dusk', 0.5], 'slate', 0.15];
const HIDE_LIT: Tint = [HIDE, 'steel', 0.4];
const HORN: Tint = [['dusk', 'walnut', 0.4], 'steel', 0.3];
const HORN_LIT: Tint = [['steel', 'cream', 0.4], 'silver', 0.3];
const MOSS: Tint = [['pine', 'forest', 0.5], 'slate', 0.3];
const HIP = 0.44;
const DEATH = 1.05;
const hide = { to: HIDE_LIT, outline: false } as const;

export const tombRam: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'body', 0, 0.62, 0);
  // ---- the trunk lies along z: rump, belly, the great hump of the shoulders
  const along = [Math.PI / 2, 0, 0] as const; // storeys run from back to front; what was depth now looks down
  k.loft(body, [[-0.5, 0.28, 0.24, 0, 0.02], [-0.4, 0.44, 0.42, 0, 0.03], [-0.12, 0.5, 0.46, 0, 0.0], [0.1, 0.5, 0.5, 0, -0.02]], HIDE, { ...hide, rot: along, outline: true });
  // The fleece: three shaggy storeys, every one overhanging the last.
  k.loft(body, [[-0.2, 0.5, 0.42, 0, -0.03], [-0.05, 0.74, 0.62, 0, -0.06], [0.14, 0.86, 0.74, 0, -0.07], [0.3, 0.74, 0.66, 0, -0.03], [0.38, 0.46, 0.44, 0, 0.0]], FLEECE, { to: FLEECE_LIT, rot: along, cut: 0.3, outline: true });
  for (const [a, z, l] of [[-2.3, 0.27, 0.26], [-1.5, 0.29, 0.28], [-0.75, 0.29, 0.24], [0, 0.29, 0.22], [0.75, 0.29, 0.24], [1.5, 0.29, 0.28], [2.3, 0.27, 0.26]] as const) {
    // Locks of the mane hang out and back from the neck.
    const [x, y] = [Math.sin(a) * 0.36, 0.05 + Math.cos(a) * 0.3];
    k.loft(body, [[0, 0.24, 0.13], [l * 0.5, 0.2, 0.11, 0, -0.03], [l, 0.03, 0.03, 0, -0.11]], FLEECE, { sides: 4, at: [x * 0.72, y * 0.8, z], rot: [-0.35, 0, -a], to: FLEECE_LIT });
  }
  // ---- the slab, its cross, its moss, the chain round the belly
  const slab = k.joint(body, 'slab', 0, 0.36, -0.12);
  k.loft(slab, [[-0.05, 0.5, 0.56], [0.05, 0.47, 0.53]], ['steel', 'slate', 0.45], { mat: 'stone', to: ['silver', 'steel', 0.3], sides: 8, cut: 0.12, outline: true });
  k.box(slab, 0.07, 0.02, 0.38, 'night', 0, 0.052, 0, { r: 0 });
  k.box(slab, 0.25, 0.02, 0.07, 'night', 0, 0.052, 0.07, { r: 0 });
  k.loft(slab, [[-0.07, 0.2, 0.2], [0.03, 0.22, 0.2], [0.07, 0.12, 0.12]], MOSS, { sides: 6, at: [0.17, 0, -0.21], to: [['forest', 'green', 0.4], 'steel', 0.3] });
  for (const s of [-1, 1]) k.tube(body, [[s * 0.2, 0.4, -0.2], [s * 0.3, 0.2, -0.21], [s * 0.27, -0.12, -0.2]], [0.035, 0.035, 0.035], IRON, { ...iron, sides: 4 });
  const tail = k.joint(body, 'tail', 0, 0.06, -0.48);
  k.loft(tail, [[-0.26, 0.03, 0.03, 0, -0.02], [-0.14, 0.15, 0.13, 0, -0.03], [0.03, 0.09, 0.09]], FLEECE, { sides: 6, to: FLEECE_LIT });

  // ---- the head: a bone mask, wide at the brow, narrow at the nose
  const neck = k.joint(body, 'neck', 0, 0.02, 0.3);
  k.loft(neck, [[-0.05, 0.38, 0.4], [0.14, 0.3, 0.32]], HIDE, { ...hide, rot: along });
  const head = k.joint(neck, 'head', 0, 0.02, 0.16);
  k.loft(head, [[-0.1, 0.36, 0.34, 0, 0.0], [0.06, 0.42, 0.38, 0, -0.01], [0.2, 0.32, 0.27, 0, 0.05], [0.36, 0.23, 0.18, 0, 0.09], [0.41, 0.16, 0.12, 0, 0.09]], BONE, { ...bone, to: BONE_LIT, rot: along, cut: 0.26, outline: true });
  for (const s of [-1, 1]) {
    k.loft(head, [[-0.05, 0.14, 0.1], [0.06, 0.11, 0.1]], HOLLOW, { sides: 4, at: [s * 0.145, 0.045, 0.15], rot: [0, s * 0.75, s * 0.3] });
    k.box(head, 0.075, 0.06, 0.04, 'red', s * 0.165, 0.045, 0.205, { layer: 'glow', r: 0, rot: [0, s * 0.75, s * 0.4], lid: 0.045 });
    k.loft(head, [[0, 0.2, 0.12], [0.06, 0.17, 0.15]], BONE_LIT, { ...bone, sides: 4, at: [s * 0.135, 0.1, 0.13], rot: [0.1, s * 0.6, s * 0.36] });
    k.box(head, 0.05, 0.05, 0.03, HOLLOW, s * 0.05, -0.08, 0.405, { r: 0 });
  }
  const jaw = k.joint(head, 'jaw', 0, -0.14, 0.08);
  k.loft(jaw, [[-0.02, 0.24, 0.09], [0.26, 0.15, 0.06, 0, -0.01]], BONE_DEEP, { ...bone, to: BONE, rot: along });
  // ---- the horns: up and out of the brow, back, down and forward again, ridged by their own storeys
  const tips = k.joint(head, 'tips');
  for (const s of [-1, 1]) {
    const at = (a: number): [number, number, number] => [s * (0.24 + a * 0.052), 0.05 + Math.sin(a + 0.95) * (0.29 - a * 0.022), Math.cos(a + 0.95) * (0.27 - a * 0.018) - 0.08];
    const pts = [0.1, 0.6, 0.75, 1.35, 1.5, 2.1, 2.25, 2.9, 3.05, 3.8, 4.5, 5.2].map(at);
    k.tube(head, [[s * 0.1, 0.13, 0.03], ...pts], [0.1, 0.115, 0.135, 0.11, 0.13, 0.105, 0.12, 0.095, 0.108, 0.082, 0.07, 0.048, 0.01], HORN, { sides: 6, to: HORN_LIT, mat: 'wax', flat: true });
    k.gem(tips, 0.055, 'white', ...pts[11]!, { layer: 'glow' });
  }

  // ---- legs: short in front under the hump, strong hocks behind
  const legs = ([[-0.25, 0.2], [0.25, 0.2], [-0.19, -0.36], [0.19, -0.36]] as const).map(([x, z], i) => {
    const front = i < 2;
    const l = limb(k, k.pose, `leg${i}`, [x, HIP, z], 0.19, 0.18, front ? 1 : -1);
    k.loft(l.top, [[-0.2, 0.14, 0.15], [0.0, front ? 0.24 : 0.22, front ? 0.28 : 0.32], [0.1, 0.18, 0.22]], front ? FLEECE : HIDE, { sides: 6, to: front ? FLEECE_LIT : HIDE_LIT });
    k.loft(l.mid, [[-0.18, 0.11, 0.11], [0.02, 0.14, 0.15]], HIDE, { ...hide, sides: 6 });
    k.loft(l.end, [[-0.1, 0.2, 0.24, 0, 0.03], [0.02, 0.15, 0.16, 0, 0.0]], ['ink', 'dusk', 0.5], { sides: 6, mat: 'wax', to: ['slate', 'steel', 0.3] });
    return l;
  });
  const feet = legs.map((l) => [l.top.position.x, 0.1, l.top.position.z] as const);

  const trot: Gait = { speed: paceOf('tomb_ram'), stride: 0.4, duty: 0.56, lift: 0.11 };
  return {
    height: 1.15, radius: 0.56, tell: 'red', deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const rush = p.rush;
      const calm = (1 - w) * (1 - hit) * (1 - rush);
      const daze = p.dazed * calm;
      const m = p.move * calm * (1 - daze);
      const u = beat(trot, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 1.9);
      // The gallop: both front legs, then both hind legs; the back rocks like a boat.
      const g = p.t * 17;

      body.position.y += breath * 0.008 + Math.abs(Math.sin(a + 0.4)) * 0.035 * m - 0.07 * w - 0.05 * hit + (0.05 + 0.07 * Math.sin(g)) * rush - 0.12 * daze - 0.03 * jar - 0.03 * p.hurt;
      body.position.z += -0.16 * w + 0.16 * hit + 0.05 * rush - 0.05 * p.hurt;
      body.position.x += tremble(p.windup, p.t, 0.016);
      body.rotation.x = 0.03 + Math.sin(a * 2) * 0.03 * m + 0.2 * w - 0.12 * hit + (0.08 + 0.13 * Math.cos(g)) * rush - 0.4 * daze - 0.08 * p.hurt;
      body.rotation.z = Math.sin(a) * 0.06 * m + Math.sin(p.t * 3) * 0.05 * daze;
      body.rotation.y = Math.sin(p.hurt * 8) * 0.12 * p.hurt;
      slab.rotation.z = Math.sin(a - 0.6) * 0.05 * m + Math.sin(g - 1) * 0.06 * rush;
      slab.position.y += Math.max(0, Math.sin(g - 0.8)) * 0.05 * rush + 0.06 * jar;

      // The head: nods against the step; down until the horns point at you; the butt throws it up.
      neck.rotation.x = 0.1 + Math.sin(p.t * 1.4) * 0.05 * calm + Math.sin(a * 2 + 1.2) * 0.07 * m + 0.42 * w + 0.4 * rush - 0.5 * hit + 0.3 * daze - 0.35 * p.hurt;
      head.rotation.x = 0.12 + 0.5 * w + 0.42 * rush - 0.35 * hit + 0.25 * daze - 0.2 * p.hurt;
      head.rotation.y = Math.sin(p.t * 0.7) * 0.22 * calm * (1 - m) + Math.sin(p.t * 5) * 0.2 * daze;
      head.rotation.z = Math.sin(p.t * 0.9) * 0.05 * calm + Math.sin(p.t * 5 + 1.5) * 0.25 * daze + Math.sin(p.hurt * 10) * 0.2 * p.hurt;
      jaw.rotation.x = 0.05 + 0.04 * breath + 0.3 * hit + 0.35 * daze + 0.4 * p.hurt + Math.max(0, Math.sin(p.t * 9)) * 0.1 * w;
      tail.rotation.x = 0.25 + Math.sin(p.t * 2.7) * 0.08 - 0.7 * w - 0.8 * rush;
      tail.rotation.z = Math.sin(p.t * 7) * 0.25 * (0.3 + m) * calm;
      tips.visible = p.death === 0 && (p.windup > 0.35 || rush > 0);
      tips.scale.setScalar(1);

      // Digging: one front hoof up, forward, and back through the floor's dust, about three times a second.
      const dig = (((p.t * 2.9) % 1) + 1) % 1;
      const digs = span(p.windup, 0.08, 0.25) * w;
      const k1 = Math.sin(body.rotation.x);
      legs.forEach((l, i) => {
        const front = i < 2;
        const [x, y, z] = feet[i]!;
        const s = stepAt(trot, u + (i === 0 || i === 3 ? 0 : 0.5), m);
        const leap = g + (front ? 0.9 : -1.4) + (i % 2 ? 0.35 : 0);
        // The hips ride on the body.
        l.top.position.y += body.position.y - 0.62 - k1 * z;
        l.top.position.z += body.position.z;
        let [fy, fz, pitch] = [y + s.y, z + s.z, s.pitch];
        fz += (front ? 0.05 : -0.1) * w + (front ? 0.14 : -0.1) * hit;
        if (i === 1) {
          fy += digs * (dig < 0.45 ? Math.sin((dig / 0.45) * Math.PI) * 0.15 : 0);
          fz += digs * (dig < 0.45 ? lerp(-0.1, 0.17, ease(dig / 0.45)) : lerp(0.17, -0.1, (dig - 0.45) / 0.55));
        }
        fy = lerp(fy, y + Math.max(0, Math.cos(leap)) * 0.13, rush);
        fz = lerp(fz, z + Math.sin(leap) * 0.24, rush);
        pitch = lerp(pitch, Math.cos(leap) * 0.5, rush);
        // Dazed he sits: the hind feet slide out in front of him.
        if (!front) fz += 0.22 * daze;
        reach(l, fy, fz, pitch);
        l.top.rotation.z = Math.atan2(x + (i % 2 ? 1 : -1) * (0.03 * w + (front ? 0.04 : 0.13) * daze) - l.top.position.x, 0.35);
      });

      if (p.death > 0) {
        // The front knees go first, the horns hit the floor, then the weight rolls him over; one hind leg still kicks.
        const knees = ease(p.death / 0.26);
        const roll = ease((p.death - 0.24) / 0.34);
        const land = clamp01((p.death - 0.58) / 0.16);
        body.rotation.x += 0.34 * knees * (1 - roll);
        body.position.y -= 0.17 * knees * (1 - roll);
        turnTo(neck, roll, 0.15);
        turnTo(head, roll, 0.1, 0, 0.12);
        k.pose.rotation.z = roll * 1.42 + Math.sin(land * Math.PI) * -0.06;
        k.pose.position.y += roll * 0.41 + Math.sin(land * Math.PI) * 0.03;
        k.pose.position.x += roll * 0.42;
        jaw.rotation.x = lerp(jaw.rotation.x, 0.4, roll);
        legs.forEach((l, i) => {
          const front = i < 2;
          reach(l, lerp(0.1, front ? 0.2 : 0.12, knees), feet[i]![2] + (front ? -0.24 * knees * (1 - roll) + 0.12 * roll : -0.12 * roll), 0.8 * knees * (front ? 1 : 0));
          if (i === 3) l.top.rotation.x += Math.sin(p.death * 34) * 0.22 * roll * (1 - land);
        });
      }
    },
  };
};
