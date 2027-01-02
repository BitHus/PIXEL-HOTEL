// THE STOP POINT: the card's three lines say what really happens.
import { describe, expect, it } from 'vitest';
import { CAVE_GUARDIAN_EVERY, DIG_DEPTH_MAX } from '../config.ts';
import { seededRng } from '../rng.ts';
import { generateCaveFloor } from './caveGen.ts';
import { floorMoodOf } from './floorMood.ts';
import { newCaveRun, newRun, type DungeonRun, type RunBag } from './run.ts';
import { carriedOutSplit, cryptNews, mineNews, stopPoint } from './stopPoint.ts';
import { step } from './step.ts';

const bag = (slots: [string, number][], gems = 0): RunBag => ({ slots: slots.map(([id, qty]) => ({ kind: 'material' as const, id: id as never, qty })), gold: 0, gems });
const crypt = (o: Partial<DungeonRun> = {}): DungeonRun => ({ ...newRun({ seed: 5, round: 2, xp: 0, gear: [], potions: 0, life: true }), ...o });
const mine = (depth: number, o: Partial<DungeonRun> = {}): DungeonRun => ({ ...newCaveRun({ seed: 5, xp: 0, gear: [], potions: 0, depth }), ...o });
/** Falls right now and returns what was lost (things and gems). */
function fall(r: DungeonRun): { things: number; gems: number } {
  const id = 9999;
  const at = { x: r.player.x + 20, y: r.player.y };
  const foe = { ...r.enemies[0]!, id, kind: 'skeleton' as const, ...at, hp: 99, maxHp: 99, windupMs: 100, cooldownMs: 0, path: [] };
  const run = step({ ...r, foeMoves: undefined, packs: undefined, enemies: [foe], player: { ...r.player, hp: 1, ward: false } } as DungeonRun, [], 200, seededRng(1));
  expect(run.status).toBe('dead');
  return { things: run.lost.slots.reduce((a, s) => a + (s.kind === 'material' ? s.qty : 1), 0), gems: run.lost.gems };
}

