import { START_LOOK } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { visitLabel } from './playerCard3d.ts';

describe('F8 player card', () => {
  it('Visit room only while the profile says the door is open for me', () => {
    const p = { name: 'Ann Pub', look: { ...START_LOOK }, renownRank: 0, achievements: [], room: true };
    expect(visitLabel(null)).toEqual({ text: 'Visit room', enabled: false });
    expect(visitLabel(p)).toEqual({ text: 'Visit room', enabled: true });
    expect(visitLabel({ ...p, room: false })).toEqual({ text: 'Door closed', enabled: false });
  });
});
