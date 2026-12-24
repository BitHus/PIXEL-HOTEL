// THE SLIMES (original; round and soft after the sheet crypte.png, 24 Dec): each one skin of jelly (blob.ts) that bulges out at the foot, two plain
// black eyes. BOG SLIME = the crypt's: moss green, a chip of a gravestone on its head and a torn piece of shroud sewn on with bone. TWIN OOZE = two
// on one puddle, a big plum one with a horn and a small blue one that never agree; the small ooze is one of them on its own. CAVE SLIME = the
// mine's: stone-blue, under a cap of rubble with a crystal in it.
// Walk = a real leap: gather, fly, land, wobble. Wind-up = it squats flat and wide, brows down, and shivers. Leap (rush) = long and thin through the
// air. Blow = it lands on you flat as a plate, rings after, and pulls itself together. Death = it bursts wide and what it wore drops out.
import * as THREE from 'three';
import { facing, skin, type Ball, type Lump } from './blob.ts';
import { blow, clamp01, ease, fling, HIT, lerp, span, tremble, type MobBuilder, type MobKit, type Tint } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';
import { BONE, HOLLOW } from './undead.ts';

/** One leap per beat: how high (0..1) and how stretched (-1 squashed .. 1 long) at time t. */
export function leap(t: number, rate: number): { up: number; stretch: number } {
  const u = (((t * rate) % 1) + 1) % 1;
  if (u < 0.34) return { up: 0, stretch: u < 0.12 ? -Math.sin((u / 0.12) * Math.PI * 0.5) * 1.1 : -Math.cos(((u - 0.12) / 0.22) * Math.PI * 0.5) * 1.1 };
  const k = (u - 0.34) / 0.66;
  return { up: Math.sin(k * Math.PI), stretch: Math.cos(k * Math.PI) ** 2 * (k < 0.5 ? 0.9 : 0.35) * Math.min(1, k * 6) };
}
const RATE = 1.7;

