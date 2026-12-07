// WG8b POND CHARM: the garden view (made pond near the door, parts, cap), the lazy block reader, the renown one-offs and the share gate.
import { describe, expect, it } from 'vitest';
import { tavernAppeal } from '../appeal.ts';
import { BALANCE_TARGETS, PREP_BONUS, SHOP_APPEAL_MAX } from '../config.ts';
import { POND_CHARM_DOOR_R, POND_CHARM_MAX, POND_CHARM_MIN_SURFACE, POND_CHARM_VIEW, POND_RENOWN } from '../config/pondCharm.ts';
import { SHOWCASE_APPEAL_MAX } from '../config/showcase.ts';
import { goldBySource, guestGoldPerHour, STAGES } from '../balance.ts';
import { seededRng } from '../rng.ts';
import { decodeRealm } from './codec.ts';
import { getCell, R_WATER } from './grid.ts';
import { tavernPlot } from './plots.ts';
import { awardPondRenown, gardenAppeal, isPierKind, madePonds, pondCharm, pondCharmLine, pondCharmOf, pondRenownKey, pondRenownTotal, realmKindReader } from './pondCharm.ts';
import type { RealmState } from './state.ts';
import { realmKit } from './testKit.ts';

const Y = 6;
/** A w x d made pond at (x0, z0) of a realm (placed water keys at level Y). */
function withPond(realm: RealmState, x0: number, z0: number, w: number, d: number, extra: Partial<RealmState> = {}): RealmState {
  const water: string[] = [];
  for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) water.push(`${x},${Y},${z}`);
  return { ...realm, water, ...extra };
}

describe('pond charm (WG8b): the garden view', () => {
  const { s } = realmKit();
  const door = tavernPlot(s.realm).door;
  const near = (w: number, d: number, extra: Partial<RealmState> = {}): RealmState => withPond(s.realm, door.x + 3, door.z + 3, w, d, extra);

  it('no made water = nothing; natural water never counts', () => {
    expect(pondCharm(s.realm).appeal).toBe(0);
    expect(gardenAppeal(s.realm)).toBe(0);
    expect(gardenAppeal(undefined)).toBe(0);
  });

  it('a 16-column made pond by the door gives the view; a smaller one says what it needs; a far one gives nothing', () => {
    expect(pondCharm(near(4, 4))).toMatchObject({ appeal: POND_CHARM_VIEW, surface: 16, kinds: 0, bank: false, pier: false });
    const small = pondCharm(near(3, 3));
    expect(small).toMatchObject({ appeal: 0, nearSurface: 9 });
    expect(pondCharmLine(small)).toMatch(/needs 16 water columns \(now 9\)/);
    const far = pondCharm(withPond(s.realm, door.x + POND_CHARM_DOOR_R + 1, door.z, 4, 4));
    expect(far).toMatchObject({ appeal: 0, nearSurface: 0 });
    expect(pondCharmLine(far)).toMatch(/make a pond/);
    // The pond's nearest column at exactly the radius still counts.
    expect(pondCharm(withPond(s.realm, door.x + POND_CHARM_DOOR_R, door.z, 4, 4)).appeal).toBe(POND_CHARM_VIEW);
  });

  it('columns join side to side only: a diagonal touch is two ponds', () => {
    const r = { ...s.realm, water: ['0,5,0', '1,5,0', '2,5,1', '2,5,2'] };
    expect(madePonds(r).map((p) => p.cols.size).sort()).toEqual([2, 2]);
    // Two levels in one column count as one surface column.
    expect(madePonds({ water: ['0,5,0', '0,6,0', '1,6,0'] })[0]!.cols.size).toBe(2);
  });

  it('+1 per 2 stocked kinds, +1 a plant on the bank, +1 a pier; at most POND_CHARM_MAX', () => {
    const anchor = `${door.x + 3},${Y},${door.z + 3}`;
    expect(pondCharm(near(4, 4, { pondStock: { [anchor]: ['mudfin', 'reed_minnow'] } }))).toMatchObject({ appeal: POND_CHARM_VIEW + 1, kinds: 2 });
    expect(pondCharm(near(4, 4, { pondStock: { [anchor]: ['mudfin'] } })).appeal).toBe(POND_CHARM_VIEW);
    // A plant next to the water (diagonal too) is on the bank; one far away is not.
    const bankPlant = { [`${door.x + 2},${Y - 1},${door.z + 2}`]: { seedId: 'turnip_seed', plantedAt: 0 } } as unknown as RealmState['plants'];
    expect(pondCharm(near(4, 4, { plants: bankPlant })).bank).toBe(true);
    const farPlant = { [`${door.x - 9},${Y - 1},${door.z - 9}`]: { seedId: 'turnip_seed', plantedAt: 0 } } as unknown as RealmState['plants'];
    expect(pondCharm(near(4, 4, { plants: farPlant })).bank).toBe(false);
    // A placed plank over the water (a bridge) or at the edge (a pier) counts; seeded t:planks and stone do not.
    const over = (kind: string) => (x: number, y: number, z: number) => (x === door.x + 4 && y === Y + 1 && z === door.z + 4 ? kind : null);
    expect(pondCharm(near(4, 4), over('planks')).pier).toBe(true);
    expect(pondCharm(near(4, 4), over('t:planks')).pier).toBe(false);
    expect(pondCharm(near(4, 4), over('stone')).pier).toBe(false);
    const edge = (x: number, y: number, z: number) => (x === door.x + 2 && y === Y && z === door.z + 4 ? 'planks' : null);
    expect(pondCharm(near(4, 4), edge).pier).toBe(true);
    // Everything: 2 + 3 (6 kinds) + 1 + 1 = 7 -> capped.
    const all = pondCharm(near(6, 6, { pondStock: { [anchor]: ['mudfin', 'reed_minnow', 'pond_loach', 'silver_dace', 'pebble_perch', 'lantern_carp'] }, plants: bankPlant }), over('planks'));
    expect(all.appeal).toBe(POND_CHARM_MAX);
    expect(pondCharmLine(all)).toMatch(/^Garden view: \+6 appeal \(pond 36, 6 kinds stocked, plants on the bank, a pier\)$/);
  });

  it('isPierKind = placed wood-family blocks only', () => {
    expect(['planks', 'thatch', 'oak_stairs@1'].map(isPierKind)).toEqual([true, true, true]);
    expect(['stone', 'dirt', 't:planks', 't:fence', 'grass', null].map(isPierKind)).toEqual([false, false, false, false, false, false]);
  });

  it('the lazy block reader reads the same kinds as the decoded grid', () => {
    const g = decodeRealm(s.realm);
    const read = realmKindReader(s.realm);
    for (const [x, y, z] of [[door.x, 3, door.z], [door.x + 5, 2, door.z - 4], [door.x - 7, 1, door.z + 6], [door.x, 10, door.z]] as const) {
      const idx = getCell(g, x, y, z);
      expect(read(x, y, z)).toBe(idx === R_WATER ? null : (s.realm.palette[idx] ?? null));
    }
  });

  it('pondCharmOf (cached) equals pondCharm with the realm reader, and follows a change', () => {
    const r = near(4, 4);
    expect(pondCharmOf(r)).toEqual(pondCharm(r, realmKindReader(r)));
    expect(pondCharmOf(r)).toBe(pondCharmOf({ ...r }));
    expect(pondCharmOf(near(3, 3)).appeal).toBe(0);
  });

  it('the garden adds to tavern appeal inside the cap of 100', () => {
    const room = s.rooms.find((x) => x.kind === 'shop')!;
    const plain = tavernAppeal(room, s.items, []);
    expect(tavernAppeal(room, s.items, [], undefined, 4)).toBe(Math.min(SHOP_APPEAL_MAX, plain + 4));
    expect(tavernAppeal(room, s.items, [], undefined, 1000)).toBe(SHOP_APPEAL_MAX);
  });
});

