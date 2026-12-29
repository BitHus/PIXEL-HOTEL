import { expect, it } from 'vitest';
import { cellarLedger, rowName } from './ledgerText.ts';

it('keeps a packed rack visible without sending the player upstairs to collect it', () => {
  const cask = { rackUid: 7, slot: 0, drink: 'root_ale' as const, mugs: 2, startedAt: 0 };
  const read = (bag: { uid: number }[]) => cellarLedger([cask], {}, 0, null, [], undefined, [], bag).rows[0]!;
  const packed = read([{ uid: 7 }]);
  expect(packed.upstairs).toBe(false);
  expect(rowName(packed)).toContain('In bag');
  expect(rowName(read([]))).toContain('Go upstairs');
});
