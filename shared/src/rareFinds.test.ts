// RF RARE FINDS (docs/PLAN-RARE-FINDS-10DEC.md section 7): the 12 finds each make one decor piece; decor only, no new money.
import { describe, expect, it } from 'vitest';
import { BALANCE_TARGETS, PREP_BONUS } from './config.ts';
import { STAGES, goldBySource, guestGoldPerHour } from './balance.ts';
import { bookEntries, bookEntryFound, sourceOf } from './book.ts';
import { commissionPool } from './commissions.ts';
import { craft, getRecipe, RECIPES, recipesAt } from './crafting.ts';
import { addToBag } from './dungeon/runBag.ts';
import { spawnDrops } from './drops.ts';
import { upgradeRoom } from './economy.ts';
import { canPlace, getFurnitureType, moveItem, nearestValidPlacement, pickUpItem, planPlacement, snapToWallSpot } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { RARE_FINDS, RARE_FIND_IDS, RARE_FIND_PIECES, isRareFindPiece, newRareFindLines, rareFindLine, rareFindsReady } from './rareFinds.ts';
import { doorZoneRect } from './room.ts';
import { readSave, toSaveText } from './save.ts';
import { tavernAppeal } from './appeal.ts';
import { useItem } from './itemUse.ts';
import { seededRng } from './rng.ts';
import type { MaterialId } from './types.ts';

const RANK_BANDS = { rare: [3, 5], ultra_rare: [5, 8], legendary: [10, 14] } as const;

function withMaterials(m: Partial<Record<MaterialId, number>>): GameState {
  const s = createNewPlayer();
  return { ...s, player: { ...s.player, materials: m } };
}

function inputsOf(id: string): Partial<Record<MaterialId, number>> {
  return { ...getRecipe(id).inputs };
}

describe('RF-1 data: 12 finds, 12 pieces, 12 recipes', () => {
  it('every find is the input of exactly one rare-find recipe, every input exists, at most 4 kinds, Crafting tab', () => {
    expect(RARE_FINDS.length).toBe(12);
    expect(new Set(RARE_FIND_IDS).size).toBe(12);
    for (const { find, piece } of RARE_FINDS) {
      expect(getMaterialType(find).id).toBe(find);
      const rows = RECIPES.filter((r) => isRareFindPiece(r.id) && (r.inputs[find] ?? 0) > 0);
      // grave_ring, moon_membrane, gilded_lock and royal_bone also SUPPORT a legendary recipe; as the STAR each is in one recipe.
      expect(rows.map((r) => r.id)).toContain(piece);
      const r = getRecipe(piece);
      expect(r.makes).toBe(piece);
      expect(r.makesKind).toBe('furniture');
      expect(r.station).toBeUndefined();
      expect(recipesAt('crafting').map((x) => x.id)).toContain(piece);
      expect(Object.keys(r.inputs).length).toBeLessThanOrEqual(4);
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), `${piece} input ${id}`).toBe(true);
    }
    // The star of a piece is in no OTHER star's recipe as the star (one find = one piece).
    for (const f of RARE_FIND_IDS) expect(RARE_FINDS.filter((r) => r.find === f).length).toBe(1);
  });

  it('the pieces: inCatalog false, hotel + tavern, rank = the star (royal bone harp: rare), appeal in the rank band, own ids', () => {
    for (const { find, piece } of RARE_FINDS) {
      const t = getFurnitureType(piece);
      expect(t.inCatalog).toBe(false);
      expect(t.placeIn).toBe('both');
      expect(t.modelOf).toBeUndefined();
      const want = find === 'royal_bone' ? 'rare' : getMaterialType(find).rank;
      expect(t.rank, piece).toBe(want);
      const [lo, hi] = RANK_BANDS[t.rank as keyof typeof RANK_BANDS];
      expect(t.appeal, piece).toBeGreaterThanOrEqual(lo);
      expect(t.appeal, piece).toBeLessThanOrEqual(hi);
    }
    expect(RARE_FIND_PIECES.reduce((a, id) => a + getFurnitureType(id).appeal, 0)).toBe(105);
  });
});

