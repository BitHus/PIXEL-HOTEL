import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buySeeds, createNewPlayer, squareView } from '@pixel-hotel/shared';
import { confirmBuy } from './confirmBuy.ts';
import { createStallPanel, type StallPanelHooks } from '../three/square/stallPanel3d.ts';

// Small event/DOM adapter. Real dialog and stall rendering, no layout or browser input simulation.
class Part extends EventTarget {
  children: Part[] = [];
  parent?: Part;
  disabled = false;
  dataset: Record<string, string> = {};
  className = '';
  textContent = '';
  classList = { add: (...names: string[]) => { this.className += ' ' + names.join(' '); }, toggle: () => {} };
  setAttribute() {}
  append(...nodes: Part[]) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  appendChild(n: Part) { this.append(n); }
  replaceChildren(...nodes: Part[]) { this.children = []; this.append(...nodes); }
  get childElementCount() { return this.children.length; }
  all(): Part[] { return this.children.flatMap(n => [n, ...n.all()]); }
  contains(n: Part) { return this.all().includes(n); }
  closest(cls: string): Part | undefined { return this.className.split(' ').includes(cls.slice(1)) ? this : this.parent?.closest(cls); }
  querySelector(q: string) {
    const [section, id] = q.split(' ');
    return this.all().find(n => n.closest(section!) && n.dataset.seed === id!.split('"')[1]);
  }
  focus() { if (!this.disabled) active = this; }
  scrollIntoView() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
  remove() {
    if (this.contains(active)) active = body;
    if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this);
  }
}
class Button extends Part {}
let body: Part, active: Part;
const asEl = (p: Part) => p as unknown as HTMLElement;
vi.mock('./panelShell.ts', () => ({
  panelShell: () => {
    const el = new Part(), body = new Part(), strip = new Part();
    el.append(body, strip);
    return { el, body, strip, title: new Part() };
  },
  priceTag: (price: number) => Object.assign(new Part(), { textContent: String(price) }),
  gemImg: () => new Part(), iconBox: () => new Part(),
}));
vi.mock('./rank.ts', () => ({ setRank() {}, rankName: () => new Part() }));
vi.mock('./itemIcon.ts', () => ({ materialIconUrl: () => '', clothingIconUrl: () => '' }));
vi.mock('../three/charMaker/thumbs3d.ts', () => ({ thumbOfLook: () => '' }));

beforeEach(() => {
  body = active = new Part();
  vi.stubGlobal('HTMLButtonElement', Button);
  // Node's EventTarget needs capture as an option on removal, browsers accept either form.
  const win = new EventTarget();
  const remove = win.removeEventListener.bind(win);
  win.removeEventListener = (name, fn, options) => remove(name, fn, options === true ? { capture: true } : options);
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { body, get activeElement() { return active; }, createElement: (tag: string) => tag === 'button' ? new Button() : new Part() });
});
afterEach(() => vi.unstubAllGlobals());

function press(key = 'Enter', repeat = false, win: EventTarget = window) {
  const event = Object.assign(new Event('keydown', { cancelable: true }), { key, repeat });
  Object.defineProperty(event, 'target', { value: active });
  return win.dispatchEvent(event);
}
const ask = (extra?: HTMLElement, gold = 100) => confirmBuy(asEl(body), {
  name: 'Turnip seeds', detail: '', price: 2, yes: 'Buy 1', gold, more: { label: 'Buy 5', price: 10 }, extra,
});
const button = (text: string) => body.all().find(n => n.textContent === text)!;

it.each([5, 10])('reviews %i units before spending and recalculates the receipt', async batch => {
  const reply = confirmBuy(asEl(body), { name: 'Item', detail: '', price: 2, gold: 20, batch });
  const balance = () => body.all().find(n => n.className.includes('slip-total'))!.all().at(-1)?.textContent;
  const total = () => body.all().find(n => n.className.includes('hang-tag'))!.textContent;
  expect(total()).toBe('2');
  expect(balance()).toBe('18');
  button(String(batch)).focus();
  press();
  expect(total()).toBe(String(batch * 2));
  expect(balance()).toBe(String(20 - batch * 2));
  button(`Buy ${batch} for ${batch * 2}`).click();
  expect(await reply).toBe('more');
});

it('shows the exact shortage and permits switching back to one', async () => {
  const reply = confirmBuy(asEl(body), { name: 'Seeds', detail: '', price: 3, gold: 8, batch: 5 });
  button('5').click();
  expect(button('Missing').parent!.all().at(-1)?.textContent).toBe('7');
  expect(button('Buy 5 for 15').disabled).toBe(true);
  button('1').click();
  expect(button('Left').parent!.all().at(-1)?.textContent).toBe('5');
  button('Buy 1 for 3').click();
  expect(await reply).toBe(true);
});

