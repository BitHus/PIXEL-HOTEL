import * as THREE from 'three';
import fox from '../../assets/models/playground/pet-vosje.glb?url';
import hedgehog from '../../assets/models/playground/pet-egel.glb?url';
import { oneSkin } from '../models/oneSkin.ts';
import { contactShadow } from '../people/contactShadow.ts';

// The east entrance is in the extended woods, away from the original pond gate.
// `petOut` = the pet walking with you: with your own fox along, the park's fox stays away (never two of them).
export function parkAnimals(group: THREE.Group, gateX: number, gateZ: number, petOut: () => string | null = () => null) {
  let disposed = false;
  const residents: { tick(dt: number, happy: boolean): void; dispose(): void }[] = [];
  let greeting = 2;
  async function add(url: string, side: number) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    if (disposed) return;
    const { scene, animations } = await new GLTFLoader().loadAsync(url);
    const release = () => {
      scene.removeFromParent();
      scene.traverse((m) => {
        if (m instanceof THREE.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    };
    if (disposed) return release();
    oneSkin(scene);
    const mixer = new THREE.AnimationMixer(scene);
    const clip = (name: string) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)!);
    const idle = clip('idle'), move = clip('move'), happy = clip('happy');
    let action = idle.play();
    const shadow = contactShadow();
    shadow.scale.setScalar(url === fox ? 0.62 : 0.39);
    scene.scale.setScalar(1.32);
    group.add(scene, shadow);
    let elapsed = side < 0 ? 0 : 6;
    let yaw = -side * 1.15;
    residents.push({
      tick(dt, reacting) {
        scene.visible = shadow.visible = url !== fox || petOut() !== 'pet_fox';
        if (!scene.visible) return;
        if (!reacting) elapsed = (elapsed + dt) % 14;
        const outward = elapsed >= 7;
        const step = Math.min(1, Math.max(0, ((elapsed % 7) - 2) / 2));
        const walking = step > 0 && step < 1;
        const next = reacting ? happy : walking ? move : idle;
        if (next !== action) {
          action.fadeOut(0.18);
          action = next.reset().fadeIn(0.18).play();
        }
        const target = reacting ? -side * 1.15 : walking ? side * (outward ? 1 : -1) * Math.PI / 2 : -side * 0.72;
        yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * Math.min(1, dt * 12);
        scene.rotation.y = yaw;
        const offset = (outward ? step : 1 - step) * (url === fox ? 1.2 : 0.78);
        scene.position.set(gateX + side * (0.95 + offset), 0, gateZ - 1.32);
        shadow.position.copy(scene.position);
        shadow.position.y = 0.02;
        mixer.update(dt);
      },
      dispose() {
        mixer.stopAllAction();
        shadow.removeFromParent();
        release();
      },
    });
  }
  for (const [url, side] of [[fox, -1], [hedgehog, 1]] as const) {
    void add(url, side).catch((error) => console.warn('Park animal unavailable', error));
  }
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
