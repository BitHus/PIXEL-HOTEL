import { describe, expect, it } from 'vitest';
import { guestLook, type Guest } from '@pixel-hotel/shared';
import { mapPair } from './tableMapPlan.ts';

const guest = (id: number, groupId = -3): Guest => ({
  kind: 'chatty', look: guestLook(id), speed: 72, x: 146, y: 368, facing: 'right',
  tolerance: 1, patienceMs: 90000, talkInMs: 0, sipInMs: 0,
  id, groupId, seat: { uid: -id, index: 0 }, seated: true, phase: 'settle', waitMs: 5500,
  path: [], order: null, reaction: null, warned: false,
});

describe('D15 folded map', () => {
  const lead = guest(-3);
  const mate = guest(-4);

  it('picks an occasional party once by group id, with its leader first regardless of list order', () => {
    expect(mapPair([mate, lead])).toEqual([lead, mate]);
    expect(mapPair([lead, { ...mate, waitMs: 1200 }])?.[0]).toBe(lead);
    expect(mapPair([guest(-2, -2), guest(-3, -2)])).toBeNull();
    expect(mapPair([lead])).toBeNull();
    expect(mapPair([lead, guest(-4, -4)])).toBeNull();
    expect(mapPair([lead, mate, guest(-5)])).toBeNull();
  });

  it('puts the map away as soon as either guest needs attention', () => {
    const interruptions: Partial<Guest>[] = [
      { seated: false }, { seat: null }, { kind2: 'bar' }, { phase: 'order' }, { phase: 'leave' },
      { phase: 'eat' }, { waitMs: 0 }, { warned: true }, { reaction: 'frown' }, { again: true },
      { odd: 'fisher' }, { regular: 'regular' }, { visitor: {} as Guest['visitor'] },
      { song: {} as Guest['song'] }, { order: {} as Guest['order'] },
    ];
    for (const change of interruptions) {
      expect(mapPair([{ ...lead, ...change }, mate])).toBeNull();
      expect(mapPair([lead, { ...mate, ...change }])).toBeNull();
    }
  });
});
