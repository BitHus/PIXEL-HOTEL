// THE BATS (original; carved anew 24 Dec, ideas from the sheet mobs-mine). GLOOM BAT = the crypt's: an owl-round ball of night-plum fur with notched
// ears as tall as itself, one snaggle fang too many and wide torn wings on finger bones. CAVE BAT = the mine's: small, dust grey, a pale ruff, a
// leaf nose and ears like shells; it sleeps hanging, wrapped in its wings, and only hops awake when you come near.
// Flight = the arm beats first, the hand follows late, the body hangs under it and drops between beats. Wind-up = it climbs, wings thrown open,
// mouth wide. Dive (rush) = wings folded, ears flat, straight as a dart. Blow = the bite. Death = it spins down and lands on its back.
import type * as THREE from 'three';
import { blow, clamp01, ease, lerp, tremble, type MobBuilder, type MobKit, type Tint } from './mobKit.ts';
import { HOLLOW } from './undead.ts';

/** Where a sleeping bat hangs (its body centre). */
export const HANG_Y = 1.75;

interface BatLook {
  fur: Tint;
  furLit: Tint;
  belly: Tint;
  skin: Tint;
  skinLit: Tint;
  inner: Tint;
  finger: Tint;
  eye: Tint;
  /** Size of the body, ears and wings; how high it flies. */
  s: number;
  ear: number;
  wing: number;
  fly: number;
  cave: boolean;
}
const GLOOM: BatLook = {
  fur: [['plum', 'night', 0.5], 'slate', 0.2], furLit: [['plum', 'slate', 0.5], 'orchid', 0.35], belly: [['orchid', 'steel', 0.5], 'silver', 0.2],
  skin: [['plum', 'night', 0.4], 'dusk', 0.2], skinLit: [['orchid', 'slate', 0.45], 'rose', 0.2], inner: [['rose', 'plum', 0.4], 'steel', 0.25], finger: ['ink', 'night', 0.6], eye: 'gold',
  s: 1, ear: 1, wing: 1, fly: 0.92, cave: false,
};
const CAVE: BatLook = {
  fur: [['clay', 'slate', 0.55], 'dusk', 0.3], furLit: [['steel', 'tan', 0.25], 'silver', 0.15], belly: [['cream', 'silver', 0.5], 'steel', 0.15],
  skin: [['walnut', 'dusk', 0.5], 'slate', 0.2], skinLit: [['steel', 'clay', 0.35], 'slate', 0.2], inner: [['rose', 'tan', 0.4], 'steel', 0.3], finger: ['outline', 'dusk', 0.35], eye: 'butter',
  s: 0.86, ear: 0.84, wing: 0.88, fly: 0.86, cave: true,
};

