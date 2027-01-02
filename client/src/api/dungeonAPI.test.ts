// Step 9: the dungeon through the GameAPI (LocalGameAPI).
import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, DIG_RUN_RETIRED_NOTICE, mergeGains, newCaveRun, newDigRun, newMineRun, newRun, saveKey, seededRng, toSaveText, type DungeonRun, type GameState } from '@pixel-hotel/shared';
import { blockCenter } from '../../../shared/src/dungeon/grid.ts';
import { enemyAt, openMap } from '../../../shared/src/dungeon/testRun.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { newCryptWearables, skullTrophyHint } from '../three/crypt/cryptRewards.ts';
import { giveBasicTools } from '@pixel-hotel/shared';

let t = 1000;
const clock = (): number => t;

function stateWith(gold: number, extra: Partial<GameState> = {}): GameState {
  const s = giveBasicTools(createNewPlayer(undefined, 0), 'weapon');
  return { ...s, playerCreated: true, player: { ...s.player, wallet: { ...s.player.wallet, gems: gold } }, ...extra };
}

function open(state: GameState, seed = 1) {
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  return { storage, api: LocalGameAPI.open(storage, clock, seededRng(seed)).api };
}

/** A run on a small open map with the player at block (3, 3). */
function handRun(patch: Partial<DungeonRun> = {}): DungeonRun {
  const run = newRun({ seed: 3, round: 1, xp: 0, gear: [], potions: 0 });
  const map = openMap();
  const at = blockCenter(3, 3);
  return { ...run, map, enemies: [], chests: [], player: { ...run.player, x: at.x, y: at.y }, ...patch };
}

const totalMaterials = (m: Record<string, number | undefined>): number => Object.values(m).reduce<number>((a, n) => a + (n ?? 0), 0);

it('banks boss rewards immediately and never saves or repeats their visual drops', async () => {
  const at = blockCenter(3, 3);
  const boss = enemyAt(1, at.x + 20, at.y, 'bone_king', 1);
  const { api, storage } = open(stateWith(100, { run: handRun({ round: 2, enemies: [boss] }) }));
  await api.dungeonResume();
  const result = (await api.dungeonInput({ t: 'click_enemy', id: 1 }))!;
  expect(result.run.events.some(e => e.t === 'loot' && e.visualAt?.x === boss.x)).toBe(true);
  expect(result.run.banked.slots.length).toBeGreaterThan(0);
  expect(storage.get(saveKey())).not.toContain('visualAt');
  const again = LocalGameAPI.open(storage, clock, seededRng(9)).api;
  await again.dungeonResume();
  const { run } = (await again.dungeonAdvance(500))!;
  expect(run.banked).toEqual(result.run.banked);
  expect(run.drops ?? []).toEqual([]);
  expect(run.events.some(e => e.t === 'loot')).toBe(false);
});

describe('mine pouches (surprise ladder V3)', () => {
  const mineWith = (dx: number, status: DungeonRun['status'] = 'active'): GameState => {
    const run = newCaveRun({ seed: 4, xp: 0, gear: [], potions: 0, pouches: { first: false } });
    const ground = [{ id: 1, tier: 'silver' as const, x: run.player.x + dx, y: run.player.y, bornMs: 0 }];
    return stateWith(100, { run: { ...run, status, enemies: [], pouches: { ...run.pouches!, ground, made: 1, popped: 1 } } });
  };

  it('a pouch walked onto is paid home at once, saved with the run, and reported once', async () => {
    const { api, storage } = open(mineWith(0));
    await api.dungeonResume();
    const u = (await api.dungeonAdvance(200))!;
    const later = (await api.dungeonAdvance(400))!;
    const got = [...(u.finds ?? []), ...(later.finds ?? [])];
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ source: 'mine_pouch', tier: 'silver', depth: 1 });
    expect((await api.dungeonAdvance(200))!.finds).toBeUndefined();
    expect((await api.getPlayer()).closedFinds).toMatchObject([{ id: got[0]!.id, tier: 'silver' }]);
    const before = (await api.getPlayer()).materials;
    expect(before).toEqual(mineWith(0).player.materials); // closed: nothing paid yet
    const [o] = await api.openFinds([got[0]!.id, got[0]!.id]);
    expect(await api.openFinds([got[0]!.id])).toEqual([]); // once only
    const mats = (await api.getPlayer()).materials;
    for (const l of o!.loot.filter((x) => x.kind === 'floor')) expect(mats[l.item as keyof typeof mats]).toBeGreaterThanOrEqual(l.qty);
    expect((await api.getPlayer()).wallet.gems).toBe(100);
    const again = LocalGameAPI.open(storage, clock, seededRng(9)).api;
    expect((await again.getRun())!.run.pouches!.ground).toHaveLength(0);
    expect((await again.getPlayer()).materials).toEqual(mats);
  });

  it('leaving with one on the floor still pays it', async () => {
    const { api } = open(mineWith(300));
    await api.dungeonResume();
    const u = (await api.dungeonInput({ t: 'leave' }))!;
    expect(u.result?.status).toBe('left');
    expect(u.finds?.[0]).toMatchObject({ tier: 'silver', left: true });
  });
});

