import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { beachCoast, BUILD_CELL, southBeachArrival, squareArrival, squareArrivalSpots, squareRoom, squareScene, squareTavernArrival, squareTavernDoorSpot, TOWN } from '@pixel-hotel/shared';
import { createCameraRig } from '../core/cameraRig.ts';
import { freeArea } from '../core/freeArea.ts';
import { U } from '../kit.ts';
import { BEACH_ARRIVAL_YAW, frameBeach, arrivalFree, arrivalKeepsZoom, arrivalPoints, frameArrival, frameSquareSelf, frameTavernDoor, SQUARE_DOOR_FEET_MAX, sideKeep, SQUARE_ARRIVAL_YAW, SQUARE_PHONE_YAW, squareArrivalYaw, squarePhoneFree, squareZoomSpan } from './arrivalView.ts';

describe('square arrival view (SQ2 FIRST VIEW; was FIXLIST tester 3 Dec evening #7)', () => {
  const room = squareRoom();
  const at = squareArrival();
  const well = squareScene().items.find((i) => i.typeId === 'square_fountain')!;

  it('frames the fountain, the castle front at the north wall and the avatar, and keeps that zoom', () => {
    const pts = arrivalPoints(room, at)!;
    expect(pts).not.toBeNull();
    const zs = pts.map((p) => p.z);
    // The castle front (row 0) and the fountain are inside the box.
    expect(Math.min(...zs)).toBeLessThanOrEqual(0);
    expect(Math.min(...zs)).toBeLessThanOrEqual(well.y / U - (6 * BUILD_CELL) / U);
    // The avatar is inside the box.
    expect(Math.max(...zs)).toBeGreaterThan(at.y / U);
    expect(arrivalKeepsZoom(room)).toBe(true);
    // The short set (when the whole one does not fit) keeps the avatar and the fountain but not the castle.
    const must = arrivalPoints(room, at, true)!;
    expect(Math.min(...must.map((p) => p.z))).toBeGreaterThan(0);
    expect(Math.max(...must.map((p) => p.z))).toBeGreaterThan(at.y / U);
  });

  it('looks north only when you came in by the arch (any arrival spot), never elsewhere', () => {
    for (const p of squareArrivalSpots()) expect(squareArrivalYaw(room, p)).toBe(SQUARE_ARRIVAL_YAW);
    expect(squareArrivalYaw(room, { x: 24 * BUILD_CELL, y: 2 * BUILD_CELL })).toBeNull();
    expect(squareArrivalYaw({ ...room, id: 1 }, at)).toBeNull();
    expect(squareArrivalYaw(room, squareTavernArrival())).toBeNull();
    expect(squareArrivalYaw(room, squareTavernArrival(), true)).toBe(SQUARE_PHONE_YAW);
  });

  it('the zoom span is the town plus a 2-cell ring', () => {
    expect(squareZoomSpan()).toBeGreaterThanOrEqual((48 * BUILD_CELL) / U);
    expect(squareZoomSpan()).toBeLessThanOrEqual((56 * BUILD_CELL) / U);
  });

  it('R3-7 sideKeep: the sideways pan that brings a screen x inside the padded free area', () => {
    const free = { x: 10, w: 300 };
    expect(sideKeep(100, free, 48)).toBe(0);
    expect(sideKeep(0, free, 48)).toBe(58);
    expect(sideKeep(500, free, 48)).toBe(310 - 48 - 500);
    expect(sideKeep(-1000, { x: 0, w: 40 }, 48)).toBe(1020);
  });

  for (const [w, h] of [[412, 915], [360, 780], [1280, 800]] as const) {
    for (const yaw of Array.from({ length: 8 }, (_, i) => i * Math.PI / 4)) {
      it(`R3-7: out of the tavern door at ${w} x ${h} (yaw ${yaw.toFixed(2)}) you are inside the free area`, () => {
        const rig = createCameraRig({ x: 24, z: 18 });
        rig.setSize(w, h);
        rig.setZoomSpan(squareZoomSpan());
        rig.faceYaw(yaw);
        const free = arrivalFree(room, w, h);
        const t = squareTavernArrival();
        expect(frameArrival(rig, room, t, free)).toBe(true);
        for (const y of [0, 1.8]) {
          const s = rig.toScreen(new THREE.Vector3(t.x / U, y, t.y / U));
          expect(s.x).toBeGreaterThanOrEqual(free.x);
          expect(s.x).toBeLessThanOrEqual(free.x + free.w);
          expect(s.y).toBeGreaterThanOrEqual(free.y - 1);
          expect(s.y).toBeLessThanOrEqual(free.y + free.h + 1);
        }
      });
    }
  }

  for (const [w, h] of [[412, 915], [360, 780]] as const) {
    it(`at ${w} x ${h} the first view shows you, the fountain and Gate street up to the castle inside the free area (zoom at the floor or above)`, () => {
      const rig = createCameraRig({ x: 24, z: 18 });
      rig.setSize(w, h);
      rig.setZoomSpan(squareZoomSpan());
      rig.faceYaw(SQUARE_ARRIVAL_YAW);
      const free = arrivalFree(room, w, h);
      expect(frameArrival(rig, room, at, free)).toBe(true);
      const inFree = (p: THREE.Vector3): boolean => {
        const s = rig.toScreen(p);
        return s.x >= free.x - 1 && s.x <= free.x + free.w + 1 && s.y >= free.y - 1 && s.y <= free.y + free.h + 1;
      };
      // You (feet and head), the fountain's middle and its statue top.
      expect(inFree(new THREE.Vector3(at.x / U, 0, at.y / U))).toBe(true);
      expect(inFree(new THREE.Vector3(at.x / U, 1.8, at.y / U))).toBe(true);
      const fz = well.y / U - 3;
      expect(inFree(new THREE.Vector3(well.x / U, 0, fz))).toBe(true);
      expect(inFree(new THREE.Vector3(well.x / U, 2.9, fz))).toBe(true);
      // The fountain sits above you on the screen (the view looks north), roughly in the middle across.
      const sMe = rig.toScreen(new THREE.Vector3(at.x / U, 0, at.y / U));
      const sF = rig.toScreen(new THREE.Vector3(well.x / U, 0, fz));
      expect(sF.y).toBeLessThan(sMe.y);
      expect(Math.abs(sF.x - (free.x + free.w / 2))).toBeLessThan(free.w * 0.2);
      // The castle gate (north exit) is on screen: at the top of the frame, above the fountain.
      const north = TOWN.exits.find((e) => e.id === 'north')!;
      const gate = rig.toScreen(new THREE.Vector3(north.col, 0.5, 0));
      expect(gate.y).toBeGreaterThanOrEqual(0);
      expect(gate.y).toBeLessThan(sF.y);
      // Never below the floor.
      expect(rig.camera.zoom).toBeGreaterThan(0.35);
    });
  }

  it('the zoom floor holds against pinching out', () => {
    const rig = createCameraRig({ x: 24, z: 18 });
    rig.setSize(412, 915);
    rig.setZoomSpan(squareZoomSpan());
    rig.zoomBy(0.01);
    const floor = rig.camera.zoom;
    expect(floor).toBeGreaterThan(0.35);
    for (let i = 0; i < 40; i++) rig.zoomBy(0.8);
    rig.zoomEased(0.01, true);
    rig.update(1, null);
    expect(rig.camera.zoom).toBeGreaterThanOrEqual(floor - 1e-9);
    rig.setZoomSpan(null);
    rig.zoomBy(0.1);
    expect(rig.camera.zoom).toBeLessThan(floor);
  });

  it('other rooms keep the phone zoom-in', () => {
    expect(arrivalKeepsZoom({ ...room, id: 1 })).toBe(false);
  });
});

