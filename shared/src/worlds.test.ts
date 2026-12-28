// OWN WORLDS WITH A LOCK BLOCK: the lens, seek and replace, the lock, the name, SAVE 73 and the per-world repair.
import { describe, expect, it } from 'vitest';
import { REALM_CROP_CAP } from './config/realm.ts';
import { WORLD_CHARS_MAX, WORLD_LOCK_GEMS, WORLD_LOCK_ID, WORLDS_KEPT_MAX } from './config/worlds.ts';
import { LEDGER_TRIM_AT, SAVE_VERSION } from './config/player.ts';
import { blockPrice } from './economy.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, MATERIAL_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { decodeRealm } from './realm/codec.ts';
import { worldKindOf } from './realm/gen4/world.ts';
import { kindOf, REALM_PALETTE_MAX, type RealmCell } from './realm/grid.ts';
import { otherCropsOf, plantRealmSeed, realmPlantProblem } from './realm/plants.ts';
import { placeRealmBlock, writeRealmCell } from './realm/place.ts';
import { newRealm, realmKey } from './realm/state.ts';
import type { Face } from './realm/target.ts';
import { emptyWorlds, foldWorld, lensWorld } from './realm/worldState.ts';
import { findSpawn, groundAt } from './realm/terrain.ts';
import { undoRealmLine } from './realm/undo.ts';
import { readSave, toSaveText } from './save.ts';
import { buyWorldLock, lockHereProblem, lockWorld, nameWorld, offerSeeds, seekWorld, worldChars, worldLockProblem, worldOverfull, worldReturns, worldsView } from './worlds.ts';

const T = 1_000_000;
const top = (x: number, y: number, z: number): Face => ({ x, y, z, n: [0, 1, 0] }) as Face;

function rich(gen = 2): GameState {
  const s = createNewPlayer(undefined, 0);
  const home = newRealm(4242, undefined, gen);
  return applyChange({ ...s, playerCreated: true, realm: home, player: { ...s.player, wallet: { ...s.player.wallet, gems: 50_000 } } }, { reason: 'debug', materials: { planks: 50, turnip_seed: 9, dirt_seed: 9 } }, 0)!;
}
/** A player with a wild world (id 1). */
function withWild(s = rich()): GameState {
  const r = seekWorld(s, offerSeeds(s)[0]!.id, false, T, true);
  if (!r.ok) throw new Error(r.problem);
  return r.state;
}
function lockOne(s: GameState): GameState {
  const bought = buyWorldLock(s, T, true) ?? s;
  const l = lensWorld(bought, bought.worlds.wild!.id)!;
  const g = decodeRealm(l.realm);
  const { x, y, z } = findSpawn(g); // the arrival cell: always open ground
  const r = lockWorld(l, g, top(x, y - 1, z), T, null, true);
  if (!r.ok) throw new Error(r.problem);
  return foldWorld(r.state)!;
}

it('the lock ghost and the lock itself give the same answer: home, wild, kept, all kept', () => {
  const s = withWild();
  const v = worldsView(s, 1, true);
  const id = s.worlds.wild!.id;
  expect([lockHereProblem(v, 0), lockHereProblem(v, id), lockHereProblem({ ...v, on: false }, id)]).toEqual(['lock_home', null, 'off']);
  const kept = worldsView(lockOne(s), id, true);
  expect(lockHereProblem(kept, id)).toBe('lock_there');
  expect(lockHereProblem({ ...v, kept: Array.from({ length: v.keptMax }) }, id)).toBe('kept_max');
});

