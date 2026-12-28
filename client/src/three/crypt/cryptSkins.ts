import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { HIT, type MobBuilder } from '../mobs/mobKit.ts';
import type { MobKind } from '../mobs/mobTypes.ts';
import urn from './urnling.json?raw';
import gutter from './gutterling.json?raw';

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
