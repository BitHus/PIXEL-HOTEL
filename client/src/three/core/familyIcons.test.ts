import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { caskIconUrl, gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { starterTools } from '../../ui/starterTools.ts';
import { FAMILY_ITEM_ICONS, familyIconUrls, installFamilyIcons } from './familyIcons.ts';

const PAL = new Set([...readFileSync(new URL('../../../../shared/src/palette.ts', import.meta.url), 'utf8').matchAll(/'(#[0-9a-fA-F]{6})'/g)].slice(0, 32).map((m) => m[1]!.toLowerCase()));

/** Pictures the pixel filter makes from a 3D model (owner 27 Dec): the model's own colours, at most 20 with the dark rim. Drawn ones stay Endesga 32. */
const FROM_MODEL = new Set(readFileSync(new URL('../../../../art-src/ui-icons/pixel-24dec/model-ids.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean));

/** What is wrong with a 32 px item picture, or null. */
function pixelFault(id: string): string | null {
  const png = PNG.sync.read(readFileSync(new URL(`../../assets/sprites/icons/${id}.png`, import.meta.url)));
  if (png.width !== 32 || png.height !== 32) return `${png.width} x ${png.height}, not 32 x 32`;
  const colours = new Set<string>();
  for (let i = 0; i < png.data.length; i += 4) {
    const a = png.data[i + 3]!;
    if (a === 255) colours.add(`#${png.data.toString('hex', i, i + 3)}`);
    else if (a > 0) return 'soft pixels';
  }
  if (FROM_MODEL.has(id)) return colours.size > 20 ? `${colours.size} colours, more than 20` : colours.has('#181425') ? null : 'no dark rim';
  return [...colours].every((c) => PAL.has(c)) ? null : 'a drawn picture with a colour outside Endesga 32';
}

describe('3D family item icons', () => {
  it('shows distinct Endesga mushroom spores with a dark rim at bag size', () => {
    const urls = familyIconUrls();
    const pictures = new Set<string>();
    for (const id of ['glowcap_spore', 'brown_cap_seed', 'glowshroom_seed']) {
      expect(urls.has(id), id).toBe(true);
      expect(FROM_MODEL.has(id), id).toBe(false);
      expect(pixelFault(id), id).toBeNull();
      const { data } = PNG.sync.read(readFileSync(new URL(`../../assets/sprites/icons/${id}.png`, import.meta.url)));
      pictures.add(data.toString('base64'));
      for (let p = 0; p < data.length; p += 4) {
        if (!data[p + 3]) continue;
        if ([-128, -4, 4, 128].some(offset => !data[p + offset + 3])) {
          expect(data.toString('hex', p, p + 3), id).toBe('181425');
        }
      }
    }
    expect(pictures.size).toBe(3);
  });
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
      const twin = seen.get(png.data.toString('base64'));
      if (twin && id === b.id) wrong.push(`${id}: the same picture as ${twin}`);
      if (id === b.id) seen.set(png.data.toString('base64'), id);
      const fault = pixelFault(id);
      if (fault) wrong.push(`${id}: ${fault} (art-src/ui-icons/pixel-24dec/build.py)`);
    }
    expect(wrong).toEqual([]);
  });
  it('every picture baked from a 3D model is hard pixels, at most 20 colours, with the dark rim', () => {
    expect(FROM_MODEL.size).toBeGreaterThan(800);
    expect([...FROM_MODEL].flatMap((id) => pixelFault(id) ?? []).slice(0, 10)).toEqual([]);
    for (const id of ['stove', 'keg_rack', 'brewing_barrel', 'straw_bale', 'stair_runner']) {
      expect(FROM_MODEL.has(id), id).toBe(false); // drawn by hand
      expect(pixelFault(id), id).toBeNull();
    }
  });
});
