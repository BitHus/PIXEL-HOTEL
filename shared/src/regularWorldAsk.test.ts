// BIG-TAV-2 slice 1: the place regulars' asks tied to today's world (regularWorldAsk.ts, data regularWorldAsks.json).
import { describe, expect, it } from 'vitest';
import data from '../data/regularWorldAsks.json';
import { BEACH_FINDS } from './beach.ts';
import { REGULAR_WORLD_ASK_MIN_VISITS } from './config.ts';
import { dailyCryptDay, dailyTwist } from './dungeon/dailyTwists.ts';
import { seamAt } from './dungeon/mineSeam.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { regularKey, regularOf, REGULARS } from './regulars.ts';
import { gardenCrop, lastAsk, pendingAsk, WORLD_ASK_REGULARS, worldAskOf, worldAskStep, worldThanksKey } from './regularWorldAsk.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import { withAle } from './tavernTest.ts';
import type { MaterialId } from './types.ts';

const DAY = 86_400_000;
const T0 = 20_400 * DAY + 19 * 3_600_000; // an evening
const ALL: readonly StageId[] = STAGE_IDS;
const D = data as unknown as { asks: Record<string, { ask: string[]; thanks: string[]; already: string; gift: Record<string, number>; giftLine: string }>; things: Record<string, string> };

function known(visits = REGULAR_WORLD_ASK_MIN_VISITS): GameState {
  const s = withAle();
  const seen = { ...s.player.seen };
  for (const id of WORLD_ASK_REGULARS) seen[regularKey(id)] = { count: visits, firstSeenAt: 0 };
  return { ...s, player: { ...s.player, seen } };
}
const give = (s: GameState, item: string, n = 1): GameState => applyChange(s, { reason: 'debug', materials: { [item]: n } as Partial<Record<MaterialId, number>> }, 0)!;
const reg = (id: string) => regularOf(id)!;

describe('BIG-TAV-2 world asks: data', () => {
  it('one ask set per place regular, every line short, gifts small common materials, every beach find has words', () => {
    expect([...WORLD_ASK_REGULARS].sort()).toEqual(REGULARS.filter((r) => r.place).map((r) => r.id).sort());
    for (const [id, d] of Object.entries(D.asks)) {
      for (const l of [...d.ask, ...d.thanks, d.already, d.giftLine]) {
        expect(l.length, l).toBeLessThanOrEqual(112);
        expect(l, 'no counters').not.toMatch(/\d+\s*\/\s*\d+/);
      }
      let value = 0;
      for (const [m, n] of Object.entries(d.gift)) {
        const t = getMaterialType(m as MaterialId);
        expect(t.rank, `${id} ${m}`).toBe('common');
        value += t.baseValue * n;
      }
      expect(value, id).toBeLessThanOrEqual(20);
    }
    for (const f of BEACH_FINDS) expect(D.things[f], f).toBeTruthy();
  });
});

describe('BIG-TAV-2 world asks: today', () => {
  it("Brannoc names today's seam (ore and depth) only once the mine is open", () => {
    const s = known();
    expect(worldAskOf(s, reg('brannoc_flint'), T0, [], 2)).toBeNull();
    const seam = seamAt(T0)!;
    const a = worldAskOf(s, reg('brannoc_flint'), T0, ALL, 2)!;
    expect(a.item).toBe(`${seam.kind}_ore`);
    expect(a.text).toContain(`depth ${seam.depth}`);
    expect(a.text.toLowerCase()).toContain(getMaterialType(a.item).name.toLowerCase());
  });

  it("Nell names the day's beach find; the find changes with the day", () => {
    const items = new Set<string>();
    for (let d = 0; d < 4; d++) {
      const a = worldAskOf(known(), reg('nell_brackwater'), T0 + d * DAY, [], 2)!;
      expect(BEACH_FINDS).toContain(a.item);
      expect(a.text).toContain(D.things[a.item]!);
      items.add(a.item);
    }
    expect(items.size).toBe(BEACH_FINDS.length);
  });

  it("Odo names Today's crypt and asks for a crypt shard, only once the crypt is open", () => {
    expect(worldAskOf(known(), reg('odo_lantry'), T0, ['mine'], 2)).toBeNull();
    const a = worldAskOf(known(), reg('odo_lantry'), T0, ALL, 2)!;
    expect(a.item).toBe('crypt_shard');
    expect(a.text).toContain(dailyTwist(dailyCryptDay(T0)).name.toLowerCase());
  });

  it('Fenna names a crop growing on your land, else the crop of the craved dish; only once the land is open', () => {
    const s = known();
    expect(worldAskOf(s, reg('fenna_dibble'), T0, [], 2)).toBeNull();
    const plain = worldAskOf(s, reg('fenna_dibble'), T0, ALL, 2)!;
    expect(getMaterialType(plain.item)).toBeTruthy();
    expect(plain.text).toContain('Guests crave');
    const realm = { plants: { '1,2,3': { seed: 'potato_seed', plantedAt: T0, readyAt: T0 + 60_000 } } } as unknown as GameState['realm'];
    const g = gardenCrop({ realm }, T0);
    expect(g).toMatchObject({ crop: 'potato', growing: true });
    const growing = worldAskOf({ ...s, realm }, reg('fenna_dibble'), T0, ALL, 2)!;
    expect(growing.item).toBe('potato');
    expect(growing.text).toContain('coming up on your land');
  });
});

