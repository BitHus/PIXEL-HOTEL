import { BEACH_FINDS, BEACH_OFFERS, BEACH_WEEKLY_OFFERS, GEAR_PIECES, POTION, RARE_FINDS, RECIPES, orderSet, BLOCK_TYPES, blockPrice, catalogPrice, catalogTypes } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { moneyText } from './moneyWord.ts';
import { CARD_MAX_LINES, buildItemLinks, clipLines, fittingsFirst, itemFacts, itemLinks, itemName } from './itemLinks.ts';

describe('itemLinks', () => {
  it('lists the actual Catalog price for sold blocks only and explains pier combinations', () => {
    for (const block of BLOCK_TYPES) {
      const offers = itemLinks(block.id).foundIn.filter(line => line.catalogBlock);
      expect(offers.map(line => line.note), block.id).toEqual(block.inCatalog ? [moneyText(blockPrice(block.id))] : []);
    }
    expect(itemLinks('dock_planks').usedIn.map(line => line.text)).toEqual(expect.arrayContaining(['Pier', 'Water gauge']));
    expect(itemFacts('rope_post').line).toContain('Dock planks');
    expect(itemLinks('copper_plate').usedIn.some(line => line.text === 'Lighthouse')).toBe(true);
  });
  it('shows the purchase price for each catalog furnishing and excludes workshop-only furniture', () => {
    for (const { id } of catalogTypes()) {
      expect(itemLinks(id).foundIn.filter(line => line.catalogFurniture), id).toEqual([
        { text: 'Catalog · Furniture', note: moneyText(catalogPrice(id)), catalogFurniture: true },
      ]);
    }
    expect(itemLinks('chair').foundIn).toContainEqual(expect.objectContaining({ note: moneyText(15) }));
    expect(itemLinks('hand_drum').foundIn.some(line => line.catalogFurniture)).toBe(false);
  });
  it('explains how to make a playable pair and where to rehearse before placing the Song stand', () => {
    const tip = itemFacts('song_stand').line;
    expect(itemLinks('song_stand').foundIn).toContainEqual(expect.objectContaining({ text: 'Catalog · Furniture', note: moneyText(catalogPrice('song_stand')) }));
    expect(itemLinks('song_stand').usedIn.map(l => l.text)).toContain('Rehearse');
    for (const id of ['hand_drum', 'whistle_rack']) {
      expect(tip).toContain(itemName(id));
      expect(itemLinks(id).madeFrom.some(link => link.note === 'Carpentry')).toBe(true);
    }
    expect(tip).toMatch(/Workshop → Carpentry.*two different instruments.*medley.*Rehearse.*your hotel room/);
  });
  it('links each tide find to its actual swaps without merging Workshop costs', () => {
    for (const id of BEACH_FINDS) {
      expect(itemLinks(id).foundIn).toContainEqual({ text: 'South Beach', note: 'Every 20 min' });
      const swaps = itemLinks(id).usedIn.filter(l => l.note?.startsWith('Nella'));
      expect(swaps.map(l => l.id)).toEqual(BEACH_OFFERS.filter(o => o.cost[id]).map(o => o.result));
    }
    expect(itemLinks('sailor_cap').madeFrom.find(l => l.note === 'Nella')?.text).toMatch(/2 .*2 /);
    expect(itemLinks('beacon_bottle').foundIn).toContainEqual({ text: 'Nella on South Beach', note: 'Light the tower first' });
    expect(itemFacts('beacon_bottle').line).toContain('tap to switch');
    expect(itemFacts('shell_chime').line).toContain('tap to play');
  });
  it('lists rotating beach trades separately from permanent swaps and Carpentry', () => {
    for (const id of BEACH_FINDS) {
      const weekly = itemLinks(id).usedIn.filter(l => l.note?.startsWith('Weekly at Nella’s'));
      expect(weekly.map(l => l.id)).toEqual(BEACH_WEEKLY_OFFERS.filter(o => o.cost[id]).map(o => o.result));
    }
    for (const { result } of BEACH_WEEKLY_OFFERS) {
      const links = itemLinks(result);
      expect(links.foundIn).toContainEqual({ text: 'Nella on South Beach', note: 'Weekly rotation after Beacon in a Bottle' });
      expect(links.madeFrom.map(l => l.note)).toEqual(expect.arrayContaining(['Weekly at Nella’s', 'Carpentry']));
      expect(links.madeFrom.map(l => l.note)).not.toContain('Nella');
    }
    expect(itemLinks('rope_stool').madeFrom).toContainEqual({ text: '2 Driftwood, 2 Cork float', note: 'Weekly at Nella’s' });
    expect(itemLinks('buoy_lamp').madeFrom).toContainEqual({ text: '1 Shell, 1 Cork float', note: 'Weekly at Nella’s' });
  });
  it('explains the progress shown on expedition displays', () => {
    expect(itemFacts('skull_trophy').line).toContain('Bone King');
    expect(itemFacts('pick_rack').line).toContain('mine visits');
  });
  it('explains which roofs can turn and be recovered on the island', () => {
    for (const id of ['roof_tiles', 'wood_shingles', 'slate_roof']) {
      expect(itemFacts(id).line).toMatch(/Turn.*land.*back.*rooms/);
    }
  });
  it('distinguishes island lanterns from room lamps', () => {
    expect(itemFacts('deep_lamp').line).toContain('room');
    expect(itemLinks('lantern_block').madeFrom.some(l => l.note === 'Carpentry')).toBe(true);
    expect(itemFacts('lantern_block').line).toContain('land');
  });
  it('distinguishes room shapes from land cubes in the bag', () => {
    expect(itemLinks('granite_seed').foundIn).toContainEqual({ text: 'Your land', note: 'Wild pink boulders' });
    expect(itemFacts('granite_seed').line).toContain('pink boulder');
    for (const id of ['stone_seed', 'dirt_seed']) expect(itemFacts(id).line).toContain('Dirt and Stone');
    expect(itemFacts('grape_trellis').line).toMatch(/fence.*full block on land/);
    expect(itemFacts('terracotta_edge').line).toMatch(/low step.*full block on land/);
  });
  it('names clothing, explains how to wear it and links every set it belongs to', () => {
    expect(itemName('clogs')).toBe('Wooden clogs');
    expect(itemFacts('lute')).toMatchObject({ name: 'Lute', rank: 'rare', value: null });
    expect(itemFacts('lute').line).toBe('Hand · Double-tap in your bag to wear or take off.');
    expect(itemLinks('lute').usedIn).toContainEqual({ text: 'Wandering Bard', note: 'Outfit set' });
    expect(itemLinks('clogs').usedIn.map(l => l.text)).toEqual(expect.arrayContaining(['Brewmaster', 'Lake Angler']));
    expect(itemLinks('clogs').foundIn.some(l => l.text.includes('Loose Thread'))).toBe(true);
    expect(itemLinks('tavern_keeper_hat').foundIn.some(l => l.text.includes('25%'))).toBe(true);
  });
  it('only lists clothing packs with a chance of rolling the piece', () => {
    const packs = (id: string) => itemLinks(id).foundIn.filter(l => l.note === 'Pack').map(l => l.text);
    expect(packs('lute')).toEqual(['Common Clothes pack', 'Rare Clothes pack']);
    expect(packs('apron')).toEqual(['Common Clothes pack']);
    expect(packs('moonweave')).toEqual(['Rare Clothes pack']);
  });
  it('explains the tools you hold and the forge upgrade path', () => {
    for (const piece of GEAR_PIECES) expect(itemFacts(piece.id).line, piece.id).not.toBe('An item.');
    expect(itemFacts('bucket').line).toMatch(/fill.*pond/);
    expect(itemFacts('watering_can').line).toBe('You cannot water plants yet.');
    expect(itemFacts('iron_pickaxe').line).toContain('hold it for the mine');
    expect(itemLinks('iron_pickaxe').madeFrom.some(l => l.id === 'copper_pickaxe')).toBe(true);
    expect(itemLinks('copper_pickaxe').usedIn.some(l => l.id === 'iron_pickaxe')).toBe(true);
  });
  it('uses the health potion data and explains when to drink one', () => {
    const facts = itemFacts('health_potion');
    expect(facts.name).toBe(POTION.name);
    expect(facts.line).toContain(`${POTION.heal} HP`);
    expect(facts.line).toContain(`Carry up to ${POTION.carryMax}`);
    expect(facts.line).toContain('mine or crypt');
    expect(itemLinks('health_potion').foundIn).toContainEqual({ text: 'Blacksmith' });
  });
  it('shows what a dish is made from and where its crop is used', () => {
    expect(itemLinks('roasted_turnip').madeFrom[0]).toMatchObject({ note: 'Stove', text: '1 Turnip' });
    expect(itemLinks('turnip').usedIn.some((l) => l.id === 'roasted_turnip')).toBe(true);
    expect(itemLinks('turnip').madeFrom[0]).toMatchObject({ id: 'turnip_seed' });
  });
  it('forge: ore to bar to sword', () => {
    expect(itemLinks('copper_bar').madeFrom[0]?.note).toBe('Forge');
    expect(itemLinks('copper_bar').usedIn.some((l) => l.id === 'copper_sword')).toBe(true);
  });
  it('splice pairs give the seed and list their partner', () => {
    expect(itemLinks('clay_seed').madeFrom[0]).toMatchObject({ note: 'Splice' });
    expect(itemLinks('dirt_seed').usedIn.some((l) => l.id === 'clay_seed' && l.note?.includes('Turnip seed'))).toBe(true);
  });
  it('found in: crypt tables, mine and lake', () => {
    expect(itemLinks('bone').foundIn.some((l) => l.note === 'Crypt')).toBe(true);
    expect(itemLinks('coal').foundIn.some((l) => l.note === 'dig')).toBe(true);
    expect(itemLinks('mudfin').foundIn[0]?.text).toBe('Fishing at the lake');
  });
  it('RF: each of the 12 rare finds says where it is used: its own piece (Workshop)', () => {
    for (const { find, piece } of RARE_FINDS) {
      const line = itemLinks(find).usedIn.find((l) => l.id === piece);
      expect(line, find).toBeDefined();
      expect(line?.note?.startsWith('Workshop')).toBe(true);
      expect(itemLinks(piece).madeFrom[0]?.note).toBe('Workshop');
    }
  });
  it('is cached and has no duplicate lines', () => {
    expect(itemLinks('wood')).toEqual(itemLinks('wood'));
    for (const list of buildItemLinks().usedIn.values()) {
      const keys = list.map((l) => `${l.id}|${l.text}|${l.note}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('shows the note on flotsam exactly as written, with a fallback for ordinary finds', () => {
    expect(itemFacts('message_bottle').line).toBe("A note in faded ink: 'Meet me by the fountain when the lanterns are lit.'");
    expect(itemFacts('rusty_key').line).toBe('It opens nothing you know of. Yet.');
    expect(itemFacts('cork_float').line).toBe('Something fished up.');
  });
  it('describes land-only fish without sending players to the lake', () => {
    expect(itemFacts('stormwhisker').line).toBe('Rain: a big whiskered shadow stirs.');
    expect(itemLinks('stormwhisker').foundIn[0]?.text).toBe('Fishing in the land water');
    expect(itemFacts('mudfin').line).toBe('A fish from the lake.');
  });
  it('names and facts of materials, and unknown ids', () => {
    expect(itemName('wood')).toBe('Wood');
    expect(itemFacts('wood').rank).toBe('common');
    expect(itemFacts('wood').value).toBeGreaterThan(0);
    expect(itemName('some_unknown_thing')).toBe('Some unknown thing');
  });
  it('clipLines keeps six and counts the rest', () => {
    const c = clipLines([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(c.shown).toHaveLength(CARD_MAX_LINES);
    expect(c.more).toBe(2);
    expect(clipLines([1]).more).toBe(0);
  });
});

describe('pick and rod fittings on item cards', () => {
  it('bone, crystal, marble, quartz, obsidian list a pick fitting', () => {
    for (const id of ['bone', 'marble', 'crystal', 'quartz', 'obsidian']) {
      expect(itemLinks(id).usedIn.some((l) => /Pick fitting/.test(l.note ?? ''))).toBe(true);
    }
  });
  it('rod fitting fish and things list their fitting', () => {
    expect(itemLinks('silver_dace').usedIn.some((l) => /Rod fitting/.test(l.note ?? ''))).toBe(true);
    expect(itemLinks('cork_float').usedIn.some((l) => /Rod fitting/.test(l.note ?? ''))).toBe(true);
  });
  it('puts fittings inside the first CARD_MAX_LINES for bone and crystal, and the mine critters are a source', () => {
    for (const id of ['bone', 'crystal']) {
      const shown = clipLines(fittingsFirst(itemLinks(id).usedIn)).shown;
      expect(shown.some((l) => /Pick fitting/.test(l.note ?? '')), id).toBe(true);
      expect(itemLinks(id).foundIn.some((l) => /in the mine/.test(l.text) && /Slimes|Bats/.test(l.text)), id).toBe(true);
    }
    expect(fittingsFirst([{ note: 'a' }, { note: 'Rod fitting' }, { note: 'b' }])).toEqual([{ note: 'Rod fitting' }, { note: 'a' }, { note: 'b' }]);
  });
});

it('28 DEC: a pet says what it does and where it comes from, a showpiece where it is earned', () => {
  for (const id of ['pet_fox', 'pet_sky_serpent', 'pet_ember_mouse']) expect(itemFacts(id).line).toBe('A pet. Let it out and it follows you.');
  for (const id of ['pet_fox', 'pet_sky_serpent', 'fire_dragon']) expect(itemLinks(id).foundIn).toContainEqual({ text: 'Trophies in your Book', note: 'Earned by your deeds' });
  expect(itemLinks('pet_ember_mouse').foundIn[0]!.text).toBe('The carnival');
});

describe('set orders', () => {
  it('a recipe that opens later says how many other pieces it waits for, on its own card and on its ingredients', () => {
    const late = RECIPES.filter((r) => r.needsSet !== undefined);
    expect(late.length).toBeGreaterThan(0);
    for (const r of late) {
      const says = `opens after ${r.needsSet} other pieces of ${orderSet(r).name}`;
      expect(itemLinks(r.makes).madeFrom.some((l) => l.note?.includes(says)), r.id).toBe(true);
      for (const id of Object.keys(r.inputs)) expect(itemLinks(id).usedIn.some((l) => l.id === r.makes && l.note?.includes(says)), `${r.id} from ${id}`).toBe(true);
    }
    for (const r of RECIPES.filter((x) => !late.some((l) => l.makes === x.makes))) expect(itemLinks(r.makes).madeFrom.some((l) => l.note?.includes('opens after')), r.id).toBe(false);
  });
});
