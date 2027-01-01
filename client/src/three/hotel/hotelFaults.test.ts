import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, landingOf, landingScene, lobbyScene, publicSpotAt, saveKey, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { U } from '../kit.ts';
import { buildHotelProps, hotelMats } from './hotelScene3d.ts';
import { playerForGo, residentForGo } from './roomListModel.ts';

it('Enter on a player card title targets the owner, never a partial match', () => {
  const doors = [{ name: 'Mila', inside: 1 }, { name: 'Mila Jane', inside: 0 }];
  expect(playerForGo(doors, " MILA'S ROOM ")).toBe('Mila');
  expect(playerForGo(doors, 'mila jane')).toBe('Mila Jane');
  expect(playerForGo(doors, 'mil')).toBeUndefined();
  expect(residentForGo([{ id: 'a', name: "Mila's room", owner: 'Ann', townsfolk: true }], doors, "Mila's room")).toBeUndefined();
});

it('reads four suite stars from a save without entering the suite', async () => {
  const state = createNewPlayer();
  state.playerCreated = true;
  for (const [i, typeId] of ['bone_throne', 'bone_chair', 'coffin_table'].entries()) {
    state.items.push({ uid: state.nextUid++, ownerId: state.player.id, roomId: state.player.hotelRoomId, typeId,
      x: 64 + i * 96, y: 128, facing: 'down', onItemUid: null });
  }
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), () => 1000, () => 0.5).api;
  const before = JSON.stringify(api.snapshot());
  expect(await api.getSuiteStars()).toBe(4);
  expect(JSON.stringify(api.snapshot())).toBe(before);
});

it('the arrows lead to the working lift on every floor', () => {
  for (const scene of [lobbyScene(), landingScene(1), landingScene(2)]) {
    const mat = hotelMats(scene).at(-1)!;
    const at = { x: mat.x * U, y: (mat.z + Math.cos(mat.yaw) * 0.5) * U };
    expect(publicSpotAt(scene, at)).toEqual({ at: 'lift' });
  }
});

it('a cut-away landing wall loses its door targets until it returns', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  try {
    const props = buildHotelProps(new THREE.Group(), landingScene(1), landingOf(1));
    try {
      props.group.updateMatrixWorld(true);
      const door = props.things().find(t => t.hit.kind === 'door')!;
      const ray = new THREE.Raycaster(new THREE.Vector3(door.x, 1, door.z + 1), new THREE.Vector3(0, 0, -1));
      expect(props.pick(ray)).toEqual(door.hit);
      props.update(false);
      expect(props.pick(ray)).toBeNull();
      expect(props.things().some(t => t.hit.kind === 'door')).toBe(false);
      props.update(true);
      expect(props.pick(ray)).toEqual(door.hit);
    } finally { props.dispose(); }
  } finally { vi.unstubAllGlobals(); }
});

it('cutting away the lobby wall hides its lift gate but leaves the desk usable', () => {
  const props = buildHotelProps(new THREE.Group(), lobbyScene());
  try {
    const active = () => props.things().map(t => t.hit.kind === 'piece' && t.hit.typeId);
    expect(active()).toContain('lift_gate');
    props.update(false);
    expect(active()).not.toContain('lift_gate');
    expect(active()).toContain('hotel_desk');
  } finally { props.dispose(); }
});
