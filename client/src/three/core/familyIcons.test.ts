import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { caskIconUrl, gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { starterTools } from '../../ui/starterTools.ts';
import { FAMILY_ITEM_ICONS, familyIconUrls, installFamilyIcons } from './familyIcons.ts';

const PAL = new Set([...readFileSync(new URL('../../../../shared/src/palette.ts', import.meta.url), 'utf8').matchAll(/'(#[0-9a-fA-F]{6})'/g)].slice(0, 32).map((m) => m[1]!.toLowerCase()));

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
    const entries = starterTools(['basic_rod', 'basic_sword', 'basic_pickaxe', 'basic_axe']);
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
  // 24 Dec (owner): a block in the bag is its own picture in real pixels (cubes drawn, finds and toys baked), never a code drawing and never a smooth picture.
  // Red? Draw it: python art-src/ui-icons/blocks-25dec/build.py <id>; a find or toy: PB_GPU=1 node e2e/tools/block-icon-bake.mjs --live --ids=<id> <port> (seeds: e2e/tools/icon-bake.mjs --live --only=<id>_seed)
  it('every block and block seed shows its own baked 32 px render', () => {
    installFamilyIcons();
    const urls = familyIconUrls();
    const wrong: string[] = [];
    const seen = new Map<string, string>(); // two blocks never share one picture
    for (const b of BLOCK_TYPES) for (const id of b.seedId ? [b.id, b.seedId] : [b.id]) {
      if (!urls.has(id) || materialIconUrl(id, b.rank) !== urls.get(id)) { wrong.push(`${id}: no baked icon`); continue; }
      const png = PNG.sync.read(readFileSync(new URL(`../../assets/sprites/icons/${id}.png`, import.meta.url)));
      if (png.width !== 32 || png.height !== 32) wrong.push(`${id}: ${png.width} x ${png.height}, not 32 x 32`);
      const twin = seen.get(png.data.toString('base64'));
      if (twin && id === b.id) wrong.push(`${id}: the same picture as ${twin}`);
      if (id === b.id) seen.set(png.data.toString('base64'), id);
      const colours = new Set<string>();
      let soft = 0;
      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3]!;
        if (a === 255) colours.add(`#${png.data.toString('hex', i, i + 3)}`);
        else if (a > 0) soft++;
      }
      if (soft || [...colours].some((c) => !PAL.has(c))) wrong.push(`${id}: not real pixels (art-src/ui-icons/pixel-24dec/build.py)`);
    }
    expect(wrong).toEqual([]);
  });
});