describe('stop point', () => {
  it('crypt stairs preview the same loose items and gems that leaving banks, even without a way down', () => {
    const r = crypt({
      status: 'exit_choice', bag: bag([['bone', 1]], 3),
      drops: [{ id: 1, item: 'bone', qty: 2, rank: 'common', x: 300, y: 300, vx: 0, vy: 0, ageMs: 900, state: 'rest' }],
      pickups: [{ id: 1, x: 300, y: 300, qty: 5 }],
    });
    const point = stopPoint(r);
    expect(point.carry).toBe('3 items and 8 gems');
    expect(point.risk?.text).toBe('You lose 3 items and 4 gems, keep 4 gems');
    expect(r.bag).toEqual(bag([['bone', 1]], 3));
    const left = step(r, [{ t: 'choose_exit', choice: 'leave' }], 0, seededRng(1));
    expect(point.bag).toEqual(left.banked);
    expect(stopPoint(r, true).bag).toEqual(left.banked);
    expect(stopPoint({ ...r, floor: r.maxFloors }).bag).toEqual(left.banked);
  });

  it('an empty bag has nothing to lose', () => {
    const s = stopPoint(crypt());
    expect(s.carry).toBe('Nothing yet');
    expect(s.risk).toEqual({ text: 'Nothing to lose yet', calm: true });
    expect(s.deeper?.floor).toBe(2);
  });

  it('crypt: the loss it names is the loss a fall takes', () => {
    const r = crypt({ bag: bag([['bone', 4]], 15) });
    const s = stopPoint(r);
    expect(s.carry).toBe('4 items and 15 gems');
    const lost = fall(r);
    expect(s.risk).toEqual({ text: `You lose ${lost.things} items and ${lost.gems} gems, keep 7 gems`, calm: false });
  });

  it('mine: half of each ore, the rest comes home', () => {
    const r = mine(1, { bag: bag([['iron_ore', 5], ['copper_ore', 3], ['coal', 6]], 4) });
    const lost = fall(r);
    expect(lost).toEqual({ things: 3, gems: 0 });
    expect(stopPoint(r).risk).toEqual({ text: 'You lose 3 ore, the rest comes home', calm: false });
    expect(stopPoint({ ...r, bag: bag([['iron_ore', 1], ['coal', 6]]) }).risk).toEqual({ text: 'You keep all of it', calm: true });
    expect(carriedOutSplit([{ item: 'iron_ore', qty: 1 }, { item: 'iron_ore', qty: 2 }]).lost).toEqual([{ item: 'iron_ore', qty: 1 }]);
  });

  it('mine: at the ore cart nothing is at risk', () => {
    expect(stopPoint(mine(3, { bag: bag([['iron_ore', 8]]) })).risk).toEqual({ text: 'Nothing: the ore cart takes your bag up first', calm: true });
  });

  it('what is already banked is named as safe', () => {
    expect(stopPoint(crypt({ banked: bag([['bone', 2]], 9), bag: bag([['bone', 1]]) })).carry).toBe('1 item. Already safe: 2 items and 9 gems');
  });

  it('sealed stairs and the last floor speak of no floor below', () => {
    expect(stopPoint(crypt(), true)).toMatchObject({ risk: null, deeper: null, heal: 0 });
    expect(stopPoint(crypt({ floor: 3 }))).toMatchObject({ risk: null, deeper: null });
  });

  it('the way down gives back what the stairs really heal', () => {
    const r = crypt({ status: 'exit_choice' });
    r.player.hp = 5;
    const next = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(next.player.hp).toBe(5 + stopPoint(r).heal);
  });

  it('mine news is true: a great stone exactly where the cave has one, every depth has a line of phone length', () => {
    const r = mine(1);
    for (let d = 2; d <= DIG_DEPTH_MAX + 1; d++) {
      const line = mineNews(r, d);
      expect(line.length).toBeLessThanOrEqual(64);
      if (d <= DIG_DEPTH_MAX) expect(line.includes('great stone')).toBe(generateCaveFloor(5, d).dig.guardian !== undefined);
      expect(line.includes('great stone')).toBe(d % CAVE_GUARDIAN_EVERY === 0);
    }
    expect(mineNews({ ...r, player: { ...r.player, minesMithril: false } }, 2)).not.toContain('mithril');
  });

  it('mine: the cart is named next to the find, once, and only where it really comes', () => {
    const news = (depth: number, o: Partial<DungeonRun> = {}): string => stopPoint(mine(depth - 1, o)).deeper!.text;
    const seam = (depth: number): Partial<DungeonRun> => ({ seam: { depth, kind: 'iron' } as never });
    expect(news(3, { seam: undefined })).toMatch(/first gold and diamond\. A cart takes your bag up$/);
    expect(news(3, seam(3))).toMatch(/today's rich seam\. A cart takes your bag up$/);
    expect(news(6, seam(6))).toMatch(/today's rich seam\. A cart takes your bag up$/);
    expect(news(9, { seam: undefined })).toMatch(/obsidian\. A cart takes your bag up$/);
    for (const d of [3, 6, 9]) for (const o of [{ seam: undefined }, seam(d)]) {
      expect(news(d, o).match(/cart/g)).toHaveLength(1);
      expect(news(d, o).length).toBeLessThanOrEqual(64);
    }
    for (const d of [2, 4, 5, 7, 8, 10]) expect(news(d)).not.toContain('cart');
    expect(news(3, { maxFloors: 3 })).not.toContain('cart'); // the last depth has none
    const old = mine(2);
    expect(mineNews({ ...old, dig: { ...old.dig!, cave: undefined } }, 3)).not.toContain('cart'); // an old dig run has none
  });

  it('crypt news: the king before the mood, the gate floor by name', () => {
    const r = crypt();
    expect(cryptNews(r, 3)).toContain('The Bone King');
    expect(cryptNews(r, 3, 'The Last Pour')).toMatch(/^The Last Pour\./);
    expect(cryptNews({ ...r, runeFloor: 2 }, 2)).toContain('rune keys');
    expect(cryptNews({ ...r, runeFloor: 1 }, 2)).toContain(floorMoodOf(r.seed, 2).name);
  });
});
