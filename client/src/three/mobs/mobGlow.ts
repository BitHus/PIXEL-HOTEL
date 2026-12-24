// C2 SEE WHAT YOU FIGHT (22 Dec, vault 'Crypt vechten opnieuw'): the mob materials carry their own small light, so an enemy never sinks
// into a dark floor. No lamp, no draw call: three uniforms per mob.
// - self: a floor under the brightness (the mob's OWN colours, not a wash);
// - rim: a pale edge, stronger on what faces up, so the silhouette stands off the stone behind it;
// - sleep: closes the eyes (the vertices of an eye part fold onto its middle line, attribute aLid) and turns the light half down.
// All 0 (the default: the mine, galleries) = the look from before.
import * as THREE from 'three';
import { finishHook } from '../models/finish.ts';

export interface MobGlow {
  self: { value: number };
  rim: { value: number };
  sleep: { value: number };
  /** The light of its baked lamps (models/finish.ts), 1 = full. */
  lamp: { value: number };
  /** The model went through the finish: set before the first draw. */
  finished: boolean;
}

/** Self light in the player's light / far outside it, and the rim's power. */
export const GLOW_SELF = { near: 0.2, far: 0.6 } as const;
export const GLOW_RIM = 0.6;
/** A sleeper keeps this share of its light. */
export const GLOW_ASLEEP = 0.5;

/** Pure: the self light of a mob `far` 0..1 out of the player's light, `sleep` 0..1 asleep. */
export function selfLight(far: number, sleep: number): number {
  const f = Math.min(1, Math.max(0, far));
  return (GLOW_SELF.near + (GLOW_SELF.far - GLOW_SELF.near) * f) * (1 - (1 - GLOW_ASLEEP) * Math.min(1, Math.max(0, sleep)));
}

const LID_VERTEX = '#include <begin_vertex>\n  transformed.y = mix(transformed.y, aLid.x, aLid.y * uMobSleep * 0.86);';

/** Hooks the uniforms into one mob's materials (lit, jelly: light + lids; glow: lids only). */
export function mobGlow(lit: readonly THREE.MeshStandardMaterial[], glow: THREE.MeshBasicMaterial): MobGlow {
  const u: MobGlow = { self: { value: 0 }, rim: { value: 0 }, sleep: { value: 0 }, lamp: { value: 1 }, finished: false };
  const lids = (sh: THREE.WebGLProgramParametersWithUniforms): void => {
    sh.uniforms.uMobSleep = u.sleep;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLid;\nuniform float uMobSleep;').replace('#include <begin_vertex>', LID_VERTEX);
  };
  for (const m of lit) {
    m.onBeforeCompile = (sh) => {
      lids(sh);
      if (u.finished) finishHook(sh, u.lamp);
      sh.uniforms.uMobSelf = u.self;
      sh.uniforms.uMobRim = u.rim;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uMobSelf;\nuniform float uMobRim;')
        .replace(
          '#include <opaque_fragment>',
          'vec3 mobN = normalize(vNormal);\n  float mobK = pow(1.0 - clamp(abs(dot(mobN, normalize(vViewPosition))), 0.0, 1.0), 2.0);\n  outgoingLight += diffuseColor.rgb * uMobSelf + mix(diffuseColor.rgb, vec3(0.8, 0.86, 1.0), 0.45) * mobK * (0.4 + 0.6 * max(0.0, mobN.y)) * uMobRim;\n#include <opaque_fragment>',
        );
    };
    m.customProgramCacheKey = () => (u.finished ? 'mobGlow1f' : 'mobGlow1');
  }
  glow.onBeforeCompile = lids;
  glow.customProgramCacheKey = () => 'mobLid1';
  return u;
}
