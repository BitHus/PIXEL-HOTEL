import { describe, expect, it } from 'vitest';
import { THEME_APPEAL_MAX } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { bestTheme, ROOM_THEMES, themeAppealBonus, themeBadge, themeProgress, themeSummary, pluralLabel } from './roomThemes.ts';

const put = (ids: string[], roomId = 1) => ids.map((typeId) => ({ typeId, roomId }));

describe('room themes', () => {
  it('every furniture id in the data exists', () => {
    for (const t of ROOM_THEMES) for (const n of t.needs) for (const id of n.anyOf) expect(() => getFurnitureType(id), `${t.id}: ${id}`).not.toThrow();
  });
  it('an empty room has no theme and no bonus', () => {
    expect(bestTheme([], 1)).toBeNull();
    expect(themeAppealBonus(null)).toBe(0);
    expect(themeSummary(null)).toContain('No theme');
  });
  it('progress counts only this room and caps each need', () => {
    const lib = ROOM_THEMES.find((t) => t.id === 'library')!;
    const p = themeProgress([...put(['bookshelf', 'bookshelf', 'bookshelf']), ...put(['desk'], 2)], 1, lib);
    expect(p.missing.find((m) => m.label === 'a desk')).toBeTruthy();
    expect(p.share).toBeCloseTo(2 / 7);
  });
  it('a finished theme gives the capped bonus and a badge; half gives less; under half nothing', () => {
    const lodge = ROOM_THEMES.find((t) => t.id === 'hunters_lodge')!;
    const full = themeProgress(put(['skull_trophy', 'barrel', 'barrel', 'bench', 'wall_torch', 'table']), 1, lodge);
    expect(full.complete).toBe(true);
    expect(themeAppealBonus(full)).toBe(THEME_APPEAL_MAX);
    expect(themeBadge(full)).toBe('Lodge Master');
    const half = themeProgress(put(['skull_trophy', 'barrel', 'barrel']), 1, lodge);
    expect(half.share).toBe(0.5);
    expect(themeAppealBonus(half)).toBeGreaterThanOrEqual(1);
    expect(themeAppealBonus(half)).toBeLessThanOrEqual(THEME_APPEAL_MAX);
    expect(themeBadge(half)).toBeNull();
    expect(themeAppealBonus(themeProgress(put(['barrel']), 1, lodge))).toBe(0);
  });
  it('the bonus never exceeds the cap, whatever is placed', () => {
    const all = ROOM_THEMES.flatMap((t) => t.needs.flatMap((n) => Array<string>(n.count).fill(n.anyOf[0]!)));
    expect(themeAppealBonus(bestTheme(put(all), 1))).toBeLessThanOrEqual(THEME_APPEAL_MAX);
  });
  it('the summary names what is missing', () => {
    const s = themeSummary(bestTheme(put(['stone_fireplace']), 1));
    expect(s).toContain('needs');
  });
});

describe('pluralLabel', () => {
  it('pluralises the word and each "or" part', () => {
    expect(pluralLabel('barrel')).toBe('barrels');
    expect(pluralLabel('wall torch or lantern')).toBe('wall torches or lanterns');
    expect(pluralLabel('trophy')).toBe('trophies');
    expect(pluralLabel('mug shelf')).toBe('mug shelves');
  });
});
