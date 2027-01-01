import { describe, expect, it } from 'vitest';
import { getCatchType, OPENING_BEFORE_22DEC, BAKEHOUSE_PIECES, ITEM_SETS, SAVE_VERSION, claimTrophy, setCompanion, WOODS_NODES, applyChange, claimLevelGifts, fillCask, LEVEL_TOTAL_XP, stashPieces, craft, createNewPlayer, getRecipe, giveBasicTools, newCaveRun, readSave, toSaveText, fishStock, makeFishTrade } from './index.ts';
import { BOOK_TABS, bookEntries, bookProgress, bookRewards } from './book.ts';
import { FISH_TYPES, FUNNY_FISH } from './fish.ts';
import type { GameState } from './gameState.ts';
import { getTrophySet, trophyProgress } from './trophies.ts';
import { boughtCellar } from './testBoughtCellar.ts';
import { idsFingerprint, repairKnownIds } from './saveIds.ts';

/**
 * OLD CLIENT GUARD (17 Dec): the ids saveRepair keeps, pinned PER SAVE VERSION. Added a block, furniture type, seed or tree kind? Then an
 * older build would DROP it on load and save over the newer save: bump SAVE_VERSION (an identity MIGRATIONS entry is enough) and ADD a
 * new line here for the new version. Never change the line of a version that already shipped. A removed id must be converted by a migration.
 */
const KNOWN_IDS_AT: Record<number, string> = {
  56: '457:3ff0fb96', // build 41dd9640 (the live server on 17 Dec)
  57: '483:6777db80', // + 10 blocks (granite, coast, orchard, waterside), 14 furniture types (stage, music, keepsakes), granite_seed, hurdy_gurdy_seed
  58: '531:d030e586', // + SPLICE TREE S1: 24 blocks (sand, chalk, flint, mortar, grit, lichen, 18 worked stone blocks) and their 24 seeds
  59: '609:5a76208c', // + SPLICE TREE S2: 39 blocks (kaolin, bog oak, terracotta, glaze, whetstone, rock salt, 33 glazed / carved / weathered blocks) and their 39 seeds
  60: '621:6ce6d276', // + MI-11 GARDEN AND BARN: 12 furniture types (wheelbarrow ... rose arch)
  61: '660:e8a58c91', // + MI-9 CLAW SECOND SHELF (12 prizes) + MI-13 PRESSED BLOOMS (19 frames) and WILD CURIOS (8): 39 furniture types
  62: '740:06d42eb1', // + SPLICE TREE S3: 40 blocks (madder, weld, woad, marigold, sap green, mulberry, gall ink, 33 dyed blocks) and their 40 seeds
  63: '748:c4224be6', // + MI-15 HEARTH SUPPER: 8 furniture types (log basket ... ember punch bowl)
  64: '850:1c86531a', // + SPLICE TREE S4: 51 blocks (slate, tread, ledge, stake, 47 stairs / slabs / posts) and their 51 seeds
  65: '865:cfa91429', // + BIG-LAND-4 WILD FINDS: 15 blocks (wild bush ... ice crystal, fairy cap), no seeds (s4 + finds)
  66: '911:746d4e8f', // + SPLICE TREE S5: 23 blocks (rime, cinder, gilt, 20 rimed / ember / gilded blocks) and their 23 seeds
  67: '917:f218eb34', // + RB2 / RB5 JEWEL BLOCKS: 6 blocks (cinderheart, tarnwater, fernlight, honeyknot, sunvault, stillfrost), no seeds
  68: '918:1902055d', // + RB4 JEWEL PLINTH: 1 furniture type (jewel_plinth)
  69: '919:e4d8ce9a', // + RB7 SEVENFOLD: 1 block (sevenfold), no seed (RB6 dowsing_lantern is a plain bag item: not a repair id)
  70: '919:e4d8ce9a', // R22-PLACE THE WOODLAND: a shape bump (GameState.woods), no new ids
  71: '920:706218cb', // + THE TAVERN LOOP: 1 furniture type (food_counter)
  72: '920:706218cb', // WHAT YOU WEAR AND HOLD: a shape bump (Player.equipped), no new repair ids (basic_sword is gear: repair never drops gear)
  73: '921:da5249ee', // + OWN WORLDS: 1 block (world_lock), no seed; and GameState.worlds
  74: '921:da5249ee', // LEARNING RECIPES: a shape bump (Player.recipes, TavernState.renownSteps); 25 new bag ids, which repair never drops
  75: '924:b300ff56', // + THE KITCHEN CHAIN: 2 furniture types (grain_mill, pressed_wheat) and wheat_seed; TavernState.works
  76: '924:b300ff56', // SILVER, GOLD, COBALT: six new bag ids and three mine rocks, no new repair ids
  77: '924:b300ff56', // THE BIG CELLAR: a shape bump (Room.plan, the 12 x 8 cellar), no new repair ids
  78: '925:792a60be', // + BIG CASKS: 1 furniture type (cellar_cask)
  79: '925:792a60be', // THE DOG: a shape bump (Player.dog), no new repair ids
  80: '926:78cd059c', // + THE GREAT HEARTH: 1 furniture type (great_hearth, the gift of level 75)
  81: '926:78cd059c', // THE HEARTHKEEPER SET: 4 clothing ids (repair never drops clothing), no new repair ids
  82: '928:52256f38', // + SHOWPIECES: 2 furniture types (stone_dragon, frog_butler); the kiwi is a material
  83: '929:e0b7c3e0', // + FOUR MESHY BEASTS: 1 furniture type (fire_dragon); the fox, the star ray and the sky serpent are materials
  84: '969:64e63847', // + THE OLD BAKEHOUSE: 8 furniture types (bakehouse_*) + THE RACK SETS: 24 (lodge_*, armoury_*, alchemy_*) + THE VELVET PARLOUR: 8 (parlour_*); WEAPONS IN THE HAND add 10 gear ids and Equipped.weapon (repair never drops gear: no new repair ids, weapons.test.ts)
  85: '1005:53014eec', // + THE COLOUR SETS: 36 furniture types (smithy_*, sea_*, lord_*, lamps_*, wizard_*, ruin_*)
  86: '1006:9fa85642', // + THE CALM MINE: the bug_jar
  87: '1006:9fa85642', // THE FISHMONGER: a shape bump (Player.fishSizes) and three bait ids, bag items repair never drops
  88: '1006:9fa85642', // RARE FINDS OF THE WATER: two bag items, three clothes, two rods (repair never drops bag items, clothing or gear), no new repair ids
  89: '1006:9fa85642', // TWO MORE BONE WALLS: wall styles long_bone_wall and skull_niche_wall (repair never drops a style), no new repair ids
  90: '1010:c64d4f63', // + THE AQUARIUMS: 4 furniture types (fish_bowl, porthole_tank, column_tank, long_tank)
  91: '1052:329ec11d', // + YOUR OWN FISH + WALL TROPHIES: 42 furniture types (bigcatch_<fish>), one per fish, with the twelve new fish (bag items); fish in an aquarium (FurnitureItem.shown)
  92: '1052:329ec11d', // THE BIG TAVERN: a shape bump (the room shape tavern_hall, the 16 x 12 cellar, Room.worn), no new repair ids
  93: '1052:329ec11d', // THE BIG STAIR FOR EVERY CELLAR: an old cellar gets Room.planV 4, no new repair ids
  94: '1052:329ec11d', // Thrifty cook: optional kept inputs on cooks and brews
  95: '1052:329ec11d', // POUCHES AND CHESTS IN THE BAG: a shape bump (Player.closedFinds), no new repair ids
};
/** Bumps for a changed GameState shape only: these repeat the id list of the version before them. */
const SHAPE_ONLY = [70, 72, 74, 76, 77, 79, 81, 87, 88, 89, 92, 93, 94, 95];

