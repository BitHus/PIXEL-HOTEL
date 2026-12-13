// A4: the tapped-away supply line stays away until the missing thing changes.
import { describe, expect, it } from 'vitest';
import type { SupplyHint } from '@pixel-hotel/shared';
import { keyOf, supplyLineOf } from './supplyHint3d.ts';

const turnips: SupplyHint = { kind: 'grow', item: 'turnip', line: 'Out of turnips: grow more on your land' };

describe('supplyLineOf', () => {
  it('shows the line, hides a dismissed one, speaks again for another missing thing', () => {
    expect(supplyLineOf(null, null)).toBeNull();
    expect(supplyLineOf(turnips, null)).toBe(turnips.line);
    expect(supplyLineOf(turnips, keyOf(turnips))).toBeNull();
    expect(supplyLineOf({ ...turnips, kind: 'plant', line: 'Out of turnips: plant seeds on your land' }, keyOf(turnips))).toBe('Out of turnips: plant seeds on your land');
  });
});