describe('the insect net (the calm mine)', () => {
  it('swapping the net away on the way to an insect ends the catch; with the net in the hand it is netted', async () => {
    for (const swap of [true, false]) {
      const cave = newCaveRun({ seed: 4, xp: 0, gear: [], potions: 0, calm: true });
      const at = blockCenter(3, 3);
      const bug = { ...cave.dig!.bugs![0]!, id: 1, kind: 'stone_woodlouse' as const, x: at.x + 90, y: at.y, act: 'rest' as const, ms: 60_000 };
      delete bug.node;
      const base = stateWith(100);
      const hold = (hand: 'net' | 'pickaxe') => ({ ...base.player.equipped!, hand });
      const { api } = open({ ...base, run: { ...cave, map: openMap(), player: { ...cave.player, x: at.x, y: at.y }, dig: { ...cave.dig!, kinds: openMap().blocks.map(() => '' as const), hazards: [], bugs: [bug] } }, player: { ...base.player, gear: [...base.player.gear, 'basic_net'], equipped: hold('net') } });
      await api.dungeonResume();
      expect((await api.dungeonInput({ t: 'catch', id: 1 }))!.run.player.targetBug).toBe(1);
      await api.dungeonAdvance(100);
      if (swap) await api.holdTool('pickaxe');
      const { run: after } = (await api.dungeonAdvance(4000))!;
      expect(after.bugs?.stone_woodlouse ?? 0).toBe(swap ? 0 : 1);
      expect(after.player.targetBug ?? null).toBeNull();
      expect(after.dig!.bugs).toHaveLength(swap ? 1 : 0);
    }
  });
});

describe('run chest (surprise ladder V4)', () => {
  it('leaving pays one chest home, saved with the bank and reported once; the first is bronze', async () => {
    const { api, storage } = open(stateWith(100, { run: handRun({ status: 'exit_choice' }) }));
    await api.dungeonResume();
    const u = (await api.dungeonInput({ t: 'choose_exit', choice: 'leave' }))!;
    expect(u.result?.status).toBe('left');
    expect(u.finds).toHaveLength(1);
    expect(u.finds![0]).toMatchObject({ source: 'run_chest', tier: 'bronze', first: true, end: { how: 'left', floor: 1 } });
    expect(await api.dungeonAdvance(200)).toBeNull();
    const later = LocalGameAPI.open(storage, clock, seededRng(9)).api; // closed over a reload
    expect(await later.openFinds([u.finds![0]!.id])).toHaveLength(1);
    const again = await later.getPlayer();
    expect(again.closedFinds).toEqual([]);
    expect(again.wardrobe.tallow_lantern).toBe(1);
    expect(again.materials.bone).toBe(2);
  });

  it('giving up on floor 1 pays none, also after a hit and xp', async () => {
    const { api } = open(stateWith(100, { run: handRun({ lastHitBy: 'slime', xpGained: 4 }) }));
    await api.dungeonResume();
    const u = (await api.dungeonInput({ t: 'abandon' }))!;
    expect(u.result?.status).toBe('dead');
    expect(u.finds).toBeUndefined();
  });
});

describe('a floor chest (SAVE 95)', () => {
  it('goes closed into the bag in the save of that step; a reload and a fall leave it there, and it opens once', async () => {
    const at = blockCenter(3, 3);
    const { api, storage } = open(stateWith(100, { run: handRun({ chests: [{ id: 1, kind: 'golden', mimic: false, opened: false, x: at.x, y: at.y }] }) }));
    await api.dungeonResume();
    const u = (await api.dungeonAdvance(100))!;
    expect(u.finds).toMatchObject([{ source: 'crypt_golden', tier: 'gold' }]);
    expect([u.gains, u.run.bag.slots, u.run.bag.gold]).toEqual([[], [], 0]);
    const closed = (await api.getPlayer()).closedFinds!;
    const mid = LocalGameAPI.open(storage, clock, seededRng(9)).api; // the tab closed right here
    expect((await mid.getPlayer()).closedFinds).toEqual(closed);
    await mid.dungeonResume();
    expect((await mid.dungeonAdvance(500))!.finds).toBeUndefined(); // it is gone from the floor
    mid.state = { ...mid.state, run: { ...mid.state.run!, enemies: [enemyAt(1, at.x + 30, at.y, 'skeleton', 99)], player: { ...mid.state.run!.player, hp: 1 } } };
    const end = (await mid.dungeonAdvance(3000))!; // an Abandon leaves it behind: findsAbandon.test.ts
    expect(end.result).toMatchObject({ status: 'dead', lost: { slots: [], gold: 0 } });
    const home = LocalGameAPI.open(storage, clock, seededRng(2)).api;
    expect((await home.getPlayer()).closedFinds![0]).toEqual(closed[0]);
    const [o] = await home.openFinds([closed[0]!.id]);
    expect(o!.loot.reduce((a, l) => a + l.qty, 0)).toBe(closed[0]!.loot!.reduce((a, l) => a + l.qty, 0));
    expect(await home.openFinds([closed[0]!.id])).toEqual([]);
  });
});

