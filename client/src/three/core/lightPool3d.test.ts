import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { assignSlots, FADE_S, LightPool3d, lightScore, topKeys } from './lightPool3d.ts';

describe('light pool helpers', () => {
  const src = (key: string, x: number, z: number, intensity = 2, range = 4) => ({ key, x, z, intensity, range });
  it('topKeys picks the lights that matter most to the view, best first; lights that are off never count', () => {
    const s = [src('far', 10, 0), src('near', 1, 0), src('mid', 0, 3), src('off', 0, 0, 0), src('lamp', 6, 0, 9, 11)];
    expect(topKeys(s, 0, 0, 2)).toEqual(['lamp', 'near']);
    expect(topKeys(s, 0, 0, 9)).toEqual(['lamp', 'near', 'mid', 'far']);
    expect(topKeys(s, 0, 0, 0)).toEqual([]);
  });
  it('lightScore fades with distance to a 5% floor', () => {
    expect(lightScore(src('a', 0, 0), 0, 0)).toBe(2);
    expect(lightScore(src('a', 100, 0), 0, 0)).toBeCloseTo(0.1);
    expect(lightScore(src('a', 0, 0, 0), 0, 0)).toBe(0);
  });
  it('assignSlots keeps a wanted source in its slot and fills freed slots in wanted order', () => {
    expect(assignSlots([null, null, null], ['a', 'b'])).toEqual(['a', 'b', null]);
    expect(assignSlots(['a', 'b', 'c'], ['c', 'd', 'a'])).toEqual(['a', 'd', 'c']);
    expect(assignSlots(['a', 'b'], [])).toEqual([null, null]);
  });
});

describe('LightPool3d', () => {
  const visiblePoint = (scene: THREE.Scene): THREE.PointLight[] => {
    const out: THREE.PointLight[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.PointLight && o.visible) out.push(o);
    });
    return out;
  };
  it('hides the scene lights, keeps a constant light count, fades slots in and follows the owner', () => {
    const scene = new THREE.Scene();
    const room = new THREE.Group();
    scene.add(room);
    const lights = Array.from({ length: 8 }, (_, i) => {
      const l = new THREE.PointLight(0xff8800, 3, 4, 1.6);
      l.position.set(i * 2, 1, 0);
      room.add(l);
      return l;
    });
    const shadowCaster = new THREE.PointLight(0xffffff, 1, 5);
    shadowCaster.castShadow = true;
    scene.add(shadowCaster);
    const pool = new LightPool3d(scene);
    pool.setSize(4);
    scene.updateMatrixWorld(true);
    let t = 1000;
    for (let i = 0; i < 40; i++) pool.update(0, 0, (t += 50));
    const shown = visiblePoint(scene);
    expect(shown).toHaveLength(5); // 4 pool slots + the shadow caster (never pooled)
    const slots = shown.filter((l) => l.name === 'lightPool');
    expect(FADE_S).toBeLessThan(1);
    expect(slots.map((l) => l.position.x).sort((a, b) => a - b)).toEqual([0, 2, 4, 6]);
    expect(slots.every((l) => l.intensity === 3)).toBe(true);
    // The owner flickers its (hidden) light: the slot follows. The owner shows it again: it is hidden before the draw.
    lights[0]!.intensity = 1.5;
    lights[0]!.visible = true;
    pool.update(0, 0, (t += 16));
    expect(lights[0]!.visible).toBe(false);
    expect(slots.some((l) => l.intensity === 1.5)).toBe(true);
    expect(visiblePoint(scene)).toHaveLength(5);
    // Off again: every light is back.
    pool.setSize(0);
    expect(visiblePoint(scene)).toHaveLength(9);
  });
  it('never swaps slots between two near-equal lights', () => {
    const scene = new THREE.Scene();
    const a = new THREE.PointLight(0xffffff, 2, 4);
    const b = new THREE.PointLight(0xffffff, 2, 4);
    a.position.set(-1, 1, 0);
    b.position.set(1, 1, 0);
    scene.add(a, b);
    const pool = new LightPool3d(scene);
    pool.setSize(1);
    scene.updateMatrixWorld(true);
    let t = 0;
    for (let i = 0; i < 20; i++) pool.update(-0.05, 0, (t += 50));
    const slot = visiblePoint(scene)[0]!;
    expect(slot.position.x).toBe(-1);
    // The focus moves just past the middle: a still has its slot (hysteresis).
    for (let i = 0; i < 20; i++) pool.update(0.05, 0, (t += 50));
    expect(slot.position.x).toBe(-1);
  });
});
