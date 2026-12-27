import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FurnitureItem, MachineState } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { BREW_RIM } from '../models/stations.ts';
import { dripAt, POKE_HITS, POKE_S, pumpFlow, pumpStroke, strike, swell, toward } from './stationWork.ts';
import { StationWork3d } from './stationWork3d.ts';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

describe('the curves of a workstation', () => {
  it('a tool rests, lifts, and is down at every hit; it ends at rest inside its time', () => {
    for (const id of ['anvil', 'prep_table']) {
      const hits = POKE_HITS[id]!;
      expect(strike(0, hits)).toBe(0);
      for (const h of hits) {
        expect(strike(h - 0.0001, hits)).toBeLessThan(0.01);
        expect(strike(h - 0.14, hits)).toBeGreaterThan(0.6);
      }
      expect(strike(POKE_S[id]!, hits)).toBeLessThan(0.02);
    }
  });

  it('the pump strokes three times, then the water dies away', () => {
    expect(pumpStroke(0)).toBe(0);
    for (const h of POKE_HITS.sink!) expect(pumpStroke(h)).toBeCloseTo(1, 5);
    expect(pumpFlow(0)).toBe(0);
    expect(pumpFlow(1)).toBe(1);
    expect(pumpFlow(POKE_S.sink!)).toBe(0);
  });

  it('bubbles and drops start small, and a drop never falls past its bowl', () => {
    expect(swell(0, 0, 1)).toBe(0);
    for (let t = 0; t < 4; t += 0.02) {
      expect(swell(t, 2, 1)).toBeLessThanOrEqual(1.2);
      const d = dripAt(t, 1.3, 0.2);
      if (d) expect(d.drop).toBeLessThan(0.2);
    }
    expect(toward(0.95, 1, 0.1, 0.5, false)).toBe(1);
    expect(toward(1, 1, 0.1, 0.5, false)).toBe(1);
    expect(toward(0, 1, 0, 0.5, true)).toBe(1);
  });
});

function room(types: string[]) {
  const group = new THREE.Group();
  const items = types.map((typeId, uid): FurnitureItem => ({ uid, typeId, roomId: 1, ownerId: 1, x: 0, y: 0, facing: 'down', onItemUid: null }));
  const models = items.map((i) => { const m = furnitureModel(i.typeId, 64, 32); group.add(m); return m; });
  const fading = new Set<number>();
  const states = new Map<number, MachineState>();
  const one = vi.fn(() => true);
  const sfx = vi.fn();
  const work = new StationWork3d({ view: { items, group, fadingUids: fading, model: (uid: number) => models[uid] } as never, particles: { one }, sfx, machines: () => states, prepping: () => new Set(), pouring: () => null });
  let t = 0;
  const run = (s: number) => { for (let i = 0; i < s * 20; i++) work.update((t += 50)); };
  const parts = (uid: number, kind: string) => models[uid]!.children.filter((c) => c.userData.work === kind);
  return { work, run, parts, states, fading, one, sfx, models };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('the stations of a room', () => {
  it('a stove and a tub have three states each: the tub open, shut at work, foaming when ready', () => {
    const r = room(['stove', 'brewing_barrel']);
    r.run(0.5);
    const rest = r.parts(0, 'lid')[0]!.position.clone();
    expect(r.parts(0, 'bubble').every((b) => !b.visible)).toBe(true);
    r.run(1);
    // An empty tub: the lid stands on the floor beside it, no airlock, nothing in the fill band.
    const tubLid = r.parts(1, 'lid')[0]!;
    expect(tubLid.position.y).toBeLessThan(0.5);
    expect(r.parts(1, 'airlock')[0]!.visible).toBe(false);
    expect(r.parts(1, 'level')[0]!.scale.y).toBeLessThan(0.15);
    r.states.set(0, 'cooking').set(1, 'cooking');
    r.run(2);
    expect(r.parts(0, 'lid')[0]!.position.distanceTo(rest)).toBeGreaterThan(0.3);
    expect(tubLid.position.y).toBeCloseTo(BREW_RIM, 5);
    expect(r.parts(1, 'airlock')[0]!.visible).toBe(true);
    expect(r.parts(1, 'foam').some((f) => f.visible)).toBe(false);
    r.states.set(0, 'ready').set(1, 'ready');
    r.run(2);
    // The stew stands open and still, the spoon in it.
    expect(r.parts(0, 'lid')[0]!.position.distanceTo(rest)).toBeGreaterThan(0.3);
    expect(r.parts(0, 'spoon')[0]!.visible).toBe(true);
    expect(r.parts(0, 'bubble').some((b) => b.visible)).toBe(false);
    expect(tubLid.position.y).toBeLessThan(0.5);
    expect(r.parts(1, 'foam').every((f) => f.visible)).toBe(true);
    expect(r.parts(1, 'level')[0]!.scale.y).toBeGreaterThan(0.9);
    r.states.clear();
    r.run(2);
    expect(r.parts(0, 'lid')[0]!.position.distanceTo(rest)).toBeLessThan(1e-6);
    expect(r.parts(0, 'spoon')[0]!.visible).toBe(false);
  });

  it('a tapped anvil strikes three times with sparks and lies still again', () => {
    const r = room(['anvil', 'stove']);
    r.run(0.3);
    expect(r.work.poke(1)).toBe(false);
    expect(r.work.poke(0)).toBe(true);
    r.run(3);
    expect(r.sfx).toHaveBeenCalledTimes(3);
    expect(r.one).toHaveBeenCalledTimes(30);
    expect(r.parts(0, 'bar')[0]!.visible).toBe(false);
  });

  it('draws all moving parts in one batch; a see-through piece draws its own', () => {
    const r = room(['stove', 'brewing_barrel', 'sink', 'prep_table', 'anvil', 'brick_oven', 'tap_stand']);
    r.run(0.3);
    const mesh = r.parts(1, 'lid')[0]!.children[0]!;
    expect(r.work.drawn?.visible).toBe(true);
    expect(mesh.layers.isEnabled(0)).toBe(false);
    r.fading.add(1);
    r.run(0.1);
    expect(mesh.layers.isEnabled(0)).toBe(true);
  });
});