describe('RF-1 open checks', () => {
  it("(a) the mine's 'gem' loot lands as the bag ITEM (Player.materials.gem, shown 'Rough jewel'), never the wallet", () => {
    expect(getMaterialType('gem').name).toBe('Rough jewel');
    expect(getMaterialType('gem').rank).toBe('ultra_rare');
    // The run bag takes it as a material slot (step.ts swing / mineStep addLoot).
    const bag = addToBag({ slots: [], gold: 0, gems: 0 }, [{ item: 'gem', qty: 1 }]).bag;
    expect(bag.slots).toEqual([{ kind: 'material', id: 'gem', qty: 1 }]);
    expect(bag.gems).toBe(0);
    // A cave node drops it on the ground (drops.ts spawnDrops): still the item 'gem', qty 1 (gemStacks only splits; 1 stays 1).
    const { drops } = spawnDrops({ x: 0, y: 0 }, [{ item: 'gem', qty: 1 }], 1);
    expect(drops.map((d) => [d.item, d.qty])).toEqual([['gem', 1]]);
    // Banking (ledger, the same route finishRun takes): materials.gem goes up, the wallet does not.
    const s = createNewPlayer();
    const banked = applyChange(s, { reason: 'mine_bank', gems: 0, materials: { gem: 1 }, note: 'mine visit left' }, 1)!;
    expect(banked.player.materials.gem).toBe(1);
    expect(banked.player.wallet.gems).toBe(s.player.wallet.gems);
  });

  it('(b) the commission board never asks for a rare find or a rare-find piece (it pays coins)', () => {
    for (const level of [1, 5, 10, 20, 30]) {
      const ids = commissionPool(level).map((p) => p.id);
      for (const id of [...RARE_FIND_IDS, ...RARE_FIND_PIECES]) expect(ids, `level ${level}`).not.toContain(id);
    }
  });
});

