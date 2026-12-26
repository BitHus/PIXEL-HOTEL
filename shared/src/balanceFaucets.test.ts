// EC3 ANTI-INFLATION GATES (docs/ROADMAP.md ECONOMY EC3): one gate per faucet added since ECON-1, a faucet / sink check per stage and a
// gems-per-hour ceiling. The maths is balanceFaucets.ts; the printed table is `npm run simulate` (section EC3). A failing gate = a game
// number must change (owner decision), never the limit.
import { kitTapSaving } from './balanceFaucets.ts'; // WG10
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import blocksData from '../data/blocks.json';
import clawPrizesData from '../data/clawPrizes.json';
import cropsData from '../data/crops.json';
import drinksData from '../data/drinks.json';
import errandsData from '../data/errands.json';
import { COMMISSION_HANDINS_PER_DAY } from './config.ts';
import foodData from '../data/food.json';
import forgeData from '../data/forge.json';
import lootData from '../data/loot.json';
import packsData from '../data/packs.json';
import questsData from '../data/quests.json';
import recipesData from '../data/recipes.json';
import slotRecipesData from '../data/slotRecipes.json';
import spliceData from '../data/splice.json';
import stallsData from '../data/stalls.json';
import { midwinterTicketGate, MIDWINTER_GATE_SERVES, carnivalTicketGate, CARNIVAL_GATE_TICKETS, CARNIVAL_INFLOW_DAYS } from './balanceFaucets.ts';
import carnivalData from '../data/carnival.json';
import { CARNIVAL_GEM_CAP, CARNIVAL_GEMS_PER_DAY_MAX, CARNIVAL_GEMS_PER_TICKET_MAX, CARNIVAL_TICKET_PER_QUEST, ERRAND_TICKET_HANDINS_MAX } from './config/carnival.ts';
import { AXE_COOLDOWN_MS, TREE_HITS } from './config/lakeside.ts';
import { AXE_TREE_HITS, HOE_ROW } from './config/sweep.ts';
import { FARM_START_SOIL } from './config.ts';
import { chopSecondsPerTree, WALK_BETWEEN_TREES_S } from './balanceWorld.ts';
import type { GameState } from './gameState.ts';
import { plantSeedRow } from './hoeRow.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PACKED_MARKS } from './packedHouse.ts';
import { seededRng } from './rng.ts';
import { chop } from './woodcut.ts';
import { cryptRound, guestGoldPerHour, STAGES, walletBiggestShare, walletGemsPerHour, walletBySource } from './balance.ts';
import {
  cheerAndPartyGems,
  tidyAndSignatureGems,
  SONG_GEMS_SHARE_MAX,
  songGemsPerHourMax,
  songWorstShare,
  clawPileValue,
  clawTriesPerDayMax,
  companionGains,
  commissionDayShare,
  cryptRound2Mixed,
  cryptRound2Share,
  DAILY_FAUCET_SHARE_MAX,
  faucetSink,
  gemsHourCeiling,
  harvestGemsPerSeedCost,
  incomeToLevel12,
  nightGuestGems,
  oneOffSinks,
  realmDigRate,
  sweepTapSaving,
  regularsWorstShare,
  SINK_HOURS_MIN,
  TREAT_RENOWN_GUESTS_MAX,
  treatRenownPerNight,
  worstHour,
  WORST_HOUR_MULT,
} from './balanceFaucets.ts';
import { CLAW_PRIZES } from './claw.ts';
import { COMPANION_PAIRS, companionsOf } from './farmCompanions.ts';
import { CROP_TYPES } from './materials.ts';
import { COMPANION_GROW_MULT, COMPANION_VALUE_GAIN_MAX } from './config.ts';
import { BALANCE_TARGETS, CLAW_TOKEN_CAP, DUNGEON_ROUND, GEM_STACK_MAX_PIECES, GOLD_PRICE_GEMS, HOUSE_BONUS_BEST, REALM_TERRAIN_GEMS, REGULAR_FAV_GEMS, RENOWN_BASE, SONG_TIP } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { gemStacks } from './gemStacks.ts';
import { GOLD_PIECES, goldPieceGems } from './goldFurni.ts';
import { houseBonus, houseBonusCap } from './houseBonus.ts';
import { regularGems } from './regulars.ts';
import { realmStartYield } from './balanceRealm.ts';
import { RECIPES, recipeQty } from './crafting.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { blockDrops } from './blocks.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { packPool } from './packs.ts';
import type { MaterialId } from './types.ts';
import { giveBasicTools } from './toolNeed.ts';

