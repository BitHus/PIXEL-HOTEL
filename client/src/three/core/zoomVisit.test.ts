import { describe, expect, it } from 'vitest';
import { createCameraRig } from './cameraRig.ts';
import { holdZoomVisit, startZoomVisit, ZOOM_VISIT_MIN, ZOOM_VISIT_S, zoomVisitStep } from './zoomVisit.ts';

describe('zoom visit', () => {
  it('holds, then goes home to the zoom from before', () => {
    let v: ReturnType<typeof zoomVisitStep>['visit'] = startZoomVisit(null, 0.85, 0.55);
    let t = 0;
    let home: number | null = null;
    while (home === null && t < 10) {
      ({ visit: v, home } = zoomVisitStep(v, 0.55, 0.1, false));
      t += 0.1;
    }
    expect(home).toBe(0.85);
    expect(t).toBeCloseTo(ZOOM_VISIT_S, 0);
    expect(v).toBeNull();
  });
  it('visit after visit never adds up and still goes home to the first zoom', () => {
    let v = startZoomVisit(null, 0.85, 0.85 * 0.6);
    for (let i = 0; i < 5; i++) v = startZoomVisit(v, v.to, v.to * 0.6);
    expect(v.to).toBeCloseTo(0.85 * ZOOM_VISIT_MIN);
    expect(zoomVisitStep(v, v.to, 99, false).home).toBe(0.85);
  });
  it('a walk ends it at once; a zoom by the player keeps the zoom the player chose', () => {
    const v = startZoomVisit(null, 0.85, 0.5);
    expect(zoomVisitStep(v, 0.5, 0.016, true).home).toBe(0.85);
    expect(zoomVisitStep(v, 0.7, 0.016, false)).toEqual({ visit: null, home: null });
  });
});

describe('zoom visit in the camera rig', () => {
  const rig = () => {
    const r = createCameraRig({ x: 5, z: 5 });
    r.setSize(360, 780);
    r.setBounds(12, 10, 2.4);
    r.zoomBy(0.85 / r.zoomGoal);
    return r;
  };
  const stand = (r: ReturnType<typeof rig>, s: number): void => {
    for (let t = 0; t < s; t += 1 / 60) r.update(1 / 60, null, undefined, { at: { x: 5, z: 5 }, hold: false });
  };
  it('REPRO: the guide shows three targets, the view ends at the zoom of the player', () => {
    const r = rig();
    for (let i = 0; i < 3; i++) {
      r.zoomVisit(0.6);
      expect(r.zoomGoal).toBeLessThan(0.85);
      expect(r.restZoom).toBeCloseTo(0.85);
      stand(r, 1);
    }
    stand(r, 4);
    expect(r.camera.zoom).toBeCloseTo(0.85, 3);
  });
  it('held (the barrel still has to be tapped) it stays out, then goes home by itself; a walk ends it at once', () => {
    const r = rig();
    r.zoomVisit(0.6);
    const out = r.zoomGoal;
    for (let i = 0; i < 20; i++) {
      r.holdVisit();
      stand(r, 0.5);
    }
    expect(r.zoomGoal).toBe(out);
    stand(r, 4);
    expect(r.zoomGoal).toBeCloseTo(0.85);
    expect(zoomVisitStep(holdZoomVisit(startZoomVisit(null, 0.85, 0.5)), 0.5, 0.016, true).home).toBe(0.85);
    expect(holdZoomVisit(null)).toBeNull();
  });
  it('a pinch during it stays', () => {
    const r = rig();
    r.zoomVisit(0.6);
    stand(r, 0.5);
    r.zoomEased(1.2, true);
    const mine = r.zoomGoal;
    stand(r, 4);
    expect(r.zoomGoal).toBe(mine);
  });
});
