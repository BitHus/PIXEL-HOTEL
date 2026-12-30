import * as THREE from 'three';
import fox from '../../assets/models/pet-fox.glb?url';
import hedgehog from '../../assets/models/playground/pet-egel.glb?url';
import { oneSkin } from '../models/oneSkin.ts';
import { faintShadow, sunCasts } from '../people/petShadow.ts';

/** How one of the two rests, walks and greets: names of clips in its file. 30 Dec (owner: "the fox is odd, with that ball in its neck"): the
 *  old park fox was made of loose balls; it is now the pet fox's model, one skin, that sits down between its walks. */
interface Kind { url: string; side: number; size: number; shadow: number; walk: string; rest: string; happy: string; pace: number; hop: number; stroll: number }
const KINDS: readonly Kind[] = [
  { url: fox, side: -1, size: 1.12, shadow: 0.6, walk: 'walk', rest: 'sit', happy: 'idle', pace: 1.15, hop: 0.09, stroll: 1.2 },
  { url: hedgehog, side: 1, size: 1.32, shadow: 0.39, walk: 'move', rest: 'idle', happy: 'happy', pace: 1, hop: 0, stroll: 0.78 },
];

// The east entrance is in the extended woods, away from the original pond gate.
// `petOut` = the pet walking with you: with your own fox along, the park's fox stays away (never two of them).
export function parkAnimals(group: THREE.Group, gateX: number, gateZ: number, petOut: () => string | null = () => null) {
  let disposed = false;
  const residents: { tick(dt: number, happy: boolean): void; dispose(): void }[] = [];
  let greeting = 2;
  async function add(k: Kind) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    if (disposed) return;
    const { scene, animations } = await new GLTFLoader().loadAsync(k.url);
    const release = () => {
      scene.removeFromParent();
      scene.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        m.geometry.dispose();
        if (m instanceof THREE.SkinnedMesh) m.skeleton.dispose();
        for (const v of Object.values(m.material)) if (v instanceof THREE.Texture) v.dispose();
        m.material.dispose();
      });
    };
    if (disposed) return release();
    if (k.url === fox) scene.traverse((m) => { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; }); // its box is that of the unposed skin
    else {
      oneSkin(scene);
      scene.traverse((m) => { m.castShadow = true; }); // its one shadow (people/petShadow.ts)
    }
    const mixer = new THREE.AnimationMixer(scene);
    const clip = (name: string) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)!);
    const rest = clip(k.rest), move = clip(k.walk).setEffectiveTimeScale(k.pace), happy = clip(k.happy);
    let action = rest.play();
    const shadow = faintShadow();
    shadow.scale.setScalar(k.shadow);
    scene.scale.setScalar(k.size);
    group.add(scene, shadow);
    const { side } = k;
    let elapsed = side < 0 ? 0 : 6;
    let yaw = -side * 1.15;
    let hop = 0;
    residents.push({
      tick(dt, reacting) {
        scene.visible = k.url !== fox || petOut() !== 'pet_fox';
        shadow.visible = scene.visible && !sunCasts(shadow);
        if (!scene.visible) return;
        if (!reacting) elapsed = (elapsed + dt) % 14;
        const outward = elapsed >= 7;
        const step = Math.min(1, Math.max(0, ((elapsed % 7) - 2) / 2));
        const walking = step > 0 && step < 1;
        const next = reacting ? happy : walking ? move : rest;
        if (next !== action) {
          action.fadeOut(0.25);
          action = next.reset().fadeIn(0.25).play();
        }
        const target = reacting ? -side * 1.15 : walking ? side * (outward ? 1 : -1) * Math.PI / 2 : -side * 0.72;
        yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * Math.min(1, dt * 12);
        scene.rotation.y = yaw;
        // Glad to see you: a few small hops on the spot.
        hop = reacting ? hop + dt : 0;
        const offset = (outward ? step : 1 - step) * k.stroll;
        scene.position.set(gateX + side * (0.95 + offset), k.hop * Math.abs(Math.sin(hop * 7)), gateZ - 1.32);
        shadow.position.set(scene.position.x, 0.02, scene.position.z);
        mixer.update(dt);
      },
      dispose() {
        mixer.stopAllAction();
        shadow.removeFromParent();
        shadow.material.dispose();
        release();
      },
    });
  }
  for (const k of KINDS) void add(k).catch((error) => console.warn('Park animal unavailable', error));
  return {
    greet() { greeting = 2; },
    update(dt: number, reduced: boolean) {
      greeting = Math.max(0, greeting - dt);
      for (const resident of residents) resident.tick(reduced ? 0 : Math.min(dt, 0.1), !reduced && greeting > 0);
    },
    dispose() {
      disposed = true;
      for (const resident of residents) resident.dispose();
    },
  };
}