describe('a run whose loot cannot be booked (review 618)', () => {
  it('keeps the run and the loot, shows nothing as received, and books once it can', async () => {
    const { api } = open(stateWith(100, { run: handRun({ status: 'exit_choice' }) }));
    await api.dungeonResume();
    const bag = { slots: [{ kind: 'material' as const, id: 'bone' as const, qty: 3 }], gold: 0.5, gems: 0 };
    const before = { ...api.state, run: { ...api.state.run!, bag } };
    api.state = before;
    const u = (await api.dungeonInput({ t: 'choose_exit', choice: 'leave' }))!;
    expect(u.result).toBeNull();
    expect(u.gains).toEqual([]);
    expect(u.finds).toBeUndefined();
    expect(u.run.status).toBe('exit_choice');
    expect(api.state).toEqual(before);
    api.state = { ...before, run: { ...before.run, bag: { ...bag, gold: 5 } } };
    expect((await api.dungeonInput({ t: 'choose_exit', choice: 'leave' }))!.result?.status).toBe('left');
    expect(api.state.run).toBeNull();
    expect(api.state.player.materials.bone).toBeGreaterThanOrEqual(3);
  });
});

describe('dungeonStart', () => {
  it('takes exactly 10 gold with 10 or more, through the ledger', async () => {
    const { api } = open(stateWith(10));
    const run = await api.dungeonStart();
    expect(run?.status).toBe('active');
    expect((await api.getPlayer()).wallet.gems).toBe(0);
    expect(await api.dungeonStart()).toBeNull(); // one run at a time
    const { api: rich } = open(stateWith(250));
    await rich.dungeonStart();
    expect((await rich.getPlayer()).wallet.gems).toBe(240);
  });

  it('is free with less than 10 gold', async () => {
    const { api } = open(stateWith(9));
    expect(await api.dungeonStart()).not.toBeNull();
    expect((await api.getPlayer()).wallet.gems).toBe(9);
  });

  it('takes the potions along and gives the unused ones back', async () => {
    const s = stateWith(100);
    const { api } = open({ ...s, player: { ...s.player, potions: 2 } });
    const run = await api.dungeonStart();
    expect(run?.player.potions).toBe(2);
    expect((await api.getPlayer()).potions).toBe(0);
    await api.dungeonInput({ t: 'choose_exit', choice: 'leave' }); // not at the exit: nothing
    const view = (await api.getRun())!;
    expect(view.run.status).toBe('active');
  });
});

describe('the Blacksmith and crafting', () => {
  it('the Blacksmith sells potions only; buying fails without enough gold', async () => {
    const { api } = open(stateWith(29));
    expect(await api.buyGear('health_potion')).toEqual([{ itemId: 'health_potion', count: 1, rank: 'common' }]);
    expect((await api.getPlayer()).wallet.gems).toBe(9);
    expect(await api.buyGear('health_potion')).toBeNull(); // 9 gold left
    expect((await api.getPlayer()).gear).toEqual(['basic_rod', 'basic_axe', 'basic_pickaxe', 'basic_sword']); // TOOLS 21 DEC: no potion is gear
  });

  it('crafts into the bag and fails without the materials', async () => {
    const s = stateWith(0);
    const { api } = open({ ...s, player: { ...s.player, materials: { bone: 10, wood: 2, rusty_buckle: 2 } } });
    expect(await api.craft('skull_lamp')).toBeNull();
    expect(await api.craft('bone_chair')).toEqual([{ itemId: 'bone_chair', count: 1, rank: expect.any(String) }]);
    const inv = await api.getInventory();
    expect(inv.materials).toEqual({});
    expect(inv.furniture.map((i) => i.typeId)).toEqual(['bone_chair']);
  });

  it('SH7 bench: a try takes nothing, records a right set, saves it, and refuses what the bag does not hold', async () => {
    const s = stateWith(0);
    const { api, storage } = open({ ...s, player: { ...s.player, materials: { bone: 6, wood: 2 } } });
    expect(await api.benchTry([{ id: 'bone', n: 7 }])).toBeNull();
    expect(await api.benchTry([])).toBeNull();
    expect(await api.benchTry([{ id: 'bone', n: 5 }, { id: 'wood', n: 2 }])).toMatchObject({ hint: 'count', fresh: [] });
    expect((await api.getPlayer()).benchMisses).toEqual({ antler_mount: 1 });
    expect(await api.benchTry([{ id: 'bone', n: 6 }, { id: 'wood', n: 2 }])).toMatchObject({ hint: 'match', fresh: ['antler_mount'] });
    const p = await api.getPlayer();
    expect(p.materials).toEqual({ bone: 6, wood: 2 });
    expect(p.benchFound).toEqual(['antler_mount']);
    expect(await LocalGameAPI.open(storage, clock, seededRng(1)).api.getPlayer()).toMatchObject({ benchFound: ['antler_mount'] });
  });
});