describe('old client guard', () => {
  it('SAVE 90 -> 91 -> 92 in one load: the fish trophy, the bigger tavern, and the bought cellar with its 300 gems back; again = nothing more', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC, 1_000);
    const paid = boughtCellar({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 900 } } }, 1_200);
    const old: GameState = { ...paid, player: { ...paid.player, fishRecords: { mudfin: { cm: getCatchType('mudfin').maxCm!, g: 1, at: 5 } } } };
    const r = readSave(JSON.stringify({ ...JSON.parse(toSaveText(old, 2_000)), version: 90 }));
    if (!r.ok) throw new Error(r.problem);
    expect([r.dropped, r.returnedToBag, r.grew]).toEqual([0, 0, { tavern: true, cellar: false, given: false }]);
    expect(r.state.items.filter((i) => !old.items.some((o) => o.uid === i.uid)).map((i) => i.typeId)).toEqual(['bigcatch_mudfin']);
    for (const i of old.items) expect(r.state.items.find((o) => o.uid === i.uid)).toMatchObject({ typeId: i.typeId, roomId: i.roomId, x: i.x });
    expect(r.state.rooms.find((x) => x.kind === 'shop')!.shape).toBe('tavern_hall');
    expect(r.state.rooms.filter((x) => x.kind === 'cellar').map((x) => x.id)).toEqual([old.player.cellarRoomId]);
    expect(r.state.player.wallet.gems).toBe(old.player.wallet.gems + 300);
    const again = readSave(toSaveText(r.state, 3_000));
    expect(again.ok && [again.migrated, again.state]).toEqual([false, r.state]);
    // A SAVE 91 with its trophy already there gets no second one.
    const at91 = readSave(JSON.stringify({ ...JSON.parse(toSaveText({ ...r.state, ledger: r.state.ledger.slice(0, -1) }, 3_000)), version: 91 }));
    expect(at91.ok && at91.state.items.filter((i) => i.typeId === 'bigcatch_mudfin')).toHaveLength(1);
  });
  it('YOUR OWN FISH + WALL TROPHIES: a SAVE 90 load gives each species at trophy length its trophy once and changes nothing else', () => {
    const base = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems: 70, materials: { mudfin: 3 }, addFurniture: ['fish_tank', 'mounted_fish', 'best_catch_plaque'] }, 1_500)!;
    const plaque = base.items.find((i) => i.typeId === 'best_catch_plaque')!;
    const old = { ...base, items: base.items.map((i) => (i === plaque ? { ...i, shown: { ids: ['mudfin'] } } : i)), player: { ...base.player,
      fishRecords: { mudfin: { cm: getCatchType('mudfin').maxCm!, g: 1, at: 5 }, reed_minnow: { cm: 6, g: 1, at: 5 } }, biggest: { stripe_pike: getCatchType('stripe_pike').maxCm! } } };
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 90;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped, r.returnedToBag]).toEqual([true, 0, 0]);
    if (!r.ok) return;
    const fresh = r.state.items.filter((i) => !old.items.some((o) => o.uid === i.uid));
    expect(fresh.map((i) => [i.typeId, i.roomId]).sort()).toEqual([['bigcatch_mudfin', null], ['bigcatch_stripe_pike', null]]);
    expect(r.state.items.filter((i) => old.items.some((o) => o.uid === i.uid))).toEqual(old.items);
    expect([r.state.player.wallet, r.state.player.materials, r.state.player.xp, r.state.player.fishRecords]).toEqual([old.player.wallet, old.player.materials, old.player.xp, old.player.fishRecords]);
    // Loading again gives nothing more, and all 30 types survive.
    const again = readSave(toSaveText(r.state, 3_000));
    expect(again.ok && again.state).toEqual(r.state);
    // A save without any such catch passes through untouched.
    const plain = JSON.parse(toSaveText(base, 2_000)) as { version: number };
    plain.version = 90;
    const p = readSave(JSON.stringify(plain));
    expect(p.ok && p.state).toEqual(base);
  });

  it('YOUR OWN FISH: a tank with fish of three sizes survives a save and a load', () => {
    const s = createNewPlayer(undefined, 1_000);
    const shown = { ids: ['mudfin', null, 'mudfin'], fishSizes: [{ small: 0, large: 0, huge: 1 }, null, null] };
    const full = { ...s, nextUid: 992, items: [...s.items, { ...s.items[0]!, uid: 990, typeId: 'fish_tank', shown }] };
    const r = readSave(toSaveText(full, 2_000));
    expect(r.ok && r.state.items.find((i) => i.uid === 990)?.shown).toEqual(shown);
  });


  it('SAVE 90 -> 91 with everything found: the Book stays at 100%, every reward and trophy not taken yet is still ready', () => {
    const base = createNewPlayer(undefined, 1_000);
    const keys = [...new Set(BOOK_TABS.filter((t) => t !== 'splice').flatMap((t) => bookEntries(t)).map((e) => e.key))].filter((k) => !FUNNY_FISH.includes(k) && !k.startsWith('bigcatch_'));
    const old = FISH_TYPES.filter((f) => !FUNNY_FISH.includes(f.id));
    const full: GameState = { ...base, player: { ...base.player,
      seen: { ...base.player.seen, ...Object.fromEntries(keys.map((k) => [k, { count: 3, firstSeenAt: 1_200 }])) },
      biggest: Object.fromEntries(old.map((f) => [f.id, f.maxCm!])), fishRecords: Object.fromEntries(old.map((f) => [f.id, { cm: f.maxCm!, g: 0, at: 1_300 }])),
      materials: { ...base.player.materials, ...Object.fromEntries(old.map((f) => [f.id, 5])) } } };
    const file = JSON.parse(toSaveText(full, 2_000)) as { version: number };
    file.version = 90;
    const r = readSave(JSON.stringify(file));
    if (!r.ok) throw new Error('refused');
    expect([r.migrated, r.dropped]).toEqual([true, 0]);
    const p = r.state.player;
    expect(bookProgress(p.seen, 'fish')).toEqual({ found: 40, total: 40 });
    for (const tab of BOOK_TABS.filter((t) => t !== 'splice')) for (const b of bookRewards(p, tab)) expect(b.state, `${tab} ${b.percent}`).toBe('ready');
    for (const id of ['fish', 'land_fish']) expect(trophyProgress(r.state, getTrophySet(id)!), id).toEqual({ found: id === 'fish' ? 12 : 18, total: id === 'fish' ? 12 : 18 });
    expect(p.materials).toMatchObject(full.player.materials);
    expect([p.wallet, p.fishRecords]).toEqual([full.player.wallet, full.player.fishRecords]);
    const won = r.state.items.filter((i) => i.typeId.startsWith('bigcatch_')).map((i) => i.typeId);
    expect(won.sort()).toEqual(old.map((f) => `bigcatch_${f.id}`).sort()); // one each, never two
    const again = readSave(toSaveText(r.state, 3_000));
    expect(again.ok && [again.migrated, again.state]).toEqual([false, r.state]);
  });
  it('THE FUNNY TWELVE: the new fish in the bag, in a tank and as a trophy survive a save and a load, and a SAVE 90 save loses nothing', () => {
    const twelve = ['pincushion_puffer', 'bootfish', 'pearl_angler', 'bumble_angelfish', 'veil_ghostfish', 'dragonfin', 'knightfin', 'squire_swordfish', 'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta'];
    for (const id of twelve) expect(getCatchType(id).rank, id).toBe(twelve.indexOf(id) < 8 ? 'ultra_rare' : 'legendary');
    const base = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', materials: Object.fromEntries(twelve.map((id) => [id, 2])), addFurniture: ['long_tank', ...twelve.map((id) => `bigcatch_${id}`)] }, 1_500)!;
    const full = { ...base, items: base.items.map((i) => (i.typeId === 'long_tank' ? { ...i, shown: { ids: twelve.slice(7) } } : i)) };
    const now = readSave(toSaveText(full, 2_000));
    expect(now.ok && now.dropped).toBe(0);
    expect(now.ok && now.state).toEqual(full);
    const file = JSON.parse(toSaveText(base, 2_000)) as { version: number };
    file.version = 90;
    const old = readSave(JSON.stringify(file));
    expect(old.ok && [old.migrated, old.dropped]).toEqual([true, 0]);
    expect(old.ok && old.state).toEqual(base);
  });

  it('THE AQUARIUMS: a SAVE 89 room with a fish tank loads at 90 unchanged, and the four new tanks survive a save and a load', () => {
    const s = createNewPlayer(undefined, 1_000);
    const old = { ...s, nextUid: 991, items: [...s.items, { ...s.items[0]!, uid: 990, typeId: 'fish_tank' }] };
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 89;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped]).toEqual([true, 0]);
    expect(r.ok && r.state).toEqual(old);
    const four = ['fish_bowl', 'porthole_tank', 'column_tank', 'long_tank'];
    const now = readSave(toSaveText({ ...s, items: [...s.items, ...four.map((typeId, i) => ({ ...s.items[0]!, uid: 991 + i, typeId }))] }, 2_000));
    expect(now.ok && now.dropped).toBe(0);
    expect(now.ok && now.state.items.filter((i) => four.includes(i.typeId))).toHaveLength(4);
  });
  it('TWO MORE BONE WALLS: a SAVE 88 room with the bone wall and the crypt floor loads at 89 unchanged, and both new walls survive a save and a load', () => {
    const s = createNewPlayer(undefined, 1_000);
    const own = (ids: readonly string[], wall: string) => ({ ...s, player: { ...s.player, unlockedStyles: [...s.player.unlockedStyles, ...ids.map((id) => `wall:${id}`), 'floor:crypt_flagstones'] }, rooms: s.rooms.map((r, i) => (i ? r : { ...r, wallStyle: wall, floorStyle: 'crypt_flagstones' })) });
    const old = own(['bone_wall'], 'bone_wall');
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 88;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.migrated).toBe(true);
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.state).toEqual(old);
    for (const id of ['long_bone_wall', 'skull_niche_wall']) {
      const now = own(['bone_wall', id], id);
      const back = readSave(toSaveText(now, 2_000));
      expect(back.ok && back.state).toEqual(now);
    }
  });

  it('the ids save repair keeps are pinned for this SAVE_VERSION (a new id needs a bump)', () => {
    const now = idsFingerprint(repairKnownIds());
    expect(KNOWN_IDS_AT[SAVE_VERSION], `new or changed repair ids (${now}): bump SAVE_VERSION and add a line for it`).toBe(now);
  });

  it('a version line is never reused: every pinned version has its own list', () => {
    for (const v of SHAPE_ONLY) expect(KNOWN_IDS_AT[v], `SAVE ${v}`).toBe(KNOWN_IDS_AT[v - 1]);
    const lines = Object.entries(KNOWN_IDS_AT).filter(([v]) => !SHAPE_ONLY.includes(Number(v))).map(([, ids]) => ids);
    expect(new Set(lines).size).toBe(lines.length);
    expect(Math.max(...Object.keys(KNOWN_IDS_AT).map(Number))).toBe(SAVE_VERSION);
  });

  it('RARE FINDS: a SAVE 87 player loads at 88 unchanged, and the new rods, clothes and finds survive save and load', () => {
    const base = createNewPlayer(undefined, 1_000);
    const old = applyChange({ ...base, player: { ...base.player, gear: ['mithril_rod', 'rodup_mithril_keen'] } }, { reason: 'debug', gems: 2_000, materials: { mudfin: 4, bait_grub: 2 } }, 1_100)!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 87;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped, r.state]).toEqual([true, 0, old]);
    let now = applyChange(old, { reason: 'debug', materials: { merrow_scale: 60, drowned_star: 2 } }, 1_200)!;
    for (const id of ['reedbrim_hat', 'pocket_vest', 'eelskin_waders', 'merrow_rod', 'star_rod']) now = makeFishTrade(now, id, 1_300, true)!;
    now = { ...now, look: { ...now.look, hat: 'reedbrim_hat', outer: 'pocket_vest', shoesStyle: 'eelskin_waders' } };
    expect(now.player.gear).toEqual(['rodup_mithril_keen', 'star_rod']);
    const back = readSave(toSaveText(now, 2_000));
    expect(back.ok && [back.dropped, back.state]).toEqual([0, now]);
  });

  it('THE FISHMONGER: a SAVE 86 bag with fish loads at 87 unchanged (every fish counts as medium); sizes and bait survive save and load', () => {
    const old = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems: 50, materials: { mudfin: 4, moonscale_eel: 1 } }, 1_100)!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 86;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped, r.state]).toEqual([true, 0, old]);
    expect(fishStock(old.player, 'mudfin')).toEqual({ small: 0, medium: 4, large: 0, huge: 0 });
    const now = applyChange({ ...old, player: { ...old.player, fishSizes: { mudfin: { small: 1, large: 0, huge: 2 } } } }, { reason: 'debug', materials: { bait_grub: 3 } }, 1_200)!;
    const back = readSave(toSaveText(now, 2_000));
    expect(back.ok && back.state).toEqual(now);
  });

  it('THE CALM MINE: a SAVE 85 save halfway a mine visit with foes loads at 86 with everything it had, the net added, and the visit goes on calm', () => {
    const s0 = giveBasicTools(createNewPlayer(undefined, 1_000), 'pickaxe');
    const rich = applyChange(s0, { reason: 'debug', gems: 777, materials: { iron_ore: 9, root_ale: 3, bone: 4 } }, 1_100)!;
    const old = { ...rich, player: { ...rich.player, mineVisits: 6, gear: rich.player.gear.filter((g) => g !== 'basic_net') } };
    const begun = newCaveRun({ seed: 11, xp: 40, gear: ['basic_pickaxe'], potions: 1, depth: 4, critters: true });
    const run: typeof begun = { ...begun, player: { ...begun.player, xp: 55 }, bag: { ...begun.bag, gems: 21, slots: [{ kind: 'material', id: 'copper_ore', qty: 7 }] } };
    expect(run.enemies.length).toBeGreaterThan(0);
    const file = JSON.parse(toSaveText({ ...old, run }, 2_000)) as { version: number };
    file.version = 85;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped, r.returnedToBag]).toEqual([true, 0, 0]);
    if (!r.ok) return;
    const { run: now, ...rest } = r.state;
    const { run: _none, ...before } = { ...old, run };
    expect(rest).toEqual({ ...before, player: { ...before.player, gear: [...before.player.gear, 'basic_net'] } });
    expect(now).toMatchObject({ calm: true, enemies: [], bag: run.bag, floor: run.floor, seed: run.seed, player: { xp: 55, potions: 1, hp: run.player.hp, x: run.player.x, y: run.player.y } });
    expect(now!.dig!.bugs!.length).toBeGreaterThanOrEqual(run.enemies.length);
  });

  it('THE CALM MINE: a Bug Jar and the insect in it survive save and load; who never went down gets the net later', () => {
    const s = createNewPlayer(undefined, 1_000);
    const jar = { ...s.items[0]!, uid: 990, typeId: 'bug_jar', shown: { ids: ['frost_cricket'] } };
    const full = { ...s, nextUid: 991, items: [...s.items, jar] };
    const r = readSave(toSaveText(full, 2_000));
    expect(r.ok && r.state.items.find((i) => i.uid === 990)?.shown).toEqual({ ids: ['frost_cricket'] });
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 85;
    const old = readSave(JSON.stringify(file));
    expect(old.ok && old.state).toEqual(s);
  });

  it('THE COLOUR SETS: a SAVE 84 save with the older sets loads at 85 unchanged, and all 36 pieces survive repair, lit or not, placed and in the bag', () => {
    const colour = ['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin'];
    const pieces = ITEM_SETS.filter((s) => colour.includes(s.id)).flatMap((s) => s.pieces);
    const older = ITEM_SETS.filter((s) => !colour.includes(s.id)).flatMap((s) => s.pieces);
    const materials: Record<string, number> = {};
    for (const id of pieces) for (const [m, n] of Object.entries(getRecipe(id).inputs)) materials[m] = (materials[m] ?? 0) + n!;
    const old = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems: 90, materials, addFurniture: ['fire_dragon', ...older] }, 1_500)!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 84;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(old);
    let got = r.state;
    for (const id of pieces) got = craft(getRecipe(id), got, 3_000)!;
    got = { ...got, items: got.items.map((i) => (i.typeId === 'lamps_post' ? { ...i, roomId: got.tavern.roomId, x: 160, y: 160, on: false } : i.typeId === 'ruin_wall' ? { ...i, roomId: got.tavern.roomId, x: 320, y: 160 } : i)) };
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && [...older, ...pieces].filter((id) => again.state.items.some((i) => i.typeId === id))).toEqual([...older, ...pieces]);
    expect(again.ok && again.state.items.find((i) => i.typeId === 'lamps_post')?.on).toBe(false);
    expect(again.ok && again.state.player.seen).toEqual(got.player.seen);
  });

  it('THE RACK SETS + THE VELVET PARLOUR: a SAVE 83 save loads at 84 unchanged, and all 32 pieces survive repair, on the wall, on the floor and in the bag', () => {
    const pieces = ITEM_SETS.filter((s) => ['lodge', 'armoury', 'alchemy', 'parlour'].includes(s.id)).flatMap((s) => s.pieces);
    const base = createNewPlayer(undefined, 1_000);
    const materials: Record<string, number> = {};
    for (const id of pieces) for (const [m, n] of Object.entries(getRecipe(id).inputs)) materials[m] = (materials[m] ?? 0) + n!;
    const old = applyChange(base, { reason: 'debug', gems: 90, materials, addFurniture: ['fire_dragon'] }, 1_500)!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 83;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(old);
    let got = r.state;
    for (const id of pieces) got = craft(getRecipe(id), got, 3_000)!;
    got = { ...got, items: got.items.map((i) => (i.typeId === 'alchemy_cauldron' || i.typeId === 'parlour_high_seat' ? { ...i, roomId: got.tavern.roomId, x: i.typeId === 'alchemy_cauldron' ? 160 : 320, y: 160 } : i)) };
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && pieces.filter((id) => again.state.items.some((i) => i.typeId === id))).toEqual(pieces);
    expect(again.ok && again.state.player.seen).toEqual(got.player.seen);
  });

  it('THE OLD BAKEHOUSE: a SAVE 83 save loads at 84 unchanged, and all eight pieces survive repair, in the room and in the bag', () => {
    const base = createNewPlayer(undefined, 1_000);
    const old = applyChange(base, { reason: 'debug', gems: 90, materials: { flour: 40, bread: 60, sukerbole: 30, planks: 8, glass: 2 }, addFurniture: ['fire_dragon'] }, 1_500)!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 83;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(old);
    let got = r.state;
    for (const id of BAKEHOUSE_PIECES) got = craft(getRecipe(id), got, 3_000)!;
    got = { ...got, items: got.items.map((i) => (i.typeId === 'bakehouse_oven' ? { ...i, roomId: got.tavern.roomId, x: 160, y: 160 } : i)) };
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && BAKEHOUSE_PIECES.filter((id) => again.state.items.some((i) => i.typeId === id))).toEqual(BAKEHOUSE_PIECES);
    expect(again.ok && again.state.player.seen).toEqual(got.player.seen);
  });

  it('FOUR MESHY BEASTS: a SAVE 82 save with the older showpieces loads at 83 unchanged, what was done before counts, and all four survive repair', () => {
    const base = createNewPlayer(undefined, 1_000);
    const n = (count: number) => ({ count, firstSeenAt: 5 });
    const seen = { ...base.player.seen, 'crypttier:5': n(1), turnip: n(300), 'felled:tree': n(200), berry: n(100), gold_bar: n(40), 'elder:bat': n(25), 'served:root_ale': n(2000), starcore: n(1), hearthstar: n(1), moonwell: n(1), 'enemy:bone_king': n(25), northlight_char: n(1) };
    const old = setCompanion(claimTrophy(claimTrophy({ ...base, player: { ...base.player, level: 40, xp: LEVEL_TOTAL_XP[39]!, mineDeepest: 10, seen } }, 'stone_dragon', 1_500)!, 'pet_kiwi', 1_500)!, 'pet_kiwi')!;
    const file = JSON.parse(toSaveText(old, 2_000)) as { version: number };
    file.version = 82;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(old);
    let got = r.state;
    for (const id of ['fire_dragon', 'pet_fox', 'pet_star_ray', 'pet_sky_serpent']) got = claimTrophy(got, id, 3_000)!;
    got = setCompanion(got, 'pet_sky_serpent')!;
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && again.state).toEqual(got);
  });

  it('SHOWPIECES: a SAVE 81 save loads at 82 unchanged, what was done before counts, and the pieces survive repair', () => {
    const base = createNewPlayer(undefined, 1_000);
    const seen = { ...base.player.seen, 'crypttier:5': { count: 1, firstSeenAt: 5 }, turnip: { count: 300, firstSeenAt: 5 }, 'felled:tree': { count: 75, firstSeenAt: 5 } };
    const s = { ...base, player: { ...base.player, mineDeepest: 10, seen } };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 81;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(s);
    const got = setCompanion(claimTrophy(claimTrophy(r.state, 'stone_dragon', 3_000)!, 'pet_kiwi', 3_000)!, 'pet_kiwi')!;
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && again.state).toEqual(got);
  });

  it('THE HEARTHKEEPER SET: a SAVE 80 save at level 100 loads at 81 unchanged, its four gifts wait, and what is worn survives repair', () => {
    const SET = { shoesStyle: 'hearthkeeper_boots', top: 'hearthkeeper_shirt', hat: 'hearthkeeper_hat', back: 'hearthkeeper_mantle' };
    const base = createNewPlayer(undefined, 1_000);
    const s = { ...base, player: { ...base.player, level: 100, xp: LEVEL_TOTAL_XP[99]! } };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 80;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(s);
    const got = claimLevelGifts(r.state, 3_000)!;
    for (const id of Object.values(SET)) expect(got.player.wardrobe[id], id).toBe(1);
    expect(claimLevelGifts(got, 4_000)).toBeNull();
    const worn = { ...got, look: { ...got.look, ...SET } };
    const again = readSave(toSaveText(worn, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && [again.state.look, again.state.player.wardrobe]).toEqual([worn.look, worn.player.wardrobe]);
  });

  it('THE GREAT HEARTH: a SAVE 79 save past level 75 loads at 80 unchanged, its gift waits, and the piece survives repair', () => {
    const base = createNewPlayer(undefined, 1_000);
    const s = { ...base, player: { ...base.player, level: 76, xp: LEVEL_TOTAL_XP[75]! } };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 79;
    const r = readSave(JSON.stringify(file));
    expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0 });
    if (!r.ok) return;
    expect(r.state).toEqual(s);
    const got = claimLevelGifts(r.state, 3_000)!;
    expect(got.items.filter((i) => i.typeId === 'great_hearth')).toHaveLength(1);
    expect(claimLevelGifts(got, 4_000)).toBeNull();
    const again = readSave(toSaveText(got, 5_000));
    expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(again.ok && again.state.items).toEqual(got.items);
  });

  it('a SAVE 56 save with the new blocks and seeds loads at 57 with nothing dropped', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'granite', hits: 0, hitAt: 0 }];
    hotel.blocks['6,5'] = [{ id: 'stone', hits: 0, hitAt: 0 }, { id: 'sea_brick', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'granite_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'granite_seed', plantedAt: 0, readyAt: 1 };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 56;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });

  it('SPLICE TREE S1: a SAVE 57 save loads at 58 unchanged, and the new blocks and seeds survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'stone_bricks', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'mortar_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'chalk_seed', plantedAt: 0, readyAt: 1 };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 57;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });

  it('SPLICE TREE S2: a SAVE 58 save loads at 59 unchanged, and the new blocks and seeds survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'carved_stone', hits: 0, hitAt: 0 }, { id: 'parquet', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'glaze_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'kaolin_seed', plantedAt: 0, readyAt: 1 };
    s.player.materials.weathered_stone_bricks_seed = 2;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 58;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });

  it('MI-11 GARDEN AND BARN: a SAVE 59 save loads at 60 unchanged, and the new furniture survives repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const rich = { ...s, player: { ...s.player, materials: { ...s.player.materials, stone: 12, wood: 4, cloth: 1 } } };
    const made = craft(getRecipe('garden_well'), rich, 1_500)!;
    expect(made.items.some((i) => i.typeId === 'garden_well')).toBe(true);
    const file = JSON.parse(toSaveText(made, 2_000)) as { version: number };
    file.version = 59;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(made);
  });

  it('MI-9 + MI-13: a SAVE 60 save loads at 61 unchanged, and a claw prize, a pressed bloom and a wild curio survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const rich = { ...s, player: { ...s.player, materials: { ...s.player.materials, turnip: 1, glass: 1, wood: 1 } } };
    const made = craft(getRecipe('pressed_turnip'), rich, 1_500)!;
    expect(made.items.some((i) => i.typeId === 'pressed_turnip')).toBe(true);
    const withMore = { ...made, nextUid: 90_003, items: [...made.items, { ...made.items.find((i) => i.typeId === 'pressed_turnip')!, uid: 90_001, typeId: 'claw_barrelby' }, { ...made.items.find((i) => i.typeId === 'pressed_turnip')!, uid: 90_002, typeId: 'curio_fox_skull' }] };
    const file = JSON.parse(toSaveText(withMore, 2_000)) as { version: number };
    file.version = 60;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(withMore);
  });

  it('SPLICE TREE S3: a SAVE 61 save loads at 62 unchanged, and the pigments and dyed blocks survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'red_plaster', hits: 0, hitAt: 0 }, { id: 'blue_porcelain', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'madder_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'gall_ink_seed', plantedAt: 0, readyAt: 1 };
    s.player.materials.tarred_planks_seed = 2;
    s.player.materials.woad = 3;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 61;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });

  it('MI-15 HEARTH SUPPER: a SAVE 62 save loads at 63 unchanged, and the ember punch bowl and a log basket survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const rich = { ...s, player: { ...s.player, materials: { ...s.player.materials, emberroot: 1, glass: 2, copper_bar: 2 } } };
    const made = craft(getRecipe('ember_punch_bowl'), rich, 1_500)!;
    const bowl = made.items.find((i) => i.typeId === 'ember_punch_bowl')!;
    expect(bowl).toBeDefined();
    const withMore = { ...made, nextUid: 90_002, items: [...made.items, { ...bowl, uid: 90_001, typeId: 'log_basket' }] };
    const file = JSON.parse(toSaveText(withMore, 2_000)) as { version: number };
    file.version = 62;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(withMore);
  });

  it('SPLICE TREE S4: a SAVE 63 save loads at 64 unchanged, and slate, the forms and their seeds survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'slate', hits: 0, hitAt: 0 }, { id: 'granite_slab', hits: 0, hitAt: 0 }];
    hotel.blocks['6,5'] = [{ id: 'marble_post', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'tread_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'stone_brick_stairs_seed', plantedAt: 0, readyAt: 1 };
    s.player.materials.ledge_seed = 2;
    s.player.materials.bog_oak_stairs = 3;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 63;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });

  it('BIG-LAND-4 WILD FINDS: a SAVE 63 save loads at 65 unchanged; the finds, realm.wild and realm.ringDay survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'golden_clover', hits: 0, hitAt: 0 }, { id: 'driftwood_log', hits: 0, hitAt: 0 }];
    s.player.materials.ice_crystal = 2;
    s.realm = { ...s.realm, wild: { '40,40': 900 }, ringDay: 3 };
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 63;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });
});

