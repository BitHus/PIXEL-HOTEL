// LW1 MEADOW LIFE 3D: the flag reader, the geometry costs the budget counts with, draw calls by day / night, off = nothing.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeRealm, findSpawn, newRealm, REALM_LIFE_ENABLED } from '@pixel-hotel/shared';
import { LIFE_GEOS, RealmLife3d, realmLifeOn, trisOf } from './realmLife3d.ts';
import { LIFE_BUDGET, LIFE_TRIS } from './realmLifePlan.ts';

describe('LW1 meadow life 3D', () => {
  it('?life=1 / ?life=0 win over the config flag', () => {
    expect(realmLifeOn('?life=1')).toBe(true);
    expect(realmLifeOn('?life=0')).toBe(false);
    expect(realmLifeOn('')).toBe(REALM_LIFE_ENABLED);
    expect(realmLifeOn('?x=1&life=1')).toBe(true);
  });

  it('the geometries cost what the budget counts', () => {
    expect(trisOf(LIFE_GEOS.wing)).toBe(LIFE_TRIS.wing);
    expect(trisOf(LIFE_GEOS.body)).toBe(LIFE_TRIS.body);
    expect(trisOf(LIFE_GEOS.firefly)).toBe(LIFE_TRIS.firefly);
  });

  it('on: by day wings + bodies (2 calls), by night fireflies (1 call); reduced motion still draws', () => {
    const g = decodeRealm(newRealm(4242, undefined, 2));
    const s = findSpawn(g);
    const v = new RealmLife3d(new THREE.Scene(), true);
    v.set(g);
    const feet = { x: s.x + 0.5, z: s.z + 0.5 };
    v.update(1, feet, false, null, false);
    const day = v.stats();
    expect(day.on).toBe(true);
    expect(day.butterflies + day.dragonflies).toBeGreaterThan(0);
    expect(day.shown).toBe(day.butterflies + day.dragonflies);
    expect(day.calls).toBe(2);
    v.update(2, feet, false, null, true);
    expect(v.stats().shown).toBe(day.shown);
    v.update(3, feet, true, null, false);
    const night = v.stats();
    expect(night.fireflies).toBeGreaterThan(0);
    expect(night.butterflies + night.dragonflies).toBe(0);
    expect(night.calls).toBe(1);
    expect(night.calls).toBeLessThanOrEqual(LIFE_BUDGET.calls);
    // Nothing in view: nothing drawn, no calls.
    v.update(4, feet, true, () => false, false);
    expect(v.stats().shown).toBe(0);
    expect(v.stats().calls).toBe(0);
  });

  it('off: nothing is picked or drawn', () => {
    const g = decodeRealm(newRealm(4242, undefined, 2));
    const scene = new THREE.Scene();
    const v = new RealmLife3d(scene, false);
    v.set(g);
    v.update(1, { x: 0, z: 0 }, false, null, false);
    expect(v.stats()).toMatchObject({ on: false, shown: 0, calls: 0 });
    expect(scene.getObjectByName('realmLife')!.visible).toBe(false);
  });
});