it.each([['Cancel', false], ['✗', false], ['Buy 5 for 10', 'more'], ['Buy 1 for 2', true]] as const)(
  'Enter activates %s only', async (name, answer) => {
    const reply = ask();
    button(name).focus();
    expect(press()).toBe(false);
    expect(await reply).toBe(answer);
  },
);
it('Escape cancels while a pack has focus', async () => {
  const reply = ask();
  button('Buy 5 for 10').focus();
  press('Escape');
  expect(await reply).toBe(false);
});
it('holding Enter through Review never confirms the next receipt', async () => {
  const review = new Button();
  let next: ReturnType<typeof ask> | undefined;
  review.addEventListener('click', () => { next = ask(); });
  const reply = ask(asEl(review));
  review.focus();
  press();
  expect(await reply).toBe(false);
  expect(active).toBe(button('Buy 1 for 2'));
  expect(press('Enter', true)).toBe(false);
  expect(body.contains(active)).toBe(true);
  press('Escape');
  expect(await next).toBe(false);
});
it('does not buy from an outside key or an unaffordable receipt', async () => {
  const reply = ask(undefined, 0);
  expect(active).toBe(button('Cancel'));
  new Button().focus();
  press();
  expect(body.contains(button('Cancel'))).toBe(true);
  press('Escape');
  expect(await reply).toBe(false);
});

it.each(['Escape', 'Cancel', 'Buy 5 for 10', 'Buy 1 for 2'])('restores focus after %s at the Seed Barrow', async choice => {
  let state = createNewPlayer(undefined, 0);
  state.player.materials.turnip_seed = 0;
  const walk = vi.fn();
  const panel = createStallPanel({
    ui: asEl(body), panels: { open: 'stall', add() {}, show() {}, close() {} },
    stall: async () => squareView(state).stalls.find(v => v.id === 'seed_barrow'),
    gems: () => state.player.wallet.gems,
    buys: { buySeeds: async () => {
      const result = await ask();
      if (result) state = buySeeds(state, 'turnip_seed', result === 'more' ? 5 : 1, 1)!;
    } },
    walkToTavernDoor: walk,
  } as unknown as StallPanelHooks);
  await panel.open('seed_barrow', 'turnip_seed');
  const root = panel.el as unknown as Part;
  const seed = () => root.querySelector('.stall-all [data-seed="turnip_seed"]')!;
  const original = seed();
  expect(active).toBe(original);
  original.click();
  press('Enter', true);
  expect(body.contains(active)).toBe(true);
  if (choice !== 'Escape') button(choice).focus();
  press(choice === 'Escape' ? 'Escape' : 'Enter');
  await vi.waitFor(() => expect(seed()).not.toBe(original));
  const bought = choice.startsWith('Buy');
  expect(state.player.materials.turnip_seed).toBe(bought ? choice.includes('5') ? 5 : 1 : 0);
  const route = root.all().filter(n => n.textContent === 'Walk to tavern door');
  expect(route).toHaveLength(bought ? 1 : 0);
  expect(active).toBe(bought ? route[0] : seed());
  expect(press('Enter', true, root)).toBe(false);
  expect(press('Enter', false, root)).toBe(true);
  expect(walk).not.toHaveBeenCalled();
  if (bought) { active.click(); expect(walk).toHaveBeenCalledTimes(1); }
});

it('Sela explains Wardrobe on the first visit with clothes for sale', async () => {
  const state = createNewPlayer(undefined, 0);
  const panel = createStallPanel({
    ui: asEl(body), panels: { open: 'stall', add() {}, show() {}, close() {} },
    stall: async () => squareView(state).stalls.find(v => v.id === 'loose_thread'),
    gems: () => state.player.wallet.gems,
  } as unknown as StallPanelHooks);
  const hint = () => (panel.el as unknown as Part).all().some(p => p.textContent.includes('Wardrobe'));
  await panel.open('loose_thread');
  expect(hint()).toBe(false);
  state.tavern.renown = 230;
  await panel.open('loose_thread');
  expect(hint()).toBe(true);
  await panel.open('loose_thread');
  expect(hint()).toBe(false);
});

it('AUDIT 27 DEC: no game key gets past an open question, and they work again after it', async () => {
  const seen: string[] = [];
  const reply = ask();
  // After ask(): Node's EventTarget has no capture order, a browser runs the question's capture listener first anyway.
  window.addEventListener('keydown', (e) => seen.push(e.key));
  for (const k of ['1', 'i', 'b', 'w']) press(k);
  expect(seen).toEqual([]);
  expect(press('Tab')).toBe(true); // the browser still moves the focus
  press('Escape');
  expect(await reply).toBe(false);
  press('1');
  expect(seen).toEqual(['1']);
});
