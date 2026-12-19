import { START_LOOK } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { titleLine, visitLabel } from './playerCard3d.ts';

describe('F8 player card', () => {
  it('Visit room only while the profile says the door is open for me', () => {
    const p = { name: 'Ann Pub', look: { ...START_LOOK }, renownRank: 0, achievements: [], room: true };
    expect(visitLabel(null)).toEqual({ text: 'Visit room', enabled: false });
    expect(visitLabel(p)).toEqual({ text: 'Visit room', enabled: true });
    expect(visitLabel({ ...p, room: false })).toEqual({ text: 'Door closed', enabled: false });
  });

  it('D24 title line: the earned title in its rank colour; none or an unknown id shows nothing', () => {
    const p = { name: 'Ann Pub', look: { ...START_LOOK }, renownRank: 0, achievements: [], room: true };
    expect(titleLine(null)).toBeNull();
    expect(titleLine(p)).toBeNull();
    expect(titleLine({ ...p, title: 'nope' })).toBeNull();
    expect(titleLine({ ...p, title: 'kingsbane' })).toEqual({ text: 'Kingsbane', rank: 'rare' });
  });
});
