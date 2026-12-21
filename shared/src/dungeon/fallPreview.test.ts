import { describe, expect, it } from 'vitest';
import { fallPreview, fallPreviewLine } from './fallPreview.ts';
import { addToBag } from './runBag.ts';
import { blockCenter } from './grid.ts';
import { emptyRunBag } from './run.ts';
import { seededRng } from '../rng.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const bagOf = (loot: { item: string; qty: number }[], gold = 0, gems = 0) => ({ ...addToBag(emptyRunBag(), loot, Infinity).bag, gold, gems });

describe('fallPreview', () => {
  it('no caches: all items lost, half the coins kept', () => {
    const p = fallPreview({ bag: bagOf([{ item: 'bone', qty: 4 }], 10, 5), drops: [] });
    expect(p).toEqual({ keptItems: 0, lostItems: 4, keptCoins: 7, lostCoins: 8 });
  });
  it('caches keep up to what chests paid', () => {
    const p = fallPreview({ bag: bagOf([{ item: 'bone', qty: 4 }]), drops: [], caches: { floor: 1, total: 2, opened: 1, kept: [{ item: 'bone', qty: 3 }] } });
    expect(p.keptItems).toBe(3);
    expect(p.lostItems).toBe(1);
  });
  it('matches what die() really banks and loses', () => {
    const at = blockCenter(3, 3);
    let run = testRun({ at });
    run = {
      ...run,
      bag: bagOf([{ item: 'bone', qty: 4 }, { item: 'cloth', qty: 2 }], 9, 0),
      caches: { floor: 1, total: 2, opened: 1, kept: [{ item: 'bone', qty: 2 }] },
      enemies: [enemyAt(9, at.x + 30, at.y, 'skeleton', 99)],
      player: { ...run.player, hp: 1 },
    };
    const p = fallPreview(run);
    const done = step(run, [], 1000, seededRng(1));
    const banked = done.banked.slots.reduce((a, s) => a + (s.kind === 'material' ? s.qty : 1), 0);
    expect(done.status).toBe('dead');
    expect(banked).toBe(p.keptItems);
    expect(done.banked.gold).toBe(p.keptCoins);
  });
  it('line wording', () => {
    expect(fallPreviewLine({ keptItems: 0, lostItems: 0, keptCoins: 0, lostCoins: 0 })).toBeNull();
    expect(fallPreviewLine({ keptItems: 0, lostItems: 4, keptCoins: 7, lostCoins: 8 })).toBe('If you fall: keep 7 coins, lose 4 items and 8 coins.');
    expect(fallPreviewLine({ keptItems: 2, lostItems: 0, keptCoins: 0, lostCoins: 0 })).toBe('If you fall, you keep all of it (2 items).');
    expect(fallPreviewLine({ keptItems: 0, lostItems: 1, keptCoins: 0, lostCoins: 0 })).toBe('If you fall, you lose 1 item.');
  });
});