function bat(k: MobKit, look: BatLook): (p: Parameters<ReturnType<MobBuilder>['animate']>[0]) => void {
  const { s, cave } = look;
  const fur = { to: look.furLit, outline: false } as const;
  const body = k.joint(k.pose, 'body', 0, look.fly, 0);
  k.loft(body, [[-0.25 * s, 0.2 * s, 0.2 * s], [-0.15 * s, 0.38 * s, 0.35 * s], [0.03 * s, 0.48 * s, 0.42 * s], [0.17 * s, 0.4 * s, 0.35 * s], [0.24 * s, 0.22 * s, 0.2 * s]], look.fur, { ...fur, cut: 0.32, outline: true });
  // The breast: a pale bib of three locks; the cave bat wears a whole ruff.
  if (cave) k.loft(body, [[-0.17 * s, 0.4 * s, 0.38 * s], [-0.09 * s, 0.54 * s, 0.5 * s], [-0.01 * s, 0.44 * s, 0.42 * s]], look.belly, { to: 'white', cut: 0.32 });
  else for (const [x, y, r] of [[-0.09, -0.06, -0.25], [0.09, -0.06, 0.25], [0, -0.12, 0]] as const) k.loft(body, [[-0.13, 0.02, 0.02, 0, -0.02], [0, 0.16, 0.08], [0.07, 0.1, 0.05]], look.belly, { sides: 4, at: [x, y, 0.185], rot: [0.12, 0, r], to: 'silver' });
  for (const [x, r] of [[-0.08, 0.45], [0, 0.05], [0.08, -0.4]] as const) k.spike(body, 0.06 * s, 0.15 * s, look.fur, x * s, 0.2 * s, 0.05, { rot: [0.35, 0, r], sides: 4, to: look.furLit, outline: false });

  const ears = [-1, 1].map((t) => {
    const e = k.joint(body, `ear${t}`, t * 0.13 * s, 0.15 * s, 0);
    const z = look.ear;
    if (cave) {
      k.loft(e, [[-0.04, 0.12, 0.08], [0.14 * z, 0.32 * z, 0.09, t * 0.08], [0.32 * z, 0.3 * z, 0.07, t * 0.15], [0.46 * z, 0.1 * z, 0.03, t * 0.18]], look.fur, { ...fur, cut: 0.35 });
      k.loft(e, [[0.02, 0.08, 0.04, t * 0.02], [0.15 * z, 0.2 * z, 0.05, t * 0.08], [0.31 * z, 0.18 * z, 0.04, t * 0.145], [0.4 * z, 0.05 * z, 0.02, t * 0.165]], look.inner, { at: [0, 0, 0.045], cut: 0.35, to: 'silver' });
    } else {
      // A notch bitten out of the outer edge.
      k.loft(e, [[-0.04, 0.17, 0.13], [0.12, 0.22, 0.1, t * 0.05], [0.24, 0.17, 0.08, t * 0.07], [0.25, 0.11, 0.07, t * 0.05], [0.46, 0.012, 0.012, t * 0.16]], look.fur, { ...fur, sides: 6 });
      k.loft(e, [[0.0, 0.09, 0.04, t * 0.01], [0.12, 0.13, 0.05, t * 0.045], [0.34, 0.01, 0.01, t * 0.1]], look.inner, { at: [0, 0, 0.05], sides: 4, to: 'silver' });
    }
    return e;
  });

  // ---- the face
  const open = k.joint(body, 'open', 0, 0.05 * s, 0.2 * s);
  for (const t of [-1, 1]) {
    k.box(open, 0.15 * s, 0.13 * s, 0.05, look.eye, t * 0.105 * s, 0, 0, { layer: 'glow', r: 0, rot: [0, t * 0.25, t * 0.28], to: 'butter', lid: 0 });
    k.box(open, 0.05 * s, 0.1 * s, 0.03, 'ink', t * 0.09 * s, -0.005, 0.03, { layer: 'glow', r: 0, lid: 0 });
    k.loft(open, [[0, 0.19 * s, 0.09], [0.06 * s, 0.17 * s, 0.1, 0, -0.03]], look.fur, { ...fur, sides: 4, at: [t * 0.105 * s, 0.05 * s, 0], rot: [0, 0, t * 0.36] });
  }
  k.loft(body, cave ? [[-0.05, 0.12, 0.07], [0.0, 0.14, 0.09], [0.1, 0.02, 0.03]] : [[-0.03, 0.09, 0.06], [0.03, 0.06, 0.05]], look.inner, { sides: 4, at: [0, -0.02 * s, 0.215 * s], to: 'silver' });
  const mouth = k.joint(body, 'mouth', 0, -0.075 * s, 0.205 * s);
  k.box(mouth, 0.2 * s, 0.055, 0.04, HOLLOW, 0, 0, 0, { r: 0 });
  for (const [x, h] of [[-0.065, 0.12], [0.065, 0.09], [0.02, 0.05]] as const) k.spike(mouth, 0.028, h * s, 'white', x * s, 0.02, 0.02, { rot: [Math.PI, 0, 0], sides: 4, outline: false });
  const claws = [-1, 1].map((t) => {
    const c = k.joint(body, `claw${t}`, t * 0.08 * s, -0.2 * s, 0);
    k.loft(c, [[-0.1, 0.05, 0.13, 0, 0.03], [-0.06, 0.07, 0.09, 0, 0.01], [0.03, 0.06, 0.06]], look.finger, { sides: 4 });
    return c;
  });

  // ---- the wings: an arm and a hand, each with its own torn skin
  const wings: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  const q = look.wing;
  for (const t of [-1, 1]) {
    const w = k.joint(body, `wing${t}`, t * 0.17 * s, 0.06 * s, -0.03);
    const m = (o: [number, number][]): [number, number][] => o.map(([x, y]) => [x * t * q, y * q]);
    k.sheet(w, m([[0, 0.06], [0.2, 0.15], [0.38, 0.19], [0.38, -0.22], [0.27, -0.1], [0.17, -0.3], [0.09, -0.13], [0, -0.18]]), look.skin, 0, 0, 0, { to: look.skinLit });
    k.tube(w, [[0, 0.04 * q, 0], [t * 0.18 * q, 0.14 * q, 0.01], [t * 0.38 * q, 0.2 * q, 0]], [0.045, 0.034, 0.038], look.finger, { sides: 5 });
    k.tube(w, [[t * 0.37 * q, 0.18 * q, 0], [t * 0.27 * q, -0.1 * q, 0]], [0.018, 0.008], look.finger, { sides: 4 });
    const h = k.joint(w, `tip${t}`, t * 0.38 * q, 0.18 * q, 0);
    k.sheet(h, m([[0, 0.01], [0.32, 0.07], [0.52, -0.14], [0.36, -0.12], [0.29, -0.37], [0.17, -0.19], [0.05, -0.42], [0, -0.4]]), look.skin, 0, 0, -0.008, { to: look.skinLit });
    k.tube(h, [[0, 0, 0], [t * 0.32 * q, 0.07 * q, 0], [t * 0.52 * q, -0.14 * q, 0]], [0.036, 0.025, 0.006], look.finger, { sides: 5 });
    k.tube(h, [[0, 0, 0], [t * 0.17 * q, -0.12 * q, 0], [t * 0.29 * q, -0.37 * q, 0]], [0.022, 0.016, 0.006], look.finger, { sides: 4 });
    k.spike(h, 0.032, 0.13, 'cream', 0, 0.02, 0.01, { rot: [0.3, 0, t * 0.2], sides: 4, outline: false });
    wings.push(w);
    hands.push(h);
  }
  const shadow = k.shade(0.27 * s, 0.26);

  return (p) => {
    const { w: drawn, hit, jar } = blow(p);
    const dive = clamp01(p.rush);
    const w = drawn * (1 - dive);
    const fly = (1 - w) * (1 - dive) * (1 - hit);
    const m = p.move * fly;
    const beat = p.t * lerp(8, 13, p.move);
    // Down fast, up slow.
    const flap = Math.sin(beat + 0.45 * Math.sin(beat));
    const h = ease(p.hidden);
    const daze = p.dazed * fly;
    body.position.y += -Math.sin(beat - 0.5) * 0.07 * fly + Math.sin(p.t * 1.9) * 0.05 * fly + 0.26 * w - 0.34 * Math.max(dive, hit) - 0.2 * daze;
    body.position.x += Math.sin(p.t * 2.9) * 0.07 * m + tremble(p.windup, p.t, 0.03);
    body.position.z += -0.2 * w + 0.12 * dive + 0.34 * hit - 0.1 * p.hurt;
    body.rotation.set(0.12 + 0.24 * m - 0.55 * w + 0.95 * dive + 0.4 * hit + 0.1 * jar - 0.5 * p.hurt, 0, Math.sin(p.t * 2.9 + 1) * 0.16 * m + Math.sin(p.hurt * 12) * 0.4 * p.hurt + Math.sin(p.t * 6) * 0.35 * daze);
    wings.forEach((wing, i) => {
      const t = i ? 1 : -1;
      const out = lerp(flap * 0.66 + 0.08, 0.85 + Math.sin(p.t * 40) * 0.05, w);
      wing.rotation.z = t * lerp(lerp(out, -0.1, dive), 0.55, hit);
      wing.rotation.y = t * lerp(lerp(0.16 - Math.cos(beat) * 0.14 * fly, 1.05, dive), -0.55, hit);
      hands[i]!.rotation.z = t * lerp(lerp(lerp(Math.sin(beat - 1.0) * 0.66 - 0.1, 0.3, w), -0.55, dive), -0.3, hit);
      wing.scale.setScalar(1 + 0.14 * w);
    });
    ears.forEach((e, i) => {
      const t = i ? 1 : -1;
      const flick = Math.sin(p.t * 5 + i) * (Math.sin(p.t * 0.9 + i * 2) > 0.6 ? 1 : 0);
      e.rotation.z = t * (0.12 * flick - 0.2 * w + 0.35 * p.hurt + 0.3 * daze);
      e.rotation.x = -0.32 * m - 1.0 * dive + 0.3 * w - 0.4 * hit + 0.05 * Math.sin(beat - 1.3);
    });
    claws.forEach((c, i) => (c.rotation.x = 0.35 * m + 0.9 * dive - 0.9 * hit + Math.sin(p.t * 3 + i) * 0.1));
    const gape = Math.max(w, dive * 0.5, hit * 0.25, p.hurt * 0.6);
    mouth.scale.set(1 + 0.15 * gape, 1 + 1.4 * gape, 1);
    mouth.position.y -= 0.04 * gape;
    shadow.scale.setScalar(1 - 0.25 * w + 0.15 * dive);
    if (h > 0) {
      // Asleep: head down, both wings folded round the front like a cloak.
      body.position.set(body.position.x * (1 - h), lerp(body.position.y, HANG_Y + Math.sin(p.t * 1.7) * 0.015, h), body.position.z * (1 - h));
      body.rotation.set(lerp(body.rotation.x, 0, h), 0, h * (Math.PI + Math.sin(p.t * 1.2) * 0.05) + Math.sin(p.t * 21) * 0.08 * p.twitch * h);
      wings.forEach((wing, i) => {
        const t = i ? 1 : -1;
        wing.rotation.set(0, lerp(wing.rotation.y, -t * 1.15, h), lerp(wing.rotation.z, -t * 0.12, h));
        wing.position.x += t * 0.06 * h;
        hands[i]!.rotation.set(0, -t * 1.5 * h, lerp(hands[i]!.rotation.z, -t * 0.25, h));
        wing.scale.setScalar(lerp(wing.scale.x, 0.95, h));
      });
      open.scale.y = Math.max(0.1, 1 - h * (1 - 0.6 * p.twitch));
      shadow.scale.setScalar(1 - 0.35 * h);
    }
    if (p.death > 0) {
      // It loses the air: one last beat, a spin on the way down, flat on its back with the wings open, a small bounce.
      const down = clamp01(p.death / 0.5) ** 2;
      const land = clamp01((p.death - 0.5) / 0.16);
      const d = ease(p.death / 0.5);
      const lie = 0.24 * s;
      body.position.y = lerp(body.position.y, lie, down) + Math.sin(land * Math.PI) * 0.08;
      body.rotation.y += (1 - (1 - clamp01(p.death / 0.55)) ** 2) * Math.PI * 3.2;
      body.rotation.x = lerp(body.rotation.x, -1.45, d);
      body.rotation.z = 0;
      wings.forEach((wing, i) => {
        const t = i ? 1 : -1;
        const up = lerp(0.95, 0.05, clamp01((p.death - 0.42) / 0.14));
        wing.rotation.set(0, 0, lerp(wing.rotation.z, t * up, d));
        hands[i]!.rotation.set(0, 0, t * lerp(0.4, -0.08, clamp01((p.death - 0.42) / 0.14)) * d);
      });
      shadow.scale.setScalar(1 + 0.4 * d);
    }
  };
}

export const gloomBat: MobBuilder = (k) => {
  k.grade = true;
  return { height: 1.45, radius: 0.38, tell: 'red', deathS: 0.85, flinch: true, animate: bat(k, GLOOM) };
};

export const caveBat: MobBuilder = (k) => {
  k.grade = true;
  return { height: 1.35, radius: 0.34, tell: 'butter', deathS: 0.8, flinch: true, animate: bat(k, CAVE) };
};
