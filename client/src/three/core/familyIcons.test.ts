import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { caskIconUrl, gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { starterTools } from '../../ui/starterTools.ts';
import { FAMILY_ITEM_ICONS, familyIconUrls, installFamilyIcons } from './familyIcons.ts';

describe('3D family item icons', () => {
  it('has a PNG for every listed id (the glob pattern follows the list)', () => {
    expect([...familyIconUrls().keys()].sort()).toEqual([...FAMILY_ITEM_ICONS].sort());
  });
  it('lists every gear icon the family painter draws', () => {
    const src = readFileSync(new URL('../../../../art-src/ui-icons/gear.mjs', import.meta.url), 'utf8');
    const gear = src.slice(src.indexOf('export const GEAR'), src.indexOf('export const UIGEAR'));
    const drawn = [...gear.matchAll(/^ {2}([a-z_]+): \(\) =>/gm)].map((m) => m[1]!);
    expect(drawn.length).toBeGreaterThan(0);
    for (const id of drawn) expect(FAMILY_ITEM_ICONS).toContain(id);
  });
  it('serves the PNG to the panels after the 3D boot installed the list', () => {
    installFamilyIcons();
    expect(gearIconUrl('copper_sword')).toBe(familyIconUrls().get('copper_sword'));
  });
  it('shows distinct starter art before the first forged upgrade', () => {
    installFamilyIcons();
    const urls = familyIconUrls();
    const entries = starterTools(['basic_rod', 'basic_pickaxe', 'basic_axe']);
    expect(entries).toHaveLength(4);
    for (const { id, icon } of entries) expect(icon).toBe(urls.get(id));
  });
  it('uses the baked pictures for Legendary Road blocks and seeds in shop and inventory', () => {
    installFamilyIcons();
    const urls = familyIconUrls();
    const special = BLOCK_TYPES.filter((block) => block.specialOnly);
    expect(special.map((block) => block.id)).toEqual(expect.arrayContaining(['hearthstar', 'moonwell']));
    for (const block of special) {
      for (const id of [block.id, block.seedId]) {
        if (!id) continue;
        expect(urls.has(id), id).toBe(true);
        expect(materialIconUrl(id, block.rank)).toBe(urls.get(id));
      }
    }
  });
  it('serves the R7 drink, dish and cask-tier PNGs (caskIconUrl prefers the sealed picture)', () => {
    installFamilyIcons();
    expect(materialIconUrl('eel_pie')).toBe(familyIconUrls().get('eel_pie'));
    expect(caskIconUrl('sweetmead', 'reserve')).toBe(familyIconUrls().get('sweetmead_reserve'));
    expect(caskIconUrl('root_ale', 'fresh')).toBe(familyIconUrls().get('root_ale'));
  });
});