describe('EC3 gems-per-hour ceiling', () => {
  for (const stage of STAGES) {
    it(`${stage}: the typical mixed hour stays under the ceiling (approved hour + 15%)`, () => {
      expect(walletGemsPerHour(stage)).toBeLessThanOrEqual(gemsHourCeiling(stage));
    });
    it(`${stage}: the WORST hour (best house bonus + a favourite regular on every sale, back-to-back nights, a full reserve cellar, crypt round 2, the commission day cap) stays under ${WORST_HOUR_MULT}x the ceiling`, () => {
      const w = worstHour(stage);
      expect(w.total, JSON.stringify(w.parts)).toBeLessThanOrEqual(gemsHourCeiling(stage) * WORST_HOUR_MULT);
    });
  }
});

describe('EC3 G4 regulars: their part rides inside the house bonus cap', () => {
  it('for every price and any raw bonus a regular never lifts a sale past its cap (a fifth of the price, at least 1)', () => {
    for (let price = 1; price <= 400; price++)
      for (const wish of ['fav', 'taste', null] as const) {
        const b = houseBonus(price, HOUSE_BONUS_BEST, HOUSE_BONUS_BEST, regularGems(wish));
        expect(b.total, `price ${price}`).toBeLessThanOrEqual(houseBonusCap(price));
      }
  });
  for (const stage of STAGES) {
    it(`${stage}: with a favourite regular on EVERY sale the guests stay under the wallet gate`, () => {
      expect(regularsWorstShare(stage)).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
    });
  }
  it('the favourite part is at most a couple of gems (REGULAR_FAV_GEMS)', () => {
    expect(regularGems('fav')).toBe(REGULAR_FAV_GEMS);
    expect(regularGems('fav')).toBeLessThanOrEqual(2);
  });
});

describe('EC3 2.27 On the house: renown only', () => {
  it(`a whole night of treats gives at most ${TREAT_RENOWN_GUESTS_MAX} served guest's base renown (and never gems: onTheHouse.test)`, () => {
    expect(treatRenownPerNight()).toBeLessThanOrEqual(TREAT_RENOWN_GUESTS_MAX * RENOWN_BASE);
  });
});

describe('D-TR2 + D-TR15 house cheer and packed house: no money', () => {
  it('a full gauge, every mark and several full-house parties add 0 gems, 0 gold and no items', () => {
    const r = cheerAndPartyGems();
    expect(r.marks).toBe(PACKED_MARKS.length);
    expect(r.parties).toBeGreaterThanOrEqual(3);
    expect({ gems: r.gems, gold: r.gold, materials: r.materials, items: r.items }).toEqual({ gems: 0, gold: 0, materials: 0, items: 0 });
  });
});

describe('D-TR4 wipe-down + D-TR6 house signature: renown only, no money', () => {
  it('wiping every crumb with a signature set adds 0 gems, 0 gold and no items to a 20-minute tavern; only renown', () => {
    const r = tidyAndSignatureGems();
    expect(r.wiped).toBeGreaterThan(0);
    expect(r.renown).toBeGreaterThan(0);
    expect({ gems: r.gems, gold: r.gold, materials: r.materials, items: r.items }).toEqual({ gems: 0, gold: 0, materials: 0, items: 0 });
  });
});

describe('EC3 K1 tavern night: no extra money while the supply is the limit', () => {
  for (const stage of STAGES) {
    it(`${stage}: back-to-back nights add at most 10% to a focused tavern hour`, () => {
      const n = nightGuestGems(stage);
      expect(n.extra, n.limit).toBeLessThanOrEqual(n.plain * 0.1);
    });
  }
});