describe('offers and seeking', () => {
  it('three different kinds, the same until a world is sought, without a seed on the screen', () => {
    const s = rich();
    const v = worldsView(s, 0, true);
    expect(v.offers).toHaveLength(3);
    expect(new Set(v.offers.map((o) => o.kind)).size).toBe(3);
    expect(worldsView(s, 0, true).offers).toEqual(v.offers);
    expect(Object.keys(v.offers[0]!).sort()).toEqual(['id', 'kind', 'title']);
    const after = withWild(s);
    expect(worldKindOf(after.worlds.wild!.realm.seed)).toBe(v.offers[0]!.kind);
    expect(worldsView(after, 0, true).offers.map((o) => o.id)).not.toContain(v.offers[0]!.id);
  });

  it('the kill switch, a stale offer and an unasked replace are refused', () => {
    const s = withWild();
    expect(seekWorld(s, offerSeeds(s)[0]!.id, true, T, false)).toEqual({ ok: false, problem: 'off' });
    expect(seekWorld(s, '0-0', true, T, true)).toEqual({ ok: false, problem: 'no_offer' });
    expect(seekWorld(s, offerSeeds(s)[0]!.id, false, T, true)).toEqual({ ok: false, problem: 'replace' });
  });

  it('replacing gives back blocks, seeds, saplings, fish and drops in one ledger entry: no gems, no xp, home untouched', () => {
    let s = withWild();
    const w = s.worlds.wild!;
    let realm = w.realm;
    const g = decodeRealm(realm);
    const y = groundAt(4, realm.seed, 10, 10);
    for (const x of [10, 11, 12]) realm = writeRealmCell(realm, g, { x, y: y + 1, z: 10 }, 'planks');
    realm = writeRealmCell(realm, g, { x: 14, y, z: 14 }, 'air'); // dug terrain gives nothing back
    const plant = { plantedAt: 0, readyAt: 9 };
    realm = {
      ...realm,
      plants: { '20,8,20': { seed: 'turnip_seed', ...plant }, '22,8,20': { seed: 'dirt_seed', with: 'clay_seed', ...plant } as never },
      trees: { '30,8,30': { kind: 'oak', plantedAt: 0, readyAt: 9, hits: 0 }, '33,8,30': { kind: 'oak', hits: 0, felledAt: 5 } } as never,
      pondStock: { '5,7,5': ['pebble_perch', 'mudfin'] } as never,
      drops: [{ ...({ uid: 1, x: 1, y: 9, z: 1, at: 0 } as object), item: 'stone', qty: 4 }] as never,
    };
    s = { ...s, worlds: { ...s.worlds, wild: { ...w, realm } } };
    const back = worldReturns(realm);
    expect(back).toMatchObject({ planks: 3, turnip_seed: 1, dirt_seed: 1, clay_seed: 1, oak_sapling: 1, stone: 4, pebble_perch: 1, mudfin: 1 });
    expect(back).not.toHaveProperty('air');
    const r = seekWorld(s, offerSeeds(s)[1]!.id, true, T, true);
    if (!r.ok) throw new Error(r.problem);
    expect(r.returned).toEqual(back);
    for (const [id, n] of Object.entries(back)) expect(r.state.player.materials[id as 'planks'], id).toBe((s.player.materials[id as 'planks'] ?? 0) + n);
    expect(r.state.ledger.length).toBe(s.ledger.length + 1);
    expect(r.state.ledger.at(-1)!.reason).toBe('world_return');
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.player.xp).toBe(s.player.xp);
    expect(r.state.realm).toBe(s.realm);
    expect(r.state.worlds.wild!.id).toBe(2);
  });
});

describe('the lens', () => {
  it('shows the world in realm, folds it back and leaves home the very same object', () => {
    const s = withWild();
    const l = lensWorld(s, 1)!;
    expect(l.realm).toBe(s.worlds.wild!.realm);
    const y = groundAt(4, l.realm.seed, 20, 20);
    const r = placeRealmBlock(l, decodeRealm(l.realm), top(20, y, 20), 'planks', T, null);
    if (!r.ok) throw new Error(r.problem);
    const f = foldWorld(r.state)!;
    expect(f.realm).toBe(s.realm);
    expect(f).not.toHaveProperty('lens');
    expect(f.worlds.wild!.realm.chunks).toBe(r.state.realm.chunks);
    expect(worldReturns(f.worlds.wild!.realm)).toEqual({ planks: 1 });
  });

  it('refuses a gen 4 land at home, a lens on a world that is gone and a foreign land', () => {
    const s = withWild();
    const l = lensWorld(s, 1)!;
    expect(foldWorld({ ...s, realm: s.worlds.wild!.realm })).toBeNull();
    expect(foldWorld({ ...l, worlds: emptyWorlds() })).toBeNull();
    expect(foldWorld({ ...l, realm: newRealm(l.realm.seed + 1, undefined, 4) })).toBeNull();
    expect(foldWorld({ ...l, realm: s.realm })).toBeNull();
    expect(lensWorld(s, 7)).toBeNull();
    expect(foldWorld(s)).toBe(s);
  });
});

