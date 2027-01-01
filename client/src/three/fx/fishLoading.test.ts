// What happens when a fish file is slow, broken or late (review 30 Dec): never a white fish for good, never a whole tank waiting on one file,
// and a stand-in always makes way for the real fish.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { GameAPI } from '@pixel-hotel/shared';
import type { RoomView3d } from '../room/roomView.ts';

type Answer = 'ok' | 'no picture' | 'error' | 'hangs';
const net = vi.hoisted(() => ({ answer: {} as Record<string, string>, asked: [] as string[], late: {} as Record<string, () => void> }));
vi.mock('three/addons/loaders/GLTFLoader.js', async () => {
  const T = await import('three');
  const scene = (map: boolean) => ({ scene: new T.Group().add(new T.Mesh(new T.BoxGeometry(1, 0.4, 0.2), new T.MeshStandardMaterial({ map: map ? new T.Texture() : null }))) });
  return {
    GLTFLoader: class {
      loadAsync(url: string): Promise<unknown> {
        const id = /([a-z_]+)\.glb/.exec(url)![1]!;
        net.asked.push(id);
        const a = net.answer[id] ?? 'ok';
        if (a === 'error') return Promise.reject(new Error('404'));
        if (a === 'hangs') return new Promise((yes) => (net.late[id] = () => yes(scene(true))));
        return Promise.resolve(scene(a === 'ok'));
      }
    },
  };
});
const set = (id: string, a: Answer): void => void (net.answer[id] = a);
const soon = async (ms = 0): Promise<void> => void (await vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  net.answer = {};
  net.asked.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('one fish file', () => {
  it('a picture that cannot be read is a failed load, and the next try can succeed', async () => {
    const f = await import('./fishModels3d.ts');
    set('mudfin', 'no picture');
    await expect(f.loadFish('mudfin')).rejects.toThrow('no picture');
    expect(f.fishLate('mudfin')).toBe(true);
    set('mudfin', 'ok');
    await f.loadFish('mudfin');
    expect((f.fishModel('mudfin')!.mat as THREE.MeshStandardMaterial).map).not.toBeNull();
  });
  it('a stalled download is given up, may be asked again, and is still welcome late', async () => {
    const f = await import('./fishModels3d.ts');
    const came: string[] = [];
    f.onFishIn((id) => came.push(id));
    set('mudfin', 'hangs');
    const failed = expect(f.loadFish('mudfin')).rejects.toThrow('too slow');
    await soon(f.FISH_GIVE_UP_MS + 10);
    await failed;
    f.loadFish('mudfin').catch(() => undefined);
    await soon();
    expect(net.asked).toEqual(['mudfin', 'mudfin']);
    net.late.mudfin!();
    await soon();
    expect(came).toEqual(['mudfin']);
    expect(f.fishLate('mudfin')).toBe(false);
  });
  it('putting a fish away frees a stand-in, never the shared model', async () => {
    const f = await import('./fishModels3d.ts');
    const { buildFish3d, freeFish } = await import('../game/catchShow3d.ts');
    const freed = (o: THREE.Object3D): number => {
      let n = 0;
      o.traverse((m) => (m as THREE.Mesh).geometry?.addEventListener('dispose', () => n++));
      freeFish(o);
      return n;
    };
    expect(freed(buildFish3d('mudfin', []))).toBeGreaterThan(0);
    await f.loadFish('mudfin');
    expect(freed(buildFish3d('mudfin', []))).toBe(0);
  });
});

describe('the places that show fish', () => {
  const view = (typeId: string) => ({ items: [{ uid: 1, typeId }], model: () => Object.assign(new THREE.Group(), { visible: true }) }) as unknown as RoomView3d;
  const pictured = (o: THREE.Object3D): boolean[] => {
    const out: boolean[] = [];
    o.traverse((m) => (m as THREE.Mesh).isMesh && out.push(((m as THREE.Mesh).material as THREE.MeshBasicMaterial).map != null));
    return out;
  };
  it('the tank: one stalled fish keeps only itself waiting, then stands in, then comes as itself', async () => {
    const { setupFishShowTank3d } = await import('../outdoors/fishShowTank3d.ts');
    const { FISH_PATIENCE_MS } = await import('./fishModels3d.ts');
    set('stripe_pike', 'hangs');
    const f = { cm: 12, rank: 'common', size: 0.5 };
    const api = { getShowcase: async () => ({ swim: ['mudfin', 'stripe_pike', 'silver_dace'].map((id) => ({ ...f, id })) }) } as unknown as GameAPI;
    const scene = new THREE.Scene();
    const tank = setupFishShowTank3d({ scene, view: view('fish_tank'), api });
    tank.update(0);
    await soon();
    expect(pictured(scene)).toEqual([true, true]);
    await soon(FISH_PATIENCE_MS);
    expect(pictured(scene).sort()).toEqual([false, true, true]);
    net.late.stripe_pike!();
    await soon();
    expect(pictured(scene)).toEqual([true, true, true]);
    tank.dispose();
  });
  it('the tank without a catch: two pebble perch swim in each, a bowl holds one, and a tap opens the tank', async () => {
    const { setupFishShowTank3d } = await import('../outdoors/fishShowTank3d.ts');
    const three = { items: [1, 2, 3].map((uid) => ({ uid, typeId: uid === 3 ? 'fish_bowl' : 'fish_tank' })), model: () => Object.assign(new THREE.Group(), { visible: true }), pick: () => ({ uid: 1 }) } as unknown as RoomView3d;
    const scene = new THREE.Scene();
    const open = vi.fn();
    const tank = setupFishShowTank3d({ scene, view: three, api: { getShowcase: async () => null } as unknown as GameAPI, open });
    tank.update(0);
    await soon();
    expect(net.asked).toEqual(['pebble_perch']);
    expect(pictured(scene)).toEqual([true, true, true, true, true]);
    expect(tank.tap(new THREE.Raycaster())).toBe(true);
    expect(open).toHaveBeenCalledWith(1);
    tank.dispose();
  });
  it('a fallen fish: a stand-in at first, then itself, and the next one at once', async () => {
    const { dropChunk, dropLate } = await import('./dropShapes.ts');
    set('mudfin', 'hangs');
    vi.stubGlobal('document', {});
    const g = dropChunk('mudfin', '#808080');
    await soon();
    expect([dropLate('mudfin'), pictured(g)]).toEqual([true, [false]]);
    net.late.mudfin!();
    await soon();
    expect([dropLate('mudfin'), pictured(g), pictured(dropChunk('mudfin', '#808080'))]).toEqual([false, [true], [true]]);
  });
  it('an unchanged shelf retries a failed fish download and replaces its stand-in', async () => {
    vi.stubGlobal('document', { documentElement: { classList: { contains: () => false } }, addEventListener: () => undefined });
    const { setupShowcase3d } = await import('../room/showcase3d.ts');
    const room = view('curio_shelf');
    Object.assign(room.items[0]!, { shown: { ids: ['mudfin'] } });
    const scene = new THREE.Scene();
    const show = setupShowcase3d({ scene, view: room, api: {} as GameAPI, picking: () => false });
    set('mudfin', 'error');
    show.update();
    await soon(50);
    expect(pictured(scene)).toEqual([false, false]); // stand-in and pegs
    set('mudfin', 'ok');
    await soon(10_000);
    show.sync();
    expect(net.asked).toEqual(['mudfin']);
    await soon(6_000);
    show.update();
    await soon(50);
    expect(net.asked).toEqual(['mudfin', 'mudfin']);
    expect(pictured(scene)).toEqual([true, false]);
  });
  it('the catch wall: a stand-in after a failed load asks again and makes way', async () => {
    const pen = { measureText: () => ({ width: 1 }), fillText: () => undefined };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }), documentElement: { classList: { contains: () => false } }, addEventListener: () => undefined });
    const { setupShowcase3d } = await import('../room/showcase3d.ts');
    set('mudfin', 'error');
    const api = { getShowcase: async () => ({ plaque: { id: 'mudfin', cm: 12, line: '12 cm' } }) } as unknown as GameAPI;
    const scene = new THREE.Scene();
    const show = setupShowcase3d({ scene, view: view('best_catch_plaque'), api, picking: () => false });
    show.update();
    await soon(50);
    expect(pictured(scene)).toContain(false); // the stand-in has colours, no picture (the brass plate has one)
    set('mudfin', 'ok');
    await soon(16_000);
    show.update();
    await soon(50);
    expect(pictured(scene)).toEqual([true, true]); // the fish with its picture, and the brass plate
  });
  it('replaces a visitor trophy with the same uid and record but another species', async () => {
    const pen = { measureText: () => ({ width: 1 }), fillText: () => undefined };
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: () => pen }),
      documentElement: { classList: { contains: () => false } },
      addEventListener: () => undefined,
    });
    const { setupShowcase3d } = await import('../room/showcase3d.ts');
    let id = 'mudfin';
    const api = {
      getShowcase: async () => ({ plaque: { id, cm: 12, line: '12 cm' } }),
    } as unknown as GameAPI;
    const scene = new THREE.Scene();
    const room = view('bigcatch_mudfin');
    const show = setupShowcase3d({ scene, view: room, api, picking: () => false });
    show.update();
    await soon(50);
    const root = scene.getObjectByName('showcase-things')!;
    const first = root.children[0];
    expect(first).toBeDefined();

    show.sync();
    await soon(50);
    expect(root.children[0]).toBe(first);

    id = 'silver_dace';
    Object.assign(room.items[0]!, { typeId: 'bigcatch_silver_dace' });
    show.sync();
    await soon(50);
    expect(root.children).toHaveLength(1);
    expect(root.children[0]).not.toBe(first);
  });
});
