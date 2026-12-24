// MIMIC (after the sheet crypte.png, 24 Dec): closed it is the crypt's own chest, the same recipe (chestShape.ts); awake the lid stands ajar, two round
// eyes look out of the dark between two rows of blunt teeth and the tongue hangs over the rim. It has no legs: it hops, and claps at every landing.
// Wind-up = it rears back on its hind edge with the lid thrown wide open. Blow = it pounces and the lid slams shut on you. Death = it drops flat,
// the lid bangs open and the tongue rolls out.
import { blow, clamp01, ease, HIT, lerp, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { CHEST, CHEST_LOOKS, chestParts } from './chestShape.ts';
import { leap } from './oozes.ts';
import { BONE_LIT } from './undead.ts';

const FLESH: Tint = ['crimson', 'plum', 0.4];
const TONGUE: Tint = ['crimson', 'rose', 0.35];
const TONGUE_LIT: Tint = ['rose', 'silver', 0.1];
const RATE = 1.9;

/** hidden 1 = a closed chest. twitch lifts the lid a crack (and shows a sliver of teeth and the eyes). */
export const mimic: MobBuilder = (k) => {
  const { h, d } = CHEST;
  k.grade = k.round = true;
  const base = k.joint(k.pose, 'base');
  const lid = k.joint(base, 'lid', 0, h, -d / 2);
  chestParts(k, base, lid, CHEST_LOOKS.wooden);
  // ---- the mouth
  const gums = k.joint(base, 'gums', 0, h, 0);
  k.box(gums, 0.54, 0.024, 0.36, FLESH, 0, 0.008, 0, { r: 0, outline: false });
  for (const [x, z, t] of [[-0.235, 0.15, 0.13], [-0.12, 0.17, 0.09], [0.12, 0.17, 0.09], [0.235, 0.15, 0.13], [-0.25, 0, 0.09], [0.25, 0, 0.09]] as const) k.spike(gums, 0.042, t, BONE_LIT, x, 0.012, z, { sides: 6, outline: false });
  const fangs = k.joint(lid, 'fangs');
  k.box(fangs, 0.54, 0.02, 0.36, FLESH, 0, -0.002, d / 2, { r: 0, outline: false });
  for (const [x, t] of [[-0.18, 0.13], [-0.06, 0.09], [0.06, 0.09], [0.18, 0.13]] as const) k.spike(fangs, 0.044, t, BONE_LIT, x, -0.006, d / 2 + 0.165, { rot: [Math.PI, 0, 0], sides: 6, outline: false });
  const eyes = k.joint(gums, 'eyes', 0, 0.075, 0.02);
  for (const s of [-1, 1]) k.lump(eyes, 0.16, 0.16, 0.14, ['silver', 'white', 0.7], s * 0.105, 0, 0, { seg: [10, 6], n: 2, outline: false });
  const pupils = k.joint(eyes, 'pupils');
  k.ovals(pupils, 0, 0.066, 0.1, 0.075, 0.1);
  const tongue = k.joint(gums, 'tongue', 0, 0.025, 0.06);
  const flesh = { outline: false, to: TONGUE_LIT, n: 2.6, seg: [8, 5] } as const;
  k.lump(tongue, 0.2, 0.06, 0.2, TONGUE, 0, 0, 0.08, flesh);
  const tip = k.joint(tongue, 'tip', 0, 0, 0.16);
  k.lump(tip, 0.19, 0.055, 0.2, TONGUE, 0, 0, 0.075, flesh);
  const lick = k.joint(tip, 'lick', 0, 0, 0.15);
  k.lump(lick, 0.165, 0.05, 0.19, TONGUE, 0, 0, 0.065, flesh);

  const DEATH = 0.95;
  return {
    height: 0.95, radius: 0.45, tell: 'red', deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const awake = 1 - ease(p.hidden);
      const b = blow(p);
      const [w, hit, jar] = [b.w * awake, b.hit * awake, b.jar * awake];
      const m = p.move * awake * (1 - w) * (1 - hit);
      const calm = (1 - m) * (1 - w) * (1 - hit) * awake;
      const hop = leap(p.t, RATE);
      const dead = p.death > 0 ? ease(p.death / 0.4) : 0;
      const twitch = p.twitch * (1 - awake);
      const pounce = p.strike > 0 && p.strike < HIT ? Math.sin((p.strike / HIT) * Math.PI) * awake : 0;
      // The lid breathes when it stands, gapes in the air and claps on landing.
      const ajar = 0.5 + Math.sin(p.t * 2.3) * 0.05 * calm + Math.max(0, Math.sin(p.t * 1.1) - 0.8) * 1.4 * calm + (hop.up * 0.45 - 0.28 * Math.max(0, -hop.stretch)) * m + 0.35 * p.hurt + 0.2 * p.dazed;
      lid.rotation.x = -(ajar * awake * (1 - w) * (1 - hit) + (1.4 + Math.sin(p.t * 24) * 0.04) * w + 0.22 * twitch + 0.04 * hit + 0.3 * jar);

      base.rotation.x = -0.5 * w + (0.16 * hop.stretch - 0.1 * hop.up) * m + 0.16 * hit - 0.28 * p.hurt * awake;
      base.rotation.z = Math.sin(p.hurt * 12) * 0.2 * p.hurt * awake + Math.sin(p.t * RATE * Math.PI) * 0.1 * hop.up * m + Math.sin(p.t * 1.7) * 0.025 * calm + Math.sin(p.t * 5) * 0.12 * p.dazed * awake;
      base.rotation.y = Math.sin(p.t * 0.8) * 0.14 * calm;
      // It squeezes a little, like a chest of dough: never more than a tenth.
      const tall = 1 + (0.09 * hop.stretch * m + 0.05 * w - 0.12 * hit * jar - 0.06 * hit + 0.02 * Math.sin(p.t * 2.3) * calm);
      base.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
      // It turns on its own edges: tilted, the lowest edge still stands on the floor.
      base.position.y = Math.abs(Math.sin(base.rotation.x)) * (d / 2) + Math.abs(Math.sin(base.rotation.z)) * (CHEST.w / 2) + hop.up * 0.24 * m + 0.26 * pounce;
      base.position.z += -0.1 * w + 0.36 * hit - 0.08 * p.hurt * awake;
      base.position.x += tremble(p.windup, p.t) * awake;

      gums.visible = fangs.visible = awake > 0.05 || twitch > 0.2;
      tongue.visible = awake > 0.3 && hit < 0.6;
      eyes.visible = awake > 0.3 || twitch > 0.35;
      eyes.scale.set(1 + 0.2 * w, Math.max(0.15, (1 + 0.25 * w - 0.6 * p.hurt - 0.5 * hit) * (Math.sin(p.t * 1.7) > 0.97 ? 0.15 : 1) * Math.min(1, -lid.rotation.x * 2.3)), 1 + 0.2 * w); // they duck under a closing lid
      eyes.position.y += 0.05 * w;
      eyes.rotation.x = -0.12 + 0.75 * w;
      pupils.position.x += Math.sin(p.t * 1.3) * 0.02 * calm;
      // The tongue hangs over the rim, swings behind the hop and curls up to strike.
      tongue.rotation.x = 0.05 + Math.sin(p.t * 4) * 0.05 - 0.4 * w - 0.2 * hop.up * m;
      tip.rotation.x = 0.75 + Math.sin(p.t * 4 + 1) * 0.12 - 1.1 * w - 0.5 * hop.up * m;
      tip.rotation.y = Math.sin(p.t * 3.3) * 0.18 * (1 - w);
      lick.rotation.x = 0.55 + Math.sin(p.t * 4 + 2) * 0.2 - 1.4 * w - 0.4 * hop.up * m;
      if (p.death > 0) {
        // It drops flat, the lid bangs right open, one last breath, and the tongue lies on the floor.
        const bang = clamp01((p.death - 0.3) / 0.16);
        base.position.y *= 1 - clamp01(p.death / 0.3) ** 2;
        base.position.y += Math.sin(bang * Math.PI) * 0.05;
        base.rotation.x *= 1 - dead;
        base.rotation.z = 0.08 * Math.sin(bang * Math.PI);
        lid.rotation.x = lerp(lid.rotation.x, -2.05 + 0.3 * Math.sin(bang * Math.PI), ease(p.death / 0.36));
        tongue.rotation.x = lerp(tongue.rotation.x, 0.12, dead);
        tip.rotation.x = lerp(tip.rotation.x, 1.35, dead);
        tip.rotation.y *= 1 - dead;
        lick.rotation.x = lerp(lick.rotation.x, 0.1, dead);
        eyes.scale.y = Math.max(0.12, 1 - dead);
      }
    },
  };
};
