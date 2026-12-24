import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, createNewPlayer, createRoom, doorX, doorY, roomAtLevel, type Room } from '@pixel-hotel/shared';
import { openAnnexRoom } from '../../../../../shared/src/tavernTest.ts';
import { mergeStatic } from '../mergeStatic.ts';
import { buildEntryRunner } from './entryRunner.ts';

const start = createNewPlayer();
const tavern = start.rooms.find(room => room.id === start.tavern.roomId)!;

function runner(room: Room) {
  const stat = new THREE.Group();
  expect(buildEntryRunner(room, stat)).toBe(stat.children.length > 0);
  return stat;
}

describe('woven entrance runner', () => {
  for (const level of [1, 2, 3] as const) {
    it('replaces the mat all the way to the door in both kitchens at level ' + level, () => {
      for (const room of [roomAtLevel(tavern, level), openAnnexRoom(2, level)]) {
        const bounds = new THREE.Box3().setFromObject(runner(room));
        expect(bounds.getCenter(new THREE.Vector3()).x).toBeCloseTo(doorX(room) / BUILD_CELL);
        expect(bounds.max.z).toBeCloseTo(doorY(room) / BUILD_CELL - 0.075);
        expect(bounds.min.z).toBeGreaterThan(doorY(room) / BUILD_CELL - 5);
        expect(bounds.min.y).toBeGreaterThan(0);
        expect(bounds.max.y).toBeLessThan(0.015);
      }
    });
  }

  it('leaves custom flooring, individual painted cells and non-taverns alone', () => {
    expect(runner({ ...tavern, floorStyle: 'stone' }).children).toHaveLength(0);
    expect(runner({ ...tavern, floorCells: { '9,12': 'stone' } }).children).toHaveLength(0);
    const threshold = `${doorX(tavern) / BUILD_CELL},${doorY(tavern) / BUILD_CELL - 1}`;
    expect(runner({ ...tavern, floorCells: { [threshold]: 'stone' } }).children).toHaveLength(0);
    expect(runner({ ...tavern, floorCells: { '7,12': 'stone' } }).children.length).toBeGreaterThan(0);
    expect(runner(createRoom(1, 'hotel', 1, 1, 'square')).children).toHaveLength(0);
  });

  it('merges into one visible batch without needing a mat or shadow caster', () => {
    for (const lean of [false, true]) {
      const stat = runner(tavern);
      expect(stat.children.every(child => !child.castShadow)).toBe(true);
      mergeStatic(stat, { lite: true, lean, untiled: true });
      const visible = stat.children.filter(m => !m.userData.shadowProxy);
      expect(visible).toHaveLength(1);
      const geo = (visible[0] as THREE.Mesh).geometry;
      const tris = geo.getAttribute('position').count / 3;
      expect(tris).toBeGreaterThanOrEqual(12); // 24 Dec: the plain house rug (field, cream line, stepped border)
      expect(tris).toBeLessThan(600);
    }
  });
});
