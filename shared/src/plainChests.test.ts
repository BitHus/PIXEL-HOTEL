// SAVE 95: the crypt's floor chests and the mine's lantern chests go closed into the bag, with the same rolls as when they opened on the spot.
import { describe, expect, it } from 'vitest';
import { bagRunFinds, findStacks, openFinds } from './closedFinds.ts';
import { MINE_HOLLOW_CHEST, MINE_POCKET_CHEST } from './config.ts';
import { cryptKey, finishRun } from './dungeon/bank.ts';
import { blockCenter } from './dungeon/grid.ts';
import { getLootTable, type Loot, rollLoot } from './dungeon/loot.ts';
import type { DungeonRun, RunEvent } from './dungeon/run.ts';
import { chestHasSpore } from './dungeon/spore.ts';
import { step } from './dungeon/step.ts';
import { enemyAt, testRun } from './dungeon/testRun.ts';
import { gemDrop } from './gems.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PLAIN_CHESTS, type PlainChestId, plainSheet } from './plainChests.ts';
import { seededRng } from './rng.ts';
import { readSave, toSaveText } from './save.ts';
import { firstSurprisePending } from './surpriseGrant.ts';

const fresh = (): GameState => createNewPlayer(undefined, 0);
const at = blockCenter(3, 3);
const noRng = (): number => { throw new Error('no rng'); };
type Found = Extract<RunEvent, { t: 'chest_found' }>;
const foundIn = (r: DungeonRun): Found[] => r.events.filter((e): e is Found => e.t === 'chest_found');
const chestRun = (kind: 'wooden' | 'golden', id = 1, patch: Partial<DungeonRun> = {}): DungeonRun => ({ ...testRun({ at, chests: [{ id, kind, mimic: false, opened: false, x: at.x, y: at.y }] }), ...patch });
const sum = (ls: readonly Loot[], ...ids: string[]): number => ls.filter((l) => ids.includes(l.item)).reduce((a, l) => a + l.qty, 0);
const event = (chest: PlainChestId, loot: Loot[], more: Partial<Found> = {}): Found => ({ t: 'chest_found', chest, loot, x: 1, y: 2, ...more });
const bagged = (s: GameState, ...events: RunEvent[]) => bagRunFinds(s, { events, floor: 2 }, noRng, 10);
const load = (text: string): GameState => {
  const r = readSave(text);
  if (!r.ok) throw new Error(r.problem);
  expect(r.dropped).toBe(0);
  return r.state;
};