describe('a run in the game', () => {
  /** One blow from falling; what it drops is run loot (a real chest goes closed into the bag at home). */
  const mimic = () => ({ ...enemyAt(1, blockCenter(3, 3).x + 20, blockCenter(3, 3).y, 'skeleton', 1), mimic: true });

  it('a full bag: what does not fit lies on the ground, never lost (owner 24 Dec)', async () => {
    const full = Array.from({ length: 12 }, () => ({ kind: 'furniture' as const, typeId: 'wall_torch' }));
    let tested = false;
    for (let seed = 1; seed < 30 && !tested; seed++) {
      const { api } = open(stateWith(0, { run: handRun({ enemies: [mimic()], bag: { slots: full, gold: 0, gems: 0 } }) }), seed);
      await api.dungeonResume();
      await api.dungeonInput({ t: 'click_enemy', id: 1 });
      const r = (await api.dungeonAdvance(2000))!.run;
      expect(r.enemies).toEqual([]);
      expect(r.bag.slots).toEqual(full);
      expect(r.lost.slots).toEqual([]);
      if ((r.drops ?? []).length > 0) tested = true;
    }
    expect(tested).toBe(true);
  });

  it('gains: the loot of a felled mimic and its kill drop list what went into the run bag (step BG3)', async () => {
    const { api } = open(stateWith(0, { run: handRun({ enemies: [mimic()] }) }), 3);
    await api.dungeonResume();
    const gains = (await api.dungeonInput({ t: 'click_enemy', id: 1 }))!.gains.slice();
    for (let k = 0; k < 20; k++) gains.push(...(await api.dungeonAdvance(100))!.gains);
    const run = (await api.getRun())!.run;
    expect(run.enemies).toEqual([]);
    // Whatever the bag holds came as a gain, with the same counts (gold is not a gain).
    const inBag: Record<string, number> = {};
    for (const s of run.bag.slots) inBag[s.kind === 'material' ? s.id : s.typeId] = (inBag[s.kind === 'material' ? s.id : s.typeId] ?? 0) + (s.kind === 'material' ? s.qty : 1);
    const gained: Record<string, number> = {};
    for (const g of mergeGains(gains)) gained[g.itemId] = (gained[g.itemId] ?? 0) + g.count;
    // Gems are a gain too (id 'gems') once picked up: the same number as the bag's gems.
    const gems = gained.gems ?? 0;
    delete gained.gems;
    expect(gained).toEqual(inBag);
    expect(gems).toBe(run.bag.gems);
    expect(gains.length).toBeGreaterThan(0);
    // A call with nothing found gives an empty list.
    expect((await api.dungeonAdvance(100))!.gains).toEqual([]);
  });

  it('gains: what did not fit in a full bag is not a gain', async () => {
    const full = Array.from({ length: 12 }, () => ({ kind: 'furniture' as const, typeId: 'wall_torch' }));
    const { api } = open(stateWith(0, { run: handRun({ enemies: [mimic()], bag: { slots: full, gold: 0, gems: 0 } }) }), 3);
    await api.dungeonResume();
    const gains = (await api.dungeonInput({ t: 'click_enemy', id: 1 }))!.gains.slice();
    for (let k = 0; k < 20; k++) gains.push(...(await api.dungeonAdvance(100))!.gains);
    const run = (await api.getRun())!.run;
    expect(run.bag.slots).toEqual(full);
    // Gems take no slot: they still come in a full bag.
    expect(gains.filter((g) => g.itemId !== 'wall_torch' && g.itemId !== 'gems')).toEqual([]);
  });

  it('gains: killing an enemy gives its drop (here the Bone King always drops), and banking at the exit gives none again', async () => {
    const at = blockCenter(3, 3);
    const run = handRun({ round: 2, enemies: [enemyAt(1, at.x + 30, at.y, 'bone_king', 1)] });
    const { api } = open(stateWith(0, { run }), 5);
    await api.dungeonResume();
    const hit = (await api.dungeonInput({ t: 'click_enemy', id: 1 }))!;
    const all = [...hit.gains];
    for (let k = 0; k < 30; k++) all.push(...(await api.dungeonAdvance(100))!.gains);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((g) => g.count > 0)).toBe(true);
  });

  it('keeps the first Knight helm and trophy supplies after dying past the king, without paying twice', async () => {
    const at = blockCenter(3, 3);
    const run = handRun({
      round: 2,
      enemies: [enemyAt(1, at.x + 20, at.y, 'bone_king', 1), enemyAt(2, at.x - 30, at.y, 'skeleton', 99)],
      bag: { slots: [{ kind: 'material', id: 'bone_dust', qty: 8 }, { kind: 'material', id: 'rusty_buckle', qty: 1 }], gold: 0, gems: 0 },
    });
    const { api, storage } = open(stateWith(0, { run: { ...run, player: { ...run.player, hp: 1 } } }));
    const before = await api.getPlayer();
    await api.dungeonResume();
    const hit = await api.dungeonInput({ t: 'click_enemy', id: 1 });
    expect(hit?.run.bossDefeated).toBe(true);
    expect(newCryptWearables(before, await api.getPlayer())).toEqual([]);
    let update = hit;
    for (let i = 0; i < 30 && !update?.result; i++) update = await api.dungeonAdvance(1000);
    const end = update!.result!;
    expect(end).toMatchObject({ status: 'dead', lastHitBy: 'skeleton' });
    const after = await api.getPlayer();
    expect(newCryptWearables(before, after)).toEqual(['knight_helm']);
    expect(after.materials).toMatchObject({ bone_dust: 8, rusty_buckle: 1 });
    expect(skullTrophyHint(end.banked, after.materials)).toContain('Workshop → Crafting');
    expect(await api.craft('skull_trophy')).toMatchObject([{ itemId: 'skull_trophy', count: 1 }]);
    expect(await api.craft('skull_trophy')).toBeNull();
    const stock = (await api.getInventory()).materials;
    expect(stock.bone_dust ?? 0).toBe(0);
    expect(stock.rusty_buckle ?? 0).toBe(0);
    expect((await api.setLook({ ...api.snapshot().look, hat: 'knight_helm' })).hat).toBe('knight_helm');
    expect(await api.dungeonAdvance(1000)).toBeNull();
    const reloaded = LocalGameAPI.open(storage, clock).api;
    expect((await reloaded.getInventory()).furniture.filter(i => i.typeId === 'skull_trophy')).toHaveLength(1);
    expect(reloaded.snapshot().look.hat).toBe('knight_helm');
    expect((await reloaded.getPlayer()).wardrobe.knight_helm).toBe(1);

    const repeat = open({ ...reloaded.snapshot(), run: handRun({ status: 'exit_choice', bossDefeated: true, kills: { bone_king: 1 } }) }).api;
    await repeat.dungeonResume();
    const left = await repeat.dungeonInput({ t: 'choose_exit', choice: 'leave' });
    expect(left?.result?.status).toBe('left');
    const again = await repeat.getPlayer();
    expect(again.wardrobe.knight_helm).toBe(1);
    expect(newCryptWearables(after, again)).toEqual([]);
  });

  it('banked loot appears in the bag exactly once', async () => {
    const bag = { slots: [{ kind: 'material' as const, id: 'bone' as const, qty: 7 }, { kind: 'furniture' as const, typeId: 'skull_lamp' }], gold: 33, gems: 0 };
    const { api, storage } = open(stateWith(50, { run: handRun({ status: 'exit_choice', bag }) }));
    await api.dungeonResume();
    const u = (await api.dungeonInput({ t: 'choose_exit', choice: 'leave' }))!;
    expect(u.result).toMatchObject({ status: 'left', banked: bag });
    expect(u.gains).toEqual([]); // the finds were shown when they were found
    const check = async (a: LocalGameAPI) => {
      const inv = await a.getInventory();
      expect(inv.materials.bone).toBe(7); // the run chest lies closed in the bag
      expect((await a.getPlayer()).closedFinds).toMatchObject([{ source: 'run_chest', first: true }]);
      expect(inv.furniture.filter((i) => i.typeId === 'skull_lamp')).toHaveLength(1);
      expect((await a.getPlayer()).wallet.gems).toBe(83);
      expect(await a.getRun()).toBeNull();
    };
    await check(api);
    // Nothing more comes from more inputs, steps or a reload.
    expect(await api.dungeonInput({ t: 'choose_exit', choice: 'leave' })).toBeNull();
    expect(await api.dungeonAdvance(1000)).toBeNull();
    await check(LocalGameAPI.open(storage, clock).api);
    expect(api.snapshot().ledger.filter((e) => e.reason === 'dungeon_bank')).toHaveLength(1);
  });

  it('death never banks anything (only half the bag gold is kept); xp is kept', async () => {
    const s = stateWith(40);
    const bag = { slots: [{ kind: 'material' as const, id: 'crystal' as const, qty: 3 }], gold: 21, gems: 0 };
    const at = blockCenter(3, 3);
    const run = handRun({ bag, xpGained: 6, enemies: [enemyAt(1, at.x + 30, at.y, 'skeleton', 99)] });
    const { api } = open({ ...s, run: { ...run, player: { ...run.player, hp: 1, xp: 6 } } });
    await api.dungeonResume();
    const u = (await api.dungeonAdvance(2000))!;
    expect(u.result).toMatchObject({ status: 'dead', lastHitBy: 'skeleton', xpGained: 6 });
    expect((await api.getInventory()).materials).toEqual(s.player.materials); // the chest is still closed
    expect((await api.getPlayer()).xp).toBe(6);
    const opened = await api.openFinds(u.finds!.map((x) => x.id));
    const inv = await api.getInventory();
    // Only the run chest comes home (surprise ladder V4: always one, also after a fall): the first holds 2 bones and 1 cloth.
    expect(opened.flatMap((x) => x.loot.filter((l) => l.kind === 'floor'))).toEqual([{ item: 'bone', qty: 2, kind: 'floor' }, { item: 'cloth', qty: 1, kind: 'floor' }]);
    expect(inv.materials.crystal ?? 0).toBe(s.player.materials.crystal ?? 0);
    expect(totalMaterials(inv.materials)).toBe(totalMaterials(s.player.materials) + 3);
    expect(inv.furniture).toEqual([]);
    const p = await api.getPlayer();
    expect(p.wallet.gems).toBe(40 + 10);
    expect(p.xp).toBe(6 + 2 * 2); // + the run chest's two new Book entries (bone, tallow lantern; ledger.ts book_entry)
    expect(await api.getRun()).toBeNull();
  });

  it('saving mid-run and reloading resumes the run, paused until Resume', async () => {
    const { api, storage } = open(stateWith(100));
    await api.dungeonStart();
    const walked = (await api.dungeonInput({ t: 'click_point', x: 0, y: 0 }))!.run;
    const moved = (await api.dungeonAdvance(2500))!.run;
    expect(moved.timeMs).toBeGreaterThan(walked.timeMs);
    // Reload (the save was written at the latest every 2 s of run time and on every change).
    const again = LocalGameAPI.open(storage, clock).api;
    const view = (await again.getRun())!;
    expect(view.paused).toBe(true);
    expect(view.run.seed).toBe(moved.seed);
    expect(view.run.timeMs).toBeGreaterThanOrEqual(2000);
    // Paused: time does not move and inputs are ignored.
    expect((await again.dungeonAdvance(5000))!.run.timeMs).toBe(view.run.timeMs);
    expect(await again.dungeonInput({ t: 'drink_potion' })).toBeNull();
    await again.dungeonResume();
    expect((await again.dungeonAdvance(500))!.run.timeMs).toBe(view.run.timeMs + 500);
    expect((await again.getRun())!.paused).toBe(false);
  });

  it('the dungeon hint shows when the shop has nothing to sell, and goes once you go in', async () => {
    const { api } = open(stateWith(100, { hintsDone: 3 }));
    expect(await api.currentHint()).toMatch(/crypt run/);
    await api.dungeonStart();
    // The next quest (step 9b) is the farm.
    expect(await api.currentHint()).toMatch(/farm/);
    expect(api.snapshot().hintsDone).toBe(4);
  });
});

