import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createCameraRig } from '../core/cameraRig.ts';
import { ISO_PITCH, ISO_VIEW_H, ISO_ZOOM_MIN, ISO_ZOOM_MAX } from '../core/isoCamera.ts';
import { CARD_H, floatMarker, catchPoints, crownHides, linePoints, SHOT_TOP, shotFree, STRIP_H, stripH, type FishShot } from './fishShot.ts';

const angler = { x: 7, y: 0, z: 9 };
const bobber = { x: 11, y: -0.14, z: 7 };
const at = (rig: ReturnType<typeof createCameraRig>, p: { x: number; y: number; z: number }) => rig.toScreen(new THREE.Vector3(p.x, p.y, p.z));
const here = { at: { x: angler.x, z: angler.z }, hold: false };
const run = (rig: ReturnType<typeof createCameraRig>, s = 3): void => {
  for (let i = 0; i < s * 60; i++) rig.update(1 / 60, null, 0, here);
};

describe('the fishing view', () => {
  beforeAll(() => {
    vi.stubGlobal('performance', { now: () => 0 });
  });
  const shot = (w: number, h: number, cut = false): FishShot => ({ angler, points: linePoints(angler, bobber), free: shotFree(w, h, stripH(h)), cut });
  for (const [w, h] of [[320, 640], [360, 780], [1280, 800], [780, 360]] as const) {
    for (const yaw of [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI)) {
      it(`${w}x${h} yaw ${yaw.toFixed(1)}: angler and bobber stand between the top bar and the strip, without zooming`, () => {
        const rig = createCameraRig({ x: 9, z: 6 });
        rig.setSize(w, h);
        rig.setBounds(18, 12);
        rig.zoomBy(0.75);
        rig.faceYaw(yaw);
        rig.setShot(shot(w, h));
        run(rig);
        for (const p of [angler, { ...angler, y: 1.5 }, bobber]) {
          const s = at(rig, p);
          expect(s.x).toBeGreaterThan(0);
          expect(s.x).toBeLessThan(w);
          expect(s.y).toBeGreaterThan(Math.min(SHOT_TOP, h * 0.2) - 2);
          expect(s.y).toBeLessThan(h - stripH(h) + 2);
        }
        expect(rig.camera.zoom).toBe(0.75);
      });
    }
  }
  for (const zoom of [ISO_ZOOM_MIN, ISO_ZOOM_MAX]) {
    it(`keeps the doll above the meter through a long cast and catch at zoom ${zoom}`, () => {
      const rig = createCameraRig(angler);
      rig.setSize(360, 780);
      rig.zoomBy(zoom);
      for (const yaw of [0, Math.PI / 2, Math.PI, 1.5 * Math.PI]) {
        rig.faceYaw(yaw);
        for (const points of [linePoints(angler, bobber), catchPoints(angler)]) {
          rig.setShot({ angler, points, free: shotFree(360, 780, STRIP_H), cut: false });
          run(rig);
          expect(rig.camera.zoom).toBe(zoom);
          const feet = at(rig, angler);
          expect(Math.abs(feet.x - 180)).toBeLessThan(180 - 0.5 * 780 * zoom / ISO_VIEW_H);
          expect(feet.y).toBeLessThan(780 - STRIP_H);
          expect(at(rig, { ...angler, y: 1.6 }).y).toBeGreaterThan(SHOT_TOP);
        }
        rig.setShot(null);
        run(rig);
        expect(rig.camera.zoom).toBe(zoom);
      }
    });
  }
  it('marks a distant or offscreen float inside the fishing area', () => {
    const p = { x: 180, y: 250 };
    expect(floatMarker(p, 360, 780, 1, true)).toBeNull();
    expect(floatMarker(p, 360, 780, ISO_ZOOM_MIN, false)).toEqual(p);
    expect(floatMarker({ x: 160, y: 560 }, 360, 780, ISO_ZOOM_MAX, false)).toBeNull();
    expect(floatMarker({ x: -180, y: 900 }, 360, 780, ISO_ZOOM_MAX, true)).toEqual({ x: 28, y: 462 });
  });
  it('only pans, keeping the same zoom every frame and returning to the angler', () => {
    const rig = createCameraRig({ x: 9, z: 6 });
    rig.setSize(360, 780);
    rig.zoomBy(0.75);
    rig.setShot(shot(360, 780));
    for (let i = 0; i < 180; i++) {
      rig.update(1 / 60, null, 0, here);
      expect(rig.camera.zoom).toBe(0.75);
    }
    rig.setShot(null);
    run(rig);
    expect(rig.camera.zoom).toBeCloseTo(0.75, 2);
    expect(at(rig, angler).x).toBeCloseTo(180, 0);
  });
  it("the player's own zoom survives the next cast", () => {
    const rig = createCameraRig({ x: 9, z: 6 });
    rig.setSize(360, 780);
    rig.setShot(shot(360, 780));
    run(rig);
    const close = rig.camera.zoom;
    rig.zoomEased(0.7);
    rig.setShot(shot(360, 780));
    run(rig);
    expect(rig.camera.zoom).toBeCloseTo(close * 0.7, 2);
    rig.setShot(null);
    run(rig);
    expect(rig.camera.zoom).toBeCloseTo(close * 0.7, 2);
    rig.setShot(shot(360, 780));
    run(rig);
    expect(rig.camera.zoom).toBeCloseTo(close * 0.7, 2);
  });
  it('reduced motion cuts to the view and back', () => {
    const rig = createCameraRig({ x: 9, z: 6 });
    rig.setSize(360, 780);
    rig.zoomBy(0.75);
    rig.setShot(shot(360, 780, true));
    rig.update(1 / 60, null, 0, here);
    const z = rig.camera.zoom;
    expect(z).toBe(0.75);
    run(rig, 1);
    expect(rig.camera.zoom).toBeCloseTo(z, 5);
    rig.setShot(null);
    rig.update(1 / 60, null, 0, here);
    expect(rig.camera.zoom).toBeCloseTo(0.75, 5);
  });
  it('the catch: the fish over the head (2.6 up) and the feet stay above the card on a phone', () => {
    const rig = createCameraRig({ x: 9, z: 6 });
    rig.setSize(360, 780);
    rig.setShot({ angler, points: catchPoints(angler), free: shotFree(360, 780, CARD_H), cut: false });
    run(rig);
    expect(at(rig, { ...angler, y: 2.6 }).y).toBeGreaterThan(SHOT_TOP - 2);
    expect(at(rig, angler).y).toBeLessThan(780 - CARD_H + 2);
    expect(rig.camera.zoom).toBe(1);
  });
});

describe('trees in the way', () => {
  it('a crown on the camera side hides the angler, one behind or beside does not', () => {
    const p = { x: 0, y: 1, z: 0 };
    const yaw = 0; // the camera stands on +z
    const crown = (x: number, z: number) => ({ x, y: 1.6, z });
    expect(crownHides(crown(0, 1.2), 0.7, p, yaw, ISO_PITCH)).toBe(true);
    expect(crownHides(crown(0, -1.2), 0.7, p, yaw, ISO_PITCH)).toBe(false);
    expect(crownHides(crown(2.5, 1.2), 0.7, p, yaw, ISO_PITCH)).toBe(false);
    expect(crownHides(crown(0, 8), 0.7, p, yaw, ISO_PITCH)).toBe(false); // far in front: it stands lower in the picture
    expect(crownHides(crown(0, 1.2), 0.7, p, Math.PI, ISO_PITCH)).toBe(false);
  });
});