describe('SPLICE TREE S5 save', () => {
  it('a SAVE 65 save loads at 66 unchanged, and the scarce agents, the rare works and their seeds survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'rimed_stone', hits: 0, hitAt: 0 }, { id: 'gilded_marble', hits: 0, hitAt: 0 }];
    hotel.blocks['6,5'] = [{ id: 'ember_brick', hits: 0, hitAt: 0 }];
    hotel.plants['7,7'] = { seed: 'cinder_seed', plantedAt: 0, readyAt: 1 };
    s.realm.plants['3,4,3'] = { seed: 'gilded_slate_seed', plantedAt: 0, readyAt: 1 };
    s.player.materials.rime_seed = 1;
    s.player.materials.gilt = 2;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 65;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });
});

describe('RB2 JEWEL BLOCKS save', () => {
  it('a SAVE 66 save loads at 67 unchanged, and the six jewel blocks survive repair (in a room, in the bag)', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'stone', hits: 0, hitAt: 0 }, { id: 'cinderheart', hits: 0, hitAt: 0 }];
    hotel.blocks['6,5'] = [{ id: 'stillfrost', hits: 0, hitAt: 0 }];
    s.player.materials.tarnwater = 1;
    s.player.materials.fernlight = 2;
    s.player.materials.honeyknot = 1;
    s.player.materials.sunvault = 1;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 66;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });
});

