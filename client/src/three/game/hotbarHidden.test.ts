// HOTBAR VANISHED IN THE REALM (owner 4 Dec): each owner has its own hide reason; the square's never hides the bar in the realm.
import { describe, expect, it } from 'vitest';
import { hotbarHidden } from './inventory3d.ts';

describe('hotbarHidden', () => {
  it('shows with no reason, hides while placing', () => {
    expect(hotbarHidden(new Set(), false)).toBe(false);
    expect(hotbarHidden(new Set(['placing']), true)).toBe(true);
  });
  it('the square hides it, but never in the realm (the realm can open while the square never ran its exit)', () => {
    expect(hotbarHidden(new Set(['square']), false)).toBe(true);
    expect(hotbarHidden(new Set(['square']), true)).toBe(false);
  });
  it('ending a ghost does not show the bar while the square still hides it (no last-writer-wins)', () => {
    const r = new Set<'placing' | 'square'>(['square', 'placing']);
    r.delete('placing');
    expect(hotbarHidden(r, false)).toBe(true);
  });
});