describe('EC3 F1 tavern claw: a finite daily pile of decor, never money', () => {
  it('claw prizes are not in the catalog and are worth items only (the ledger entry adds furniture, no gems or gold: claw.ts playClaw)', () => {
    for (const p of CLAW_PRIZES) expect(getFurnitureType(p.id).inCatalog, p.id).toBe(false);
  });
  for (const stage of STAGES) {
    it(`${stage}: the whole special pile (mean ${clawPileValue(true).mean}) is at most ${DAILY_FAUCET_SHARE_MAX * 100}% of ONE mixed hour, per day`, () => {
      expect(clawPileValue(true).max).toBeLessThanOrEqual(walletGemsPerHour(stage) * DAILY_FAUCET_SHARE_MAX);
    });
  }
  it('more tries than prizes: the pile, not the tries, is the daily limit; the token store is capped', () => {
    expect(clawTriesPerDayMax()).toBeGreaterThanOrEqual(clawPileValue(true).prizes);
    expect(CLAW_TOKEN_CAP).toBeLessThanOrEqual(20);
  });
});

describe('EC3 K1 commissions: the day cap', () => {
  for (const stage of STAGES) {
    it(`${stage}: the commission day cap is at most 10% of one mixed hour`, () => {
      expect(commissionDayShare(stage)).toBeLessThanOrEqual(0.1);
    });
  }
});

describe('EC3 crypt round 2 (DUNGEON_ROUND 2 is live) at every stage', () => {
  for (const stage of STAGES) {
    it(`${stage}: with round 2 rules the crypt stays under the wallet gate and the hour under the ceiling`, () => {
      expect(cryptRound2Share(stage)).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
      const c = cryptRound2Mixed(stage);
      expect(walletGemsPerHour(stage) - c.round1 + c.round2).toBeLessThanOrEqual(gemsHourCeiling(stage));
    });
    it(`${stage}: the model plays the LIVE round (balance.ts cryptRound = DUNGEON_ROUND), so the modelled crypt IS the round 2 crypt`, () => {
      expect(cryptRound(stage)).toBe(DUNGEON_ROUND);
      if (DUNGEON_ROUND === 2) expect(cryptRound2Mixed(stage).round1).toBeCloseTo(cryptRound2Mixed(stage).round2, 1);
    });
  }
});

describe('EC3 realm drops and the plant cap', () => {
  it('realm terrain pays no gems (B1 decision e)', () => {
    expect(REALM_TERRAIN_GEMS).toBe(0);
    expect(realmDigRate().gemsPerHour).toBe(0);
  });
  it('no food crop is a gem loop: a harvest pays fewer gems than its net seed cost, so a bigger plant cap (realm 120) adds no free gems', () => {
    for (const r of harvestGemsPerSeedCost()) expect(r.ratio, r.crop).toBeLessThan(1);
  });
});

describe('WG10 tools + block families: the right tool per family, never over 2x the hand', () => {
  const tiers = ['hand', 'copper', 'iron', 'steel'] as const;
  it('every kit digs out the start land at most twice as fast as the hand (tap saving <= 2), items unchanged', () => {
    // A better tier never needs more hits (sweep.test.ts), so the corners (each tool hand or steel) and the same-tier kits bound every mix.
    const hand = realmStartYield(1);
    const kits = [
      ...tiers.map((t) => ({ pickaxe: t, axe: t, shovel: t })),
      ...(['hand', 'steel'] as const).flatMap((p) => (['hand', 'steel'] as const).flatMap((a) => (['hand', 'steel'] as const).map((s) => ({ pickaxe: p, axe: a, shovel: s })))),
    ];
    for (const kit of kits) {
      const y = realmStartYield(1, undefined, undefined, kit);
      const saving = hand.minutes / y.minutes;
      expect(saving, JSON.stringify(kit)).toBeLessThanOrEqual(2 + 1e-9);
      expect(saving, JSON.stringify(kit)).toBeGreaterThanOrEqual(1);
      expect(y.items).toEqual(hand.items);
    }
  }, 120_000);
  it('a tool only helps its own family: a full steel kit equals one steel tier on every block (the old GP3-5 ceiling), one tool alone saves less', () => {
    const all = kitTapSaving({ pickaxe: 'steel', axe: 'steel', shovel: 'steel' });
    expect(all).toBeCloseTo(realmStartYield(1).minutes / realmStartYield(1, undefined, undefined, 'steel').minutes, 9);
    for (const kit of [{ pickaxe: 'steel', axe: 'hand', shovel: 'hand' }, { pickaxe: 'hand', axe: 'steel', shovel: 'hand' }, { pickaxe: 'hand', axe: 'hand', shovel: 'steel' }] as const)
      expect(kitTapSaving(kit), JSON.stringify(kit)).toBeLessThan(all);
  });
});

