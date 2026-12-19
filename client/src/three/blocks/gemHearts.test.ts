import { describe, expect, it } from 'vitest';
import { JEWEL_IDS, isPaletteName } from '@pixel-hotel/shared';
import { blockLook } from './blockLooks.ts';
import { GEM_INNER_GLOW, GLINT_AT, gemZone } from './gemLooks.ts';
import { HEART_HALO, HEART_KINDS, HEART_SIZE, HEARTS, heartGlowShares, heartPulse, heartTexels, HEART_GLOW } from './gemHearts.ts';
import { gemAlphaByte, gemShareOfAlpha } from '../realm/realmGems.ts';
import { PAINTED } from '../realm/realmMeshCore.ts';

describe('JEWEL HEARTS 19 DEC', () => {
  it('every jewel wears its own heart inside a gem cut, six different hearts', () => {
    const hearts = JEWEL_IDS.map((id) => blockLook(id).heart);
    for (const id of JEWEL_IDS) expect(blockLook(id).gem).not.toBeNull();
    expect(new Set(hearts).size).toBe(6);
    expect([...hearts].sort()).toEqual([...HEART_KINDS].sort());
  });

  it('the hearts are told apart by SHAPE: silhouette + lit shape of any two differ in at least 35 texels (measured min 39, coal vs pool)', () => {
    type K = (typeof HEART_KINDS)[number];
    const mask = (k: K, f: (t: { outline: boolean; glow: number }) => boolean): Set<string> => new Set(heartTexels(k).filter(f).map((t) => `${t.x},${t.y}`));
    const diff = (A: Set<string>, B: Set<string>): number => [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
    const fill = (t: { outline: boolean }): boolean => !t.outline;
    const lit = (t: { glow: number }): boolean => t.glow >= 0.75;
    for (const a of HEART_KINDS)
      for (const b of HEART_KINDS) {
        if (a >= b) continue;
        expect(diff(mask(a, fill), mask(b, fill)) + diff(mask(a, lit), mask(b, lit)), `${a} vs ${b}`).toBeGreaterThanOrEqual(35);
      }
  });

  it('the art: rows fit the box, every ink and outline is an Endesga name, everything sits on the table, the fill clear of the star glint', () => {
    for (const k of HEART_KINDS) {
      const art = HEARTS[k];
      expect(art.rows.length).toBeLessThanOrEqual(HEART_SIZE);
      for (const r of art.rows) {
        expect(r.length).toBeLessThanOrEqual(HEART_SIZE);
        for (const ch of r) expect(ch === '.' || art.ink[ch] !== undefined, `${k} '${ch}'`).toBe(true);
      }
      for (const ink of Object.values(art.ink)) expect(isPaletteName(ink.c)).toBe(true);
      expect(isPaletteName(art.outline) && isPaletteName(art.light)).toBe(true);
      for (const t of heartTexels(k)) {
        expect(gemZone(t.x, t.y).zone, `${k} ${t.x},${t.y}`).toBe('table');
        // the star glint (centre, arms of 3) is drawn over the heart: never over its fill
        if (!t.outline) expect(t.x === GLINT_AT.x || t.y === GLINT_AT.y, `${k} fill under the glint ${t.x},${t.y}`).toBe(false);
      }
      // each heart has a glowing core
      expect(Object.values(art.ink).some((i) => i.glow >= 0.9)).toBe(true);
    }
  });

  it('the glow shares: the heart its ink, a soft halo, the rest the inner glow; a heartless gem is the inner glow everywhere', () => {
    const plain = heartGlowShares(null);
    expect([...plain].every((v) => Math.abs(v - GEM_INNER_GLOW) < 1e-6)).toBe(true);
    for (const k of HEART_KINDS) {
      const s = heartGlowShares(k);
      expect(Math.max(...s)).toBeGreaterThanOrEqual(0.9);
      expect([...s].filter((v) => Math.abs(v - HEART_HALO) < 1e-6).length).toBeGreaterThan(20);
      expect(s[0]).toBeCloseTo(GEM_INNER_GLOW); // the rim corner
    }
  });

  it('the heart breathes, never with reduced motion', () => {
    expect(heartPulse(1.3, 0, true)).toBe(HEART_GLOW);
    const vals = [0, 0.8, 1.6, 2.4].map((t) => heartPulse(t, 0, false));
    expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(0.1);
  });

  it('the land packs the share into the atlas alpha and reads it back (a plain tile stays solid)', () => {
    expect(gemAlphaByte(0)).toBe(255);
    for (const k of [GEM_INNER_GLOW, HEART_HALO, 0.6, 1]) expect(gemShareOfAlpha(gemAlphaByte(k))).toBeCloseTo(k, 1);
    for (const id of JEWEL_IDS) expect(PAINTED).toContain(id);
  });
});
