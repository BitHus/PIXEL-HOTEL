import { describe, expect, it } from 'vitest';
import { getFurnitureType } from './furniture.ts';
import { INTERACTIVE_ACTS, INTERACTIVE_FURNITURE, interactiveAct } from './interactiveFurniture.ts';

describe('D9 interactive furniture table', () => {
  it('lists real furniture ids once, each with a known act', () => {
    const ids = INTERACTIVE_FURNITURE.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(8);
    for (const p of INTERACTIVE_FURNITURE) {
      expect(() => getFurnitureType(p.id)).not.toThrow();
      expect(INTERACTIVE_ACTS).toContain(p.act);
    }
  });

  it('never fights a seat or a saved use', () => {
    for (const p of INTERACTIVE_FURNITURE) {
      const t = getFurnitureType(p.id);
      // A seat wins a tap (sit / lie), so a piece with seats can never answer.
      expect(t.seats.length, p.id).toBe(0);
      // A look-only light must not have the saved toggle (that one already switches it).
      if (p.act === 'light' || p.act === 'snuff') expect(t.use ?? 'none', p.id).toBe('none');
      // Acts that ride on a use need that use.
      if (p.act === 'chime') expect(t.use, p.id).toBe('clock');
      if (p.act === 'lid') expect(t.use, p.id).toBe('music');
    }
  });

  it('answers by id, null for the rest', () => {
    expect(interactiveAct('glass_cabinet')).toBe('door');
    expect(interactiveAct('wall_clock')).toBe('chime');
    expect(interactiveAct('chair')).toBeNull();
  });
});