describe('RF-1 craft, place, not lost, no pay', () => {
  it('CRAFT: 1 piece, exactly the inputs, ONE ledger entry (craft), no gems / gold / xp change', () => {
    for (const { piece } of RARE_FINDS) {
      const s = withMaterials(inputsOf(piece));
      const before = s.ledger.length;
      const next = craft(getRecipe(piece), s, 5)!;
      expect(next, piece).not.toBeNull();
      expect(next.items.filter((i) => i.typeId === piece).length).toBe(1);
      for (const id of Object.keys(inputsOf(piece))) expect(next.player.materials[id as MaterialId] ?? 0).toBe(0);
      expect(next.ledger.length - before).toBe(1);
      expect(next.ledger.at(-1)!.reason).toBe('craft');
      expect(next.player.wallet).toEqual(s.player.wallet);
      // A new Book entry gives its usual book xp (same as every other craft), nothing more.
      expect(next.player.seen[piece]).toBeDefined();
      // One short = no craft.
      const short = inputsOf(piece);
      const k = Object.keys(short)[0] as MaterialId;
      short[k] = (short[k] ?? 1) - 1;
      expect(craft(getRecipe(piece), withMaterials(short), 5)).toBeNull();
    }
  });

  it('PLACE: in the hotel and the tavern; wall pieces on the back wall band; table-top pieces on a bar piece and the floor; never on the door zone', () => {
    const s = createNewPlayer();
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    const tavern = s.rooms.find((r) => r.id === s.player.shopRoomId)!;
    const bar = s.items.find((i) => i.roomId === tavern.id && i.typeId === 'bar')!;
    for (const id of RARE_FIND_PIECES) {
      const t = getFurnitureType(id);
      for (const room of [hotel, tavern]) {
        const items = s.items;
        if (t.wall) {
          // Some spot along the back wall band takes it (windows and doorways aside).
          const spots = Array.from({ length: Math.floor(room.w / 16) }, (_, k) => snapToWallSpot(room, t, k * 16 + 8, 0));
          expect(spots.some((p) => canPlace(room, items, t, p.x, p.y, 'down')), `${id} wall in ${room.kind}`).toBe(true);
          // Not on the floor: below the band is refused.
          expect(canPlace(room, items, t, room.w / 2, room.h - 40, 'down')).toBe(false);
        } else if (t.placeFree) {
          expect(canPlace(room, items, t, room.w / 2 + 64, room.h * 0.7, 'down'), `${id} floor in ${room.kind}`).toBe(true); // KITCHEN APART: the tavern's middle row is its bar now
        } else {
          expect(nearestValidPlacement(room, items, t, 'down', { x: room.w / 2, y: room.h / 2 }), `${id} in ${room.kind}`).not.toBeNull();
        }
        // Never on the door zone.
        if (!t.wall) {
          const z = doorZoneRect(room);
          expect(canPlace(room, items, t, z.x + z.w / 2, z.y + z.h, 'down'), `${id} door zone ${room.kind}`).toBe(false);
        }
      }
      if (t.onSurface) {
        // Some bar piece without a register or tap on it takes it (on top, riding the bar).
        const bars = s.items.filter((i) => i.roomId === tavern.id && i.typeId === bar.typeId);
        const tops = bars.map((b) => planPlacement(tavern, s.items, t, b.x, b.y - 16, 'down')).filter((p) => p.ok && p.onItemUid !== null);
        expect(tops.length, `${id} on a bar piece`).toBeGreaterThan(0);
        expect(bars.map((b) => b.uid)).toContain(tops[0]!.onItemUid);
      }
    }
  });

  it('NOT LOST: place, pick up, place again, room upgrade, save + load keep every piece; an old save loads unchanged', () => {
    let s = applyChange(createNewPlayer(), { reason: 'debug', gems: 5000, addFurniture: [...RARE_FIND_PIECES], note: 'test' }, 1)!;
    const count = (st: GameState): Record<string, number> => Object.fromEntries(RARE_FIND_PIECES.map((id) => [id, st.items.filter((i) => i.typeId === id).length]));
    const all1 = Object.fromEntries(RARE_FIND_PIECES.map((id) => [id, 1]));
    expect(count(s)).toEqual(all1);
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    const place = (st: GameState): GameState => {
      let items = st.items;
      for (const id of RARE_FIND_PIECES) {
        const t = getFurnitureType(id);
        if (t.wall || t.placeFree) continue;
        const item = items.find((i) => i.typeId === id)!;
        const pose = nearestValidPlacement(hotel, items, t, 'down', { x: hotel.w / 2, y: hotel.h / 2 });
        if (pose) items = moveItem(items, item.uid, { ...pose, roomId: hotel.id, onItemUid: null });
      }
      return { ...st, items };
    };
    s = place(s);
    expect(s.items.some((i) => isRareFindPiece(i.typeId) && i.roomId === hotel.id)).toBe(true);
    expect(count(s)).toEqual(all1);
    for (const i of s.items.filter((x) => isRareFindPiece(x.typeId) && x.roomId !== null)) s = { ...s, items: pickUpItem(s.items, i.uid) };
    expect(s.items.filter((i) => isRareFindPiece(i.typeId)).every((i) => i.roomId === null)).toBe(true);
    s = place(s);
    expect(count(s)).toEqual(all1);
    s = upgradeRoom(s, hotel.id, 2)!;
    expect(s).not.toBeNull();
    expect(count(s)).toEqual(all1);
    const loaded = readSave(toSaveText(s, 3));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(count(loaded.state)).toEqual(all1);
    // An old-shaped save (no rare-find pieces at all) loads unchanged.
    const plain = createNewPlayer();
    const back = readSave(toSaveText(plain, 3));
    expect(back.ok && back.state.items.length).toBe(plain.items.length);
  });

  it('NO PAY: using a piece (toggle / fire / music) or none leaves wallet, bag and ledger untouched', () => {
    let s = applyChange(createNewPlayer(), { reason: 'debug', addFurniture: [...RARE_FIND_PIECES], note: 'test' }, 1)!;
    const hotel = s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
    s = { ...s, items: s.items.map((i) => (isRareFindPiece(i.typeId) ? { ...i, roomId: hotel.id, x: 64, y: 64 } : i)) };
    const rng = seededRng(3);
    for (const id of RARE_FIND_PIECES) {
      const item = s.items.find((i) => i.typeId === id)!;
      const t = getFurnitureType(id);
      const r = useItem(s, item.uid, 600, rng);
      if (!t.use) {
        expect(r, id).toBeNull();
        continue;
      }
      expect(['toggle', 'fire', 'music']).toContain(t.use);
      expect(r, id).not.toBeNull();
      expect(r!.state.player).toEqual(s.player);
      expect(r!.state.ledger).toEqual(s.ledger);
    }
    expect(getFurnitureType('royal_bone_harp').tune).toBe('bard_ballad');
  });
});

