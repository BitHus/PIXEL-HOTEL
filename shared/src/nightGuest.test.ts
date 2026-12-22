import { describe, expect, it } from 'vitest';
import { nightGuest, nightPlate, type NightPlate } from './nightGuest.ts';
import { REGULARS } from './regulars.ts';
import type { MaterialId } from './types.ts';

const card = (sold: Record<string, number>, regulars: string[] = []) => ({ served: Object.values(sold).reduce((a, b) => a + b, 0), sold, regulars });
const plate = (guestId: number, item: string, more: Partial<NightPlate> = {}): NightPlate => ({ guestId, item: item as MaterialId, ...more });

describe('nightGuest', () => {
  it('a regular goes before a guest who had more, and one who got their favourite goes first', () => {
    const plates = [plate(-1, 'root_ale'), plate(-1, 'root_ale'), plate(-2, 'root_ale', { regular: 'tam_rook' }), plate(-3, 'root_ale', { regular: 'hob_wicket' })];
    const g = nightGuest(card({ root_ale: 4 }, ['tam_rook', 'hob_wicket']), plates)!;
    expect(g).toMatchObject({ name: 'Hob Wicket', regular: 'hob_wicket', guestId: -3, had: 'Root ale' });
    expect(REGULARS.find((r) => r.id === 'hob_wicket')!.lines.fav).toContain(g.quote);
  });

  it('names what was really served, and how often', () => {
    const g = nightGuest(card({ potato_stew: 2, root_ale: 1 }), [plate(-4, 'potato_stew'), plate(-5, 'root_ale'), plate(-4, 'potato_stew')])!;
    expect(g).toMatchObject({ name: 'A guest', guestId: -4, had: 'Potato stew, twice' });
    expect(g.quote.toLowerCase()).toContain('potato stew');
    expect(g.quote).not.toContain('{');
  });

  it('a guest who had two different things is not said to have had one twice', () => {
    expect(nightGuest(card({ potato_stew: 1, root_ale: 1 }), [plate(-4, 'potato_stew'), plate(-4, 'root_ale')])!.had).toBe('Potato stew');
  });

  it('a plate the card did not sell never counts', () => {
    expect(nightGuest(card({ root_ale: 1 }), [plate(-1, 'potato_stew')])).toBeNull();
  });

  it('without plates a regular who came in says hello and nothing is claimed; nobody at all = null', () => {
    const g = nightGuest(card({ root_ale: 3 }, ['nobody', 'maudie_fenn']), [])!;
    expect(g).toMatchObject({ name: 'Maudie Fenn', regular: 'maudie_fenn', had: null });
    expect(g.guestId).toBeUndefined();
    expect(nightGuest(card({}), [])).toBeNull();
  });

  it('nightPlate keeps the regular, and no name for an ordinary guest', () => {
    expect(nightPlate({ id: -7, regular: 'tam_rook' }, 'root_ale')).toEqual({ guestId: -7, item: 'root_ale', regular: 'tam_rook' });
    expect(nightPlate({ id: -8 }, 'root_ale')).toEqual({ guestId: -8, item: 'root_ale' });
  });
});