describe('the lock', () => {
  it('costs the price of its block, is bound and has no other source', () => {
    expect(blockPrice(WORLD_LOCK_ID)).toBe(WORLD_LOCK_GEMS);
    const m = getMaterialType(WORLD_LOCK_ID);
    expect(m).toMatchObject({ noDrop: true });
    expect(MATERIAL_TYPES.some((x) => (x.id as string) === 'world_lock_seed')).toBe(false);
  });

  it('one spare at most, none with every kept place taken, off = not sold', () => {
    const s = withWild();
    expect(buyWorldLock(s, T, false)).toBeNull();
    const one = buyWorldLock(s, T, true)!;
    expect(one.player.wallet.gems).toBe(s.player.wallet.gems - WORLD_LOCK_GEMS);
    expect(worldLockProblem(one, true)).toBe('spare');
    expect(buyWorldLock(one, T, true)).toBeNull();
    expect(worldLockProblem({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 2999 } } }, true)).toBe('gems');
  });

  it('keeps the wild world for good: same id, the block stands, a new wild one may be sought; refused at home, twice and past the maximum', () => {
    let s = rich();
    for (let i = 0; i < WORLDS_KEPT_MAX; i++) {
      s = withWild(s);
      s = lockOne(s);
      expect(s.worlds.wild).toBeNull();
      expect(s.worlds.kept).toHaveLength(i + 1);
      expect(s.player.materials[WORLD_LOCK_ID] ?? 0).toBe(0);
    }
    const kept = s.worlds.kept[0]!;
    const g = decodeRealm(kept.realm);
    expect(kindOf(g, kept.lock!.x, kept.lock!.y, kept.lock!.z)).toBe(WORLD_LOCK_ID);
    expect(worldLockProblem(s, true)).toBe('kept_max');
    s = applyChange(withWild(s), { reason: 'debug', materials: { [WORLD_LOCK_ID]: 1 } }, T)!;
    const face = top(20, groundAt(4, s.worlds.wild!.realm.seed, 20, 20), 20);
    const wild = lensWorld(s, s.worlds.wild!.id)!;
    expect(lockWorld(wild, decodeRealm(wild.realm), face, T, null, true)).toEqual({ ok: false, problem: 'kept_max' });
    const there = lensWorld(s, kept.id)!;
    expect(lockWorld(there, g, top(24, 8, 24), T, null, true)).toEqual({ ok: false, problem: 'lock_there' });
    expect(lockWorld(s, decodeRealm(s.realm), face, T, null, true)).toEqual({ ok: false, problem: 'lock_home' });
    expect(placeRealmBlock(s, decodeRealm(s.realm), face, WORLD_LOCK_ID, T, null)).toEqual({ ok: false, problem: 'lock_home' });
    expect(undoRealmLine(there, g, [kept.lock! as never], WORLD_LOCK_ID, T).returned).toBe(0);
  });

  it('AUDIT 27 DEC: a world that is full of block kinds refuses the lock in words and takes nothing', () => {
    const s = buyWorldLock(withWild(), T, true)!;
    const l = lensWorld(s, s.worlds.wild!.id)!;
    const palette = [...l.realm.palette];
    for (let i = palette.length; i < REALM_PALETTE_MAX; i++) palette.push(`filler_${i}`);
    const full = { ...l, realm: { ...l.realm, palette } };
    const g = decodeRealm(full.realm);
    const { x, y, z } = findSpawn(g);
    expect(lockWorld(full, g, top(x, y - 1, z), T, null, true)).toEqual({ ok: false, problem: 'palette_full' });
    expect(full.player.materials[WORLD_LOCK_ID]).toBe(1);
  });

  it('only a kept world has a name: display name rules and the word filter', () => {
    const s = withWild();
    expect(nameWorld(s, 1, 'Reed Home', true)).toEqual({ ok: false, problem: 'not_kept' });
    const k = lockOne(s);
    const ok = nameWorld(k, 1, '  Reed   Home ', true);
    expect(ok.ok && ok.state.worlds.kept[0]!.name).toBe('Reed Home');
    expect(nameWorld(k, 1, 'x'.repeat(17), true)).toEqual({ ok: false, problem: 'bad_name' });
    expect(nameWorld(k, 1, '<b>', true)).toEqual({ ok: false, problem: 'bad_name' });
    expect(nameWorld(k, 1, 'fuck', true)).toEqual({ ok: false, problem: 'blocked_name' });
    expect(nameWorld(k, 9, 'Reed', true)).toEqual({ ok: false, problem: 'no_world' });
  });
});