/** The shared jelly motion on a body joint. Returns how low it squats before a blow and how flat it struck. */
function jelly(o: THREE.Object3D, p: Required<MobPose>, phase: number, reach: number): { low: number; hit: number } {
  const { w, hit, jar } = blow(p);
  const air = clamp01(p.rush) * (1 - hit);
  const flight = air > 0 ? Math.sin(air * Math.PI) : 0;
  const quiet = (1 - p.move) * (1 - w) * (1 - hit);
  const m = p.move * (1 - w) * (1 - hit) * (p.rush > 0 ? 0 : 1);
  const hop = leap(p.t + phase, RATE);
  const breathe = Math.sin(p.t * 3.1 + phase * 3) * 0.05 * quiet;
  const low = w * (1 - Math.min(1, air * 5));
  // A blow without a leap of the rule's own still springs up before it slaps down.
  const pop = p.rush === 0 && p.strike > 0 && p.strike < HIT ? Math.sin((p.strike / HIT) * Math.PI) : 0;
  // After the hit it rings like a pudding.
  const ring = Math.sin((p.strike - 0.3) * 34) * jar * 0.3 + (p.strike > 0.3 ? Math.sin((p.strike - 0.3) * 26) * 0.12 * (1 - p.strike) : 0);
  const shiver = Math.sin(p.t * 46) * 0.03 * span(p.windup, 0.4, 1) * low;
  const tall = 1 + breathe + hop.stretch * 0.27 * m - low * 0.42 + shiver + pop * 0.45 + (air > 0 ? 0.3 * Math.cos(air * Math.PI) : 0) - hit * 0.45 + ring - 0.16 * p.hurt + Math.sin(p.t * 5) * 0.05 * p.dazed;
  o.scale.set(o.scale.x / Math.sqrt(tall), o.scale.y * tall, o.scale.z / Math.sqrt(tall));
  o.position.y += hop.up * 0.34 * m + flight * 0.62 + pop * 0.26;
  o.rotation.x += 0.07 * hop.stretch * m + 0.35 * (air > 0 ? air : 0) + 0.04 * hit;
  // Leaning over, its edge would go into the floor: it rolls on it instead.
  o.position.y += Math.abs(Math.sin(o.rotation.x)) * 0.3 * o.scale.z;
  o.position.z += (-0.12 * low + 0.26 * hit) * reach;
  o.position.x += tremble(p.windup, p.t);
  o.rotation.z += Math.sin(p.t * 1.6 + phase) * 0.05 * quiet + Math.sin(p.hurt * 14) * 0.24 * p.hurt + Math.sin(p.t * 5) * 0.14 * p.dazed;
  return { low, hit };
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

/** A dome of jelly `s` wide that bulges out at the foot, four lumps and no two alike. */
function dome(s: number, h: number, melt = 0.045): Lump {
  const b = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Ball => [x * s, y * h, z * s, rx * s, ry * h, rz * s];
  return { balls: [b(0, 0.45, 0, 0.38, 0.55, 0.36), b(0.29, 0.28, 0.07, 0.22, 0.36, 0.25), b(-0.27, 0.34, 0.02, 0.24, 0.42, 0.27), b(0.1, 0.3, -0.2, 0.28, 0.38, 0.23), b(0, 0.28, 0.17, 0.29, 0.36, 0.23)], melt: melt * s, from: [0, 0.36 * h, 0], floor: 0 };
}

/** The face on the jelly: the eyes, and brows that only come down when it means it. */
function face(k: MobKit, j: THREE.Group, name: string, l: Lump, y: number, gap: number, w: number): (angry: number, shut: number) => void {
  const eyes = k.joint(j, `${name}eyes`, 0, y, 0);
  const at: Lump = { ...l, balls: l.balls.map(([a, b, c, ...r]) => [a, b - y, c, ...r] as const), from: [l.from[0], l.from[1] - y, l.from[2]] };
  k.ovals(eyes, 0, 0, gap, w, w * 1.75, at);
  const brows = k.joint(j, `${name}brows`, 0, y + w * 0.9, 0);
  for (const s of [-1, 1]) {
    const p = skin(l, new THREE.Vector3(0, 0, 1), [s * gap, y + w * 0.9, 0]);
    const n = facing(l, p);
    k.box(brows, w * 1.7, w * 0.42, w * 0.6, 'ink', p.x, 0, p.z + w * 0.05, { r: 0, rot: [-Math.asin(n.y), Math.atan2(n.x, n.z), s * 0.45], outline: false });
  }
  return (angry, shut) => {
    brows.visible = angry > 0.15;
    brows.position.y += w * 0.7 * (1 - angry);
    eyes.scale.y = Math.max(0.12, 1 - shut);
  };
}

/** Something swallowed rides on the jelly: its squash moves the thing, but does not squeeze it. */
const ride = (o: THREE.Object3D, body: THREE.Object3D, x: number, y: number, z: number): void => void o.position.set(x * body.scale.x, y * body.scale.y, z * body.scale.z).applyEuler(body.rotation).add(body.position);

/** Blinks now and then. */
const blink = (t: number, i = 0): number => (Math.sin(t * 1.3 + i) > 0.985 ? 0.9 : 0);

export const bogSlime: MobBuilder = (k) => {
  k.grade = k.round = true;
  const body = k.joint(k.pose, 'jelly');
  const l = dome(0.98, 0.62);
  k.blob(body, l, ['forest', 'green', 0.75], { to: ['green', 'lime', 0.35], seg: [28, 12] });
  const look = face(k, body, '', l, 0.27, 0.105, 0.082);
  // The shroud, and the bone pins that hold it.
  k.patch(body, l, [0.62, 0.72, 0.24], [0.85, 0.95], ['plum', 'crimson', 0.3], { to: ['plum', 'orchid', 0.3], turn: 0.5, n: 5, ragged: 0.16, lift: 0.02 });
  for (const [x, y, z, r] of [[0.86, 0.36, 0.42, 0.5], [0.3, 0.62, 0.72, 1.4], [0.74, 0.5, -0.42, 2.3]] as const) {
    const p = skin(l, new THREE.Vector3(x, y, z).normalize());
    const n = facing(l, p);
    const way = new THREE.Vector3(0, 1, 0).cross(n).normalize().applyAxisAngle(n, r).multiplyScalar(0.055);
    p.addScaledVector(n, 0.018);
    k.bar(body, [p.x - way.x, p.y - way.y, p.z - way.z], [p.x + way.x, p.y + way.y, p.z + way.z], 0.036, BONE, { r: 0.012, outline: false });
  }
  // The chip of gravestone on its head.
  const stone = k.joint(k.pose, 'stone');
  k.loft(stone, [[-0.06, 0.26, 0.24], [0.03, 0.33, 0.29], [0.1, 0.31, 0.26, 0.01], [0.15, 0.2, 0.17, 0.02]], ['tan', 'silver', 0.6], { mat: 'stone', to: ['cream', 'white', 0.35], cut: 0.24, rot: [0, 0.35, 0.05], outline: true });
  const DEATH = 0.9;
  return {
    height: 0.8, radius: 0.46, tell: 'lime', nap: 0.3, deathS: DEATH, strikeS: 0.55, flinch: true,
    animate(p) {
      const { low, hit } = jelly(body, p, 0, 1);
      // What it wears lags behind the jelly under it.
      const lag = leap(p.t - 0.09, RATE);
      const m = p.move * (1 - low) * (1 - hit);
      ride(stone, body, -0.02, 0.62, -0.02);
      stone.position.y += (lag.up - 0.3) * 0.08 * m + 0.1 * p.hurt + 0.05 * hit;
      stone.rotation.set(body.rotation.x + lag.stretch * 0.22 * m + 0.2 * hit, Math.sin(p.t * 0.9) * 0.08, 0.06 + Math.sin(p.t * 2.2) * 0.07 + Math.sin(p.hurt * 11) * 0.4 * p.hurt);
      look(Math.max(low, hit), Math.max(blink(p.t), 0.7 * p.hurt, p.death > 0 ? 1 : 0));
      splat(body, p.death);
      if (p.death > 0) {
        // The jelly bursts from under it: the stone hops up from where it sat and drops into the puddle.
        stone.position.set(0, 0.55, 0);
        fling(stone, p.death, DEATH, { x: 0.1, z: 0.35, y: 2.2 }, 0.09, { y: 1.5 });
        stone.rotation.x = lerp(stone.rotation.x, Math.PI * 2, 1 - (1 - clamp01(p.death / 0.6)) ** 1.6);
      }
    },
  };
};

export const caveSlime: MobBuilder = (k) => {
  k.grade = k.round = true;
  const body = k.joint(k.pose, 'jelly');
  const l = dome(0.82, 0.54);
  k.blob(body, l, ['navy', 'sky', 0.3], { to: [['sky', 'orchid', 0.22], 'silver', 0.22], seg: [26, 11] });
  const look = face(k, body, '', l, 0.23, 0.09, 0.072);
  const cap = k.joint(k.pose, 'cap');
  k.loft(cap, [[-0.05, 0.34, 0.32], [0.04, 0.46, 0.42], [0.12, 0.3, 0.26, 0.02]], ['walnut', 'slate', 0.45], { mat: 'stone', to: ['tan', 'steel', 0.4], cut: 0.34, rot: [0, 0.35, 0.06], outline: true });
  k.loft(cap, [[0, 0.18, 0.18], [0.09, 0.2, 0.17], [0.16, 0.1, 0.09]], ['walnut', 'slate', 0.4], { mat: 'stone', to: ['tan', 'steel', 0.3], sides: 6, at: [-0.11, 0.07, 0.03], rot: [0.15, 0.6, 0.2] });
  for (const [x, z, h, r, rx, rz] of [[0.09, 0.02, 0.32, 0.12, 0.12, -0.4], [0.0, -0.09, 0.22, 0.09, -0.45, 0.1], [0.17, 0.07, 0.17, 0.075, 0.3, -0.85]] as const)
    k.loft(cap, [[0, r * 0.8, r * 0.8], [h * 0.65, r, r], [h, 0.01, 0.01]], ['sky', 'cyan', 0.4], { sides: 6, at: [x, 0.07, z], rot: [rx, 0, rz], to: ['cyan', 'white', 0.45], flat: true });
  const DEATH = 0.85;
  return {
    height: 0.82, radius: 0.38, tell: 'cyan', nap: 0.3, deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const { low, hit } = jelly(body, p, 0.8, 0.9);
      const lag = leap(p.t + 0.8 - 0.1, RATE);
      const m = p.move * (1 - low) * (1 - hit);
      look(Math.max(low, hit), Math.max(blink(p.t, 2), 0.7 * p.hurt, p.death > 0 ? 1 : 0));
      ride(cap, body, 0, 0.53, -0.01);
      cap.position.y += (lag.up - 0.35) * 0.09 * m;
      cap.rotation.set(body.rotation.x + lag.stretch * 0.2 * m + 0.25 * hit, 0, Math.sin(p.t * 2.6) * 0.06 + Math.sin(p.hurt * 12) * 0.2 * p.hurt);
      splat(body, p.death);
      if (p.death > 0) {
        cap.position.set(0, 0.5, 0);
        fling(cap, p.death, DEATH, { x: 0.15, z: 0.1, y: 2.1 }, 0.07, { y: 2 });
      }
    },
  };
};

