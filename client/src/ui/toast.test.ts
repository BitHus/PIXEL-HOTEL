// T15-3: the toast's look from its words; a cheer never wears the red 'refused' X.
import { describe, expect, it } from 'vitest';
import { toastKind } from './toast.ts';

describe('toastKind', () => {
  it('a rusty key opening nothing is still a catch', () => {
    expect(toastKind('Caught: Rusty key. It opens nothing you know of. Yet.').tone).toBe('good');
  });

  it('a house mark or a full-house cheer is good news with a star', () => {
    expect(toastKind('House mark: Full House! +10 xp')).toEqual({ icon: 'star', tone: 'good' });
    expect(toastKind('Full house! The whole room cheers.')).toEqual({ icon: 'star', tone: 'good' });
  });

  it('a full bag and a refusal still warn', () => {
    expect(toastKind('Your bag is full.').tone).toBe('warn');
    expect(toastKind('Not enough gems.').icon).toBe('refused');
  });
});
