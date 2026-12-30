import * as THREE from 'three';
import { expect, it, vi } from 'vitest';

vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync = async (url: string) => {
      const scene = new THREE.Group();
      scene.name = url;
      return { scene, animations: ['idle', 'move', 'happy', 'walk', 'sit'].map((n) => new THREE.AnimationClip(n, 1, [])) };
    };
  },
}));
const { parkAnimals } = await import('./parkAnimals.ts');

it('28 DEC: with your own fox along the park has no second one; the hedgehog stays', async () => {
  const group = new THREE.Group();
  let pet: string | null = null;
  const animals = parkAnimals(group, 0, 0, () => pet);
  await vi.waitFor(() => expect(group.children.filter((c) => /pet-fox|egel/.test(c.name))).toHaveLength(2));
  const seen = (): string[] => {
    animals.update(0.016, true);
    return group.children.filter((c) => c.visible && /pet-fox|egel/.test(c.name)).map((c) => (/pet-fox/.test(c.name) ? 'fox' : 'hedgehog')).sort();
  };
  expect(seen()).toEqual(['fox', 'hedgehog']);
  pet = 'pet_fox';
  expect(seen()).toEqual(['hedgehog']);
  pet = 'pet_kiwi';
  expect(seen()).toEqual(['fox', 'hedgehog']);
});
