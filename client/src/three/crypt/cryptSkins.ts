import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ease, HIT, span, type MobBuilder, type MobKit } from '../mobs/mobKit.ts';
import type { MobKind } from '../mobs/mobTypes.ts';
import urn from './urnling.json?raw';
import gutter from './gutterling.json?raw';
import book from './biteBook.json?raw';
import spirit from './inkSpirit.json?raw';

// tools/crypt-skins.mjs produces a single rigid-weight skin. Compared frame by frame with the old models (28 Dec): the Urnling and the
// Gutterling strike and fall bigger; the skeleton stays, its cleaver tells the blow far better than Codex's stack of skulls did.
function skin(raw: string, scale: number, height: number, radius: number, contactFrame: number, pace: number, tone: number): MobBuilder {
  let template: THREE.SkinnedMesh | undefined;
  return kit => {
    if (!template) {
      template = new THREE.ObjectLoader().parse(JSON.parse(raw)) as THREE.SkinnedMesh;
      const geo = template.geometry;
      // The mobs carry their own light (mobGlow.ts): pale stone and bone burned out to white under it, so their own colours lie lower.
      const color = geo.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * tone, color.getY(i) * tone, color.getZ(i) * tone);
      geo.setAttribute('aLid', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    }
    const body = clone(template) as THREE.SkinnedMesh;
    body.material = kit.mats.lit;
    body.userData.layer = 'lit';
    body.scale.setScalar(scale);
    body.frustumCulled = false;
    kit.pose.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const clip = (name: string) => mixer.clipAction(THREE.AnimationClip.findByName(body.animations, name)!);
    const idle = clip('idle'), walk = clip('walk'), attack = clip('attack'), death = clip('death');
    const contact = contactFrame / 24;
    const strikeS = attack.getClip().duration - contact;
    const deathS = death.getClip().duration;
    let active: THREE.AnimationAction | undefined;
    let last = 0, stride = 0;
    const play = (action: THREE.AnimationAction, time: number) => {
      if (active !== action) {
        active?.stop();
        active = action.play();
        action.paused = true;
      }
      action.time = time;
      mixer.update(0);
    };
    return {
      height, radius, tell: 'butter', strikeS, deathS,
      animate(p) {
        const dt = THREE.MathUtils.clamp(p.t - last, 0, 0.1);
        last = p.t;
        if (p.death) play(death, Math.min(1, p.death / 0.86) * deathS);
        else if (p.strike >= HIT) play(attack, contact + strikeS * (p.strike - HIT) / (1 - HIT));
        else if (p.strike || p.windup) {
          // Reserve the last 110 ms of the tell for the swing into contact.
          const gather = contact - 0.11;
          play(attack, p.strike ? gather + 0.11 * p.strike / HIT : gather * p.windup);
        } else if (p.move > 0.04 && p.sleep < 0.5) {
          stride = (stride + dt * Math.min(2.4, p.move * 1.2 / pace)) % walk.getClip().duration;
          play(walk, stride);
        } else play(idle, p.t % idle.getClip().duration);
      },
    };
  };
}

export const cryptSkins: Partial<Record<MobKind, MobBuilder>> = {
  bog_slime: skin(urn, 1.32, 1.1, 0.42, 14, 0.48, 0.7),
  ash_bowman: skin(gutter, 1, 1.1, 0.5, 12, 0.23, 0.4),
};

// ---------- LIBRARY FOES (28 Dec): the Biting Book and the Ink Spirit. The same single skin, but posed by the rule itself instead of a fixed
// contact frame: the book's snap lasts as long as its flight, and the ink leaves the quill and comes down on the spot the rule chose. ----------

/** Which points are an eye (their colour) and the height they fold onto when it sleeps (mobGlow.ts aLid; in the space of their bone). */
interface Lids { bone: string; y: number; colors: readonly string[] }

/** One loaded skin, shared by every copy: a function that puts a copy in a kit and plays its clips. */
function actor(raw: string, scale: number, tone: number, lids: Lids) {
  let template: THREE.SkinnedMesh | undefined;
  const load = (): THREE.SkinnedMesh => {
    const t = new THREE.ObjectLoader().parse(JSON.parse(raw)) as THREE.SkinnedMesh;
    const color = t.geometry.getAttribute('color') as THREE.BufferAttribute;
    const joint = t.geometry.getAttribute('skinIndex');
    const eye = lids.colors.map((c) => new THREE.Color(c));
    const lid = new Float32Array(color.count * 2);
    const c = new THREE.Color();
    for (let i = 0; i < color.count; i++) {
      c.fromBufferAttribute(color, i);
      if (t.skeleton.bones[joint.getX(i)]!.name === lids.bone && eye.some((q) => Math.abs(q.r - c.r) + Math.abs(q.g - c.g) + Math.abs(q.b - c.b) < 0.02)) lid.set([lids.y, 1], i * 2);
      color.setXYZ(i, c.r * tone, c.g * tone, c.b * tone);
    }
    t.geometry.setAttribute('aLid', new THREE.BufferAttribute(lid, 2));
    return t;
  };
  return (kit: MobKit) => {
    template ??= load();
    const body = clone(template) as THREE.SkinnedMesh;
    body.material = kit.mats.lit;
    body.userData.layer = 'lit';
    body.scale.setScalar(scale);
    body.frustumCulled = false;
    kit.pose.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const actions = new Map(body.animations.map((a) => [a.name, mixer.clipAction(a)]));
    let active: THREE.AnimationAction | undefined;
    return {
      body,
      bone: (name: string): THREE.Object3D => body.getObjectByName(name)!,
      /** Clip `name` at share `k` 0..1 of its length (the first key lies one frame in). */
      play(name: string, k: number): void {
        const action = actions.get(name)!;
        if (active !== action) {
          active?.stop();
          active = action.play();
          action.paused = true;
        }
        action.time = 1 / 24 + THREE.MathUtils.clamp(k, 0, 1) * (action.getClip().duration - 1 / 24);
        mixer.update(0);
      },
    };
  };
}

