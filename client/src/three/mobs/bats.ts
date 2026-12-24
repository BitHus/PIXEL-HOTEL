// THE BATS (original; round and soft after the sheet crypte.png, 24 Dec). GLOOM BAT = the crypt's: a ball of night-blue fur with ears as big as
// spoons, two plain black eyes, two fangs of unequal length and short wings with wine-red skin. CAVE BAT = the mine's: smaller, dusty brown, with a
// pale bib; it sleeps hanging, wrapped in its wings, and only hops awake when you come near.
// Flight = the arm beats first, the hand follows late, the body hangs under it and drops between beats. Wind-up = both wings straight up over its head,
// leaning back, mouth open, brows down. Dive (rush) = wings folded, ears flat, straight as a dart. Blow = the bite. Death = it spins down on its back.
import type * as THREE from 'three';
import type { Lump } from './blob.ts';
import { blow, clamp01, ease, lerp, tremble, type MobBuilder, type MobKit, type Tint } from './mobKit.ts';
import { BONE_LIT, HOLLOW } from './undead.ts';

/** Where a sleeping bat hangs (its body centre). */
export const HANG_Y = 1.75;

interface BatLook {
  fur: Tint;
  furLit: Tint;
  /** The bib (missing = none). */
  belly?: Tint;
  skin: Tint;
  skinLit: Tint;
  inner: Tint;
  /** Size of the body, ears and wings; how high it flies. */
  s: number;
  ear: number;
  wing: number;
  fly: number;
}
const GLOOM: BatLook = {
  fur: ['dusk', 'plum', 0.35], furLit: [['plum', 'slate', 0.5], 'orchid', 0.12],
  skin: ['crimson', 'plum', 0.45], skinLit: ['crimson', 'orchid', 0.6], inner: ['orchid', 'crimson', 0.35],
  s: 1, ear: 1, wing: 1, fly: 0.92,
};
const CAVE: BatLook = {
  fur: ['walnut', 'slate', 0.3], furLit: ['tan', 'steel', 0.35], belly: ['cream', 'tan', 0.35],
  skin: ['walnut', 'crimson', 0.4], skinLit: ['walnut', 'rose', 0.4], inner: ['rose', 'tan', 0.4],
  s: 0.86, ear: 0.86, wing: 0.88, fly: 0.86,
};

