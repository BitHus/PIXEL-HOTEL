import { describe, expect, it } from 'vitest';
import { PHOTO_CLOSE_ZOOM, PHOTO_KEEP, PHOTO_MAX_SIDE, PHOTO_WIDE_ZOOM } from './config.ts';
import { keepSnapshots, photoCaption, photoFileName, photoPose, photoSize } from './photoMode.ts';

const live = { pos: { x: 10, y: 40, z: 40 }, at: { x: 10, y: 0, z: 0 }, zoom: 1.5 };

describe('photoPose', () => {
  it('current keeps the live pose', () => {
    const p = photoPose('current', live);
    expect(p.pos).toEqual(live.pos);
    expect(p.zoom).toBe(1.5);
  });
  it('wide and close only change the zoom, with a clamp', () => {
    expect(photoPose('wide', live).zoom).toBeCloseTo(1.5 * PHOTO_WIDE_ZOOM);
    expect(photoPose('close', live).zoom).toBeCloseTo(1.5 * PHOTO_CLOSE_ZOOM);
    expect(photoPose('close', { ...live, zoom: 7 }, 0.2, 8).zoom).toBe(8);
    expect(photoPose('wide', { ...live, zoom: 0.2 }, 0.2, 8).zoom).toBe(0.2);
    expect(photoPose('wide', live).at).toEqual(live.at);
  });
  it('top-down sits straight above the pivot at the same distance and keeps the heading as screen-up', () => {
    const p = photoPose('top', live);
    expect(p.pos.x).toBe(10);
    expect(p.pos.z).toBe(0);
    expect(p.pos.y).toBeCloseTo(Math.hypot(40, 40));
    expect(p.up.z).toBeCloseTo(-1);
    expect(Math.abs(p.up.x)).toBeLessThan(1e-9);
  });
  it('top-down from straight above does not divide by zero', () => {
    const p = photoPose('top', { pos: { x: 0, y: 30, z: 0 }, at: { x: 0, y: 0, z: 0 }, zoom: 1 });
    expect(Number.isFinite(p.up.x) && Number.isFinite(p.up.z)).toBe(true);
  });
});

describe('photoSize', () => {
  it('doubles a phone view', () => {
    expect(photoSize(412, 915)).toEqual({ w: 824, h: 1830, ratio: 2 });
  });
  it('caps the long side', () => {
    const s = photoSize(3000, 1500);
    expect(Math.max(s.w, s.h)).toBeLessThanOrEqual(PHOTO_MAX_SIDE);
    expect(s.w / s.h).toBeCloseTo(2, 2);
  });
  it('never returns 0', () => {
    expect(photoSize(0, 0).w).toBeGreaterThan(0);
  });
});

describe('caption and file name', () => {
  it('joins the tavern name', () => {
    expect(photoCaption("Ada's Tavern")).toBe("Ada's Tavern · PocketBarrel");
    expect(photoCaption('  ')).toBe('PocketBarrel');
  });
  it('names the file by the UTC time', () => {
    expect(photoFileName(Date.UTC(2026, 11, 3, 10, 20, 30))).toBe('pocketbarrel-20261203-102030.png');
  });
});

describe('keepSnapshots', () => {
  it('keeps the newest 12 and reports what fell out', () => {
    let list: { id: number }[] = [];
    let dropped: number[] = [];
    for (let i = 1; i <= PHOTO_KEEP + 2; i++) ({ list, dropped } = keepSnapshots(list, { id: i }));
    expect(list).toHaveLength(PHOTO_KEEP);
    expect(list[0]!.id).toBe(PHOTO_KEEP + 2);
    expect(dropped).toEqual([2]);
  });
  it('an id added twice stays one entry', () => {
    const r = keepSnapshots([{ id: 5 }], { id: 5 });
    expect(r.list).toHaveLength(1);
  });
});
