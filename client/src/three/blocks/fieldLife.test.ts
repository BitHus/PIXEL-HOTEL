import { describe, expect, it } from 'vitest';
import {
  BRUSH_RADIUS,
  GROW_BOING_MS,
  RIPE_BOING_MS,
  ROOM_BRUSH_RADIUS,
  SWAY_MAX_RAD,
  roomPlantBrushed,
  boingPose,
  brushedHosts,
  stageTurn,
  swayLean,
  swayTilt,
  turnPose,
} from './fieldLife.ts';

describe('stageTurn', () => {
  it('a first look (new plant, entering the land) is never a turn', () => {
    expect(stageTurn(null, { stage: 'full', ripe: true })).toBeNull();
  });
  it('sprout -> small is a grow, small -> ripe is a ripe, sprout -> ripe (a long pause) is a ripe', () => {
    expect(stageTurn({ stage: 'sprout', ripe: false }, { stage: 'small', ripe: false })).toBe('grow');
    expect(stageTurn({ stage: 'small', ripe: false }, { stage: 'full', ripe: true })).toBe('ripe');
    expect(stageTurn({ stage: 'sprout', ripe: false }, { stage: 'full', ripe: true })).toBe('ripe');
  });
  it('the same stage, a splice or a step back (a new plant in the same cell) is no turn', () => {
    expect(stageTurn({ stage: 'small', ripe: false }, { stage: 'small', ripe: false })).toBeNull();
    expect(stageTurn({ stage: 'full', ripe: true }, { stage: 'full', ripe: true })).toBeNull();
    expect(stageTurn({ stage: 'full', ripe: true }, { stage: 'sprout', ripe: false })).toBeNull();
  });
});

describe('boing', () => {
  it('starts and ends at rest, squashes first, then stretches past 1', () => {
    expect(boingPose(0, 0.2)).toEqual({ sx: 1, sy: 1 });
    expect(boingPose(1, 0.2).sy).toBeCloseTo(1, 9);
    expect(boingPose(0.1, 0.2).sy).toBeLessThan(1);
    const ys = Array.from({ length: 101 }, (_, i) => boingPose(i / 100, 0.2).sy);
    expect(Math.max(...ys)).toBeGreaterThan(1.01);
  });
  it('keeps the volume (sx * sx * sy = 1) and never a zero scale', () => {
    for (let i = 0; i <= 50; i++) {
      const p = boingPose(i / 50, 0.26);
      expect(p.sx * p.sx * p.sy).toBeCloseTo(1, 9);
      expect(p.sy).toBeGreaterThan(0.5);
    }
  });
  it('a ripe boing is bigger and longer than a grow; both end', () => {
    const peak = (k: 'grow' | 'ripe', ms: number) => Math.min(...Array.from({ length: 60 }, (_, i) => turnPose(k, (i / 60) * ms)?.sy ?? 1));
    expect(peak('ripe', RIPE_BOING_MS)).toBeLessThan(peak('grow', GROW_BOING_MS));
    expect(turnPose('grow', GROW_BOING_MS)).toBeNull();
    expect(turnPose('ripe', RIPE_BOING_MS)).toBeNull();
    expect(turnPose('ripe', GROW_BOING_MS)).not.toBeNull();
  });
  it('clamps bad input', () => {
    expect(boingPose(Number.NaN, 0.2)).toEqual(boingPose(0, 0.2));
    expect(boingPose(-1, 0.2)).toEqual(boingPose(0, 0.2));
  });
});

describe('sway', () => {
  it('leans away at once, wobbles back past upright and ends still', () => {
    expect(swayLean(0)).toBeGreaterThan(0.3);
    expect(swayLean(0.05)).toBeGreaterThan(0.5);
    const ls = Array.from({ length: 100 }, (_, i) => swayLean(i / 100));
    expect(Math.min(...ls)).toBeLessThan(0);
    expect(Math.max(...ls.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(swayLean(1)).toBe(0);
  });
  it('the top goes where the feet go', () => {
    const k = 0.05;
    // walking +z: rotation about x positive (top toward +z), none about z
    const z = swayTilt(0, 1, k);
    expect(z.rx).toBeGreaterThan(0);
    expect(Math.abs(z.rz)).toBeLessThan(1e-9);
    // walking +x: rotation about z negative (top toward +x)
    const x = swayTilt(2, 0, k);
    expect(x.rz).toBeLessThan(0);
    expect(Math.hypot(x.rx, x.rz)).toBeLessThanOrEqual(SWAY_MAX_RAD + 1e-9);
    expect(swayTilt(0, 0, k)).toEqual({ rx: 0, rz: 0 });
  });
});

describe('brushedHosts', () => {
  const hosts = [
    { key: '4,7,4', x: 4, y: 7, z: 4 },
    { key: '5,7,4', x: 5, y: 7, z: 4 },
    { key: '4,3,4', x: 4, y: 3, z: 4 },
  ];
  it('picks the plant under or right beside the feet on the same level only', () => {
    expect(brushedHosts({ x: 4.5, y: 8, z: 4.5 }, hosts)).toEqual(['4,7,4']);
    expect(brushedHosts({ x: 5.0, y: 8, z: 4.5 }, hosts).sort()).toEqual(['4,7,4', '5,7,4']);
    expect(brushedHosts({ x: 4.5, y: 4, z: 4.5 }, hosts)).toEqual(['4,3,4']);
  });
  it('a plant just out of reach is not brushed', () => {
    expect(brushedHosts({ x: 4.5 + BRUSH_RADIUS + 0.01, y: 8, z: 6 }, hosts)).toEqual([]);
  });
});

describe('roomPlantBrushed (tester 18 Dec: rooms)', () => {
  it('fires when walking along the next cell, not from a diagonal or two cells off', () => {
    // plant at cell (4, 4): middle 4.5, 4.5; the avatar walks along row 5 (z 5.5)
    expect(roomPlantBrushed(4, 4, 4.5, 5.5)).toBe(true);
    expect(roomPlantBrushed(4, 4, 4.9, 5.5)).toBe(true);
    expect(roomPlantBrushed(4, 4, 5.5, 5.5)).toBe(false);
    expect(roomPlantBrushed(4, 4, 4.5, 6.5)).toBe(false);
    expect(ROOM_BRUSH_RADIUS).toBeGreaterThan(1);
  });
});