describe('RF-1 appeal and economy', () => {
  it('tavernAppeal stays capped at 100 with all 12 placed in the tavern', () => {
    let s = applyChange(createNewPlayer(), { reason: 'debug', addFurniture: [...RARE_FIND_PIECES, ...RARE_FIND_PIECES], note: 'test' }, 1)!;
    const shop = s.player.shopRoomId;
    s = { ...s, items: s.items.map((i) => (isRareFindPiece(i.typeId) ? { ...i, roomId: shop, x: 64, y: 64 } : i)) };
    const room = s.rooms.find((r) => r.id === shop)!;
    expect(tavernAppeal(room, s.items)).toBeLessThanOrEqual(100);
    expect(tavernAppeal(room, s.items)).toBeGreaterThan(tavernAppeal(room, createNewPlayer().items));
  });

  for (const stage of STAGES) {
    it(`${stage}: +43 (the seven non-legendary pieces) and the cap keep the guest share <= ${BALANCE_TARGETS.maxGoldShareBestKitchen * 100}%`, () => {
      for (const prep of [0, PREP_BONUS.max]) {
        const rows = goldBySource(stage, seededRng(11), prep);
        const g = rows.find((r) => r.id === 'guests')!;
        const run = rows.find((r) => r.id === 'dungeon')!.mixed;
        const att = g.mixed / g.focused;
        for (const plus of [43, 105]) {
          const gold = guestGoldPerHour(stage, prep, 0, undefined, undefined, 1, plus).gold * att;
          expect(gold / (gold + run), `${stage} prep ${prep} +${plus}`).toBeLessThanOrEqual(BALANCE_TARGETS.maxGoldShareBestKitchen);
        }
      }
    });
  }
  it('the non-legendary pieces add up to 43 appeal', () => {
    expect(RARE_FIND_PIECES.filter((id) => getFurnitureType(id).rank !== 'legendary').reduce((a, id) => a + getFurnitureType(id).appeal, 0)).toBe(43);
  });
});

describe('RF-2 discovery rules', () => {
  it('BOOK: the 12 pieces are in the Furniture tab, hidden on a new save, found after a craft; finds name their piece', () => {
    const entries = bookEntries('furniture').filter((e) => isRareFindPiece(e.id));
    expect(entries.length).toBe(12);
    const fresh = createNewPlayer();
    for (const e of entries) {
      expect(bookEntryFound(e, fresh.player.seen)).toBe(false);
      expect(e.source).toBe('Crafted from a rare find');
    }
    const made = craft(getRecipe('kings_heart_jar'), withMaterials(inputsOf('kings_heart_jar')), 2)!;
    expect(bookEntryFound(entries.find((e) => e.id === 'kings_heart_jar')!, made.player.seen)).toBe(true);
    expect(sourceOf('night_pearl')).toContain("Makes: Nightpearl orrery");
    expect(sourceOf('gem')).toContain('Makes: Jewel rose window');
    expect(sourceOf('golden_acorn')).toContain('Makes: Golden oak');
  });

  it('TOAST RULE: the first find speaks once, never again; a locked workshop gives the other line', () => {
    const none = {};
    const one = { night_pearl: { count: 1, firstSeenAt: 1 } };
    expect(newRareFindLines(none, one, true)).toEqual([{ find: 'night_pearl', piece: 'nightpearl_orrery', line: 'A night pearl! The workshop can make something of this.' }]);
    expect(newRareFindLines(one, { night_pearl: { count: 2, firstSeenAt: 1 } }, true)).toEqual([]);
    expect(newRareFindLines(one, one, true)).toEqual([]);
    expect(newRareFindLines(none, one, false)[0]!.line).toBe('A night pearl! Keep it safe: the workshop will know what to do.');
    expect(rareFindLine('ancient_skull', true)).toBe('An ancient skull! The workshop can make something of this.');
    expect(rareFindLine('gem', true)).toBe('A rough jewel! The workshop can make something of this.');
    // Other things never speak.
    expect(newRareFindLines(none, { bone: { count: 3, firstSeenAt: 1 } }, true)).toEqual([]);
  });

  it('the Workshop dot: a held star of a piece never made', () => {
    expect(rareFindsReady({ night_pearl: 1, bone: 4 }, {})).toEqual(['nightpearl_orrery']);
    expect(rareFindsReady({ night_pearl: 1 }, { nightpearl_orrery: { count: 1, firstSeenAt: 1 } })).toEqual([]);
    expect(rareFindsReady({}, {})).toEqual([]);
  });
});
