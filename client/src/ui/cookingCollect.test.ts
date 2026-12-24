import { afterEach, expect, it, vi } from 'vitest';
import type { Cook, Player } from '@pixel-hotel/shared';
import { createCookingPanel } from './cookingPanel.ts';

vi.mock('./panelShell.ts', () => ({
  panelShell: (body: HTMLElement) => ({ el: body, body }),
  helpFold: () => document.createElement('details'),
  iconBox: () => document.createElement('span'),
}));
vi.mock('./itemIcon.ts', () => ({ materialIconUrl: () => '', furnitureIconUrl: () => '' }));

// Keep the real button and click listener. Check identity across press/release,
// without trying to synthesize browser-specific mouse or touch gestures.
class Part extends EventTarget {
  children: Part[] = [];
  className = '';
  style = {};
  append(...items: Part[]) { this.children.push(...items); }
  replaceChildren(...items: Part[]) { this.children = items; }
  querySelector() { return null; }
  button(): Part | undefined {
    if (this.className.includes('collect-btn')) return this;
    for (const child of this.children) {
      const match = child.button();
      if (match) return match;
    }
  }
}

const meal: Cook = { stoveUid: 2, food: 'potato_stew', qty: 2, readyAt: 1000 };

function setup() {
  vi.stubGlobal('document', { createElement: () => new Part() });
  vi.spyOn(Date, 'now').mockReturnValue(2000);
  const root = new Part();
  const collect = vi.fn();
  const panel = createCookingPanel(root as unknown as HTMLElement, { collect, start: vi.fn() });
  panel.open(meal.stoveUid);
  panel.setCooks([meal]);
  const button = root.button()!;
  expect(button).toBeDefined();
  return { root, panel, collect, button };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([0, 1, 3])('keeps the pressed target through %i refresh cycles until click', cycles => {
  const { root, panel, collect, button } = setup();
  for (let i = 0; i < cycles; i++) {
    panel.tick();
    panel.refresh({ seen: {}, materials: { turnip: i } } as Player);
    panel.setCooks([{ ...meal, bonus: 0 }]);
    panel.setBonus(i);
  }
  expect(collect).not.toHaveBeenCalled();
  expect(root.button() === button).toBe(true);
  button.dispatchEvent(new Event('click'));
  expect(collect.mock.calls).toEqual([[2]]);
});

it('retires the old target on another stove and never sends its click to the new stove', () => {
  const { root, panel, collect, button } = setup();
  panel.setCooks([meal, { ...meal, stoveUid: 8 }]);
  panel.open(8);
  expect(root.button() === button).toBe(false);
  button.dispatchEvent(new Event('click'));
  root.button()!.dispatchEvent(new Event('click'));
  expect(collect.mock.calls).toEqual([[8]]);
});

it('resets when serving finishes or a new countdown begins', () => {
  const { root, panel, button } = setup();
  panel.setCooks([]);
  expect(root.button()).toBeUndefined();
  panel.setCooks([meal]);
  expect(root.button()).toBeDefined();
  expect(root.button() === button).toBe(false);
  panel.setCooks([{ ...meal, readyAt: 5000 }]);
  expect(root.button()).toBeUndefined();
  vi.mocked(Date.now).mockReturnValue(5000);
  panel.tick();
  expect(root.button()).toBeDefined();
});

it('redraws changes to the dish, portions, prep bonus or finish time', () => {
  const { root, panel } = setup();
  for (const changed of [{ food: 'roasted_turnip' as const }, { qty: 1 }, { bonus: 1 }, { readyAt: 999 }]) {
    panel.setCooks([meal]);
    const old = root.button();
    panel.setCooks([{ ...meal, ...changed }]);
    expect(root.button()).toBeDefined();
    expect(root.button() === old).toBe(false);
  }
});