describe('Q9 dodge + Q10 attack button through the GameAPI', () => {
  it('a held attack repeats until attack_release; a dodge rolls (and no hit lands meanwhile)', async () => {
    const at = blockCenter(3, 3);
    const { api } = open(stateWith(0, { run: handRun({ enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 1e6)] }) }));
    await api.dungeonResume();
    const held = (await api.dungeonInput({ t: 'attack', hold: true }))!.run;
    expect(held.events.filter((e) => e.t === 'hit')).toHaveLength(1);
    let hits = 0;
    for (let k = 0; k < 7; k++) hits += (await api.dungeonAdvance(100))!.run.events.filter((e) => e.t === 'hit').length;
    expect(hits).toBe(2); // at 350 and 700 ms
    await api.dungeonInput({ t: 'attack_release' });
    const rolled = (await api.dungeonInput({ t: 'dodge', dx: 0, dy: 1 }))!.run;
    expect(rolled.events).toContainEqual({ t: 'dodge', dx: 0, dy: 1 });
    const after = (await api.dungeonAdvance(300))!.run;
    expect(after.player.y).toBeGreaterThan(at.y + 40);
    expect(after.events.some((e) => e.t === 'hit')).toBe(false);
  });
});

// MINE CAVES slice 3: an OLD dig-mine visit in a save is ended safely on open (before any Resume screen), nothing lost.
describe('opening a save with an old dig-mine visit', () => {
  it('banks its bag, clears the run (no Resume), and tells the player; a cave run stays for Resume', () => {
    const dig = newDigRun({ seed: 5, xp: 0, gear: [], potions: 0 });
    const run: DungeonRun = { ...dig, bag: { slots: [{ kind: 'material', id: 'copper_ore', qty: 4 }], gold: 0, gems: 3 } };
    const s = stateWith(50, { run });
    const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
    const { api, notice } = LocalGameAPI.open(storage, clock, seededRng(1));
    expect(api.state.run).toBeNull();
    expect(api.runPaused).toBe(false);
    expect(api.state.player.materials.copper_ore ?? 0).toBe((s.player.materials.copper_ore ?? 0) + 4);
    expect(api.state.player.wallet.gems).toBe(53);
    expect(notice).toContain(DIG_RUN_RETIRED_NOTICE);
    const cave = newCaveRun({ seed: 5, xp: 0, gear: [], potions: 0 });
    const kept = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(stateWith(50, { run: cave }), 0) }), clock, seededRng(1));
    expect(kept.api.state.run?.dig?.cave).toBe(true);
    expect(kept.api.runPaused).toBe(true);
    expect(kept.notice ?? '').not.toContain(DIG_RUN_RETIRED_NOTICE);
  });
});

