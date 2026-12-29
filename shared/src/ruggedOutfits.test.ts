// THE RUGGED OUTFITS (SAVE 85): 18 real clothing pieces in five sets; every one can be earned or bought, and no older save loses anything.
import { describe, expect, it } from 'vitest';
import { applyChange, CLOTHING, CLOTHING_SETS, createNewPlayer, earnedHats, enemyKey, FEAST_DEEDS, FISH_TYPES, FURNITURE_TYPES, getClothing, grantEarnedHats, GUEST_LOOK_COLORS, ITEM_SETS, LOOK_COLORS, lookAllowed, MAKER_LOOK, readSave, RUGGED_DEED_IDS, SAVE_VERSION, SELLSWORD_DEEDS, servedKey, TAILOR_GOODS, tailorPrice, TIDEWATCH_DEEDS, toSaveText, type SeenMap } from './index.ts';

const SETS = ['long_road', 'tidewatch', 'sellsword', 'high_feast', 'market_day'];
const PIECES = [...new Set(CLOTHING_SETS.filter((s) => SETS.includes(s.id)).flatMap((s) => s.pieces))];
const seen = (o: Record<string, number>): SeenMap => Object.fromEntries(Object.entries(o).map(([k, count]) => [k, { count, firstSeenAt: 1 }]));
const earned = (o: Record<string, number>): string[] => earnedHats({ seen: seen(o), mineVisits: 0 }).filter((id) => (RUGGED_DEED_IDS as readonly string[]).includes(id));

describe('the rugged outfits', () => {
  it('are 18 pieces, each to be had in one way: at the tailor for gems or by a deed, never in a pack', () => {
    expect(PIECES).toHaveLength(18);
    for (const id of PIECES) {
      expect(getClothing(id), id).toMatchObject({ pack: false, free: false });
      expect([TAILOR_GOODS.includes(id), (RUGGED_DEED_IDS as readonly string[]).includes(id)].filter(Boolean), id).toHaveLength(1);
      expect(getClothing(id)!.unlock, id).toBeTruthy();
    }
    expect(tailorPrice('roadworn_jerkin')).toBe(5);
    expect(tailorPrice('roadworn_cloak')).toBe(180);
  });
  it('the words on the piece name the number the rule asks', () => {
    const n = { tidewatch_net: TIDEWATCH_DEEDS.net, tidewatch_hat: TIDEWATCH_DEEDS.hat, tidewatch_coat: TIDEWATCH_DEEDS.coatKinds, sellsword_gambeson: SELLSWORD_DEEDS.gambeson, sellsword_helm: SELLSWORD_DEEDS.helm, sellsword_surcoat: SELLSWORD_DEEDS.surcoat, feast_beret: FEAST_DEEDS.beret, feast_doublet: FEAST_DEEDS.doublet, feast_mantle: FEAST_DEEDS.mantle };
    expect(Object.keys(n).sort()).toEqual([...RUGGED_DEED_IDS].sort());
    for (const [id, k] of Object.entries(n)) expect(getClothing(id)!.unlock, id).toMatch(new RegExp(`\\b${k}\\b`));
  });
  it('come at the count and not one before', () => {
    const [a, b] = [FISH_TYPES[0]!.id, FISH_TYPES[1]!.id];
    expect(earned({ [a]: 4 })).toEqual([]);
    expect(earned({ [a]: 3, [b]: 2 })).toEqual(['tidewatch_net']);
    expect(earned({ [a]: 25 })).toEqual(['tidewatch_net', 'tidewatch_hat']);
    expect(earned(Object.fromEntries(FISH_TYPES.slice(0, 12).map((f) => [f.id, 1])))).toContain('tidewatch_coat');
    expect(earned({ [enemyKey('skeleton')]: 10, [enemyKey('slime')]: 4 })).toEqual([]);
    expect(earned({ [enemyKey('skeleton')]: 100, [enemyKey('slime')]: 50 })).toEqual(['sellsword_gambeson', 'sellsword_helm', 'sellsword_surcoat']);
    expect(earned({ [servedKey('ale')]: 39 })).toEqual([]);
    expect(earned({ [servedKey('ale')]: 100, [servedKey('bread')]: 20 })).toEqual(['feast_beret', 'feast_doublet']);
  });
  it('an old save keeps all it has and gets what it earned long ago, once', () => {
    const base = createNewPlayer(undefined, 1_000);
    const rich = applyChange(base, { reason: 'debug', gems: 90, addClothing: ['hearthkeeper_mantle', 'moth_wings'] }, 1_500)!;
    const old = { ...rich, player: { ...rich.player, seen: { ...rich.player.seen, ...seen({ [servedKey('ale')]: 300 }) } } };
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 84;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(old);
    const got = grantEarnedHats(r.state, 3_000);
    expect(got.player.wardrobe).toMatchObject({ ...old.player.wardrobe, feast_beret: 1, feast_doublet: 1, feast_mantle: 1 });
    expect(got.player.wallet).toEqual(old.player.wallet);
    expect(got.look).toEqual(old.look);
    expect(grantEarnedHats(got, 4_000)).toBe(got);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(85);
  });
  it('SAVE 85 as a whole (colour sets + rugged outfits): a full SAVE 84 save, every older piece and garment owned, one worn and placed, loads with nothing lost', () => {
    const colour = ['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin'];
    const newer = new Set(ITEM_SETS.filter((s) => colour.includes(s.id)).flatMap((s) => s.pieces));
    expect(newer.size).toBe(36);
    const furniture = FURNITURE_TYPES.map((f) => f.id).filter((id) => !newer.has(id));
    const clothes = CLOTHING.map((c) => c.id).filter((id) => !PIECES.includes(id));
    const rich = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems: 90, addFurniture: furniture, addClothing: clothes }, 1_500)!;
    const old = { ...rich, look: { ...rich.look, top: 'jerkin', hat: 'hearthkeeper_hat' }, items: rich.items.map((i) => (i.typeId === 'fire_dragon' ? { ...i, roomId: rich.tavern.roomId, x: 320, y: 160 } : i)) };
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 84;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
    expect(r.ok && r.state).toEqual(old);
  });
  it('the look the character maker opens with is one a new player may pick', () => {
    expect(lookAllowed({ ...MAKER_LOOK })).toBe(true);
  });
  it('new colours are extra: every old colour stays, and guests keep their own list', () => {
    expect(LOOK_COLORS.top.slice(0, GUEST_LOOK_COLORS.top.length)).toEqual([...GUEST_LOOK_COLORS.top]);
    expect(LOOK_COLORS.bottoms.slice(0, GUEST_LOOK_COLORS.bottoms.length)).toEqual([...GUEST_LOOK_COLORS.bottoms]);
    const s = createNewPlayer(undefined, 0);
    expect(lookAllowed({ ...s.look, shirt: 10, legs: 2 })).toBe(true);
    expect(CLOTHING.filter((c) => c.id.startsWith('rug_'))).toEqual([]);
  });
});
