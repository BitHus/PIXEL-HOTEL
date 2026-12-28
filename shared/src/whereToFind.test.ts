import { describe, expect, it } from 'vitest';
import { BOOK_TABS, bookEntries } from './book.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { SPECIAL_RECIPES } from './spliceData.ts';
import { getStall, stallOfItem } from './square.ts';
import { trophyMembers, trophySets } from './trophies.ts';
import { whereToFind, whereToMeet } from './whereToFind.ts';

const who = { seen: {} };
const where = (id: string): string | null => whereToFind(id, who);
const nameOf = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : FURNITURE_TYPES.find((f) => f.id === id)!.name);

/** Nothing gives these now: the big catch (switched off), a piece of old saves. */
const NOWHERE = ['old_one_scale', 'stall_table'];

describe('whereToFind', () => {
  const ids = new Set([
    ...BOOK_TABS.filter((t) => t !== 'enemies').flatMap((t) => bookEntries(t).map((e) => e.id)),
    ...trophySets().flatMap((s) => trophyMembers(s)).filter((id) => isMaterialId(id) || FURNITURE_TYPES.some((f) => f.id === id)),
  ]);

  it('knows a way for every silhouette of the Book, but for the things nothing gives', () => {
    expect([...ids].filter((id) => where(id) === null).sort()).toEqual(NOWHERE);
  });

  it('is short, one or two plain sentences, and never names the thing itself', () => {
    for (const id of ids) {
      const line = where(id);
      if (!line) continue;
      expect(line.length, line).toBeLessThanOrEqual(115);
      expect(line, id).toMatch(/^[A-Z].*\.$/);
      expect(line, id).not.toMatch(/undefined|null|Unknown/);
      if (nameOf(id).length > 4) expect(line, id).not.toContain(nameOf(id));
    }
  });

  it('names the stall that really sells it', () => {
    for (const id of ids) {
      const sign = where(id)?.match(/^Buy it at (.+), castle square\.$/)?.[1];
      if (!sign) continue;
      const kind = !isMaterialId(id) ? 'furniture' : getMaterialType(id).group === 'seed' ? 'seeds' : 'blocks';
      expect(getStall(stallOfItem(kind, id)!)!.sign, id).toBe(sign);
    }
  });

  it('reads the depth, the hour and the drop from the data', () => {
    expect(where('iron_ore')).toBe('Dig in the mine.');
    expect(where('mithril_ore')).toBe('Dig in the mine, depth 2 or deeper. It takes a steel pickaxe.');
    expect(where('sunspot_bream')).toBe('On your land, fish by day, from 11:00 to 15:00.');
    expect(where('dune_goby')).toBe('On your land, fish in sandy water.');
    expect(where('gem')).toBe('Break ore in the mine. Now and then one sits inside the rock.');
    expect(where('jewel_window')).toBe('Make it in the Workshop, Crafting tab.');
    expect(where('mudfin')).toBe('Fish in the pond at the park.');
    expect(where('kings_heart')).toBe('Beat the Bone King in the crypt. It drops very rarely.');
    expect(where('potato_stew')).toMatch(/^Cook it on your stove from .*Potato/);
    expect(where('roof_tiles_seed')).toContain('in a room');
    const land = whereToFind('roof_tiles_seed', { ...who, roomBlocks: false });
    expect(land, 'rooms refuse blocks: never sent there').toMatch(/^Try a .+ from .+\.$/);
    expect(whereToFind('clay_seed', { ...who, roomBlocks: false })).toBe(where('clay_seed'));
    expect(whereToMeet('mimic')).toContain('looks like a chest');
  });

  it('a splice pair stays a discovery: at most the one seed you already know', () => {
    const r = SPECIAL_RECIPES.find((x) => SPECIAL_RECIPES.filter((y) => y.result === x.result).length === 1)!;
    expect(where(r.result)).not.toContain('One is');
    const hint = whereToFind(r.result, { seen: { [r.b]: { count: 1, firstSeenAt: 1 } } })!;
    expect(hint).toContain(`One is ${nameOf(r.b)}.`);
    expect(hint).not.toContain(nameOf(r.a));
  });
});