describe('RB4 JEWEL PLINTH save', () => {
  it('a SAVE 67 save with a placed plinth showing a jewel loads at 68 unchanged (the piece and its jewel survive repair)', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    s.items.push({ uid: s.nextUid++, typeId: 'jewel_plinth', ownerId: s.player.id, roomId: hotel.id, x: 160, y: 160, facing: 'down', onItemUid: null, shown: { ids: ['sunvault'] } } as (typeof s.items)[number]);
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 67;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });
});

describe('RB7 SEVENFOLD save', () => {
  it('a SAVE 68 save loads at 69 unchanged; the Sevenfold (room, bag) and the dowsing lantern survive repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    hotel.blocks['5,5'] = [{ id: 'stone', hits: 0, hitAt: 0 }, { id: 'sevenfold', hits: 0, hitAt: 0 }];
    s.player.materials.sevenfold = 1;
    s.player.materials.dowsing_lantern = 1;
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 68;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
  });
});

describe('R22-PLACE THE WOODLAND save (69 -> 70)', () => {
  const loadAt = (version: number, s: ReturnType<typeof createNewPlayer>) => {
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = version;
    return readSave(JSON.stringify(file));
  };
  it('a SAVE 69 save loads at 70 unchanged and has not been in the wood', () => {
    const s = createNewPlayer(undefined, 1_000);
    const r = loadAt(69, s);
    expect(r.ok && r.migrated).toBe(true);
    expect(r.ok && r.dropped).toBe(0);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
    expect(r.state.woods).toBeUndefined();
  });
  it('used trees and patches survive a save and load, from a 69 test save too', () => {
    const s = { ...createNewPlayer(undefined, 1_000), woods: { nodes: { [WOODS_NODES[0]!.id]: { hits: 2 }, [WOODS_NODES[1]!.id]: { at: 1_500 } }, readyAt: 1_600 } };
    for (const v of [69, SAVE_VERSION]) {
      const r = loadAt(v, s);
      expect(r.ok && r.state.woods, `from ${v}`).toEqual(s.woods);
    }
  });
});

