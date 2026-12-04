// L7 LASER SENTINEL (original design): a RUIN EYE. A cracked standing stone on a plinth with one big eye; two stone lids part and
// three rune shards lift and spread while it charges, the iris swells and its pupil narrows to a slit. It never walks.
import { anticipate, fall, span, tremble, type MobBuilder } from './mobKit.ts';

export const laserSentinel: MobBuilder = (k) => {
  const plinth = k.joint(k.pose, 'plinth', 0, 0, 0);
  k.box(plinth, 0.8, 0.14, 0.72, 'slate', 0, 0.07, 0, { r: 0.04 });
  k.box(plinth, 0.62, 0.12, 0.56, 'dusk', 0, 0.2, 0, { r: 0.04 });
  for (const [x, z] of [[-0.33, 0.3], [0.35, -0.27]] as const) k.box(plinth, 0.14, 0.1, 0.14, 'steel', x, 0.05, z, { r: 0.03, rot: [0, 0.5, 0], outline: false });
  const stone = k.joint(k.pose, 'stone', 0, 0.26, 0);
  k.box(stone, 0.54, 0.66, 0.42, 'steel', 0, 0.33, 0, { r: 0.1, soft: true, taper: 0.86 });
  // The broken top and a crack down the side; a little moss.
  k.box(stone, 0.2, 0.2, 0.34, 'slate', -0.13, 0.72, 0, { r: 0.05, rot: [0, 0, 0.2] });
  k.box(stone, 0.15, 0.12, 0.28, 'slate', 0.14, 0.68, 0.01, { r: 0.04, rot: [0, 0, -0.3] });
  k.bar(stone, [0.2, 0.6, 0.2], [0.14, 0.42, 0.215], 0.03, 'night', { outline: false });
  k.bar(stone, [0.14, 0.42, 0.215], [0.21, 0.26, 0.21], 0.03, 'night', { outline: false });
  k.box(stone, 0.2, 0.06, 0.14, 'forest', -0.17, 0.06, 0.17, { r: 0.03, outline: false });
  k.box(stone, 0.12, 0.05, 0.12, 'pine', 0.2, 0.05, -0.15, { r: 0.02, outline: false });
  // The eye: a dark socket, a glowing iris and a pupil; front = +z.
  k.box(stone, 0.36, 0.3, 0.06, 'ink', 0, 0.38, 0.19, { r: 0.1, outline: false });
  const iris = k.joint(stone, 'iris', 0, 0.38, 0.225);
  k.box(iris, 0.2, 0.2, 0.03, 'cyan', 0, 0, 0, { r: 0.08, layer: 'glow' });
  const pupil = k.joint(iris, 'pupil', 0, 0, 0.02);
  k.box(pupil, 0.09, 0.12, 0.02, 'navy', 0, 0, 0, { r: 0.035, layer: 'glow' });
  k.box(pupil, 0.03, 0.03, 0.012, 'white', -0.03, 0.035, 0.012, { r: 0, layer: 'glow' });
  const lids = [1, -1].map((s) => {
    const lid = k.joint(stone, `lid${s}`, 0, 0.38 + s * 0.09, 0.24);
    k.box(lid, 0.4, 0.13, 0.07, 'slate', 0, 0, 0, { r: 0.04 });
    return lid;
  });
  // Rune shards that float round the stone.
  const shards = [0, 1, 2].map((i) => {
    const sh = k.joint(k.pose, `shard${i}`, 0, 0.5, 0);
    k.gem(sh, 0.085, 'silver', 0, 0, 0);
    k.gem(sh, 0.04, 'cyan', 0, 0, 0.07, { layer: 'glow' });
    return sh;
  });
  return {
    height: 1.2, radius: 0.42, tell: 'cyan',
    animate(p) {
      const w = anticipate(p.windup);
      // Idle: a slow blink and a wandering pupil; the stone itself never steps (move only stirs the shards).
      const blink = p.windup > 0 ? 0 : Math.max(0, Math.sin(p.t * 0.9) * 12 - 11);
      lids.forEach((lid, i) => {
        const s = i === 0 ? 1 : -1;
        lid.position.y += s * (0.02 + 0.09 * w - 0.07 * blink);
        lid.rotation.x = -s * 0.25 * w;
      });
      const grow = 1 + 0.55 * w;
      iris.scale.set(grow, grow, 1 + w * 2);
      pupil.scale.set(1 - 0.72 * span(p.windup, 0.1, 0.9), 1 + 0.3 * w, 1);
      pupil.position.x = (1 - w) * Math.sin(p.t * 0.7) * 0.03;
      stone.position.x += tremble(p.windup, p.t, 0.012);
      stone.rotation.z = Math.sin(p.t * 1.1) * 0.012 + p.dazed * Math.sin(p.t * 9) * 0.08;
      shards.forEach((sh, i) => {
        const a = p.t * (0.9 + 2.6 * w + 0.8 * p.move) + (i * Math.PI * 2) / 3;
        const r = 0.46 + 0.16 * w + 0.05 * p.move;
        sh.position.set(Math.cos(a) * r, 0.42 + 0.34 * w + Math.sin(p.t * 2 + i * 2) * 0.05, Math.sin(a) * r);
        sh.rotation.set(a * 1.3, a, 0);
        // Death: the shards drop where they are.
        fall(sh, p.death, { y: -0.2 });
      });
      // Death: the eye goes out and the stone topples backwards off its plinth.
      if (p.death > 0) {
        const out = Math.max(0.001, 1 - span(p.death, 0, 0.35));
        iris.scale.set(out, out, 1);
        fall(stone, p.death, { rx: -1.35, y: 0.16, z: -0.2 });
      }
    },
  };
};
