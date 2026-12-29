// THE GIANT TOAD (29 Dec): keeps the ladder shut on every 5th depth of the mine (the cave guardian; its rules, reward and Book count stay those of
// shared/src/dungeon/caveGuardian.ts, only the body is new: a big skeleton did not say "mine"). It hops after you, crouches low to warn you, leaps, and
// comes down flat on the circle on the floor. Its file is fetched on the floor before it; until it is in (or without a net) the skeleton stands there.
import * as THREE from 'three';
import { type BeastFile, BeastRig, loadBeast } from '../animals/beastRig.ts';
import { clamp01, ease, HIT, type MobBuilder } from '../mobs/mobKit.ts';
import { GUARDIAN_SCALE } from './mineGuardian.ts';

/** Its size before GUARDIAN_SCALE: with it the toad is as high as the doll and a good cell wide. */
export const TOAD_SIZE = 0.64;
/** Walking at full `move` the rule goes this fast (units a second; mobs/wire.ts livePose). */
const FULL_MOVE = 1.2;
/** The mobs carry a light of their own (mobs/mobGlow.ts): the picture lies a little lower. */
const TONE = 0.92;
/** The share of the warning it sits low, before it goes up; and how high it goes (units). */
const LOW = 0.72;
const LEAP = 0.75;

/** 0..1 how high it is off the floor: up at the end of the warning, down on the rule's moment. */
export function toadLeap(windup: number, strike: number): number {
  if (strike >= HIT) return 0;
  if (strike > 0) return 1 - (strike / HIT) ** 2;
  return windup > LOW ? Math.sin(((windup - LOW) / (1 - LOW)) * (Math.PI / 2)) : 0;
}

export function toadSkin(file: BeastFile): MobBuilder {
  file.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // What the mobs' materials read of every point (mobs/mobKit.ts).
    const n = o.geometry.getAttribute('position').count;
    if (!o.geometry.hasAttribute('color')) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true));
    if (!o.geometry.hasAttribute('aLid')) o.geometry.setAttribute('aLid', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  });
  return (kit) => {
    const rig = new BeastRig(file, 'giant-toad', TOAD_SIZE);
    const { lit } = kit.mats;
    rig.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      lit.map = (o.material as THREE.MeshStandardMaterial).map;
      o.material = lit;
      o.userData.layer = 'lit';
      o.frustumCulled = false;
    });
    lit.roughness = 0.75;
    lit.color.setScalar(TONE);
    kit.pose.add(rig.root);
    let last = 0;
    return {
      height: 1.25 * TOAD_SIZE, radius: 0.55 * TOAD_SIZE, tell: 'red', strikeS: 0.55, deathS: 0.7,
      animate(p) {
        const dt = THREE.MathUtils.clamp(p.t - last, 0, 0.1);
        last = p.t;
        const up = toadLeap(p.windup, p.strike);
        const land = p.strike >= HIT ? 1 - (p.strike - HIT) / (1 - HIT) : 0;
        const low = p.strike > 0 ? land : ease(clamp01(p.windup / 0.3)) * (1 - up);
        const fall = ease(clamp01(p.death / 0.6));
        // Stuck after a miss it sways on its feet: your turn.
        const reel = p.dazed * Math.sin(p.t * 5);
        rig.pose({
          speed: p.windup > 0 || p.strike > 0 || p.death > 0 ? 0 : (p.move * FULL_MOVE) / GUARDIAN_SCALE,
          crouch: low + p.dazed * 0.5,
          air: up * LEAP,
          tip: -0.3 * up * (p.strike > 0 ? 0 : 1) + 0.16 * land - 0.1 * low * (p.windup > 0 ? 1 : 0),
          look: p.dazed > 0 ? reel * 0.3 : Math.sin(p.t * 0.7) * 0.12 * (1 - p.move),
          nod: p.dazed * 0.3 + (p.windup > 0 ? -0.1 * low : 0),
          roll: fall * 2.6,
        }, dt, p.t);
        // The hard landing: wide and flat for a moment. Before the leap it swells (its throat full of air).
        const swell = low * (p.windup > 0 ? 0.05 + 0.02 * Math.sin(p.t * 30) : 0);
        kit.pose.scale.set(1 + 0.16 * land + swell, 1 - 0.22 * land + swell * 0.4, 1 + 0.16 * land + swell);
        if (fall > 0) kit.pose.position.y += Math.sin(fall * Math.PI) * 0.25 * TOAD_SIZE;
      },
    };
  };
}

let skin: MobBuilder | null = null;
let loading: Promise<void> | null = null;
export const toadReady = (): MobBuilder | null => skin;
/** Fetches it once; a failure is forgotten, so the next floor tries again. Never throws. */
export function loadToad(): Promise<void> {
  loading ??= loadBeast('giant-toad').then(
    (f) => void (skin = toadSkin(f)),
    (error: unknown) => {
      loading = null;
      console.warn('The giant toad is not here, the skeleton stands in', error);
    },
  );
  return loading;
}