describe('limits', () => {
  it('a full world refuses to grow but lets things go; home has no limit', () => {
    const r = newRealm(5, undefined, 4);
    const big = { ...r, chunks: { '0,0': 'x'.repeat(WORLD_CHARS_MAX) } };
    expect(worldOverfull(r, big)).toBe(true);
    expect(worldOverfull({ ...big, chunks: { '0,0': 'x'.repeat(WORLD_CHARS_MAX + 9) } }, big)).toBe(false);
    expect(worldOverfull(r, { ...big, gen: 2 })).toBe(false);
  });

  it('home and every world share one food crop cap', () => {
    const s = withWild();
    const plants = Object.fromEntries(Array.from({ length: REALM_CROP_CAP }, (_, i) => [`${i},1,1`, { seed: 'turnip_seed' as const, plantedAt: 0, readyAt: 9 }]));
    const full: GameState = { ...s, realm: { ...s.realm, plants } };
    const l = lensWorld(full, 1)!;
    expect(otherCropsOf(l)).toBe(REALM_CROP_CAP);
    expect(otherCropsOf(full)).toBe(0);
    let realm = l.realm;
    const g = decodeRealm(realm);
    const cell: RealmCell = { x: 20, y: groundAt(4, realm.seed, 20, 20), z: 20 };
    realm = writeRealmCell(realm, g, cell, 'grass');
    expect(realmPlantProblem(realm, g, cell, 'turnip_seed', null)).toBeNull();
    expect(plantRealmSeed({ ...l, realm }, g, cell, 'turnip_seed', T, null)).toEqual({ ok: false, problem: 'too_many_plants' });
    expect(plantRealmSeed({ ...l, realm }, g, cell, 'dirt_seed', T, null).ok).toBe(true);
    // And the other way round: crops in a world count at home.
    expect(otherCropsOf({ ...full, worlds: { ...full.worlds, wild: { ...full.worlds.wild!, realm: { ...realm, plants } } } })).toBe(REALM_CROP_CAP);
  });
});

/** A lived-in home land: built, dug, planted, cracked, with trees, drops and a spawn. */
function livedIn(gen: 1 | 2): GameState {
  const s = rich(gen);
  let realm = s.realm;
  const g = decodeRealm(realm);
  const cx = findSpawn(g).x;
  for (let i = 0; i < 40; i++) {
    const x = cx + (i % 8);
    const z = cx + Math.floor(i / 8);
    const y = groundAt(gen, realm.seed, x, z);
    realm = writeRealmCell(realm, g, { x, y: Math.max(1, i % 3 ? y + 1 : y), z }, i % 3 ? 'planks' : 'air');
  }
  const host = { x: cx - 3, y: groundAt(gen, realm.seed, cx - 3, cx), z: cx };
  realm = {
    ...realm, spawn: { ...host, y: host.y + 1 },
    plants: { [realmKey(host)]: { seed: 'turnip_seed', plantedAt: 5, readyAt: 9_999 } },
    trees: { [realmKey({ ...host, z: host.z + 5 })]: { kind: 'oak', plantedAt: 5, readyAt: 9_999, hits: 1 } } as never,
  };
  return { ...s, realm };
}

describe('SAVE 73', () => {
  it.each([1, 2] as const)('a SAVE 72 save with a lived-in gen %i home gets empty worlds and keeps everything else', (gen) => {
    const s = livedIn(gen);
    const file = JSON.parse(toSaveText(s, 2)) as { version: number; state: Record<string, unknown> };
    file.version = 72;
    delete file.state.worlds;
    const home = JSON.parse(JSON.stringify(file.state.realm)) as unknown;
    const r = readSave(JSON.stringify(file));
    if (!r.ok) throw new Error(r.problem);
    expect(r.dropped).toBe(0);
    expect(r.migrated).toBe(true);
    expect(r.state.realm).toEqual(home);
    expect(r.state.worlds).toEqual({ wild: null, kept: [], nextId: 1, sought: 0 });
    expect(r.state).toEqual(s);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(73);
  });

  it('worlds survive a save and load', () => {
    const s = withWild(lockOne(withWild(livedIn(2))));
    const r = readSave(toSaveText(s, 2));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.state).toEqual(s);
  });

  it('a full ledger, a big home and 4 full worlds stay under the server limit of 1,000,000 bytes', () => {
    let s = livedIn(2);
    const long = { ...s.ledger.at(-1)!, reason: 'block_break' as const, note: 'spring_cushion@realm@159,23,159', materials: { spring_cushion: 1, dirt_seed: 1 } };
    s = { ...s, ledger: Array.from({ length: LEDGER_TRIM_AT }, (_, i) => ({ ...long, id: 1_000_000 + i, at: 1_766_000_000_000 + i })) as GameState['ledger'] };
    const full = (id: number, seed: number) => {
      const realm = { ...newRealm(seed, undefined, 4), chunks: { '0,0': 'x'.repeat(WORLD_CHARS_MAX - 400) } };
      expect(worldChars(realm)).toBeLessThanOrEqual(WORLD_CHARS_MAX);
      return { id, realm, foundAt: T, keptAt: T, name: 'Sixteen letters1' };
    };
    s = { ...s, worlds: { wild: full(4, 4), kept: [full(1, 1), full(2, 2), full(3, 3)], nextId: 5, sought: 4 } };
    const text = toSaveText(s, T);
    expect(/^[\x00-\x7f]*$/.test(text)).toBe(true); // characters = bytes
    const bytes = text.length;
    expect(bytes).toBeGreaterThan(500_000); // really full, not an empty check
    expect(bytes).toBeLessThan(1_000_000);
    expect(bytes).toBeLessThan(750_000); // measured 676,000: a quarter of the limit stays free for the rest of the save
  });
});

