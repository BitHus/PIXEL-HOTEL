import type { PackFind } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { OPEN_MAX_MS } from '../three/fx/surpriseOpen.ts';
import { bestTier, boxesHint, boxLabel, boxOpenMs, boxTag, closingRows, madeMoment, newMaterials, rankTier } from './packBoxesPlan.ts';

const cloth = (id: string, rank: PackFind['rank'], isNew: boolean, copies: number): PackFind => ({ kind: 'clothing', id, name: id, rank, isNew, copies });
const block = (id: string, rank: PackFind['rank']): PackFind => ({ kind: 'material', id, name: id, rank, isNew: false, copies: 0 });

describe('pack boxes plan (R21-PW-D)', () => {
  it('a rank borrows the look of its ladder tier', () => {
    expect([rankTier('common'), rankTier('rare'), rankTier('ultra_rare'), rankTier('legendary')]).toEqual(['bronze', 'silver', 'gold', 'diamond']);
  });

  it('shares the surprise clock: never longer than its limit, rarer never shorter, quick = at once', () => {
    const ms = (['common', 'rare', 'ultra_rare', 'legendary'] as const).map((r) => boxOpenMs(r, false));
    for (const m of ms) expect(m).toBeLessThanOrEqual(OPEN_MAX_MS);
    expect([...ms].sort((a, b) => a - b)).toEqual(ms);
    expect(boxOpenMs('legendary', true)).toBe(0);
  });

  it('says what to do, how many are left and where it went', () => {
    expect(boxesHint(3, 0)).toBe('Tap each parcel to open it.');
    expect(boxesHint(1, 0)).toBe('Tap the parcel to open it.');
    expect(boxesHint(3, 1)).toBe('2 parcels left.');
    expect(boxesHint(3, 2)).toBe('1 parcel left.');
    expect(boxesHint(3, 3)).toBe('All of it is in your bag.');
  });

  it('tags clothes NEW or Spare xN and leaves blocks and seeds plain', () => {
    expect(boxTag(cloth('kilt', 'rare', true, 1))).toEqual({ text: 'NEW', fresh: true });
    expect(boxTag(cloth('kilt', 'rare', false, 2))).toEqual({ text: 'Spare x2', fresh: false });
    expect(boxTag(block('oak_block', 'common'))).toBeNull();
  });

  it('a closed parcel never tells what is inside', () => {
    expect(boxLabel(null, 1, 3)).toBe('Closed parcel 2 of 3');
    expect(boxLabel(cloth('kilt', 'rare', true, 1), 1, 3)).toBe('kilt, Rare, NEW');
  });

  it('a block never held before is NEW in the closing row, once for equal finds', () => {
    const finds = [block('oak_block', 'common'), block('stone', 'common'), block('oak_block', 'common'), cloth('kilt', 'rare', true, 1)];
    const fresh = newMaterials(finds, { stone: {} });
    expect([...fresh]).toEqual(['oak_block']);
    expect(closingRows(finds, fresh).map((r) => [r.id, r.qty, r.tag?.text ?? null])).toEqual([['kilt', 1, 'NEW'], ['oak_block', 2, 'NEW'], ['stone', 1, null]]);
  });

  it('the closing row merges equal finds and puts the rarest first', () => {
    const rows = closingRows([block('oak_block', 'common'), block('gold_block', 'rare'), block('oak_block', 'common')]);
    expect(rows.map((r) => [r.id, r.qty])).toEqual([['gold_block', 1], ['oak_block', 2]]);
    const spare = closingRows([cloth('braids', 'common', false, 2), cloth('braids', 'common', false, 3)]);
    expect(spare).toEqual([{ id: 'braids', name: 'braids', rank: 'common', qty: 2, tag: { text: 'Spare x3', fresh: false } }]);
    const fresh = closingRows([cloth('kilt', 'rare', true, 1), cloth('kilt', 'rare', false, 2)]);
    expect(fresh[0]!.tag).toEqual({ text: 'NEW', fresh: true });
  });

  it('Open all rings once, for the rarest', () => {
    expect(bestTier([block('a', 'common'), block('b', 'ultra_rare'), block('c', 'rare')])).toBe('gold');
  });
});

describe('a made rare thing gets its moment (R21-PW-E)', () => {
  it('only rare or better, only the first make, the rarest of the gains', () => {
    expect(madeMoment([{ itemId: 'stool', count: 1, rank: 'common' }], {})).toBeNull();
    expect(madeMoment([{ itemId: 'crypt_throne', count: 1, rank: 'rare' }], { crypt_throne: {} })).toBeNull();
    expect(madeMoment([{ itemId: 'a', count: 1, rank: 'rare' }, { itemId: 'b', count: 1, rank: 'legendary' }], {})?.itemId).toBe('b');
    expect(madeMoment([{ itemId: 'gems', count: 5, rank: 'rare' }], {})).toBeNull();
  });
});
