// LW3 DAILY WILD FINDS 3D: one instanced mesh (1 call), off = nothing asked, a tap walks then digs, a found says the haul, Action repeats.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { DailyFindView, GameAPI, RealmFindResult } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { createRealmFinds3d } from './realmFinds3d.ts';
import { FIND_MODELS } from './realmFindsPlan.ts';

const VIEWS: DailyFindView[] = [
  { spot: { id: '10,20', x: 10, y: 5, z: 20, kind: 'crate' }, name: 'Washed-up crate' },
  { spot: { id: '30,40', x: 30, y: 6, z: 40, kind: 'nest' }, name: 'Bird nest' },
];

function setup(answers: RealmFindResult[], on = true) {
  let views = [...VIEWS];
  const api = {
    getRealmFinds: vi.fn(async () => views),
    realmDailyFind: vi.fn(async () => {
      const r = answers.shift()!;
      if (r.kind === 'found') views = views.filter((v) => v.spot.id !== r.spot.id);
      return r;
    }),
  } as unknown as GameAPI;
  const said: string[] = [];
  const toast = ((t: string) => said.push(String(t))) as unknown as Toast;
  const walks: (() => void)[] = [];
  const dug = vi.fn();
  const f = createRealmFinds3d({
    api,
    parent: new THREE.Scene(),
    toast,
    // Each find's middle lands at (x * 10, z * 10) on screen.
    toScreen: (p) => ({ x: (p.x - 0.5) * 10, y: (p.z - 0.5) * 10 }),
    now: () => 86_400_000 * 20_000,
    follow: (_path, arrived) => walks.push(arrived),
    faceTo: () => {},
    dug,
    active: () => true,
    on,
  });
  return { f, api, said, walks, dug };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('LW3 daily finds 3D', () => {
  it('off: never asks, never draws, never takes a press', async () => {
    const { f, api } = setup([], false);
    f.update(1, null, false);
    await tick();
    expect(api.getRealmFinds).not.toHaveBeenCalled();
    expect(f.press({ x: 100, y: 200 })).toBe(false);
    expect(f.stats().calls).toBe(0);
  });

  it('on: loads on the first frame, draws all finds in ONE instanced mesh', async () => {
    const { f } = setup([]);
    f.update(0, null, false);
    await tick();
    f.update(1, null, false);
    const s = f.stats();
    expect(s.finds).toBe(2);
    expect(s.calls).toBe(1);
    expect(s.parts).toBe(FIND_MODELS.crate.length + FIND_MODELS.nest.length);
    expect(f.group.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(1);
  });

  it('culled finds are neither drawn nor tappable', async () => {
    const { f } = setup([]);
    f.update(0, null, false);
    await tick();
    f.update(1, (box) => box.max.x <= 30, false); // only the crate's chunk in view
    expect(f.stats().shown).toBe(1);
    expect(f.press({ x: 300, y: 400 })).toBe(false); // the nest
  });

  it('a tap far away walks there, then digs on arrival; found = the haul line + dug + asked again', async () => {
    const found: RealmFindResult = { kind: 'found', spot: VIEWS[0]!.spot, name: 'Washed-up crate', items: { wood: 2 }, decor: null, gains: [] };
    const { f, api, said, walks, dug } = setup([{ kind: 'walk', path: [{ x: 9, y: 6, z: 20 }] }, found]);
    f.update(0, null, false);
    await tick();
    f.update(1, null, false);
    expect(f.press({ x: 102, y: 198 })).toBe(true);
    await tick();
    expect(walks).toHaveLength(1);
    walks[0]!();
    await tick();
    await tick();
    expect(api.realmDailyFind).toHaveBeenCalledTimes(2);
    expect(said[0]).toMatch(/^Washed-up crate: \+2 /);
    expect(dug).toHaveBeenCalledTimes(1);
    f.update(2, null, false);
    expect(f.stats().finds).toBe(1);
  });

  it('Action on a find column digs it; a repeat on the dug column right after is swallowed', async () => {
    const found: RealmFindResult = { kind: 'found', spot: VIEWS[1]!.spot, name: 'Bird nest', items: {}, decor: null, gains: [] };
    const { f, api } = setup([found]);
    f.update(0, null, false);
    await tick();
    expect(f.punch({ x: 30, y: 9, z: 40 }, false)).toBe(false); // not the ground or the cell above
    expect(f.punch({ x: 30, y: 6, z: 40 }, false)).toBe(true);
    await tick();
    await tick();
    expect(api.realmDailyFind).toHaveBeenCalledTimes(1);
    expect(f.punch({ x: 30, y: 6, z: 40 }, true)).toBe(true);
    expect(f.punch({ x: 31, y: 6, z: 40 }, true)).toBe(false);
  });
});
