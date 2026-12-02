import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MATERIAL_TYPES, PALETTE, paletteColor } from '@pixel-hotel/shared';
import { colorLuminance, DROP_MIN_LUM, itemColor, readableColor } from './itemColor.ts';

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
  it('RUN 3D-5 #4: every ground drop colour reads (never near-black), light ones stay as they are', () => {
    for (const m of MATERIAL_TYPES) expect(colorLuminance(readableColor(itemColor(m.id))), m.id).toBeGreaterThanOrEqual(DROP_MIN_LUM);
    expect(readableColor(paletteColor('orchid'))).toBe(paletteColor('orchid'));
    const lifted = readableColor('#181425');
    expect(colorLuminance(lifted)).toBeGreaterThanOrEqual(DROP_MIN_LUM);
    expect(colorLuminance(lifted)).toBeLessThan(DROP_MIN_LUM + 0.02);
    // The hue family stays: blue stays the strongest channel of a dark navy.
    const n = Number.parseInt(lifted.slice(1), 16);
    expect(n & 255).toBeGreaterThan((n >> 16) & 255);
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
