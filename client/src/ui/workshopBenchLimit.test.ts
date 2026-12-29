import { afterEach, expect, it, vi } from 'vitest';
import { BENCH_SLOT_MAX, createNewPlayer } from '@pixel-hotel/shared';
import { asEl, Part } from './testDom.ts';
import { createWorkshopBench } from './workshopBench.ts';

vi.mock('./itemIcon.ts', () => ({ materialIconUrl: () => '' }));
afterEach(() => { vi.unstubAllGlobals(); });

it('disables adding to a full bench slot even with spare wood in the bag', () => {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  const player = createNewPlayer(undefined, 1000).player;
  player.materials = { wood: BENCH_SLOT_MAX + 1 };
  const root = new Part();
  function redraw() {
    root.replaceChildren();
    bench.draw(asEl(root), player);
  }
  const bench = createWorkshopBench({ redraw, tryBench: vi.fn(), recipeRow: vi.fn(), recipeIcon: vi.fn(), recipeName: vi.fn() });
  const button = (cls: string) => root.all().find(n => n.className.includes(cls))!;
  redraw();
  for (let i = 0; i < BENCH_SLOT_MAX; i++) button('bench-item').click();
  expect(button('bench-item').textContent).toBe('1');
  expect(button('bench-item').disabled).toBe(true);
  button('bench-slot').click();
  expect(button('bench-item').disabled).toBe(false);
});
