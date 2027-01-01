import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS } from '../config/blocks.ts';
import { GIANT_BONUS_ITEMS, GIANT_CROPS, GIANT_HITS, GIANT_ITEMS, GIANT_MERGE_CHANCE, GIANT_PLANT_SPAN_MS } from '../config/farmCare.ts';
import type { GameState } from '../gameState.ts';
import type { Plant } from '../room.ts';
import { seedGrows } from '../seeds.ts';
import { giantGaps, giantMerges, hitRealmGiant, realmGiantAt, realmGiantFields, realmGiants } from './giantCrops.ts';
import { hitRealmPlant } from './plants.ts';
import { always, realmKit } from './testKit.ts';

const READY = 100_000;
const key = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** A w x d field of one seed from (x0, y, z0), plant i planted at t0 + i * step (all ripe at READY). */
function field(seed: string, x0: number, y: number, z0: number, w: number, d: number, t0 = 0, step = 1): Record<string, Plant> {
  const out: Record<string, Plant> = {};
  let i = 0;
  for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) out[key(x, y, z)] = { seed: seed as Plant['seed'], plantedAt: t0 + i++ * step, readyAt: READY };
  return out;
}

/** The first plant time from t0 up whose 3 x 3 at (x0, y, z0) merges (or does not, with `want` false). */
function mergingField(seed: string, x0: number, y: number, z0: number, want = true): Record<string, Plant> {
  for (let t0 = 0; t0 < 10_000; t0++) {
    const f = field(seed, x0, y, z0, 3, 3, t0);
    if (realmGiantFields(f, READY)[0]!.merges === want) return f;
  }
  throw new Error('no field');
}