describe('BIG-TAV-2 world asks: ask, bring back, thanks', () => {
  it('a regular who barely knows you asks nothing', () => {
    expect(worldAskStep(known(REGULAR_WORLD_ASK_MIN_VISITS - 1), reg('nell_brackwater'), T0, ALL)).toBeNull();
  });

  it('asks once a day; the thing in the bag later = a warm line, the gift once, nothing leaves the bag, no money', () => {
    let s = known();
    const asked = worldAskStep(s, reg('nell_brackwater'), T0, ALL)!;
    expect(asked.text).toContain('South Beach');
    s = asked.state;
    const item = pendingAsk(s.player.seen, 'nell_brackwater')!.item;
    expect(worldAskStep(s, reg('nell_brackwater'), T0 + 60_000, ALL)).toBeNull(); // same day: quiet
    s = give(s, item);
    const before = s.player;
    const thanked = worldAskStep(s, reg('nell_brackwater'), T0 + 120_000, ALL)!;
    expect(thanked.text).toContain(D.asks.nell_brackwater!.giftLine);
    const p = thanked.state.player;
    if (item !== 'cork_float') expect(p.materials[item as MaterialId]).toBe(before.materials[item as MaterialId]); // only looked at
    expect(p.materials['cork_float' as MaterialId] ?? 0).toBe((before.materials['cork_float' as MaterialId] ?? 0) + 2);
    expect(p.wallet).toEqual(before.wallet);
    expect(p.seen[worldThanksKey('nell_brackwater')]?.count).toBe(1);
    expect(pendingAsk(p.seen, 'nell_brackwater')).toBeNull();
    // Same day after the thanks: quiet (no second ask, no second thanks).
    expect(worldAskStep(thanked.state, reg('nell_brackwater'), T0 + 180_000, ALL)).toBeNull();
    // The next day the bag still holds today's thing: ask + warm line together, and no second gift.
    let n = thanked.state;
    for (const f of BEACH_FINDS) n = give(n, f);
    const again = worldAskStep(n, reg('nell_brackwater'), T0 + DAY, ALL)!;
    expect(again.text).toContain('South Beach');
    expect(again.text).toContain('already');
    expect(again.text).not.toContain(D.asks.nell_brackwater!.giftLine);
    expect(again.state.player.materials).toEqual(n.player.materials);
    expect(again.state.player.seen[worldThanksKey('nell_brackwater')]?.count).toBe(2);
  });

  it('an unanswered ask quietly gives way to the next day: one key per regular, nothing lost', () => {
    let s = known();
    s = worldAskStep(s, reg('brannoc_flint'), T0, ALL)!.state;
    for (let d = 1; d < 6; d++) {
      const before = s.player.materials;
      const r = worldAskStep(s, reg('brannoc_flint'), T0 + d * DAY, ALL);
      if (!r) continue;
      s = r.state;
      expect(s.player.materials).toEqual(before);
    }
    expect(Object.keys(s.player.seen).filter((k) => k.startsWith('world_ask:brannoc_flint:'))).toHaveLength(1);
    expect(lastAsk(s.player.seen, 'brannoc_flint')?.open).toBe(true);
  });

  it('every place regular gives its gift once, at the first thing brought back', () => {
    for (const id of WORLD_ASK_REGULARS) {
      let s = worldAskStep(known(), reg(id), T0, ALL)!.state;
      const item = pendingAsk(s.player.seen, id)!.item;
      s = give(s, item);
      const r = worldAskStep(s, reg(id), T0 + DAY, ALL)!;
      for (const [m, n] of Object.entries(D.asks[id]!.gift)) expect(r.state.player.materials[m as MaterialId] ?? 0, `${id} ${m}`).toBe((s.player.materials[m as MaterialId] ?? 0) + n);
      expect(r.state.player.wallet).toEqual(s.player.wallet);
    }
  });

  it('other regulars never ask', () => {
    for (const r of REGULARS.filter((x) => !x.place)) expect(worldAskStep(known(), r, T0, ALL)).toBeNull();
  });
});