describe('a floor chest goes closed into the bag', () => {
  it('holds exactly what it held when it was opened on the spot: the same rolls in the same order, and no roll more', () => {
    for (const kind of ['wooden', 'golden'] as const)
      for (let seed = 1; seed <= 60; seed++) {
        const old = seededRng(seed);
        const want = rollLoot(getLootTable(`${kind}_chest`), old).map(({ item, qty }) => ({ item, qty }));
        if (chestHasSpore(7, seed)) want.push({ item: 'glowcap_spore', qty: 1 });
        const gems = gemDrop('chest', kind === 'golden' ? 'rare' : 'common', old);
        if (gems > 0) want.push({ item: 'gems', qty: gems });
        const rng = seededRng(seed);
        const [got] = foundIn(step(chestRun(kind, seed), [], 100, rng));
        expect(got).toMatchObject({ chest: kind === 'golden' ? 'crypt_golden' : 'crypt_wooden', loot: want });
        expect(rng()).toBe(old());
      }
  });

  it('opening pays all of it once: things, furniture, and its money as gems', () => {
    const s = fresh();
    const loot = [{ item: 'gold', qty: 9 }, { item: 'bone', qty: 2 }, { item: 'bone', qty: 1 }, { item: 'skull_lamp', qty: 1 }, { item: 'gems', qty: 8 }];
    const g = bagged(s, event('crypt_golden', loot));
    expect(g.finds).toMatchObject([{ source: 'crypt_golden', tier: 'gold', depth: 2, x: 1, y: 2 }]);
    expect([g.state.player.wallet, g.state.player.materials, g.state.items]).toEqual([s.player.wallet, s.player.materials, s.items]);
    const id = g.finds[0]!.id;
    const o = openFinds(g.state, [id, id], 20);
    expect(o.opened).toHaveLength(1);
    expect(o.state.player.wallet.gems).toBe(s.player.wallet.gems! + 17);
    expect(o.state.player.materials.bone).toBe((s.player.materials.bone ?? 0) + 3);
    expect(o.state.items.filter((i) => i.typeId === 'skull_lamp')).toHaveLength(s.items.filter((i) => i.typeId === 'skull_lamp').length + 1);
    expect(o.state.player.closedFinds).toEqual([]);
    expect(openFinds(o.state, [id], 30)).toEqual({ state: o.state, opened: [] });
  });

  it('a reload changes nothing of it', () => {
    const r = step(chestRun('golden'), [], 100, seededRng(4));
    const g = bagged(fresh(), ...r.events);
    const back = load(toSaveText(g.state, 5));
    expect(back).toEqual(g.state);
    expect(openFinds(back, [g.finds[0]!.id], 20).state.player).toEqual(openFinds(g.state, [g.finds[0]!.id], 20).state.player);
  });

  it('a fall takes the run bag, never a chest you took', () => {
    const taken = step(chestRun('golden'), [], 100, seededRng(4));
    const g = bagged(fresh(), ...taken.events);
    const dead = step({ ...taken, enemies: [enemyAt(9, at.x + 30, at.y, 'skeleton', 99)], player: { ...taken.player, hp: 1 }, bag: { ...taken.bag, slots: [{ kind: 'material', id: 'bat_wing', qty: 3 }] } }, [], 1000, seededRng(1));
    expect(dead.status).toBe('dead');
    const home = finishRun(g.state, dead, 30)!;
    expect(home.player.materials.bat_wing ?? 0).toBe(0);
    expect(home.player.closedFinds).toEqual(g.state.player.closedFinds);
    expect(openFinds(home, [g.finds[0]!.id], 40).opened).toHaveLength(1);
  });

  it('a run going on in a SAVE 94 file: an opened chest gives nothing again, a closed one goes into the bag', () => {
    const run: DungeonRun = { ...chestRun('wooden', 2), caches: { floor: 1, total: 2, opened: 1, kept: [{ item: 'crystal', qty: 1 }] }, bag: { slots: [{ kind: 'material', id: 'crystal', qty: 1 }], gold: 5, gems: 0 } };
    run.chests = [{ id: 1, kind: 'golden', mimic: false, opened: true, x: at.x, y: at.y }, ...run.chests];
    const now = load(JSON.stringify({ ...JSON.parse(toSaveText({ ...fresh(), run }, 5)), version: 94 }));
    expect(now.run!.caches).toEqual(run.caches);
    const r = step(now.run!, [], 100, seededRng(3));
    expect(foundIn(r).map((e) => e.chest)).toEqual(['crypt_wooden']);
    expect(r.caches).toMatchObject({ opened: 2, kept: [{ item: 'crystal', qty: 1 }] });
    expect(r.bag).toEqual(run.bag);
  });

  it('is no part of the surprise ladder: it never uses up the first gift of the crypt or the mine', () => {
    const g = bagged(fresh(), event('crypt_wooden', [{ item: 'bone', qty: 1 }]), event('mine_hollow', [...MINE_HOLLOW_CHEST]));
    const after = openFinds(g.state, g.finds.map((f) => f.id), 20).state.player;
    for (const p of [g.state.player, after]) expect([firstSurprisePending(p, 'crypt'), firstSurprisePending(p, 'mine')]).toEqual([true, true]);
    expect(Object.keys(after.seen).filter((k) => k.startsWith('surprise:'))).toEqual([]);
  });

  it('equal chests are one stack; an extra full or glowing one stands apart; one that lost its contents stays closed', () => {
    const wood = event('crypt_wooden', [{ item: 'bone', qty: 1 }]);
    const g = bagged(fresh(), wood, wood, { ...wood, extra: true }, { ...wood, spore: true }, event('mine_pocket', [...MINE_POCKET_CHEST]));
    expect(findStacks(g.state.player.closedFinds).map((x) => [x.key, x.name, x.ids.length])).toEqual([
      ['find:mine_pocket:silver', "Miners' chest", 1],
      ['find:crypt_wooden:bronze', 'Wooden chest', 2],
      ['find:crypt_wooden:bronze:extra', 'Wooden chest (extra full)', 1],
      ['find:crypt_wooden:bronze:spore', 'Wooden chest (glowing)', 1],
    ]);
    const bare = { ...g.state, player: { ...g.state.player, closedFinds: [{ id: 1, source: 'crypt_wooden' as const, tier: 'bronze' as const, roll: 0 }] } };
    expect(openFinds(bare, [1], 9)).toEqual({ state: bare, opened: [] });
  });

  it('a damaged one never shuts the crypt door: only damage = ignored, else it pays what can be read', () => {
    const withLoot = (loot: unknown): GameState => {
      const s = fresh();
      const poor = { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 3 }, closedFinds: [{ id: 1, source: 'crypt_wooden' as const, tier: 'bronze' as const, roll: 0, loot: loot as Loot[] }] } };
      return load(toSaveText(poor, 5));
    };
    const broken = [{ item: 'gems', qty: -5 }, { item: 'bone', qty: 0.5 }, { item: 'bone', qty: '2' }, { item: 'bone', qty: 1e12 }, { item: 'no_such_thing', qty: 1 }, { item: 7, qty: 1 }, { qty: 1 }, null, 'bone'];
    for (const loot of [...broken.map((l) => [l]), broken, 'x', null, {}]) {
      const s = withLoot(loot);
      expect([cryptKey(s), findStacks(s.player.closedFinds), openFinds(s, [1], 9)]).toEqual(['free', [], { state: s, opened: [] }]);
      expect(s.player.closedFinds).toHaveLength(1); // kept in the save, never thrown away
    }
    const half = withLoot([...broken, { item: 'bone', qty: 2 }, { item: 'gold', qty: 4 }]);
    expect(cryptKey(half)).toBe('open_first');
    const o = openFinds(half, [1], 9);
    expect(o.opened[0]!.loot.map((l) => [l.item, l.qty])).toEqual([['bone', 2], ['gems', 4]]);
    expect([o.state.player.wallet.gems, cryptKey(o.state)]).toEqual([7, 'free']);
  });

  it('whatever the ledger refuses to pay does not shut the door either', () => {
    const s = bagged(fresh(), event('crypt_wooden', [{ item: 'bone', qty: 1 }])).state;
    const odd = { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 3 }, materials: { ...s.player.materials, bone: 0.5 } } };
    expect([openFinds(odd, [1], 9).opened, cryptKey(odd)]).toEqual([[], 'free']);
  });
});

