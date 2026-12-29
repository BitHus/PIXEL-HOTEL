import { describe, expect, it } from 'vitest';
import { HUD_ALL, hudReveal } from './hudReveal.ts';

const g = (done: string[], active = true) => ({ active, done, skipped: [] as string[] });

describe('first minutes HUD reveal', () => {
  it('opens Catalog and Build for a chair while brewing at home, leaving the letter for later', () => {
    const brewing = g(['walk', 'pour', 'brew']);
    expect(hudReveal(brewing, 'turn', false, true)).toMatchObject({ shop: true, letter: false });
    expect(hudReveal(brewing, 'plant_turnip', false, false).shop).toBe(false);
  });
  it('before the first guest is served only the guide target shows: no hotbar, compass, Worlds, Catalog, Build or letter', () => {
    expect(hudReveal(g(['walk']), 'pour', false)).toEqual({ worlds: false, shop: false, letter: false, hotbar: false, compass: false });
  });
  it('a stuck player gets the Worlds disc back, also before the first serve', () => {
    expect(hudReveal(g(['walk']), 'pour', true).worlds).toBe(true);
  });
  it('immediately exposes only the town map on an early visit to Castle Square', () => {
    const guide = g(['walk']);
    const away = hudReveal(guide, 'pour', false, false);
    expect(away.worlds).toBe(false);
    expect(hudReveal(guide, 'pour', false, false, true)).toEqual({ ...away, worlds: true });
    expect(hudReveal(guide, 'pour', false, true)).toEqual(away);
  });
  it('inside the tavern a stuck player gets no Worlds disc (every tavern step is in that room)', () => {
    expect(hudReveal(g([]), 'walk', true, true).worlds).toBe(false);
    expect(hudReveal(g(['walk', 'pour']), 'cook', true, true).worlds).toBe(false);
    expect(hudReveal(g(['walk', 'pour', 'brew', 'cook', 'prices', 'decorate']), 'square', true, true).worlds).toBe(true);
  });
  it('after the first serve the parts come one at a time: hotbar + compass, then Catalog / Build / letter at the wall step, then Worlds at the square step', () => {
    const brew = hudReveal(g(['walk', 'pour']), 'brew', false);
    expect(brew).toEqual({ worlds: false, shop: false, letter: false, hotbar: true, compass: true });
    const wall = hudReveal(g(['walk', 'pour', 'brew', 'cook', 'prices']), 'decorate', false);
    expect(wall).toMatchObject({ shop: true, letter: true, worlds: false });
    const sq = hudReveal(g(['walk', 'pour', 'brew', 'cook', 'prices', 'decorate']), 'square', false);
    expect(sq).toMatchObject({ shop: true, worlds: true });
  });
  it('no guide (done, skipped or an old save) = everything', () => {
    expect(hudReveal(g([], false), null, false)).toEqual(HUD_ALL);
  });
});
