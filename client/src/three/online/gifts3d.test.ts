// AUDIT 27 DEC: the gift box's buttons (real gifts3d, tiny DOM, a fake cloud that answers when told).
import type { GameAPI, GiftView } from '@pixel-hotel/shared';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CloudApi } from '../../api/cloudApi.ts';
import { asEl, Part } from '../../ui/testDom.ts';
import { createGifts3d } from './gifts3d.ts';

vi.mock('../../ui/itemIcon.ts', () => ({ materialIconUrl: () => '', furnitureIconUrl: () => '' }));
vi.mock('../../ui/panelShell.ts', () => ({ iconBox: () => new Part() }));
beforeEach(() => void vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) }));
afterEach(() => vi.unstubAllGlobals());

const GIFT: GiftView = { id: 1, from: 'Bo', item: { kind: 'material', id: 'turnip' }, at: 0, state: 'pending', returned: false };
const settle = () => new Promise((r) => setTimeout(r, 0));

function setup(gift = GIFT) {
  const ui = new Part();
  const toasts: string[] = [];
  const answers: ((v: unknown) => void)[] = [];
  const later = vi.fn(() => new Promise((r) => void answers.push(r)));
  const giftBox = vi.fn(async () => ({ ok: true, value: { on: true, off: false, sentToday: 0, gifts: [gift] } }));
  const cloud = { giftBox, giftRefuse: later, giftSettings: later } as unknown as CloudApi;
  const gifts = createGifts3d({ ui: asEl(ui), api: {} as GameAPI, cloud, toast: (t) => void toasts.push(t), ready: () => true, addTile: () => new Part('button') as unknown as HTMLButtonElement });
  return { ui, toasts, answers, later, giftBox, gifts };
}

it('two quick taps on Send back send it back once', async () => {
  const t = setup();
  t.gifts.openBox();
  await settle();
  const b = t.ui.button('Send back')!;
  b.click();
  b.click();
  expect(t.later).toHaveBeenCalledTimes(1);
  t.answers[0]!({ ok: true, value: true });
  await settle();
  expect(t.toasts.filter((x) => x.includes('goes back'))).toHaveLength(1);
  t.ui.button('Send back')!.click(); // the lock is off again
  expect(t.later).toHaveBeenCalledTimes(2);
});
it('a gift of a deleted account can be opened, not sent back', async () => {
  const t = setup({ ...GIFT, giverGone: true });
  t.gifts.openBox();
  await settle();
  expect(t.ui.button('Open')).toBeDefined();
  expect(t.ui.button('Send back')).toBeUndefined();
});
it('Turn off: a closed box stays closed', async () => {
  const t = setup();
  t.gifts.openBox();
  await settle();
  t.ui.button('Turn off')!.click();
  t.gifts.close();
  t.answers[0]!({ ok: true, value: true });
  await settle();
  expect(t.ui.children).toHaveLength(0);
});
it('Turn off without a connection says so', async () => {
  const t = setup();
  t.gifts.openBox();
  await settle();
  const before = t.toasts.length;
  t.ui.button('Turn off')!.click();
  t.answers[0]!({ ok: false, error: 'offline' });
  await settle();
  expect(t.toasts).toHaveLength(before + 1);
  expect(t.ui.button('Turn off')).toBeDefined();
});
it('the box shows at once, and stays closed when it is closed before the answer', async () => {
  const t = setup();
  t.gifts.openBox();
  expect(t.ui.children).toHaveLength(1);
  t.gifts.close();
  await settle();
  expect(t.ui.children).toHaveLength(0);
});