describe('the chances on the card', () => {
  const gilded = { daily: { day: 0, twist: 'gilded_chests' } } as Partial<DungeonRun>;
  it.each([['wooden', {}, false], ['golden', {}, false], ['wooden', gilded, true]] as const)('match what a %s chest really holds (%#)', (kind, patch, extra) => {
    const N = 4000;
    const base = chestRun(kind, 1, patch); // one map for all
    const rng = seededRng(11);
    const hits = new Map<string, number>();
    const count = new Map<string, number>();
    for (let i = 1; i <= N; i++) {
      const [e] = foundIn(step({ ...base, chests: [{ ...base.chests[0]!, id: i }] }, [], 100, rng));
      expect(e!.extra).toBe(extra ? true : undefined);
      const loot = e!.loot.map((l) => ({ ...l, item: l.item === 'gold' ? 'gems' : l.item }));
      for (const id of new Set(loot.map((l) => l.item))) {
        hits.set(id, (hits.get(id) ?? 0) + 1);
        count.set(id, (count.get(id) ?? 0) + sum(loot, id));
      }
    }
    const sheet = plainSheet(kind === 'golden' ? 'crypt_golden' : 'crypt_wooden', { extra });
    expect([...hits.keys()].filter((id) => !sheet.some((l) => l.item === id))).toEqual([]);
    for (const l of sheet) {
      expect(Math.abs((hits.get(l.item) ?? 0) / N - l.p), l.item).toBeLessThan(0.025);
      expect(Math.abs((count.get(l.item) ?? 0) / N - l.mean), l.item).toBeLessThan(Math.max(0.05, l.mean * 0.08));
    }
  });

  it('the lantern chests always hold the same; a glowing floor always a spore', () => {
    for (const [id, want] of [['mine_pocket', MINE_POCKET_CHEST], ['mine_hollow', MINE_HOLLOW_CHEST]] as const)
      expect(plainSheet(id).map((l) => [l.item, l.p, l.min, l.max])).toEqual(want.map((l) => [l.item, 1, l.qty, l.qty]));
    expect(plainSheet('crypt_wooden', { spore: true }).find((l) => l.item === 'glowcap_spore')!.p).toBe(1);
    expect(Object.keys(PLAIN_CHESTS)).toHaveLength(4);
  });
});