describe('opening a save with a visit to the rock mine from before the dig mine (no `dig`)', () => {
  // As a save of version 10 held it: none of the fields later versions gave a run (gems, floor pickups, kills, the Book).
  const oldSave = (hand: 'pickaxe' | 'weapon' = 'pickaxe'): string => {
    const rock = newMineRun({ seed: 5, visit: 1, xp: 0, gear: [], potions: 2 });
    const { kills: _k, met: _m, pickups: _p, ...run } = { ...rock, bag: { slots: [{ kind: 'material', id: 'copper_ore', qty: 4 }], gold: 6 }, banked: { slots: [], gold: 0 }, lost: { slots: [], gold: 0 } };
    const s = giveBasicTools(stateWith(500), hand);
    return JSON.stringify({ version: 10, savedAt: 0, state: { ...s, player: { ...s.player, level: 3, xp: 40, potions: 0 }, run } });
  };

  it('ends it with everything kept, says so, and the mine and the crypt open again', async () => {
    const without = JSON.parse(oldSave()) as { state: { run: unknown } };
    without.state.run = null;
    const base = LocalGameAPI.open(memoryStorage({ [saveKey(10)]: JSON.stringify(without) }), clock, seededRng(1)).api.state.player;
    for (const go of ['mine', 'crypt'] as const) {
      const storage = memoryStorage({ [saveKey(10)]: oldSave(go === 'mine' ? 'pickaxe' : 'weapon') });
      const { api, notice } = LocalGameAPI.open(storage, clock, seededRng(1));
      expect(notice).toContain(DIG_RUN_RETIRED_NOTICE);
      expect(api.state.run).toBeNull();
      expect(api.state.player.materials.copper_ore ?? 0).toBe((base.materials.copper_ore ?? 0) + 4);
      expect(api.state.player.wallet.gems).toBe(base.wallet.gems + 6);
      expect(api.state.player.potions).toBe(base.potions + 2);
      expect(go === 'mine' ? await api.mineStart() : await api.dungeonStart()).not.toBeNull();
    }
  });
});