interface Twin {
  body: THREE.Group;
  look: (angry: number, shut: number) => void;
  mouth: THREE.Group;
  top: THREE.Group;
  s: number;
}

function twin(k: MobKit, name: string, x: number, s: number, deep: Tint, skinTone: Tint, big: boolean): Twin {
  const body = k.joint(k.pose, name, x, 0, 0);
  const b = (...v: Ball): Ball => v.map((n) => n * s) as unknown as Ball;
  // A tall head on a wide foot.
  const l: Lump = { balls: [b(0, 0.54, 0, 0.31, 0.33, 0.29), b(0, 0.2, 0, 0.33, 0.22, 0.31), b(0.24, 0.14, 0.09, 0.17, 0.17, 0.18), b(-0.24, 0.16, 0.05, 0.18, 0.19, 0.19), b(0.03, 0.14, -0.2, 0.2, 0.17, 0.16)], melt: 0.08 * s, from: [0, 0.35 * s, 0], floor: 0 };
  k.blob(body, l, deep, { to: skinTone, seg: big ? [18, 12] : [15, 10] });
  const look = face(k, body, name, l, 0.56 * s, 0.105 * s, 0.085 * s);
  const mouth = k.joint(body, `${name}-mouth`, 0, 0.37 * s, 0.27 * s);
  k.lump(mouth, 0.15 * s, 0.07 * s, 0.07 * s, HOLLOW, 0, 0, 0, { seg: [8, 5], outline: false });
  if (big) for (const t of [-0.04, 0.04]) k.spike(mouth, 0.022 * s, 0.06 * s, 'white', t * s, 0.03 * s, 0.035 * s, { sides: 5, rot: [Math.PI, 0, 0], outline: false });
  const top = k.joint(body, `${name}-top`, 0, 0.84 * s, 0);
  if (big) k.tube(top, [[0.02, -0.05, 0], [0.05, 0.08, 0], [0.13, 0.17, 0], [0.24, 0.2, 0]], [0.09, 0.075, 0.05, 0.012], ['tan', 'steel', 0.45], { sides: 7, to: 'cream', outline: false });
  else for (const [dx, h] of [[-0.09, 0.13], [0, 0.2], [0.09, 0.12]] as const) k.lump(top, 0.1 * s, h * 1.5 * s, 0.1 * s, skinTone, dx * s, 0.02 * s, 0, { n: 2, seg: [6, 4], rot: [0, 0, -dx * 5], outline: false });
  return { body, look, mouth, top, s };
}

