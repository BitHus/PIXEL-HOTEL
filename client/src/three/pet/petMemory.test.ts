import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createNewPlayer, type GameAPI, type Player } from '@pixel-hotel/shared';
import { freeHeldCopies, showHeld } from '../core/avatarXray3d.ts';
import { setupCat3d, type Cat3dHooks } from '../cat/cat3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { setupCompanion3d } from './companion3d.ts';
import type { CompanionParts } from './companionModels.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: {} }));
const freed: string[] = [];
vi.mock('./filePets.ts', async (real) => ({
  ...(await real<typeof import('./filePets.ts')>()),
  loadPet: async (id: string, p: CompanionParts) => {
    p.late = false;
    p.free = () => freed.push(id);
  },
}));

it('a carnival pet let out again is the same model, not a new one', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Object3D();
  new THREE.Group().add(root);
  const pet = setupCompanion3d({ api: {} as GameAPI, scene, me: { c: { root } } as unknown as OwnAvatar3d, toast: vi.fn<() => void>(), viewYaw: () => 0, away: () => false, closeUp: () => false });
  const model = (): THREE.Object3D | undefined => scene.children.find((o) => o.name !== 'contactShadow');
  const out = (id: string | null): void => pet.onPlayer({ companion: id, materials: { pet_ember_mouse: 1 } } as unknown as Player);
  out('pet_ember_mouse');
  pet.tick(0);
  const first = model();
  expect(first).toBeDefined();
  out(null);
  pet.tick(16);
  expect(model()).toBeUndefined();
  out('pet_ember_mouse');
  pet.tick(32);
  expect(model()).toBe(first);
});

it('28 DEC: of the pets from a file only the one that is out and the one before it stay in memory', async () => {
  const root = new THREE.Object3D();
  new THREE.Group().add(root);
  const pet = setupCompanion3d({ api: {} as GameAPI, scene: new THREE.Scene(), me: { c: { root } } as unknown as OwnAvatar3d, toast: vi.fn<() => void>(), viewYaw: () => 0, away: () => false, closeUp: () => false });
  let now = 0;
  const out = async (id: string): Promise<void> => {
    pet.onPlayer({ companion: id, materials: { [id]: 1 } } as unknown as Player);
    pet.tick(now += 16);
    await new Promise((r) => { setTimeout(r, 0); });
    pet.tick(now += 16);
    expect(pet.shown?.id).toBe(id);
  };
  await out('pet_fox');
  await out('pet_star_ray');
  await out('pet_fox');
  await out('pet_ember_mouse');
  expect(freed).toEqual([]);
  await out('pet_kiwi');
  expect(freed).toEqual(['pet_star_ray']);
  await out('pet_star_ray');
  expect(freed).toEqual(['pet_star_ray', 'pet_fox']);
});

it('the cat that comes back after a room change is the same model', async () => {
  const scene = new THREE.Scene();
  const rooms = createNewPlayer(undefined, 0).rooms;
  const shop = rooms.find((r) => r.kind === 'shop')!, other = rooms.find((r) => r.kind !== 'shop')!;
  const view = { room: shop, items: [] as unknown[] };
  const h = {
    api: { getPlayer: async () => ({ shopRoomId: shop.id, pet: { name: 'Mo' } }) }, scene, view, me: { pos: { x: 160, y: 160 }, c: { seated: false, root: new THREE.Object3D() } },
    ui: {}, toast: vi.fn(), sfx: vi.fn(), guestSeats: () => [], guestUnder: () => false,
  } as unknown as Cat3dHooks;
  const cat = setupCat3d(h);
  cat.update(0.016, 2);
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  cat.update(0.016, 2.1);
  const first = scene.children[0];
  expect(first?.name).toBe('cat');
  view.room = other;
  cat.update(0.016, 2.2);
  expect(scene.children).toHaveLength(0);
  view.room = shop;
  cat.update(0.016, 4);
  expect(scene.children[0]).toBe(first);
});

it('the see-through copies of a held fish are freed, its own shared material is not', () => {
  const own = new THREE.MeshStandardMaterial();
  const fish = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), own));
  showHeld(fish);
  const freed: THREE.Material[] = [];
  fish.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) (m as THREE.Material).addEventListener('dispose', () => freed.push(m)); });
  freeHeldCopies(fish);
  expect(freed).toHaveLength(2);
  expect(freed).not.toContain(own);
});