describe('a run and a phone that closes the game (audit 27 Dec)', () => {
  it('pausing keeps the quiet steps since the last save', async () => {
    const { api, storage } = open(stateWith(100, { run: handRun() }));
    await api.dungeonResume();
    await api.dungeonAdvance(300);
    await api.dungeonAdvance(300);
    const now = (await api.getRun())!.run.timeMs;
    await api.dungeonPause();
    expect((await LocalGameAPI.open(storage, clock, seededRng(9)).api.getRun())!.run.timeMs).toBe(now);
  });

  it('hiding the page keeps the quiet steps too, in the mine as in the crypt', async () => {
    const handlers = new Map<string, () => void>();
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    vi.stubGlobal('window', { setInterval: () => 0, clearInterval: () => {}, addEventListener: (name: string, f: () => void) => handlers.set(name, f) });
    try {
      const cave = newCaveRun({ seed: 5, xp: 0, gear: [], potions: 0 });
      const { api, storage } = open(stateWith(100, { run: { ...cave, enemies: [] } }));
      api.startClock();
      await api.dungeonResume();
      await api.dungeonAdvance(300);
      await api.dungeonAdvance(300);
      const now = (await api.getRun())!.run.timeMs;
      const saved = async () => (await LocalGameAPI.open(memoryStorage({ [saveKey()]: storage.get(saveKey())! }), clock, seededRng(9)).api.getRun())!.run.timeMs;
      expect(await saved()).toBeLessThan(now);
      handlers.get('visibilitychange')!();
      expect(await saved()).toBe(now);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a run saved while Attack was held does not hit by itself after Resume', async () => {
    const at = blockCenter(3, 3);
    const { api, storage } = open(stateWith(0, { run: handRun({ enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 1e6)] }) }));
    await api.dungeonResume();
    await api.dungeonInput({ t: 'attack', hold: true });
    const { api: again } = LocalGameAPI.open(storage, clock, seededRng(9));
    expect(again.state.run!.player.attackHold).toBe(true);
    await again.dungeonResume();
    let hits = 0;
    for (let k = 0; k < 10; k++) hits += (await again.dungeonAdvance(100))!.run.events.filter((e) => e.t === 'hit').length;
    expect(hits).toBe(0);
    expect((await again.dungeonInput({ t: 'attack', hold: true }))!.run.events.filter((e) => e.t === 'hit')).toHaveLength(1);
  });
});