describe('THE TAVERN LOOP save (70 -> 71)', () => {
  it('a SAVE 70 save loads at 71 unchanged, and a placed food counter with its plates survives a save and load', () => {
    const s = createNewPlayer(undefined, 1_000);
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number };
    file.version = 70;
    const old = readSave(JSON.stringify(file));
    expect(old.ok && old.migrated).toBe(true);
    expect(old.ok && old.dropped).toBe(0);
    if (!old.ok) return;
    expect(old.state).toEqual(s);
    // A house in full swing: plates in the hatch, mugs on the tap, a cask ripening, dishes in the bag, gems, a felled tree. Nothing may go missing.
    const hatch = stashPieces(s.items, s.tavern.roomId)[0]!.uid;
    const stand = s.items.find((i) => i.typeId === 'tap_stand')!.uid;
    const rich = applyChange(s, { reason: 'debug', gems: 777, materials: { potato_stew: 4, root_ale: 9 }, addFurniture: ['keg_rack', 'chair'], addClothing: ['last_table_cap'] }, 1_500)!;
    const rack = rich.items.find((i) => i.typeId === 'keg_rack')!.uid;
    const busy = { ...rich, tavern: { ...rich.tavern,
      stash: [{ pieceUid: hatch, slot: 0, dish: 'potato_stew' as const, plates: 6 }, { pieceUid: hatch, slot: 3, dish: 'roasted_turnip' as const, plates: 1 }],
      taps: [{ standUid: stand, slot: 1, drink: 'root_ale' as const, mugs: 5 }],
      casks: [{ rackUid: rack, slot: 0, drink: 'root_ale' as const, mugs: 6, startedAt: 1_200 }],
      lastLoaded: { [`stash:${hatch}:1`]: 'carrot_soup' as const } } };
    const text = JSON.parse(toSaveText(busy, 2_000)) as { version: number };
    text.version = 70;
    const loaded = readSave(JSON.stringify(text));
    expect(loaded.ok && [loaded.dropped, loaded.returnedToBag]).toEqual([0, 0]);
    expect(loaded.ok && loaded.state).toEqual(busy);
    const tap = s.items.find((i) => i.typeId === 'tap_stand')!;
    const uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const with1 = { ...s, items: [...s.items.filter((i) => i.uid !== tap.uid), { ...tap, uid, typeId: 'food_counter' }], tavern: { ...s.tavern, taps: [], stash: [{ pieceUid: uid, slot: 2, dish: 'potato_stew' as const, plates: 3 }] } };
    const r = readSave(toSaveText(with1, 2_000));
    expect(r.ok && r.dropped).toBe(0);
    if (!r.ok) return;
    expect(r.state.items.find((i) => i.uid === uid)).toMatchObject({ typeId: 'food_counter', onItemUid: tap.onItemUid });
    expect(r.state.tavern.stash).toEqual(with1.tavern.stash);
  });
});

