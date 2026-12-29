import { afterEach, expect, it, vi } from 'vitest';
import { createShopHubPanel } from './shopHubPanel.ts';
import { asEl, Part } from './testDom.ts';

vi.mock('./itemIcon.ts', async importOriginal => ({
  ...await importOriginal<typeof import('./itemIcon.ts')>(), materialIconUrl: () => '',
}));
vi.mock('./itemCard.ts', () => ({ anyItemIconUrl: () => null }));
vi.mock('./pixelIcons.ts', () => ({ pixelIconUrl: () => '' }));

it('opens the seed purchase flow on the first catalog tap, even with an empty purse', () => {
  const search = Object.assign(new Part('input'), { value: 'turnip' });
  vi.stubGlobal('document', { createElement: (tag: string) => tag === 'input' ? search : Object.assign(new Part(tag), { clientWidth: 0 }) });
  vi.stubGlobal('window', new EventTarget());
  const host = new Part();
  const buySeeds = vi.fn();
  createShopHubPanel(asEl(host), { buySeeds } as unknown as Parameters<typeof createShopHubPanel>[1]);
  search.dispatchEvent(new Event('input'));
  expect(buySeeds).not.toHaveBeenCalled();
  host.all().find(n => n.dataset.id === 'turnip_seed')!.click();
  expect(buySeeds).toHaveBeenCalledExactlyOnceWith('turnip_seed');
});

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps focus when typing more text into the catalog search', () => {
  let active: Part | null = null;
  class Node extends Part {
    value = '';
    clientWidth = 0;
    focus() { active = this; }
    override append(...nodes: Part[]) {
      // Reparenting a focused input into a detached row drops focus in the DOM.
      for (const n of nodes) {
        if (n === active && n.parent) active = null;
        n.remove();
      }
      super.append(...nodes);
    }
  }
  const search = new Node('input');
  vi.stubGlobal('document', {
    createElement: (tag: string) => tag === 'input' ? search : new Node(tag),
    get activeElement() { return active; },
  });
  vi.stubGlobal('window', new EventTarget());
  const host = new Node();
  createShopHubPanel(asEl(host), {} as Parameters<typeof createShopHubPanel>[1]);
  search.value = 'zzzz';
  search.dispatchEvent(new Event('input'));
  expect(host.contains(search)).toBe(true);
  search.focus();
  search.value += 'z';
  search.dispatchEvent(new Event('input'));
  expect(document.activeElement === asEl(search)).toBe(true);
});
