import { describe, expect, it } from 'vitest';
import { NAMEPLATE_MAX } from '@pixel-hotel/shared';
import { fadeAlpha, pickPlates, type PlateSubject } from './nameplatePick.ts';

const P = (id: string, dist: number, extra: Partial<PlateSubject> = {}): PlateSubject => ({ id, kind: 'player', name: id, dist, ...extra });

describe('nameplate pick', () => {
  it('fades from 6 to 12 cells', () => {
    expect(fadeAlpha(3)).toBe(1);
    expect(fadeAlpha(6)).toBe(1);
    expect(fadeAlpha(9)).toBeCloseTo(0.5);
    expect(fadeAlpha(12)).toBe(0);
  });
  it('Off shows nothing, own plate never', () => {
    expect(pickPlates([P('a', 1)], 'off', 0)).toEqual([]);
    expect(pickPlates([P('me', 0, { kind: 'self' })], 'all', 0)).toEqual([]);
  });
  it('caps at 8, nearest first', () => {
    const s = Array.from({ length: 12 }, (_, i) => P(`p${i}`, 11 - i * 0.5));
    const r = pickPlates(s, 'near', 0);
    expect(r).toHaveLength(NAMEPLATE_MAX);
    expect(r[0]!.id).toBe('p11');
    for (let i = 1; i < r.length; i++) expect(Number(r[i]!.id.slice(1))).toBeLessThan(Number(r[i - 1]!.id.slice(1)));
  });
  it('NPCs: only on approach or tap in Near, like players in All', () => {
    const n: PlateSubject = { id: 'g', kind: 'npc', name: 'Guest', dist: 5 };
    expect(pickPlates([n], 'near', 0)).toEqual([]);
    expect(pickPlates([{ ...n, dist: 2.5 }], 'near', 0)).toHaveLength(1);
    expect(pickPlates([{ ...n, tappedAt: 1000 }], 'near', 2000)).toHaveLength(1);
    expect(pickPlates([{ ...n, tappedAt: 1000 }], 'near', 6000)).toEqual([]);
    expect(pickPlates([n], 'all', 0)).toHaveLength(1);
  });
  it('Near: of two sellers side by side only the nearest shows its name', () => {
    const n = (id: string, dist: number): PlateSubject => ({ id, kind: 'npc', name: id, dist });
    expect(pickPlates([n('b', 2.5), n('a', 1.5), P('friend', 4)], 'near', 0).map((s) => s.id)).toEqual(['a', 'friend']);
    expect(pickPlates([n('b', 2.5), n('a', 1.5)], 'all', 0)).toHaveLength(2);
  });
  it('a chat bubble replaces the plate; nothing past 12 cells', () => {
    expect(pickPlates([P('a', 2, { talking: true })], 'near', 0)).toEqual([]);
    expect(pickPlates([P('far', 13)], 'all', 0)).toEqual([]);
  });
});