describe('GP3-5 tool sweeps: no faucet, only fewer taps', () => {
  const tiers = ['hand', 'copper', 'iron', 'steel'] as const;
  it('items per block never change: digging out the start land gives the same items with every tool', () => {
    const hand = realmStartYield(1);
    for (const tier of tiers) {
      const y = realmStartYield(1, undefined, undefined, tier);
      expect(y.cells).toBe(hand.cells);
      expect(y.items).toEqual(hand.items);
      expect(y.gems).toBe(0);
    }
  });
  it('items per hour exceed the hand rate by at most the tap saving (line / hit factor); Sweep off = the line of one', () => {
    const hand = realmDigRate(1);
    for (const tier of tiers) {
      const r = realmDigRate(1, tier);
      expect(r.gemsPerHour).toBe(0);
      expect(r.itemsPerHour / hand.itemsPerHour, tier).toBeLessThanOrEqual(sweepTapSaving(tier) + 1e-9);
      expect(r.itemValuePerHour / hand.itemValuePerHour, tier).toBeLessThanOrEqual(sweepTapSaving(tier) + 1e-9);
      const off = realmDigRate(1, tier, false);
      expect(off.itemsPerHour / hand.itemsPerHour, tier).toBeLessThanOrEqual(sweepTapSaving(tier) + 1e-9);
      expect(sweepTapSaving(tier), tier).toBeLessThanOrEqual(2); // owner 3 Dec: one block per swing; the best tool at most twice the hand
    }
    expect(realmDigRate(1, 'hand').itemsPerHour).toBeCloseTo(hand.itemsPerHour, 9);
    // the best tool still needs real time to dig out the start land (no instant land)
    expect(realmDigRate(1, 'steel').minutes).toBeGreaterThan(5);
  });
});

describe('GP3-5 axe tiers and the wide hoe: time saved only, no faucet', () => {
  const tiers = ['hand', 'copper', 'iron', 'steel'] as const;
  const hitsPerSwing = { hand: 1, copper: 1, iron: 1, steel: 2 } as const; // forge.json
  const swings = (t: (typeof tiers)[number]): number => Math.ceil(AXE_TREE_HITS[t] / hitsPerSwing[t]);

  it("every axe fells a tree in no fewer swings than the steel axe did before (3), so wood per hour never passes today's best", () => {
    const best = Math.ceil(TREE_HITS / 2);
    for (const t of tiers) expect(swings(t), t).toBeGreaterThanOrEqual(best);
    expect(swings('hand')).toBeGreaterThan(swings('copper'));
    expect(swings('copper')).toBeGreaterThan(swings('iron'));
    // seconds per tree with the best tool = the old steel number: the lakeside wood per hour gate is unchanged
    expect(chopSecondsPerTree(2)).toBeCloseTo(((best - 1) * AXE_COOLDOWN_MS) / 1000 + WALK_BETWEEN_TREES_S, 9);
  });
  it('items per tree do not depend on the axe: the same rng gives the same loot with every tier', () => {
    const loot = (gear: string[]): unknown => {
      const base = giveBasicTools(createNewPlayer(undefined, 0), 'axe');
      let st: GameState = { ...base, player: { ...base.player, gear: gear as never } };
      for (let i = 0; i < 20; i++) {
        const r = chop(st, 0, 1000 + i * AXE_COOLDOWN_MS, seededRng(11))!;
        st = r.state;
        if (r.result.kind === 'felled') return { loot: r.result.loot, gems: st.player.wallet.gems };
      }
      throw new Error('no fell');
    };
    const hand = loot(['basic_axe']); // TOOLS 21 DEC: the basic axe = the old bare hand
    for (const g of [['copper_axe'], ['iron_axe'], ['steel_axe']]) expect(loot(g)).toEqual(hand);
  });
  it('the wide hoe costs one seed per plant: a row of N uses exactly N seeds, plants N, pays no gems', () => {
    const base = applyChange(giveBasicTools(createNewPlayer(undefined, 0), 'axe'), { reason: 'debug', materials: { turnip_seed: 9 } }, 0)!;
    const farm = base.player.farmRoomId;
    const c = FARM_START_SOIL.c + 2;
    const r = FARM_START_SOIL.r;
    const res = plantSeedRow(base, farm, c, r, 'turnip_seed', 1000, { standing: [], from: { x: FARM_START_SOIL.c * 32 + 16, y: r * 32 + 16 } }, HOE_ROW);
    if (!res.ok) throw new Error(res.problem);
    expect(res.planted.length).toBe(HOE_ROW);
    expect(9 - (res.state.player.materials.turnip_seed ?? 0)).toBe(res.planted.length);
    expect(res.state.player.wallet).toEqual(base.player.wallet);
    expect(res.state.ledger.filter((e) => e.reason === 'plant').length - base.ledger.filter((e) => e.reason === 'plant').length).toBe(res.planted.length);
  });
  it('the hoe row is at most 3 cells', () => {
    expect(HOE_ROW).toBeLessThanOrEqual(3);
  });
});