describe('L2e side-road arrival on the square', () => {
  it('back from the park (west road) frames the road into town with you, not the far fountain', async () => {
    const { parkTownArrival } = await import('@pixel-hotel/shared');
    const { sideRoadAhead } = await import('./arrivalView.ts');
    const room = squareRoom();
    const at = parkTownArrival()!;
    const ahead = sideRoadAhead(at)!;
    expect(ahead.x).toBeGreaterThan(at.x / U);
    const pts = arrivalPoints(room, at)!;
    const xs = pts.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(12);
    // The usual arrivals (arch spots, the hotel door) keep the fountain frame.
    expect(sideRoadAhead(squareArrival())).toBeNull();
    for (const p of squareArrivalSpots()) expect(sideRoadAhead(p)).toBeNull();
  });
});

describe('FIRST MINUTE 23 DEC: the first view of the day on a phone', () => {
  for (const [w, h] of [[360, 780], [390, 844], [412, 915]] as const) {
    it(`at ${w} x ${h}: you in the middle, your tavern's door in view`, () => {
      const room = squareRoom();
      const at = squareArrival();
      const rig = createCameraRig({ x: 24, z: 18 });
      rig.setSize(w, h);
      rig.setZoomSpan(squareZoomSpan());
      expect(squareArrivalYaw(room, at, true)).toBe(SQUARE_PHONE_YAW);
      rig.faceYaw(SQUARE_PHONE_YAW);
      frameTavernDoor(rig, at, squarePhoneFree(arrivalFree(room, w, h), h, SQUARE_DOOR_FEET_MAX));
      const me = rig.toScreen(new THREE.Vector3(at.x / U, 1, at.y / U));
      const d = squareTavernDoorSpot();
      const door = rig.toScreen(new THREE.Vector3((d.x * BUILD_CELL) / U, 1, (d.z * BUILD_CELL) / U));
      expect(Math.abs(me.x - w / 2)).toBeLessThan(w * 0.12);
      // S27-5: clear of the action button (it starts 134 px above the bottom) and the hotbar.
      expect(rig.toScreen(new THREE.Vector3(at.x / U, 0, at.y / U)).y).toBeLessThan(h * 0.76); // 28 DEC: 40 px higher than before, not on the bar's edge
      expect(door.x).toBeGreaterThan(40);
      expect(door.x).toBeLessThan(w - 40);
      expect(door.y).toBeGreaterThan(110);
      expect(door.y).toBeLessThan(me.y - 200);
    });
  }
});