describe('THE KITCHEN CHAIN save (74 -> 75)', () => {
  it('a SAVE 74 save loads at 75 with nothing lost: no work yet, its own recipes and the three new dishes', () => {
    const s = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems: 55, materials: { barley: 7, potato_stew: 2 }, addFurniture: ['prep_table', 'brick_oven'] }, 1_500)!;
    const own = s.player.recipes.filter((id) => !['bread', 'sukerbole', 'kroket'].includes(id));
    const file = JSON.parse(toSaveText(s, 2_000)) as { version: number; state: { player: { recipes: string[] }; tavern: { works?: unknown } } };
    file.version = 74;
    file.state.player.recipes = own;
    delete file.state.tavern.works;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && [r.migrated, r.dropped, r.returnedToBag]).toEqual([true, 0, 0]);
    if (!r.ok) return;
    expect(new Set(r.state.player.recipes)).toEqual(new Set([...own, 'bread', 'sukerbole', 'kroket']));
    expect({ ...r.state, player: { ...r.state.player, recipes: s.player.recipes } }).toEqual(s);
  });

  it('BIG CASKS: a SAVE 77 save with racks and ripening mugs loads at 78 exactly, and a loose cask with its mugs survives repair', () => {
    const s = createNewPlayer(undefined, 1_000);
    const rich = applyChange({ ...s, player: { ...s.player, level: 9 } }, { reason: 'debug', gems: 5_000, materials: { root_ale: 9 } }, 1_100)!;
    const built = rich;
    const room = built.player.cellarRoomId!;
    const [cask] = built.items.filter((i) => i.typeId === 'cellar_cask');
    const racks = [[901, 192, 32], [902, 256, 32]].map(([uid, x, y]) => ({ ...cask!, uid: uid!, typeId: 'keg_rack', roomId: room, x: x!, y: y! }));
    const bagged = { ...racks[0]!, uid: 903, roomId: null };
    let full = { ...built, nextUid: 904, items: [...built.items, ...racks, bagged] };
    for (const [uid, slot, qty] of [[901, 0, 2], [901, 2, 1], [902, 1, 3], [cask!.uid, 0, 2]] as const) full = fillCask(full, uid, slot, 'root_ale', qty, 1_300 + slot)! as typeof full;
    expect(full.tavern.casks).toHaveLength(4);
    const file = JSON.parse(toSaveText(full, 2_000)) as { version: number };
    file.version = 77;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    expect(r.ok && r.migrated).toBe(true);
    if (!r.ok) return;
    expect(r.state).toEqual(full);
  });
});
