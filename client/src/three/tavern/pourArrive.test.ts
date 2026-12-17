import { describe, expect, it } from 'vitest';
import { POUR_ARRIVE_MAX_MS, pourArrived } from './pourArrive.ts';

describe('pourArrived', () => {
  it('waits while the avatar on screen still walks to the tap', () => {
    expect(pourArrived(1000, true, 1500)).toBe(false);
  });
  it('shows the pour once the avatar stands still', () => {
    expect(pourArrived(1000, false, 1001)).toBe(true);
  });
  it('never waits longer than the cap (a stuck walk animation)', () => {
    expect(pourArrived(1000, true, 1000 + POUR_ARRIVE_MAX_MS)).toBe(true);
  });
});