const PLUM: readonly [Tint, Tint] = [['plum', 'crimson', 0.25], ['rose', 'orchid', 0.55]];
const BLUE: readonly [Tint, Tint] = [['navy', 'sky', 0.3], ['sky', 'navy', 0.15]];

export const twinOoze: MobBuilder = (k, opts) => {
  k.grade = k.round = true;
  const twins: Twin[] = [];
  if (opts.small) {
    const blue = (opts.seed ?? 0) % 2 === 1;
    twins.push(twin(k, 'lobe0', 0, 0.68, ...(blue ? BLUE : PLUM), !blue));
  } else {
    twins.push(twin(k, 'lobe0', -0.25, 1.06, ...PLUM, true), twin(k, 'lobe1', 0.33, 0.78, ...BLUE, false));
    const foot = k.joint(k.pose, 'foot');
    k.lump(foot, 1.08, 0.22, 0.76, PLUM[0], 0.02, 0.06, 0, { seg: [14, 5], cut: 0.62, to: PLUM[1] });
  }
  return {
    height: opts.small ? 0.64 : 1.05, radius: opts.small ? 0.28 : 0.56, tell: 'rose', nap: 0.24, deathS: 0.8, strikeS: 0.55, flinch: true,
    animate(p) {
      twins.forEach((b, i) => {
        const side = twins.length === 1 ? 0 : i === 0 ? -1 : 1;
        // They take turns: the one drags the other along; in a real leap they go together.
        const { low, hit } = jelly(b.body, p, i * 0.3, 1 - Math.abs(side) * 0.25);
        const calm = (1 - low) * (1 - hit);
        if (p.rush === 0) b.body.position.y *= side === 0 ? 1 : 0.6;
        b.body.rotation.z += side * -0.06 + Math.sin(p.t * 1.7 + i * 2.4) * 0.07 * calm - side * 0.16 * low + side * 0.2 * hit;
        // Now and then they glare at each other.
        const spat = side === 0 ? 0 : span(Math.sin(p.t * 0.7), 0.6, 0.85) * calm * (1 - p.move);
        b.body.rotation.y = side * -0.12 + Math.sin(p.t * 0.9 + i * 2) * 0.12 * calm - side * 0.7 * spat;
        b.look(Math.max(low, hit, spat), Math.max(blink(p.t, i * 3), 0.7 * p.hurt, p.death > 0 ? 1 : 0));
        b.mouth.scale.set(1 + 0.4 * low, 1 + 1.6 * low + 1.4 * p.hurt + 1.0 * hit + 0.6 * spat * Math.abs(Math.sin(p.t * 9 + i)), 1);
        b.top.rotation.z = Math.sin(p.t * 3 + i) * 0.14 * (1 + p.move) + 0.3 * hit;
        if (p.death > 0) {
          // They tear apart and go flat, each on its own side.
          b.body.position.x += side * ease(p.death / 0.4) * 0.34;
          b.mouth.scale.setScalar(Math.max(0.001, 1 - ease((p.death - 0.05) / 0.15)));
        }
        splat(b.body, p.death);
      });
    },
  };
};