/** The clock of a flinch: it starts when the hurt jumps up and plays the whole clip, longer than the flash. */
function flinch(): (p: { t: number; hurt: number }) => number {
  let last = 0;
  let at = -9;
  return (p) => {
    if (p.hurt > last + 0.2) at = p.t;
    last = p.hurt;
    return (p.t - at) / 0.5;
  };
}

const BOOK_SCALE = 1.35;
/** How high it flutters over its own clip (units). */
const BOOK_LIFT = 0.3;
const SNAP_S = 0.36;
const bookSkin = actor(book, BOOK_SCALE, 0.72, { bone: 'Kaak', y: 0.129, colors: ['#ffedbb', '#231933', '#ffffff'] });
const biteBook: MobBuilder = (kit) => {
  const { body, bone, play } = bookSkin(kit);
  const band = bone('Band');
  const jaw = bone('Kaak');
  const wings = [bone('Blad1'), bone('Blad-1')];
  const shut = new THREE.Quaternion();
  const folded = [-1, 1].map((s) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * -0.22)));
  const hurt = flinch();
  let last = 0;
  let beat = 0;
  let flying = -9; // when the snap began, and when it was last seen flying
  let flown = -9;
  return {
    height: 1.12, radius: 0.42, tell: 'red', deathS: 1, strikeS: 0.4, flinch: true,
    animate(p) {
      if (p.t < last) beat = 0; // the clock started over
      const dt = THREE.MathUtils.clamp(p.t - last, 0, 0.1);
      last = p.t;
      beat = (beat + dt * (0.5 + 0.45 * p.move)) % 1;
      const pain = hurt(p);
      const after = p.t - flown;
      let lift = BOOK_LIFT;
      if (p.death > 0) {
        play('death', p.death / 0.84);
        lift *= 1 - ease(p.death / 0.5);
      } else if (p.rush > 0) {
        // The whole flight with its mouth wide open; it shuts when the flight ends (on you, or on nothing).
        if (p.t - flown > 0.15) flying = p.t;
        flown = p.t;
        play('attack', 0.25 + 0.1 * span(p.t - flying, 0, 0.08));
        lift = 0.16;
      } else if (p.windup > 0 || (p.strike > 0 && p.strike < HIT)) play('attack', 0.25 * ease(p.strike > 0 ? 1 : p.windup / 0.75));
      else if (after < SNAP_S) {
        play('attack', 0.47 + 0.53 * (after / SNAP_S));
        lift = 0.16 + (BOOK_LIFT - 0.16) * span(after, 0.12, SNAP_S);
      } else if (pain < 1) play('hit', pain);
      else play('idle', beat);
      if (p.sleep > 0) {
        // Asleep it is a shut book on the floor.
        const k = ease(p.sleep);
        band.position.y += (-0.112 - band.position.y) * k;
        band.quaternion.slerp(shut, k);
        jaw.quaternion.slerp(shut, k);
        wings.forEach((w, i) => w.quaternion.slerp(folded[i]!, k));
        lift *= 1 - k;
      }
      body.position.y = lift;
    },
  };
};

const INK_SCALE = 1.32;
/** The attack clip: the quill lets go here, and the blot is down here (shares of its length). */
const INK_GOES = 0.37;
const INK_LANDS = 0.9;
/** The last part of the wind-up in which the swing runs (mobs/wire.ts SWING_MS of its 1200). */
const INK_SWING = 0.09;
const spiritSkin = actor(spirit, INK_SCALE, 0.85, { bone: 'Pluim', y: 0.243, colors: ['#ffcf53', '#100f30', '#ffffff'] });
const inkSpirit: MobBuilder = (kit) => {
  const { bone, play } = spiritSkin(kit);
  const blot = bone('Spat');
  const tip = blot.position.clone();
  const ghost = bone('Pluim');
  const hurt = flinch();
  return {
    height: 1.05, radius: 0.36, tell: 'dusk', deathS: 1, strikeS: 0.35, flinch: true,
    animate(p) {
      const pain = hurt(p);
      // From the first sign to the landing is one movement: the ink is down when the rule says so.
      const k = p.strike > 0 && p.strike < HIT ? 1 - INK_SWING * (1 - p.strike / HIT) : p.strike >= HIT ? 0 : p.windup;
      if (p.death > 0) play('death', p.death / 0.84);
      else if (k > 0) play('attack', k * INK_LANDS);
      else if (p.strike >= HIT) play('attack', INK_LANDS + (1 - INK_LANDS) * ((p.strike - HIT) / (1 - HIT)));
      else if (pain < 1) play('hit', pain);
      else play('idle', (p.t / 2) % 1);
      const fly = k > 0 && p.death === 0 && p.reach > 0 ? (k * INK_LANDS - INK_GOES) / (INK_LANDS - INK_GOES) : -1;
      if (fly > 0) {
        blot.position.set(tip.x * (1 - fly), tip.y + (0.05 - tip.y) * fly + Math.sin(fly * Math.PI) * 0.42, tip.z + (p.reach / INK_SCALE - tip.z) * fly);
        blot.scale.setScalar(1.5 * span(fly, 0, 0.15));
      } else blot.scale.setScalar(1e-4);
      // Asleep it has sunk into its pot.
      if (p.sleep > 0) ghost.scale.y *= 1 - 0.45 * ease(p.sleep);
    },
  };
};

cryptSkins.bite_book = biteBook;
cryptSkins.ink_spirit = inkSpirit;