function bat(k: MobKit, look: BatLook): (p: Parameters<ReturnType<MobBuilder>['animate']>[0]) => void {
  const { s } = look;
  const fur = { to: look.furLit, outline: false } as const;
  const body = k.joint(k.pose, 'body', 0, look.fly, 0);
  // One ball, a little pear-shaped, with cheeks.
  const l: Lump = { balls: [[0, 0.01 * s, 0, 0.26 * s, 0.255 * s, 0.24 * s], [0, -0.07 * s, 0.05 * s, 0.23 * s, 0.17 * s, 0.21 * s]], melt: 0.08 * s, from: [0, 0, 0] };
  k.blob(body, l, look.fur, { ...fur, outline: true, seg: [15, 10] });
  if (look.belly) k.patch(body, l, [0, -0.45, 1], [1.0, 0.8], look.belly, { to: 'white', n: 3, ragged: 0.1, lift: 0.02 });

  const ears = [-1, 1].map((t) => {
    const e = k.joint(body, `ear${t}`, t * 0.135 * s, 0.17 * s, -0.01);
    const z = look.ear;
    k.lump(e, 0.19 * z, 0.36 * z, 0.1 * z, look.fur, t * 0.045, 0.13 * z, 0, { ...fur, n: 1.9, seg: [9, 6], rot: [0, 0, -t * 0.26] });
    k.lump(e, 0.12 * z, 0.25 * z, 0.05 * z, look.inner, t * 0.046, 0.135 * z, 0.037 * z, { n: 1.9, seg: [8, 4], rot: [-0.06, 0, -t * 0.26], outline: false });
    return e;
  });

  // ---- the face
  const open = k.joint(body, 'open', 0, 0.045 * s, 0);
  k.ovals(open, 0, 0, 0.095 * s, 0.075 * s, 0.13 * s, { ...l, balls: l.balls.map(([x, y, z, ...r]) => [x, y - 0.045 * s, z, ...r] as const) });
  const brows = k.joint(body, 'brows', 0, 0.12 * s, 0.215 * s);
  for (const t of [-1, 1]) k.box(brows, 0.14 * s, 0.04 * s, 0.05, 'ink', t * 0.095 * s, 0, 0, { r: 0, rot: [-0.4, t * 0.4, t * 0.45], outline: false });
  const mouth = k.joint(body, 'mouth', 0, -0.07 * s, 0.238 * s);
  k.lump(mouth, 0.17 * s, 0.05 * s, 0.05, HOLLOW, 0, 0, 0, { seg: [8, 4], outline: false });
  const fangs = k.joint(body, 'fangs', 0, -0.07 * s, 0.238 * s);
  for (const [x, h] of [[-0.05, 0.12], [0.05, 0.095]] as const) k.lump(fangs, 0.055 * s, h * 1.3 * s, 0.05 * s, BONE_LIT, x * s, -0.03 * s, 0.018, { n: 1.7, seg: [6, 4], outline: false });
  const claws = [-1, 1].map((t) => {
    const c = k.joint(body, `claw${t}`, t * 0.09 * s, -0.2 * s, 0.02);
    k.lump(c, 0.11 * s, 0.08 * s, 0.14 * s, look.inner, 0, -0.045, 0.025, { seg: [7, 4], outline: false });
    return c;
  });

  // ---- the wings: an arm and a hand, each with its own skin between round finger bones
  const wings: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  const q = look.wing;
  const bone = { sides: 5, to: look.furLit, outline: false } as const;
  for (const t of [-1, 1]) {
    const w = k.joint(body, `wing${t}`, t * 0.2 * s, 0.03 * s, -0.05);
    const m = (o: [number, number][]): [number, number][] => o.map(([x, y]) => [x * t * q, y * q]);
    k.sheet(w, m([[0, 0.05], [0.14, 0.16], [0.3, 0.22], [0.3, -0.2], [0.26, -0.12], [0.2, -0.1], [0.14, -0.13], [0.1, -0.21], [0.05, -0.15], [0, -0.13]]), look.skin, 0, 0, 0, { to: look.skinLit });
    k.tube(w, [[-t * 0.04, 0.0, 0], [t * 0.14 * q, 0.15 * q, 0], [t * 0.3 * q, 0.22 * q, 0]], [0.055, 0.042, 0.045], look.fur, bone);
    k.tube(w, [[t * 0.29 * q, 0.2 * q, 0], [t * 0.22 * q, 0.04 * q, 0], [t * 0.1 * q, -0.2 * q, 0]], [0.022, 0.02, 0.01], look.fur, bone);
    const h = k.joint(w, `tip${t}`, t * 0.3 * q, 0.21 * q, 0);
    k.sheet(h, m([[0, 0.01], [0.16, 0.0], [0.28, -0.1], [0.35, -0.28], [0.29, -0.23], [0.23, -0.24], [0.19, -0.39], [0.13, -0.31], [0.07, -0.32], [0.02, -0.42], [0, -0.41]]), look.skin, 0, 0, -0.006, { to: look.skinLit });
    k.tube(h, [[-t * 0.01, 0, 0], [t * 0.16 * q, 0.0, 0], [t * 0.28 * q, -0.1 * q, 0], [t * 0.35 * q, -0.28 * q, 0]], [0.042, 0.034, 0.026, 0.008], look.fur, bone);
    k.tube(h, [[0, 0, 0], [t * 0.13 * q, -0.15 * q, 0], [t * 0.19 * q, -0.38 * q, 0]], [0.026, 0.02, 0.009], look.fur, bone);
    k.lump(h, 0.05, 0.11, 0.05, BONE_LIT, 0, 0.045, 0.005, { n: 1.7, seg: [6, 4], rot: [0, 0, t * 0.25], outline: false });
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
    body.position.y += -Math.sin(beat - 0.5) * 0.07 * fly + Math.sin(p.t * 1.9) * 0.05 * fly + 0.1 * w - 0.34 * Math.max(dive, hit) - 0.2 * daze;
    body.position.x += Math.sin(p.t * 2.9) * 0.07 * m + tremble(p.windup, p.t, 0.03);
    body.position.z += -0.2 * w + 0.12 * dive + 0.34 * hit - 0.1 * p.hurt;
    body.rotation.set(0.12 + 0.24 * m - 0.55 * w + 0.95 * dive + 0.4 * hit + 0.1 * jar - 0.5 * p.hurt, 0, Math.sin(p.t * 2.9 + 1) * 0.16 * m + Math.sin(p.hurt * 12) * 0.4 * p.hurt + Math.sin(p.t * 6) * 0.35 * daze);
    wings.forEach((wing, i) => {
      const t = i ? 1 : -1;
      const out = lerp(flap * 0.66 + 0.12, 1.2 + Math.sin(p.t * 40) * 0.05, w);
      wing.rotation.z = t * lerp(lerp(out, -0.1, dive), 0.55, hit);
      wing.rotation.y = t * lerp(lerp(0.16 - Math.cos(beat) * 0.14 * fly, 1.05, dive), -0.55, hit);
      hands[i]!.rotation.z = t * lerp(lerp(lerp(Math.sin(beat - 1.0) * 0.6 - 0.05, 0.42, w), -0.55, dive), -0.3, hit);
      wing.scale.setScalar(1 + 0.12 * w);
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
    mouth.position.y -= 0.03 * gape;
    fangs.position.y += 0.01 * gape;
    fangs.scale.setScalar(1 + 0.3 * gape);
    const angry = Math.max(w, dive, hit);
    brows.visible = angry > 0.15;
    brows.position.y += 0.05 * s * (1 - angry);
    open.scale.y = Math.sin(p.t * 1.1) > 0.985 ? 0.12 : Math.max(0.12, 1 - 0.7 * p.hurt);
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
  k.grade = k.round = true;
  return { height: 1.4, radius: 0.38, tell: 'red', deathS: 0.85, flinch: true, animate: bat(k, GLOOM) };
};

export const caveBat: MobBuilder = (k) => {
  k.grade = k.round = true;
  return { height: 1.35, radius: 0.34, tell: 'butter', deathS: 0.8, flinch: true, animate: bat(k, CAVE) };
};
