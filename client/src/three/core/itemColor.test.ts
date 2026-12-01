import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MATERIAL_TYPES, PALETTE, paletteColor } from '@pixel-hotel/shared';
import { itemColor } from './itemColor.ts';

describe('3D item colours', () => {
  it('reads the colour field as a palette index', () => {
    expect(itemColor('root_ale')).toBe(PALETTE[4]);
    expect(itemColor('cloth')).toBe(PALETTE[28]);
  });
  it('takes the first icon colour when the index is 0 (not set)', () => {
    expect(itemColor('roasted_turnip')).toBe(paletteColor('orchid'));
    expect(itemColor('dirt')).toBe(paletteColor('walnut'));
  });
  it('gives every item a palette colour and an unknown id the fallback', () => {
    for (const m of MATERIAL_TYPES) expect(PALETTE as readonly string[], m.id).toContain(itemColor(m.id));
    expect(itemColor('nothing')).toBe(paletteColor('tan'));
    expect(itemColor('nothing', '#123456')).toBe('#123456');
  });
  it('no 3D file hands the raw index to three.js', () => {
    const root = new URL('../', import.meta.url);
    const bad: string[] = [];
    for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
      const text = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8');
      if (/(getMaterialType|getDrinkType|getFoodType|getCatchType|getCropType)\([^;\n]*\)\.(color|seedColor)\b/.test(text)) bad.push(f);
    }
    expect(bad).toEqual([]);
  });
});
