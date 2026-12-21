import { afterEach, expect, it, vi } from 'vitest';
import { ordersStrip, type Guest, type Tap } from '@pixel-hotel/shared';
import { createMenuPanel } from './menuPanel.ts';

// Keep the real Serve rows, chip selection, buttons and callbacks.
vi.mock('./panelShell.ts', () => ({
  panelShell: (el: HTMLElement) => ({ el, body: el }),
  tabBar: () => () => {},
  iconBox: () => document.createElement('span'),
}));
vi.mock('./itemTip.ts', () => ({ attachItemTip: vi.fn(), tipItem: vi.fn() }));
vi.mock('./itemIcon.ts', () => ({ materialIconUrl: () => '' }));
vi.mock('./rank.ts', () => ({ rankName: () => document.createElement('div') }));

class NodeStub extends EventTarget {
  classList = { toggle: vi.fn() };
  children: NodeStub[] = [];
  textContent = '';
  disabled = false;
  append(...nodes: NodeStub[]) { this.children.push(...nodes); }
  replaceChildren(...nodes: NodeStub[]) { this.children = nodes; }
  contains(child: NodeStub) { return this.children.includes(child); }
  setAttribute() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}
afterEach(() => vi.unstubAllGlobals());

function register() {
  vi.stubGlobal('document', { createElement: () => new NodeStub() });
  const root = new NodeStub();
  const serve = vi.fn(), openTaps = vi.fn();
  const menu = createMenuPanel(root as unknown as HTMLElement, { serve, openTaps, toggle: vi.fn() });
  const guests = [
    { id: 1, phase: 'order', patienceMs: 20000, regular: 'tam_rook', order: { item: 'root_ale', request: true } },
    { id: 2, phase: 'order', patienceMs: 1000, kind2: 'bar', warned: true, order: { item: 'root_ale' } },
    { id: 3, phase: 'order', patienceMs: 40000, order: { item: 'root_ale' } },
  ] as unknown as Guest[];
  function draw(mugs?: number, held = false, queue: number[] = []) {
    const taps: Tap[] | undefined = mugs === undefined ? undefined : [{ standUid: 5, slot: 0, drink: 'root_ale', mugs }];
    const chips = ordersStrip({ guests, tray: held ? [{ item: 'root_ale' }] : [], serveQueue: queue });
    menu.update(guests, [], queue, taps, chips);
    return root.children[0]!.children.map(row => ({
      button: row.children[2]!, details: row.children[1]!.children.slice(1).map(n => n.textContent),
    }));
  }
  return { guests, draw, serve, openTaps };
}

it('keeps the last mug redirectable, then opens Taps for each remaining waiting guest', () => {
  const t = register();
  const full = t.draw(1);
  expect(full.map(r => r.button.textContent)).toEqual(['Serve', 'Serve', 'Serve']);
  const held = t.draw(0, true);
  expect(held.map(r => r.button.textContent)).toEqual(['Serve', 'Hand over', 'Serve']);
  held[1]!.button.click();
  expect(t.serve).toHaveBeenCalledExactlyOnceWith(2);
  t.guests.splice(1, 1);
  const empty = t.draw(0);
  expect(empty.map(r => r.button.textContent)).toEqual(['Taps', 'Taps']);
  expect(empty[0]!.details).toEqual(['Tam · Table', 'Request · Tap empty · Urgent']);
  empty[0]!.button.click();
  empty[1]!.button.click();
  expect(t.openTaps).toHaveBeenCalledTimes(2);
  expect(t.serve).toHaveBeenCalledOnce();
});

it('keeps urgency and place, respects queues, and ignores a replaced refill button', () => {
  const t = register();
  const empty = t.draw(0, false, [1]);
  expect(empty[0]!.button.disabled).toBe(true);
  expect(empty[0]!.button.textContent).toBe('Queued');
  expect(empty[1]!.details).toEqual(['Bar', 'Tap empty · Urgent']);
  expect(t.draw()[1]!.button.textContent).toBe('Serve');
  empty[1]!.button.click();
  expect(t.openTaps).not.toHaveBeenCalled();
});