describe('EC3 EC14 gem stacks keep totals', () => {
  it('every amount 0..5000 splits into pieces that sum exactly to it, never more than the max pieces', () => {
    for (let n = 0; n <= 5000; n++) {
      const p = gemStacks(n);
      expect(p.reduce((a, x) => a + x.value, 0)).toBe(n);
      expect(p.length).toBeLessThanOrEqual(GEM_STACK_MAX_PIECES);
    }
  });
  it('property: any big amount keeps its total', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 10_000_000 }), (n) => gemStacks(n).reduce((a, x) => a + x.value, 0) === n));
  });
});

describe('EC3 EC6 gold exchange is lossless in value', () => {
  it('every gold piece is worth exactly its gold in gems (baseValue = gold x GOLD_PRICE_GEMS): no value made or lost', () => {
    for (const p of GOLD_PIECES) {
      expect(goldPieceGems(p.id), p.id).toBe(p.gold * GOLD_PRICE_GEMS);
      expect(getFurnitureType(p.id).baseValue, p.id).toBe(p.gold * GOLD_PRICE_GEMS);
    }
  });
});

describe('EC3 faucet / sink per stage', () => {
  for (const stage of STAGES) {
    it(`${stage}: the one-off sinks absorb at least ${SINK_HOURS_MIN} hours of mixed income`, () => {
      expect(faucetSink(stage).sinkHours).toBeGreaterThanOrEqual(SINK_HOURS_MIN);
    });
  }
  it('all gems earned up to level 12 fit in the one-off sinks (no pile-up before level 12; packs keep sinking after)', () => {
    expect(incomeToLevel12()).toBeLessThanOrEqual(oneOffSinks().total);
  });
  it('the wallet stays split: no source over the gate, every stage', () => {
    for (const stage of STAGES) {
      expect(walletBiggestShare(stage).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
      expect([...walletBySource(stage).values()].every((v) => v >= 0)).toBe(true);
    }
  });
});

describe('EC3 C6 the song tip (owner Q80: 1 gem + 3 renown per table guest)', () => {
  for (const stage of STAGES) {
    it(`${stage}: the most song gems in an hour stay under ${SONG_GEMS_SHARE_MAX * 100}% of the guests' focused gems, and the wallet gate holds`, () => {
      expect(songGemsPerHourMax()).toBeLessThanOrEqual(SONG_GEMS_SHARE_MAX * guestGoldPerHour(stage).gold);
      expect(songWorstShare(stage)).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
    });
  }
  it('the tip is the owner\'s 1 gem', () => {
    expect(SONG_TIP).toBe(1);
  });
});

describe('SH1 + SH4 dyes and stained glass: no faucet, no loop', () => {
  const itemRecipes = RECIPES.filter((r) => r.makesKind === 'material');
  const value = (id: string): number => getMaterialType(id as MaterialId).baseValue;
  it('an item recipe never makes more value than it takes (dyes, stained glass)', () => {
    expect(itemRecipes.length).toBeGreaterThan(0);
    for (const r of itemRecipes) {
      const cost = Object.entries(r.inputs).reduce((a, [id, n]) => a + value(id) * (n ?? 0), 0);
      expect(value(r.makes) * recipeQty(r), r.id).toBeLessThanOrEqual(cost);
    }
  });
  it('no cycle: crops/coal -> dye -> stained glass, and stained glass is no input of any recipe', () => {
    for (const r of itemRecipes.filter((x) => x.makes.endsWith('_glass'))) {
      for (const q of RECIPES) expect(Object.keys(q.inputs), q.id).not.toContain(r.makes);
    }
    const stained = new Set<string>(BLOCK_TYPES.filter((b) => b.crafted && !b.jewel).map((b) => b.id)); // RB2: rimed_glass is a land work, not stained glass
    for (const r of itemRecipes) for (const id of Object.keys(r.inputs)) expect(stained.has(id), `${r.id} uses ${id}`).toBe(false);
  });
  it('stained glass: crafted only (no seed, no catalog, no pack), and breaking it pays no gems', () => {
    const glass = BLOCK_TYPES.filter((b) => b.crafted && !b.jewel); // RB2: the jewels are crafted too (jewels.test.ts)
    expect(glass.map((b) => b.id).sort()).toEqual(['black_glass', 'blue_glass', 'green_glass', 'orange_glass', 'purple_glass', 'red_glass', 'white_glass', 'yellow_glass']);
    const packBlocks = new Set(packPool('blocks').map((i) => i.id));
    for (const b of glass) {
      expect(b.seedId, b.id).toBeNull();
      expect(isMaterialId(`${b.id}_seed`), b.id).toBe(false);
      expect(b.inCatalog, b.id).toBe(false);
      expect(packBlocks.has(b.id), b.id).toBe(false);
      expect(blockDrops(b, () => 0).gems, b.id).toBe(0);
    }
  });
});

describe('GP3-7 companion rows: a bounded speed-up, no loop', () => {
  it('the best layout (alternating partners, replanted at once) earns at most COMPANION_VALUE_GAIN_MAX x the value per cell-hour, and does gain', () => {
    expect(COMPANION_VALUE_GAIN_MAX).toBeCloseTo(1 / COMPANION_GROW_MULT, 9);
    for (const g of companionGains()) {
      for (const gain of [g.gainA, g.gainB]) {
        expect(gain, `${g.a}+${g.b}`).toBeLessThanOrEqual(COMPANION_VALUE_GAIN_MAX + 1e-9);
        expect(gain, `${g.a}+${g.b}`).toBeGreaterThan(1);
      }
    }
  });

  it('only food crops have partners: block seeds (the basic multipliers) are never sped up', () => {
    for (const p of COMPANION_PAIRS) for (const s of [p.a, p.b]) expect(CROP_TYPES.some((c) => c.seed === s), s).toBe(true);
    for (const b of BLOCK_TYPES) if (b.seedId) expect(companionsOf(b.seedId), b.id).toEqual([]);
  });
});

describe('EV3 Midwinter tickets: never gems or gold, the stall stock is the limit', () => {
  it('thousands of warm serves in one streak and a sold-out stall move 0 gems and 0 gold; spending stops at the stall total', () => {
    const r = midwinterTicketGate();
    expect({ gems: r.gems, gold: r.gold }).toEqual({ gems: 0, gold: 0 });
    expect(r.earned).toBeGreaterThanOrEqual(MIDWINTER_GATE_SERVES);
    expect(r.pieces).toBe(r.stallPieces);
    expect(r.spent).toBe(r.stallTickets);
  });

  it('no recipe, pack, loot table, commission or other data takes or gives the ticket (only its material row and the event data)', () => {
    const data: Record<string, unknown> = {
      blocks: blocksData, clawPrizes: clawPrizesData, crops: cropsData, drinks: drinksData, errands: errandsData, food: foodData, forge: forgeData,
      loot: lootData, packs: packsData, quests: questsData, recipes: recipesData, slotRecipes: slotRecipesData, splice: spliceData, stalls: stallsData,
    };
    const hits = Object.entries(data).filter(([, d]) => JSON.stringify(d).includes('midwinter_ticket')).map(([k]) => k);
    expect(hits).toEqual([]);
  });
});

describe('L2c carnival tickets: a game pays nothing, a token is one roll, gem prizes stay tiny', () => {
  const r = carnivalTicketGate();
  it('thousands of won rounds move 0 gold and 0 gems; one ticket = one round = at most one token = one roll', () => {
    expect(r.rounds).toBe(CARNIVAL_GATE_TICKETS);
    expect({ gold: r.gold, gemsFromGames: r.gemsFromGames }).toEqual({ gold: 0, gemsFromGames: 0 });
    expect(r.tokens).toBe(r.rounds);
    expect(r.draws).toBe(r.tokens);
    expect({ ticketsLeft: r.ticketsLeft, tokensLeft: r.tokensLeft }).toEqual({ ticketsLeft: 0, tokensLeft: 0 });
    expect({ extraStart: r.extraStart, extraDraw: r.extraDraw }).toEqual({ extraStart: false, extraDraw: false });
  });
  it('gem prizes are capped per roll and small on average (per ticket and per day of quests)', () => {
    expect(r.maxPrizeGems).toBeLessThanOrEqual(CARNIVAL_GEM_CAP);
    expect(r.gemsFromPrizes).toBeLessThanOrEqual(r.draws * CARNIVAL_GEMS_PER_TICKET_MAX);
    expect(r.gemsPerTicket).toBeGreaterThan(0);
    expect(r.gemsPerTicket).toBeLessThanOrEqual(CARNIVAL_GEMS_PER_TICKET_MAX);
    expect(r.gemsPerDay).toBeLessThanOrEqual(CARNIVAL_GEMS_PER_DAY_MAX);
  });
  it('ticket inflow per day is bounded by the caps of its sources: quest rows + commission hand-ins; errands are one-time', () => {
    expect(r.questTicketsPerDay).toBeGreaterThan(0);
    expect(r.commissionTicketsPerDay).toBe(COMMISSION_HANDINS_PER_DAY * CARNIVAL_TICKET_PER_QUEST);
    expect(r.ticketsPerDay).toBe(r.questTicketsPerDay + r.commissionTicketsPerDay);
    // TK2: 20 errands, but only the first ERRAND_TICKET_HANDINS_MAX of a save add tickets (the supply of the three-errand days).
    expect(r.errandTicketsEver).toBe(Math.min(errandsData.errands.length, ERRAND_TICKET_HANDINS_MAX) * CARNIVAL_TICKET_PER_QUEST);
    expect(r.errandTicketsEver).toBeLessThanOrEqual(3 * CARNIVAL_TICKET_PER_QUEST);
    // A fully played day: every ticket of the fullest day won and rolled stays under the day gate; all errands together stay under it too.
    expect(r.gemsPerDay).toBeCloseTo(r.gemsPerTicket * r.ticketsPerDay, 9);
    expect(r.gemsPerDay).toBeLessThanOrEqual(CARNIVAL_GEMS_PER_DAY_MAX);
    expect(r.gemsErrandsEver).toBeLessThanOrEqual(CARNIVAL_GEMS_PER_DAY_MAX);
  });
  it('played with an endless bag: the commission board never gives more than its day limit, an errand pays once, no gold', () => {
    const f = r.inflow;
    expect(f.commissionDays).toHaveLength(CARNIVAL_INFLOW_DAYS);
    // Every day at least one hand-in went through; hammering the board again the same day never passes the day limit (the board's gem
    // day cap often stops it earlier: the hand-in limit is the ceiling, not the usual day).
    for (const d of f.commissionDays) {
      expect(d).toBeGreaterThanOrEqual(CARNIVAL_TICKET_PER_QUEST);
      expect(d).toBeLessThanOrEqual(r.commissionTicketsPerDay);
    }
    expect(f.commissionMaxDay).toBeLessThanOrEqual(r.commissionTicketsPerDay);
    expect(f.errands).toBe(r.errandTicketsEver);
    expect(f.errandsAgain).toBe(0);
    expect(f.gold).toBe(0);
    expect(f.ledgerOnlyOwnReasons).toBe(true);
  });
  it('carnival off: the same play brings in no ticket at all', () => {
    expect(r.inflowOff).toMatchObject({ commissionMaxDay: 0, errands: 0, errandsAgain: 0, gold: 0 });
    expect(r.inflowOff.commissionDays.every((d) => d === 0)).toBe(true);
  });
  it('no recipe, pack, loot table, commission, stall or other data takes or gives the ticket or the token (only quests through the rule)', () => {
    const data: Record<string, unknown> = {
      blocks: blocksData, clawPrizes: clawPrizesData, crops: cropsData, drinks: drinksData, errands: errandsData, food: foodData, forge: forgeData,
      loot: lootData, packs: packsData, quests: questsData, recipes: recipesData, slotRecipes: slotRecipesData, splice: spliceData, stalls: stallsData, carnival: carnivalData,
    };
    for (const id of ['carnival_ticket', 'carnival_token', 'pet_ember_mouse', 'pet_lantern_moth', 'pet_pocket_dragon']) {
      const hits = Object.entries(data).filter(([, d]) => JSON.stringify(d).includes(id)).map(([k]) => k);
      expect(hits, id).toEqual([]);
    }
  });
});