describe('repair per world', () => {
  const load = (s: GameState) => {
    const r = readSave(toSaveText(s, 2));
    if (!r.ok) throw new Error(r.problem);
    return r;
  };

  it('a bad chunk is reset alone: the other chunks, the plants, the name, the lock and every other land stay', () => {
    let s = withWild(lockOne(withWild(livedIn(2))));
    const w = s.worlds.kept[0]!;
    const g = decodeRealm(w.realm);
    let realm = writeRealmCell(w.realm, g, { x: 20, y: 12, z: 20 }, 'planks');
    const lockChunk = Object.keys(w.realm.chunks)[0]!;
    realm = { ...realm, chunks: { ...realm.chunks, [lockChunk]: '!!not a chunk', '99,0': 'AAAA' }, plants: { '40,8,40': { seed: 'dirt_seed', plantedAt: 0, readyAt: 9 } } };
    s = { ...s, worlds: { ...s.worlds, kept: [{ ...w, realm, name: 'Reed Home' }] } };
    const r = load(s);
    expect(r.dropped).toBe(2);
    const fixed = r.state.worlds.kept[0]!;
    const after = decodeRealm(fixed.realm);
    expect(kindOf(after, 20, 12, 20)).toBe('planks');
    expect(kindOf(after, w.lock!.x, w.lock!.y, w.lock!.z)).toBe(WORLD_LOCK_ID);
    expect(fixed).toMatchObject({ id: w.id, name: 'Reed Home', keptAt: T, lock: w.lock });
    expect(Object.keys(fixed.realm.plants)).toEqual(['40,8,40']);
    expect(r.state.realm).toEqual(s.realm);
    expect(r.state.worlds.wild).toEqual(s.worlds.wild);
  });

  it('a kept world whose land cannot be read keeps its place, seed and lock', () => {
    const s = lockOne(withWild());
    const w = s.worlds.kept[0]!;
    const r = load({ ...s, worlds: { ...s.worlds, kept: [{ ...w, realm: { ...w.realm, palette: 5 as never } }] } });
    const fixed = r.state.worlds.kept[0]!;
    expect(fixed.realm).toMatchObject({ gen: 4, seed: w.realm.seed });
    expect(kindOf(decodeRealm(fixed.realm), w.lock!.x, w.lock!.y, w.lock!.z)).toBe(WORLD_LOCK_ID);
    expect(r.state.realm).toEqual(s.realm);
  });

  it('gen 4 is read in an own world only: never as the home land, and an own world is never another generator', () => {
    const s = withWild();
    const home = load({ ...s, realm: newRealm(5, undefined, 4) });
    expect(home.dropped).toBe(1);
    expect(home.state.realm.gen).toBe(2);
    expect(home.state.worlds).toEqual(s.worlds);
    const own = load({ ...s, worlds: { ...s.worlds, wild: { ...s.worlds.wild!, realm: newRealm(5, undefined, 2) } } });
    expect(own.dropped).toBe(1);
    expect(own.state.worlds.wild!.realm).toMatchObject({ gen: 4, seed: 5 });
    expect(own.state.realm).toEqual(s.realm);
  });

  it('damaged worlds never cost the game, and an id is never given twice', () => {
    const s = lockOne(withWild());
    expect(load({ ...s, worlds: 7 as never }).state.worlds).toEqual(emptyWorlds());
    const r = load({ ...s, worlds: { ...s.worlds, kept: [...s.worlds.kept, null as never, s.worlds.kept[0]!], nextId: 0 } });
    expect(r.state.worlds.kept).toHaveLength(1);
    expect(r.state.worlds.nextId).toBe(2);
    expect(r.state.realm).toEqual(s.realm);
  });
});
