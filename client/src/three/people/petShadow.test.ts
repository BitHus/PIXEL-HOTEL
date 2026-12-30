import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FAINT_SHADOW, faintShadow, sunCasts } from './petShadow.ts';

describe('the shadow of a small animal (owner 30 Dec: the game itself already gives shadow)', () => {
  it('the scene decides: a casting light = its own shadow, none (Low quality, a weak light) = the faint disc', () => {
    const scene = new THREE.Scene();
    const dog = scene.add(new THREE.Group()).children[0]!;
    expect(sunCasts(dog, 0)).toBe(false);
    const sun = new THREE.DirectionalLight('white', 2);
    sun.castShadow = true;
    scene.add(sun);
    expect(sunCasts(dog, 500)).toBe(false); // searched once a second, not every frame
    expect(sunCasts(dog, 1001)).toBe(true);
    sun.castShadow = false; // the player picks Low
    expect(sunCasts(dog, 1002)).toBe(false);
    sun.castShadow = true;
    expect(sunCasts(dog, 1003)).toBe(true);
    sun.intensity = 0.05;
    expect(sunCasts(dog, 1004)).toBe(false);
  });
  it('the disc is faint, and leaves the dolls\' own material alone', () => {
    const a = faintShadow();
    expect(a.material.opacity).toBe(FAINT_SHADOW);
    expect(faintShadow().material).not.toBe(a.material);
  });
});
