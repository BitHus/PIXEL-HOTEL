import { describe, expect, it } from 'vitest';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from '@pixel-hotel/shared';
import { aislePlan } from './aisleTint3d.ts';

describe('aislePlan', () => {
  const s = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
  it('is empty for a new tavern and for other rooms', () => {
    const tav = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    expect(aislePlan(tav, s.items, null, null)).toEqual({ cells: [], line: null });
    expect(aislePlan(s.rooms.find((r) => r.kind === 'hotel')!, s.items, null, null).cells).toEqual([]);
  });
});
