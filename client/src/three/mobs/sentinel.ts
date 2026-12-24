// L7 LASER SENTINEL (original; carved anew 24 Dec): a RUIN EYE. A leaning standing stone on a cracked plinth with one big eye behind two stone lids,
// and three rune shards that hang round it. It never walks.
// Idle = a slow blink, the pupil wanders, the shards turn. Wind-up = the lids grind open, the shards line up in front of the eye like a lens, the
// iris swells and the pupil shuts to a slit. Blow = the beam: the stone kicks back, the shards burst away. Death = the light goes out, the stone
// breaks across the eye and the top half slides off.
import { blow, clamp01, ease, fling, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { HOLLOW } from './undead.ts';

const ROCK: Tint = [['slate', 'steel', 0.35], 'dusk', 0.2];
const ROCK_LIT: Tint = [['steel', 'silver', 0.35], 'slate', 0.1];
const DARK: Tint = ['dusk', 'slate', 0.4];
const MOSS: Tint = [['pine', 'forest', 0.5], 'slate', 0.3];
const MOSS_LIT: Tint = [['forest', 'green', 0.4], 'steel', 0.3];
const rock = { mat: 'stone', to: ROCK_LIT, outline: false } as const;
const DEATH = 1;

export const laserSentinel: MobBuilder = (k) => {
  k.grade = true;
  const plinth = k.joint(k.pose, 'plinth');
  k.loft(plinth, [[0, 0.88, 0.8], [0.12, 0.86, 0.78], [0.15, 0.78, 0.7]], DARK, { ...rock, to: ROCK, cut: 0.2, outline: true });
  k.loft(plinth, [[0.12, 0.68, 0.6], [0.25, 0.64, 0.56], [0.28, 0.56, 0.5]], ROCK, { ...rock, cut: 0.2, rot: [0, 0.06, 0] });
  for (const [x, z, s, r] of [[-0.42, 0.33, 0.17, 0.5], [0.43, -0.3, 0.2, 1.1], [0.36, 0.38, 0.11, 0.2]] as const) k.loft(plinth, [[0, s, s * 0.9], [s * 0.45, s * 0.9, s * 0.8], [s * 0.7, s * 0.4, s * 0.4]], ROCK, { ...rock, sides: 6, at: [x, 0, z], rot: [0, r, 0.1] });
  k.loft(plinth, [[0.14, 0.24, 0.16], [0.19, 0.16, 0.1]], MOSS, { sides: 6, at: [-0.27, 0, 0.24], rot: [0, 0.4, 0], to: MOSS_LIT });

  // ---- the stone, in two halves that part at the eye
  const stone = k.joint(k.pose, 'stone', 0, 0.26, 0);
  k.loft(stone, [[0, 0.56, 0.46], [0.2, 0.62, 0.5], [0.36, 0.6, 0.47]], ROCK, { ...rock, cut: 0.24, outline: true });
  const upper = k.joint(stone, 'upper', 0, 0.36, 0);
  k.loft(upper, [[0, 0.6, 0.47], [0.2, 0.55, 0.43], [0.4, 0.46, 0.38, -0.02], [0.52, 0.24, 0.26, -0.09]], ROCK, { ...rock, cut: 0.24, outline: true });
  k.loft(upper, [[0.3, 0.16, 0.24], [0.44, 0.12, 0.17, 0.02]], DARK, { ...rock, at: [0.15, 0, 0.01], rot: [0, 0, -0.25], sides: 6 });
  k.loft(upper, [[0.4, 0.26, 0.24], [0.47, 0.18, 0.16]], MOSS, { sides: 6, at: [0.02, -0.005, -0.06], to: MOSS_LIT });
  // Runes down both sides, cut in and just lit.
  const runes = k.joint(stone, 'runes');
  for (const s of [-1, 1]) for (const [y, z, h] of [[0.12, 0.09, 0.12], [0.26, -0.04, 0.09], [0.15, -0.12, 0.07]] as const) k.box(runes, 0.02, h, 0.03, 'cyan', s * 0.306, y, z, { layer: 'glow', r: 0, rot: [s * 0.5, 0, 0], to: 'sky' });
  // The socket: a deep dark ring, then the iris and its slit.
  const socket = k.joint(stone, 'socket', 0, 0.38, 0.2);
  k.loft(socket, [[-0.19, 0.24, 0.12], [-0.09, 0.44, 0.13], [0.09, 0.44, 0.13], [0.19, 0.24, 0.12]], DARK, { mat: 'stone', to: ROCK_LIT, cut: 0.3 });
  k.loft(socket, [[-0.15, 0.2, 0.06], [-0.07, 0.35, 0.06], [0.07, 0.35, 0.06], [0.15, 0.2, 0.06]], HOLLOW, { at: [0, 0, 0.045], cut: 0.3 });
  const iris = k.joint(socket, 'iris', 0, 0, 0.085);
  k.loft(iris, [[-0.115, 0.13, 0.03], [-0.05, 0.24, 0.05], [0.05, 0.24, 0.05], [0.115, 0.13, 0.03]], 'sky', { layer: 'glow', to: 'cyan', cut: 0.3 });
  const pupil = k.joint(iris, 'pupil', 0, 0, 0.03);
  k.loft(pupil, [[-0.075, 0.03, 0.02], [0, 0.11, 0.03], [0.075, 0.03, 0.02]], 'ink', { layer: 'glow', sides: 4 });
  k.box(pupil, 0.035, 0.035, 0.02, 'white', -0.035, 0.045, 0.02, { layer: 'glow', r: 0 });
  const flare = k.halo(iris, 0.42, 'cyan', 0.4, 0, 0, 0.06);
  const lids = [1, -1].map((s) => {
    const lid = k.joint(socket, `lid${s}`, 0, s * 0.115, 0.06);
    k.loft(lid, s > 0 ? [[-0.05, 0.42, 0.18], [0.07, 0.38, 0.14, 0, -0.02], [0.11, 0.24, 0.08, 0, -0.03]] : [[-0.1, 0.24, 0.08, 0, -0.03], [-0.06, 0.38, 0.14, 0, -0.02], [0.04, 0.42, 0.17]], ROCK, { ...rock, cut: 0.2 });
    return lid;
  });
  const shards = [0, 1, 2].map((i) => {
    const sh = k.joint(k.pose, `shard${i}`, 0, 0.5, 0);
    k.loft(sh, [[-0.15, 0.015, 0.015], [-0.03, 0.12, 0.08], [0.06, 0.1, 0.07], [0.13, 0.015, 0.015]], ROCK, { ...rock, sides: 6 });
    k.box(sh, 0.025, 0.1, 0.02, 'cyan', 0, 0.01, 0.045, { layer: 'glow', r: 0, rot: [0, 0, 0.3] });
    return sh;
  });
  return {
    height: 1.2, radius: 0.42, tell: 'cyan', deathS: DEATH, strikeS: 0.6, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const breath = Math.sin(p.t * 1.1);
      const blink = w > 0 || hit > 0 ? 0 : Math.max(0, Math.sin(p.t * 0.9) * 12 - 11);
      const wide = Math.max(w, hit);
      lids.forEach((lid, i) => {
        const s = i ? -1 : 1;
        lid.position.y += s * (0.015 * breath + 0.085 * wide - 0.075 * blink - 0.06 * p.hurt - 0.05 * p.dazed);
        lid.rotation.x = -s * 0.4 * wide;
      });
      iris.scale.setScalar((1 + 0.4 * w + 0.75 * hit) * (1 + 0.06 * Math.sin(p.t * 34) * w));
      pupil.scale.set(1 - 0.75 * span(p.windup, 0.1, 0.9) * w - 0.6 * hit, 1 + 0.5 * w + 0.3 * hit, 1);
      pupil.position.x = (1 - wide) * (Math.sin(p.t * 0.7) * 0.05 + Math.sin(p.t * 9) * 0.05 * p.dazed);
      pupil.position.y = (1 - wide) * Math.sin(p.t * 0.43 + 1) * 0.025;
      flare.scale.setScalar(0.001 + w * 0.35 + hit * 0.62);
      flare.visible = wide > 0.05 && p.death === 0;
      // The stone leans back while it loads and is knocked back by its own beam.
      stone.rotation.x = 0.03 - 0.07 * w - 0.13 * hit * (0.4 + jar) - 0.14 * p.hurt;
      stone.rotation.z = -0.03 + breath * 0.008 + Math.sin(p.t * 7) * 0.07 * p.dazed + Math.sin(p.hurt * 14) * 0.08 * p.hurt;
      stone.position.x += tremble(p.windup, p.t, 0.012);
      stone.position.z -= 0.07 * jar + 0.03 * p.hurt;
      upper.position.y += 0.03 * w + 0.02 * jar;
      upper.rotation.z = 0.02 * w * Math.sin(p.t * 40);
      runes.scale.set(1 + 0.012 * w, 1, 1);
      const line = span(p.windup, 0.25, 0.7) * w;
      shards.forEach((sh, i) => {
        const a = p.t * 0.9 + (i * Math.PI * 2) / 3;
        const r = 0.54 + 0.04 * Math.sin(p.t * 1.3 + i) + 0.05 * p.move;
        // Round it; then a triangle in front of the eye that spins ever closer; then flung wide.
        const b = p.t * 7 + (i * Math.PI * 2) / 3;
        const near = lerp(0.36, 0.2, span(p.windup, 0.6, 1));
        sh.position.set(lerp(Math.cos(a) * r, Math.cos(b) * near, line), lerp(0.5 + Math.sin(p.t * 2 + i * 2) * 0.06, 0.64 + Math.sin(b) * near, line), lerp(Math.sin(a) * r, 0.44, line));
        sh.rotation.set(0.2 * Math.sin(p.t + i), lerp(Math.PI / 2 - a, 0, line), lerp(0.25 * Math.sin(p.t * 1.4 + i), b - Math.PI / 2, line));
        if (hit > 0) {
          const c = (i * Math.PI * 2) / 3 + 0.5;
          sh.position.x += Math.cos(c) * 0.34 * hit;
          sh.position.y += Math.sin(c) * 0.3 * hit;
          sh.position.z += 0.1 * hit;
          sh.rotation.z += 2 * hit;
        }
        if (p.death > 0) {
          fling(sh, p.death, DEATH, { x: Math.cos(a) * 0.35, z: Math.sin(a) * 0.35, y: 0.6 + i * 0.3 }, 0.05, {});
          sh.rotation.x = lerp(sh.rotation.x, 1.5, ease(p.death / 0.5));
        }
      });
      if (p.death > 0) {
        const out = Math.max(0.001, 1 - span(p.death, 0, 0.18));
        iris.scale.multiplyScalar(out);
        runes.visible = p.death < 0.1;
        // A crack, a wait, and the top slides off to the front and drops beside the plinth.
        const slide = clamp01((p.death - 0.16) / 0.3) ** 2;
        const drop = clamp01((p.death - 0.36) / 0.28) ** 2;
        const land = clamp01((p.death - 0.64) / 0.14);
        upper.position.x += 0.34 * slide + 0.24 * drop;
        upper.position.z += 0.1 * slide;
        upper.position.y += -0.08 * slide - 0.26 * drop + Math.sin(land * Math.PI) * 0.05;
        upper.rotation.z = -0.35 * slide - 1.1 * drop + Math.sin(land * Math.PI) * 0.1;
        socket.rotation.x = 0.25 * slide;
        socket.position.y -= 0.12 * slide;
        stone.rotation.z += 0.05 * slide;
      }
    },
  };
};
