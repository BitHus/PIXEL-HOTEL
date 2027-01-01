// Review 21 Dec: a floor tap on the cellar stair foot is a floor tap; only the arch itself travels (shared doorTapAt has the same rule).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, createRoom, type InnDoorSpot, innDoorSpots, innDoorWalkSpot, type Room } from '@pixel-hotel/shared';
import { buildDoors, doorFloorCounts, pickDoorId } from './doors3d.ts';

const at = (d: InnDoorSpot, fx: number, fz: number): THREE.Vector3 =>
  new THREE.Vector3((d.spot.x + d.spot.w * fx) / BUILD_CELL, 0, (d.spot.y + d.spot.h * fz) / BUILD_CELL);

/** A ray like the play camera's: from in front and above, aimed at `to`. */
function aim(to: THREE.Vector3, pitchDeg: number): THREE.Raycaster {
  const a = (pitchDeg * Math.PI) / 180;
  const from = to.clone().add(new THREE.Vector3(0, Math.sin(a) * 12, Math.cos(a) * 12));
  return new THREE.Raycaster(from, to.clone().sub(from).normalize());
}

const doorsOf = (room: Room): THREE.Group => {
  const g = buildDoors(room);
  g.updateMatrixWorld(true);
  return g;
};

describe('picking the cellar stairs', () => {
  const room: Room = { ...createRoom(2, 'shop', 1, 1), planV: 2 };
  const stairs = innDoorSpots(room).find((d) => d.id === 'tavern_to_cellar')!;

  it('the whole stair foot is floor at every camera pitch', () => {
    expect(stairs.stairs).toBe(true);
    const doors = doorsOf(room);
    for (const pitch of [30, 45, 60, 85]) {
      for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const fz of [0.3, 0.5, 0.7, 0.95]) expect(pickDoorId(doors, aim(at(stairs, fx, fz), pitch)), `${pitch} ${fx} ${fz}`).toBeNull();
    }
  });

  it('the arch above the foot is the door, at every tavern level', () => {
    for (const level of [1, 2, 3] as const) {
      const r: Room = { ...createRoom(2, 'shop', level, 1), planV: 2 };
      const d = innDoorSpots(r).find((s) => s.id === 'tavern_to_cellar')!;
      const doors = doorsOf(r);
      for (const y of [0.3, 0.8, 1.2]) expect(pickDoorId(doors, aim(at(d, 0.5, 0.1).setY(y), 35)), `level ${level} y ${y}`).toBe('tavern_to_cellar');
      doors.visible = false;
      expect(pickDoorId(doors, aim(at(d, 0.5, 0.1).setY(0.8), 35))).toBeNull();
    }
  });

  it('the other doors keep their whole picture', () => {
    const garden = innDoorSpots(room).find((d) => d.id === 'tavern_to_garden')!;
    expect(pickDoorId(doorsOf(room), aim(at(garden, 0.5, 0.1).setY(0.8), 35))).toBe('tavern_to_garden');
  });
});

describe('picking the big cellar stair', () => {
  const room: Room = { ...createRoom(2, 'cellar', 1, 1), planV: 4 };
  const doors = doorsOf(room);
  /** From the left or the right of the room, looking across the stair. */
  const across = (to: THREE.Vector3, side: 1 | -1): THREE.Raycaster => {
    const from = to.clone().add(new THREE.Vector3(side * 8, 8, 0));
    return new THREE.Raycaster(from, to.clone().sub(from).normalize());
  };

  it('its steps are the way up, the floor beside the low foot is not, also with the camera turned', () => {
    for (const side of [1, -1] as const) {
      expect(pickDoorId(doors, across(new THREE.Vector3(1.3, 1.4, 3.5), side))).toBe('cellar_to_tavern');
      expect(pickDoorId(doors, across(new THREE.Vector3(3.2, 0, 6.6), side))).toBeNull();
    }
    expect(pickDoorId(doors, aim(new THREE.Vector3(1.3, 1, 4), 45))).toBe('cellar_to_tavern');
    expect(pickDoorId(doors, aim(new THREE.Vector3(3.2, 0, 6.6), 45))).toBeNull();
  });

  it('the landing is the way up, the bare stone flank below the steps is not', () => {
    expect(pickDoorId(doors, aim(new THREE.Vector3(1.3, 2.16, 0.8), 45))).toBe('cellar_to_tavern');
    for (const z of [2, 3.5, 5]) {
      const to = new THREE.Vector3(2.7, 0.15, z);
      const from = to.clone().add(new THREE.Vector3(8, 6, 0));
      expect(pickDoorId(doors, new THREE.Raycaster(from, to.clone().sub(from).normalize())), `z ${z}`).toBeNull();
    }
  });

  it('on the floor only the lit arrows before the foot go up, and the guide ring lies on them', () => {
    const d = innDoorSpots(room).find((s) => s.id === 'cellar_to_tavern')!;
    const p = (fx: number, fy: number) => ({ x: d.spot.x + d.spot.w * fx, y: d.spot.y + d.spot.h * fy });
    expect(doorFloorCounts(room, d, p(0.5, 0.5))).toBe(true);
    expect(doorFloorCounts(room, d, innDoorWalkSpot(room, 'cellar_to_tavern')!)).toBe(true);
    for (const [x, y] of [[0.05, 0.5], [0.95, 0.5], [0.15, 0.9], [0.5, 0.99]] as const) expect(doorFloorCounts(room, d, p(x, y)), `${x} ${y}`).toBe(false);
    const garden = innDoorSpots({ ...createRoom(2, 'shop', 1, 1), planV: 2 })[0]!;
    expect(doorFloorCounts({ kind: 'shop' }, garden, { x: garden.spot.x, y: garden.spot.y })).toBe(true);
  });
});