describe('FV9 giant crops (realm)', () => {
  it('marks any missing ninth host only for eight matching free plants within the planting window', () => {
    for (let x = 4; x <= 6; x++) for (let z = 4; z <= 6; z++) {
      const plants = field('pumpkin_seed', 4, 3, 4, 3, 3, 0, 0);
      delete plants[key(x, 3, z)];
      expect(giantGaps(plants, 'pumpkin_seed', GIANT_PLANT_SPAN_MS)).toEqual([{ x, y: 3, z }]);
      expect(giantGaps(plants, 'pumpkin_seed', GIANT_PLANT_SPAN_MS + 1)).toEqual([]);
      expect(giantGaps(plants, 'berry_seed', 0)).toEqual([]);
      Object.values(plants)[0]!.with = 'turnip_seed';
      expect(giantGaps(plants, 'pumpkin_seed', 0)).toEqual([]);
    }
  });

  it('never counts plants already assigned to a failed giant roll', () => {
    const plants = { ...mergingField('pumpkin_seed', 4, 3, 4, false), ...field('pumpkin_seed', 7, 3, 4, 1, 2) };
    expect(giantGaps(plants, 'pumpkin_seed', READY)).toEqual([]);
  });

  it('a ripe 3 x 3 of pumpkin that merges is one giant centred on the middle plant; unripe = a field but no giant', () => {
    const f = mergingField('pumpkin_seed', 4, 3, 4);
    const giants = realmGiants(f, READY);
    expect(giants).toHaveLength(1);
    expect(giants[0]!.centre).toEqual({ x: 5, y: 3, z: 5 });
    expect(giants[0]!.keys).toHaveLength(9);
    expect(realmGiants(f, READY - 1)).toHaveLength(0);
    expect(realmGiantFields(f, READY - 1)[0]!.ripe).toBe(false);
    expect(realmGiantAt(f, key(4, 3, 4), READY)?.centre).toEqual({ x: 5, y: 3, z: 5 });
    expect(realmGiantAt(f, key(9, 3, 9), READY)).toBeNull();
  });

  it('only GIANT_CROPS, one seed, unspliced, one level, planted together', () => {
    expect(realmGiantFields(field('turnip_seed', 0, 3, 0, 3, 3), READY)).toHaveLength(0);
    const mixed = { ...field('pumpkin_seed', 0, 3, 0, 3, 3), [key(1, 3, 1)]: { seed: 'sunmelon_seed', plantedAt: 0, readyAt: READY } as Plant };
    expect(realmGiantFields(mixed, READY)).toHaveLength(0);
    const spliced = { ...field('pumpkin_seed', 0, 3, 0, 3, 3), [key(1, 3, 1)]: { seed: 'pumpkin_seed', with: 'turnip_seed', plantedAt: 0, readyAt: READY } as Plant };
    expect(realmGiantFields(spliced, READY)).toHaveLength(0);
    const stepped = field('pumpkin_seed', 0, 3, 0, 3, 3);
    delete stepped[key(2, 3, 2)];
    stepped[key(2, 4, 2)] = { seed: 'pumpkin_seed', plantedAt: 0, readyAt: READY };
    expect(realmGiantFields(stepped, READY)).toHaveLength(0);
    // keeping six old plants and replanting three later never forms a field (no cheap reroll)
    const replant = field('pumpkin_seed', 0, 3, 0, 3, 3);
    replant[key(0, 3, 0)] = { seed: 'pumpkin_seed', plantedAt: GIANT_PLANT_SPAN_MS + 10, readyAt: READY };
    expect(realmGiantFields(replant, READY)).toHaveLength(0);
    expect(realmGiantFields(field('sunmelon_seed', 0, 3, 0, 3, 3), READY)).toHaveLength(1);
  });

  it('the merge is a pure hash: the same plants always give the same answer, about GIANT_MERGE_CHANCE of fields merge', () => {
    const keys = Object.keys(field('pumpkin_seed', 0, 3, 0, 3, 3));
    fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 1e12 }), { minLength: 9, maxLength: 9 }), (times) => giantMerges('pumpkin_seed', keys, times) === giantMerges('pumpkin_seed', keys, times)));
    let yes = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (giantMerges('pumpkin_seed', keys, keys.map((_, j) => 1_700_000_000_000 + i * 7919 + j * 1300))) yes++;
    expect(yes / n).toBeGreaterThan(GIANT_MERGE_CHANCE * 0.7);
    expect(yes / n).toBeLessThan(GIANT_MERGE_CHANCE * 1.3);
  });

  it('a bigger field never gives more tries per plant: windows tile without overlap, first formed first, stable when more is planted', () => {
    const big = field('pumpkin_seed', 0, 3, 0, 5, 5);
    const fields = realmGiantFields(big, READY);
    expect(fields).toHaveLength(1); // 5 x 5 holds one 3 x 3 without overlap from the corner
    const six = field('pumpkin_seed', 0, 3, 0, 6, 6);
    expect(realmGiantFields(six, READY)).toHaveLength(4);
    const used = realmGiantFields(six, READY).flatMap((f) => f.keys);
    expect(new Set(used).size).toBe(used.length);
    // a column planted later beside a formed field does not steal it
    const f = field('pumpkin_seed', 1, 3, 0, 3, 3);
    const before = realmGiantFields(f, READY)[0]!;
    const more = { ...f, ...field('pumpkin_seed', 0, 3, 0, 1, 3, 5000) };
    expect(realmGiantFields(more, READY)[0]!.keys).toEqual(before.keys);
  });

  function giantKit(): { s: GameState; host: { x: number; y: number; z: number }; body: ReturnType<typeof realmKit>['body'] } {
    const { s, ground, body } = realmKit();
    const plants = mergingField('pumpkin_seed', ground.x - 1, ground.y, ground.z - 1);
    return { s: { ...s, realm: { ...s.realm, plants } }, host: ground, body };
  }

  it(`a giant takes ${GIANT_HITS} punches, then bursts into all nine as drops, crops >= the plain rolls + bonus, the seed rolls, no gems when no plant rolls any`, () => {
    const { s, host, body } = giantKit();
    const giant = realmGiantAt(s.realm.plants, key(host.x, host.y, host.z), READY)!;
    expect(giant).not.toBeNull();
    let hits = 0;
    for (let i = 1; i < GIANT_HITS; i++) {
      const r = hitRealmGiant(s, giant, host, READY + i * 1000, READY + (i - 1) * 1000, hits, always(0.99), body);
      if (!r.ok || r.done) throw new Error('should count');
      hits = r.hits;
      expect(r.need).toBe(GIANT_HITS);
    }
    expect(hitRealmGiant(s, giant, host, READY + 100, READY, hits, always(0.99), body)).toEqual({ ok: false, problem: 'cooldown' });
    const last = hitRealmGiant(s, giant, host, READY + 99_000, READY, hits, always(0.99), body);
    if (!last.ok || !last.done) throw new Error('should burst');
    // rng 0.99: each plain pumpkin rolls 3 (27), the giant roll 15 -> max 27 + bonus
    expect(last.crops).toBe(27 + GIANT_BONUS_ITEMS);
    expect(last.crops).toBeGreaterThanOrEqual(GIANT_ITEMS.min);
    expect(Object.keys(last.state.realm.plants)).toHaveLength(0);
    expect(last.state.player.wallet.gems).toBe(s.player.wallet.gems);
    const dropped = last.state.realm.drops.reduce((a, d) => a + (d.item === 'pumpkin' ? d.qty : 0), 0);
    expect(dropped).toBe(last.crops);
    expect(last.state.ledger.at(-1)?.reason).not.toBe('debug');
    expect(last.state.player.xp).toBeGreaterThan(s.player.xp);
  });

  it('without ground the crops and seeds go into the bag through ONE ledger entry', () => {
    const { s, host, body } = giantKit();
    const giant = realmGiantAt(s.realm.plants, key(host.x, host.y, host.z), READY)!;
    const r = hitRealmGiant(s, giant, host, READY + 99_000, -Infinity, GIANT_HITS - 1, always(0), body, false);
    if (!r.ok || !r.done) throw new Error('should burst');
    expect(r.crops).toBe(18 + GIANT_BONUS_ITEMS); // rng 0: nine plain rolls of 2 beat the giant roll GIANT_ITEMS.min
    expect((r.state.player.materials.pumpkin ?? 0) - (s.player.materials.pumpkin ?? 0)).toBe(r.crops);
    expect((r.state.player.materials.pumpkin_seed ?? 0) - (s.player.materials.pumpkin_seed ?? 0)).toBe(r.seeds);
    const entries = r.state.ledger.slice(s.ledger.length).filter((e) => e.reason === 'harvest');
    expect(entries).toHaveLength(1);
    expect(entries[0]!.note).toBe(`giant:pumpkin_seed@realm@${key(host.x, host.y, host.z)}`);
  });

  it('never less than the nine plants on the same rolls: crops, seeds, gems and xp (every giant crop, with and without ground)', () => {
    for (const seed of GIANT_CROPS) for (const v of [0, 0.02, 0.3, 0.99]) for (const onGround of [true, false]) {
      const { s: base, ground, body } = realmKit();
      const s: GameState = { ...base, realm: { ...base.realm, plants: mergingField(seed, ground.x - 1, ground.y, ground.z - 1) } };
      const giant = realmGiantAt(s.realm.plants, key(ground.x, ground.y, ground.z), READY)!;
      let nine = s;
      for (const k of giant.keys) {
        const [x, y, z] = k.split(',').map(Number) as [number, number, number];
        const r = hitRealmPlant(nine, { x, y, z }, READY, -Infinity, always(v), null, onGround);
        if (!r.ok) throw new Error(r.problem);
        nine = r.state;
      }
      const big = hitRealmGiant(s, giant, ground, READY, -Infinity, GIANT_HITS - 1, always(v), body, onGround);
      if (!big.ok || !big.done) throw new Error('should burst');
      const total = (g: GameState, id: string): number => (g.player.materials[id as Plant['seed']] ?? 0) + g.realm.drops.reduce((a, d) => a + (d.item === id ? d.qty : 0), 0);
      const grows = seedGrows(seed);
      if (grows.kind !== 'material') throw new Error('a crop');
      expect(total(big.state, grows.id), seed).toBeGreaterThan(total(nine, grows.id));
      expect(total(big.state, seed), seed).toBe(total(nine, seed));
      expect(big.state.player.wallet.gems, seed).toBe(nine.player.wallet.gems);
      if (v === 0) expect(nine.player.wallet.gems).toBeGreaterThan(s.player.wallet.gems);
      expect([big.state.player.level, big.state.player.xp], seed).toEqual([nine.player.level, nine.player.xp]);
    }
  });

  it('refuses out of reach and under the cooldown', () => {
    const { s, host } = giantKit();
    const giant = realmGiantAt(s.realm.plants, key(host.x, host.y, host.z), READY)!;
    const far = { x: host.x + 40, y: host.y + 1, z: host.z + 40 };
    expect(hitRealmGiant(s, giant, host, READY, -Infinity, 0, always(0), far)).toEqual({ ok: false, problem: 'reach' });
    expect(hitRealmGiant(s, giant, host, READY, READY - BLOCK_HIT_COOLDOWN_MS + 1, 0, always(0), null)).toEqual({ ok: false, problem: 'cooldown' });
  });
});
