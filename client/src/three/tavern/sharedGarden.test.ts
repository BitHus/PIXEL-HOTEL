import { regularRows, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { afterEach, expect, it, vi } from 'vitest';
import { sharedGarden } from './sharedGarden.ts';
import { jointShortfall, tonightRows } from './tonight.ts';

afterEach(() => vi.unstubAllGlobals());

function setup(seed: number, plants: { seed: string; with?: string }[] = []) {
  const visit = { count: 1, firstSeenAt: 1 };
  const seen = { 'regular:hob_wicket': visit, 'regular:tam_rook': visit };
  const run = vi.fn();
  const { today } = tonightRows(Date.UTC(2026, 11, 21), seen, regularRows(seen, []), [], () => ({ label: 'Recipe', run }));
  const bag = { turnip: 2, potato: 3, potato_seed: 2, turnip_seed: seed };
  const seeds: MaterialId[] = [];
  expect(jointShortfall(today, bag, seeds)).toBe('For both recipes, add 1 Turnip.' + (seed ? ' Turnip seeds in bag.' : ''));
  expect(seeds).toEqual(['turnip_seed']);
  let button: HTMLButtonElement | undefined;
  vi.stubGlobal('document', { createElement: () => Object.assign(new EventTarget(), {
    style: {}, remove() { button = undefined; }, click(this: EventTarget) { this.dispatchEvent(new Event('click')); },
  }) });
  const line = { dataset: { seeds: seeds.join(' ') }, after(b: HTMLButtonElement) { button = b; } };
  const menu = Object.assign(new EventTarget(), {
    contains: (b: HTMLElement) => button === b,
    querySelector: (s: string) => s === '.tonight-garden' ? button : line,
  });
  const api = { getFarm: vi.fn().mockResolvedValue({ land: { growing: plants.length } }),
    getRealm: vi.fn().mockResolvedValue({ realm: { plants } }) };
  const walk = vi.fn();
  const door = { available: true };
  const ui = sharedGarden(menu as unknown as HTMLElement, api as unknown as GameAPI, () => bag, () => door.available, walk);
  ui.open();
  return { ui, api, walk, run, bag, door, current: () => button };
}

it('offers one intentional walk with matching seed and guards old or unavailable buttons', () => {
  const t = setup(1);
  const button = t.current()!;
  expect(button.textContent).toBe('Walk to garden');
  t.ui.refresh();
  expect(t.current()).toBe(button);
  expect(t.api.getFarm).not.toHaveBeenCalled();
  expect(t.walk).not.toHaveBeenCalled();
  button.click();
  t.door.available = false;
  button.click();
  t.door.available = true;
  t.bag.turnip_seed = 0;
  button.click();
  t.ui.close();
  t.bag.turnip_seed = 1;
  button.click();
  expect(t.walk).toHaveBeenCalledTimes(1);
  expect(t.run).not.toHaveBeenCalled();
});

it('checks growing or ripe turnips once and ignores potatoes and spliced seeds', async () => {
  const t = setup(0, [{ seed: 'turnip_seed' }]);
  const other = setup(0, [{ seed: 'potato_seed' }, { seed: 'turnip_seed', with: 'potato_seed' }]);
  t.ui.refresh();
  await Promise.resolve();
  await Promise.resolve();
  expect(other.current()).toBeUndefined();
  expect(t.api.getRealm).toHaveBeenCalledTimes(1);
  t.current()!.click();
  expect(t.walk).toHaveBeenCalledOnce();
  expect(t.run).not.toHaveBeenCalled();
});

it('discards late garden reads after closing', async () => {
  const t = setup(0, [{ seed: 'turnip_seed' }]);
  await Promise.resolve();
  t.ui.close();
  await Promise.resolve();
  expect(t.current()).toBeUndefined();
  expect(t.walk).not.toHaveBeenCalled();
});