describe('S27-5: the square opens on you, also with a turned camera or out of a door', () => {
  for (const [w, h] of [[360, 640], [360, 780], [412, 915]] as const) {
    it(`at ${w} x ${h} you stand in the middle at every yaw`, () => {
      const room = squareRoom();
      for (const at of [squareArrival(), squareTavernArrival(), { x: 24 * BUILD_CELL, y: 2 * BUILD_CELL }]) {
        for (let i = 0; i < 8; i++) {
          const rig = createCameraRig({ x: 24, z: 18 });
          rig.setSize(w, h);
          rig.setZoomSpan(squareZoomSpan());
          rig.faceYaw((i * Math.PI) / 4);
          frameSquareSelf(rig, at, squarePhoneFree(arrivalFree(room, w, h), h));
          const me = rig.toScreen(new THREE.Vector3(at.x / U, 1, at.y / U));
          expect(Math.abs(me.x - w / 2)).toBeLessThan(w * 0.05);
          expect(Math.abs(me.y - h / 2)).toBeLessThan(h * 0.1);
        }
      }
    });
  }
});

describe('27 Dec: onto South Beach you see the sea', () => {
  it('at 360 x 780 you and the water in front of you are both in the free area', () => {
    const at = southBeachArrival();
    const rig = createCameraRig({ x: at.x / U, z: at.y / U });
    rig.setSize(360, 780);
    rig.faceYaw(BEACH_ARRIVAL_YAW);
    frameBeach(rig, at, freeArea(360, 780));
    const me = rig.toScreen(new THREE.Vector3(at.x / U, 1, at.y / U));
    const sea = rig.toScreen(new THREE.Vector3(at.x / U, 0, ((beachCoast(11.5) + 1) * BUILD_CELL) / U));
    // 1 JAN: your feet stand clear of the town wall behind you (its arch: 3.5 high, front at z -0.2), else you seem to stand on it.
    const feet = rig.toScreen(new THREE.Vector3(at.x / U, 0, at.y / U));
    expect(feet.y).toBeLessThan(rig.toScreen(new THREE.Vector3(at.x / U, 3.5, -0.2)).y - 15);
    // Both gatehouse roofs rise above the arch (beachModels.gate, including the knob).
    const roof = rig.toScreen(new THREE.Vector3(at.x / U + 2.25, 5.47, -0.8));
    expect(feet.y).toBeLessThan(roof.y - 15);
    expect(Math.abs(me.x - 180)).toBeLessThan(30);
    expect(me.y).toBeLessThan(700);
    expect(sea.y).toBeGreaterThan(110);
    expect(sea.y).toBeLessThan(me.y - 200);
  });
});
