import { friendView, regularKey, regularOf } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { friendFacts, friendStatus, storyLines } from './bookRegularsText.ts';

const hob = regularOf('hob_wicket')!;

describe('the Book page of a regular (RG2)', () => {
  it('a new friend: one heart, the first story step, what is still to come, the keepsake waits', () => {
    const f = friendView({ [regularKey('hob_wicket')]: { count: 1, firstSeenAt: 0 }, 'regular_story:hob_wicket': { count: 1, firstSeenAt: 0 } }, hob);
    expect(friendStatus(f)).toBe('1 of 5 hearts');
    expect(storyLines(f)).toEqual([`1. "${hob.story![0]}"`, '4 more to hear.']);
    expect(friendFacts(f)).toEqual([
      { label: 'Friendship', value: '1 of 5 hearts' },
      { label: 'Asked for', value: 'Potato stew' },
      { label: 'Likes to sit', value: 'A bench' },
      { label: 'Keepsake', value: 'At the end of their story' },
    ]);
  });

  it('a true friend: full hearts, the usual written down, the keepsake named', () => {
    const seen = { [regularKey('hob_wicket')]: { count: 40, firstSeenAt: 0 }, 'regular_story:hob_wicket': { count: 5, firstSeenAt: 0 }, 'regular_usual:hob_wicket': { count: 2, firstSeenAt: 0 }, [hob.keepsake!]: { count: 1, firstSeenAt: 0 }, 'regular_req:hob_wicket': { count: 3, firstSeenAt: 0 } };
    const f = friendView(seen, hob);
    expect(friendStatus(f)).toBe('True friend');
    expect(storyLines(f)).toHaveLength(5);
    expect(friendFacts(f)).toContainEqual({ label: 'The usual', value: 'Root ale' });
    expect(friendFacts(f)).toContainEqual({ label: 'Keepsake', value: "Hob's flour barrel. Place it in your tavern: they sit by it." });
    expect(friendFacts(f).some((x) => x.label === 'Asked for')).toBe(false);
  });

  it('not friends yet: no story lines but one hint', () => {
    expect(storyLines(friendView({}, hob))).toEqual(['Their story: be a good host and they will tell it.']);
  });
});