describe('pond renown (WG8b): once each, renown only', () => {
  it('each one-off pays once; the total is the EC3 one-off line', () => {
    const { s } = realmKit();
    const r0 = s.tavern.renown ?? 0;
    const a = awardPondRenown(s, { madePondFishes: true }, 1);
    expect(a.gain).toMatchObject({ ids: ['first_pond'], renown: POND_RENOWN.first_pond });
    expect(a.state.tavern.renown).toBe(r0 + POND_RENOWN.first_pond);
    expect(a.state.player.seen[pondRenownKey('first_pond')]).toBeDefined();
    expect(awardPondRenown(a.state, { madePondFishes: true }, 2).gain).toBeNull();
    const b = awardPondRenown(a.state, { stockedKinds: 5 }, 3);
    expect(b.gain?.ids).toEqual(['first_stock', 'five_kinds']);
    expect(b.gain?.text).toBe(`First fish stocked, A pond of five kinds: +${POND_RENOWN.first_stock + POND_RENOWN.five_kinds} renown`);
    const c = awardPondRenown(b.state, { stockedKinds: 6, homeRecord: true }, 4);
    expect(c.gain?.ids).toEqual(['home_record']);
    expect(c.state.tavern.renown).toBe(r0 + pondRenownTotal());
    // Never money or items.
    expect(c.state.player.wallet).toEqual(s.player.wallet);
    expect(c.state.player.materials).toEqual(s.player.materials);
    expect(c.state.items).toEqual(s.items);
    expect(pondRenownTotal()).toBe(150);
  });
});

describe('pond charm gate (WG8b): a full garden view keeps the guest share under the house gate', () => {
  for (const stage of STAGES) {
    it(`${stage}: + POND_CHARM_MAX (and the showcase max) appeal stays <= ${BALANCE_TARGETS.maxGoldShareBestKitchen * 100}%`, () => {
      for (const prep of [0, PREP_BONUS.max]) {
        const rows = goldBySource(stage, seededRng(11), prep);
        const g = rows.find((r) => r.id === 'guests')!;
        const run = rows.find((r) => r.id === 'dungeon')!.mixed;
        const att = g.mixed / g.focused;
        const plus = guestGoldPerHour(stage, prep, 0, undefined, undefined, 1, POND_CHARM_MAX + SHOWCASE_APPEAL_MAX).gold * att;
        expect(plus).toBeGreaterThanOrEqual(g.mixed);
        expect(plus / (plus + run), `${stage} prep ${prep}`).toBeLessThanOrEqual(BALANCE_TARGETS.maxGoldShareBestKitchen);
      }
    });
  }
  it('the view needs POND_CHARM_MIN_SURFACE columns', () => {
    expect(POND_CHARM_MIN_SURFACE).toBe(16);
  });
});
