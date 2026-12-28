// WEAPONS IN THE HAND: made fairly, kept beside the sword, as strong as it, and safe in the save.
import { describe, expect, it } from 'vitest';
import { combatStats } from './dungeon/run.ts';
import { cleanEquipped, handOf, holdSlot } from './equipped.ts';
import { forgePiece, nextPiece } from './forge.ts';
import type { GameState } from './gameState.ts';
import { getPiece, ownedWeapon } from './gear.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { rankOf } from './ranks.ts';
import { readSave, toSaveText } from './save.ts';
import type { GearId, MaterialId } from './types.ts';
import { forgeWeapon, HAND_WEAPONS, weaponProblem, wieldedWeapon, wieldWeapon } from './weapons.ts';

const withBag = (gear: GearId[], materials: Partial<Record<MaterialId, number>> = {}): GameState => {
  const s = createNewPlayer(undefined, 1_000);
  return { ...s, player: { ...s.player, gear, materials: { ...s.player.materials, ...materials } } };
};
const rich = Object.fromEntries(HAND_WEAPONS.flatMap((w) => Object.keys(w.cost)).map((k) => [k, 50]));

describe('weapons in the hand', () => {
  it('ten weapons of four kinds, more common than rare ones, one ultra rare, every cost a real item', () => {
    expect(HAND_WEAPONS).toHaveLength(10);
    expect(new Set(HAND_WEAPONS.map((w) => w.kind))).toEqual(new Set(['sword', 'axe', 'mace', 'spear']));
    const n = (rank: string): number => HAND_WEAPONS.filter((w) => w.rank === rank).length;
    expect([n('common'), n('rare'), n('ultra_rare')]).toEqual([6, 3, 1]);
    for (const w of HAND_WEAPONS) {
      expect(getPiece(w.needs).slot).toBe('weapon');
      expect(rankOf(w.id)).toBe(w.rank);
      for (const id of Object.keys(w.cost)) expect(isMaterialId(id) && getMaterialType(id).name, id).toBeTruthy();
    }
  });

  it('is made from what it costs, once, after its sword, and the sword stays', () => {
    const poor = withBag(['copper_sword']);
    expect(weaponProblem(poor, 'boar_spear')).toBe('missing');
    expect(forgeWeapon(poor, 'boar_spear', 1)).toBeNull();
    const s = withBag(['copper_sword'], rich);
    expect(weaponProblem(s, 'bearded_axe')).toBe('no_sword');
    expect(weaponProblem(withBag([], rich), 'boar_spear')).toBe('no_sword');
    const made = forgeWeapon(s, 'boar_spear', 1)!;
    expect(made.player.gear).toEqual(['copper_sword', 'boar_spear']);
    expect(made.player.materials.copper_bar).toBe(47);
    expect(made.player.materials.wood).toBe(46);
    expect(forgeWeapon(made, 'boar_spear', 2)).toBeNull();
    // a better sword opens the older ones too, and the ladder goes on as before
    expect(weaponProblem(withBag(['mithril_sword'], rich), 'boar_spear')).toBeNull();
    expect(nextPiece(made.player.gear, 'weapon')?.id).toBe('iron_sword');
    expect(forgePiece({ ...made, player: { ...made.player, materials: { iron_bar: 5 } } }, 'iron_sword', 3)!.player.gear).toEqual(['boar_spear', 'iron_sword']);
  });

  it('BALANCE: owning or holding any of them changes no number in a run', () => {
    for (const sword of ['basic_sword', 'copper_sword', 'iron_sword', 'mithril_sword'] as const) {
      const plain = combatStats(5, [sword]);
      for (const w of HAND_WEAPONS) {
        expect(combatStats(5, [sword, w.id])).toEqual(plain);
        expect(combatStats(5, [w.id, sword])).toEqual(plain);
      }
    }
  });

  it('is taken in the hand, the sword too, and never when it is not yours', () => {
    const s = withBag(['iron_sword', 'tavern_sword', 'flanged_mace']);
    expect(wieldedWeapon(s.player)).toBeNull();
    const mace = wieldWeapon(s, 'flanged_mace')!;
    expect(wieldedWeapon(mace.player)?.id).toBe('flanged_mace');
    expect(handOf(mace.player)).toBe('weapon');
    expect(wieldWeapon(mace, 'flanged_mace')).toBe(mace);
    expect(wieldWeapon(s, 'boar_spear')).toBeNull();
    expect(wieldWeapon(s, 'copper_sword')).toBeNull();
    expect(wieldWeapon(s, 'iron_axe')).toBeNull();
    // the hand empty and back: the same weapon
    const back = holdSlot(holdSlot(mace, null)!, 'weapon')!;
    expect(wieldedWeapon(back.player)?.id).toBe('flanged_mace');
    const sword = wieldWeapon(back, 'iron_sword')!;
    expect(wieldedWeapon(sword.player)).toBeNull();
    expect(handOf(sword.player)).toBe('weapon');
  });

  it('SAVE: an old save keeps its sword; a chosen weapon comes back; a strange or lost one is the sword again', () => {
    const old = withBag(['iron_sword']);
    const at = 2_000;
    const back = (s: GameState): GameState => {
      const r = readSave(toSaveText(s, at));
      if (!r.ok) throw new Error(r.problem);
      return r.state;
    };
    expect(ownedWeapon(back(old).player.gear)?.id).toBe('iron_sword');
    expect(wieldedWeapon(back(old).player)).toBeNull();
    const chosen = back(wieldWeapon(withBag(['iron_sword', 'thorn_mace']), 'thorn_mace')!);
    expect(chosen.player.gear).toContain('thorn_mace');
    expect(wieldedWeapon(chosen.player)?.id).toBe('thorn_mace');
    expect(cleanEquipped({ hand: 'weapon', weapon: 'no_such_thing' }).weapon).toBeUndefined();
    expect(wieldedWeapon({ gear: ['iron_sword'], equipped: { ...cleanEquipped({}), weapon: 'thorn_mace' } })).toBeNull();
  });

  it('SAVE 83 -> 84: a save from before the weapons keeps its sword, in the bag and in the hand; a weapon made after that stays', () => {
    for (const sword of ['basic_sword', 'copper_sword', 'iron_sword', 'mithril_sword'] as const) {
      const base = withBag([sword, 'leather_armor'], rich);
      const s: GameState = { ...base, player: { ...base.player, equipped: { ...cleanEquipped(base.player.equipped), hand: 'weapon' } } };
      const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
      file.version = 83;
      const r = readSave(JSON.stringify(file));
      expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0 });
      if (!r.ok) return;
      expect(r.state).toEqual(s);
      expect(ownedWeapon(r.state.player.gear)?.id).toBe(sword);
      expect(handOf(r.state.player)).toBe('weapon');
      expect(wieldedWeapon(r.state.player)).toBeNull();
      const first = HAND_WEAPONS.find((w) => weaponProblem(r.state, w.id) === null);
      if (!first) continue;
      const got = wieldWeapon(forgeWeapon(r.state, first.id, 3_000)!, first.id)!;
      const again = readSave(toSaveText(got, 4_000));
      expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
      expect(again.ok && again.state).toEqual(got);
      expect(again.ok && ownedWeapon(again.state.player.gear)?.id).toBe(sword);
    }
  });
});
