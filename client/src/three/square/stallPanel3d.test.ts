import { afterEach, expect, it, vi } from 'vitest';
import { allOpen, createNewPlayer, squareView, type StallView } from '@pixel-hotel/shared';
import { asEl, Part } from '../../ui/testDom.ts';
import { createStallPanel, type StallPanelHooks } from './stallPanel3d.ts';

vi.mock('../../ui/itemIcon.ts', () => ({ furnitureIconUrl: () => '', materialIconUrl: () => '', clothingIconUrl: () => '', potionIconUrl: () => '' }));
vi.mock('../../ui/shopArt.ts', () => ({ packCoverUrl: () => '' }));
vi.mock('../../render/stylePaint.ts', () => ({ stylePreviewUrl: () => '' }));
vi.mock('../charMaker/thumbs3d.ts', () => ({ thumbOfLook: () => '' }));
vi.mock('../../ui/pixelIcons.ts', () => ({ pixelIconUrl: () => '' }));
afterEach(() => vi.unstubAllGlobals());

const stalls = squareView(allOpen(createNewPlayer(undefined, 0))).stalls;
const mason = stalls.find(s => s.id === 'chip_chisel')!;

async function open(v: StallView, gems = 0) {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  const root = new Part();
  const panel = createStallPanel({
    ui: asEl(root), panels: { add() {}, show() {} }, stall: async () => v, gems: () => gems,
  } as unknown as StallPanelHooks);
  await panel.open(v.id);
  const body = root.all().find(n => n.className === 'panel-body')!;
  const input = body.children[0]!;
  const search = (value: string) => {
    Object.assign(input, { value });
    input.dispatchEvent(new Event('input'));
  };
  return { body, input, search };
}

it('scrolls to the newly opened pack card only on opening', async () => {
  const { body } = await open(mason);
  const box = body.all().find(n => n.className === 'stall-packs')!;
  const scrollIntoView = vi.fn();
  Object.assign(box, { querySelectorAll: () => [], scrollIntoView });
  const toggle = () => body.all().find(n => n.dataset.pack)!.click();
  toggle();
  expect(box.hidden).toBe(false);
  expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  toggle();
  expect(box.hidden).toBe(true);
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
});

it('keeps the forge above results even when nothing matches', async () => {
  const smith = stalls.find(s => s.opens === 'forge')!;
  const { body, search } = await open(smith);
  const forge = body.button('Open the forge')!;
  expect(forge).toBeDefined();
  for (const q of [smith.rows[0]!.name, 'zzzzzzz']) {
    search(q);
    expect(body.children[1]!.children[0]).toBe(forge);
  }
  search('');
  expect(body.button('Open the forge')).toBe(forge);
});

it('shows the exact shortage directly below prices, including packs, only for available goods', async () => {
  const row = { ...mason.fixed[0]!, price: 13, have: false, dayLeft: null };
  const fixed = [row, { ...row, have: true }, { ...row, dayLeft: 0 }, { ...row, price: 1 }];
  const { body } = await open({ ...mason, fixed }, 1);
  const cards = body.all().find(n => n.className.includes('stall-fixed'))!.children;
  expect(cards[0]!.children[1]!.textContent).toBe('13');
  expect(cards[0]!.children[2]!.textContent).toBe('Need 12 gems more');
  for (const card of cards.slice(1)) expect(card.textContent).not.toContain('Need');
  expect(body.all().find(n => n.dataset.pack)?.textContent).toContain('Need');
});

it('searches fixed goods, weekly items and packs from above the shelves, without duplicates', async () => {
  const { body, input, search } = await open(mason);
  expect(input.className).toBe('stall-search');
  for (const row of [mason.fixed[0]!, mason.weekly!, mason.rows.find(r => r.kind === 'packs')!]) {
    search(row.name);
    const names = body.all().filter(n => n.className.includes('shop-card-name'));
    expect(names.filter(n => n.textContent === row.name)).toHaveLength(1);
    expect(names.every(n => n.textContent.toLowerCase().includes(row.name.toLowerCase()))).toBe(true);
  }
  search('zzzzzzz');
  expect(body.textContent).toContain('Nothing here');
  search('');
  expect(body.textContent).toContain('This week');
  expect(body.children[0]).toBe(input);
});

it('prints the home stall on Pim’s weekly goods and keeps it visible in search', async () => {
  const pim = stalls.find(s => s.id === 'odd_shelf')!;
  const row = pim.odd![0]!;
  const { body, search } = await open(pim);
  expect(body.button(row.name)?.textContent).toContain('Also at ' + row.fromSign);
  search(row.name);
  expect(body.button(row.name)?.textContent).toContain('Also at ' + row.fromSign);
  expect(body.textContent).not.toContain('This week');
});