describe('SAVE 83 -> 84 with a run going (bundle 29 Dec)', () => {
  /** The save of the build before this bundle. */
  const as83 = (state: GameState): string => JSON.stringify({ ...(JSON.parse(toSaveText(state, 0)) as object), version: 83 });
  const load = (text: string) => LocalGameAPI.open(memoryStorage({ [saveKey(83)]: text }), clock, seededRng(9));

  it('a mine visit loads unchanged from a SAVE 83 save, goes on, and survives the next save and reload', async () => {
    const cave = newCaveRun({ seed: 5, xp: 0, gear: [], potions: 2 });
    const before = stateWith(100, { run: { ...cave, enemies: [], bag: { ...cave.bag, slots: [{ kind: 'material', id: 'copper_ore', qty: 4 }], gold: 6 } } });
    const { api } = load(as83(before));
    // SAVE 86 (THE CALM MINE): the visit is the same one, with insects for the foes.
    const { calm, dig, enemies, ...rest } = api.state.run!;
    const { dig: digWas, enemies: _foes, ...was } = JSON.parse(JSON.stringify(before.run)) as DungeonRun;
    expect(rest).toEqual(was);
    expect([calm, enemies, dig!.kinds, dig!.hits]).toEqual([true, [], digWas!.kinds, digWas!.hits]);
    expect(api.state.player.wallet).toEqual(before.player.wallet);
    expect(api.state.player.materials).toEqual(before.player.materials);
    await api.dungeonResume();
    await api.dungeonAdvance(500);
    await api.dungeonPause();
    const now = JSON.parse(JSON.stringify(api.state.run)) as DungeonRun;
    expect(now.timeMs).toBeGreaterThan(before.run!.timeMs);
    const again = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(api.state, 0) }), clock, seededRng(9)).api;
    expect(again.state.run!.bag).toEqual(before.run!.bag);
    expect(again.state.run!.timeMs).toBe(now.timeMs);
  });

  it('a visit to the old rock mine in a SAVE 83 save ends with everything kept, and is still gone after the next reload', async () => {
    const rock = newMineRun({ seed: 5, visit: 1, xp: 0, gear: [], potions: 2 });
    const before = stateWith(100, { run: { ...rock, bag: { ...rock.bag, slots: [{ kind: 'material', id: 'copper_ore', qty: 4 }], gold: 6 } } });
    const { api, notice } = load(as83(before));
    expect(notice).toContain(DIG_RUN_RETIRED_NOTICE);
    const again = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(api.state, 0) }), clock, seededRng(9)).api;
    expect(again.state.run).toBeNull();
    expect(again.state.player.materials.copper_ore).toBe((before.player.materials.copper_ore ?? 0) + 4);
    expect(again.state.player.wallet.gems).toBe(106);
    expect(again.state.player.potions).toBe(before.player.potions + 2);
  });

  it('the Stone Watcher: saved in the middle of a sweep, in every phase, the fight goes on after a reload as if nothing happened', async () => {
    const at = blockCenter(3, 3);
    for (const phase of [1, 2, 3] as const) for (const tier of [1, 4]) {
      const boss = { ...enemyAt(1, at.x + 32, at.y, 'bone_king'), hp: 60, boss: { phase, n: 1, staggerMs: 0, off: [] } };
      const run = handRun({ enemies: [boss], bossPhases: true, fight2: true, watcher: true, tier });
      const { api } = open(stateWith(100, { run: { ...run, player: { ...run.player, hp: 500, maxHp: 500 } } }));
      await api.dungeonResume();
      for (let i = 0; i < 80 && api.state.run!.enemies[0]!.boss?.move !== 'sweep'; i++) await api.dungeonAdvance(100);
      expect(api.state.run!.enemies[0]!.boss?.move, `phase ${phase} tier ${tier}`).toBe('sweep');
      await api.dungeonPause();
      const again = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(api.state, 0) }), clock, seededRng(9)).api;
      expect(again.state.run).toEqual(JSON.parse(JSON.stringify(api.state.run)));
      expect(again.state.run!.watcher).toBe(true);
      const blows = async (a: LocalGameAPI): Promise<unknown[]> => {
        await a.dungeonResume();
        const out: unknown[] = [];
        for (let i = 0; i < 80; i++) for (const e of (await a.dungeonAdvance(100))!.run.events) if (e.t === 'boss_move' || e.t === 'boss_land') out.push([e.t, e.move]);
        return out;
      };
      const [on, reloaded] = [await blows(api), await blows(again)];
      expect(on.length).toBeGreaterThan(3);
      expect(reloaded).toEqual(on);
    }
  });
});
