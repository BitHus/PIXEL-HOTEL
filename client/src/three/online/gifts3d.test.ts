// AUDIT 27 DEC: the gift box's buttons (real gifts3d, tiny DOM, a fake cloud that answers when told).
import type { GameAPI, GiftView } from '@pixel-hotel/shared';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CloudApi } from '../../api/cloudApi.ts';
import { asEl, Part } from '../../ui/testDom.ts';
import { createGifts3d } from './gifts3d.ts';
import { GIFT_POLL_MS } from './giftsModel.ts';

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
  const gifts = createGifts3d({ ui: asEl(ui), api: { giftsOut: async () => [] } as unknown as GameAPI, cloud, toast: (t) => void toasts.push(t), ready: () => true, addTile: () => new Part('button') as unknown as HTMLButtonElement });
  return { ui, toasts, answers, later, giftBox, gifts };
}

it('the next poll shows a new gift in an already open empty box', async () => {
  const t = setup();
  t.giftBox.mockResolvedValueOnce({ ok: true, value: { on: true, off: false, sentToday: 0, gifts: [] } });
  t.gifts.openBox();
  await settle();
  expect(t.ui.button('Open')).toBeUndefined();
  t.gifts.tick(performance.now() + GIFT_POLL_MS);
  await settle();
  expect(t.ui.button('Open')).toBeDefined();
});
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

// REVIEW 647: an answer that comes late, and a bag that cannot be saved.
function setupOpen(receive: () => string, state: GiftView['state'] = 'pending') {
  const t = setup({ ...GIFT, state });
  const giftReceive = vi.fn(async () => receive());
  const giftAck = vi.fn(async () => ({ ok: true, value: true }));
  const toasts: string[] = [];
  const ui = new Part();
  const cloud = { giftBox: t.giftBox, giftClaim: t.later, giftAck } as unknown as CloudApi;
  const gifts = createGifts3d({ ui: asEl(ui), api: { giftReceive } as unknown as GameAPI, cloud, toast: (x) => void toasts.push(x), ready: () => true, addTile: () => new Part('button') as unknown as HTMLButtonElement });
  return { ...t, ui, toasts, gifts, giftReceive, giftAck };
}
it('an opened gift awaiting acknowledgement cannot be sent back', async () => {
  const t = setupOpen(() => 'added', 'opened');
  t.giftAck.mockResolvedValueOnce({ ok: false, value: false });
  t.gifts.openBox();
  await settle();
  expect(t.giftAck).toHaveBeenCalledWith(GIFT.id);
  expect(t.ui.button('Open')).toBeDefined();
  expect(t.ui.button('Send back')).toBeUndefined();
});
it('account switch discards a late gift claim: nothing into the bag, no confirmation', async () => {
  const t = setupOpen(() => 'added');
  t.gifts.openBox();
  await settle();
  t.ui.button('Open')!.click();
  t.gifts.reset(); // another account signed in while the server was thinking
  t.answers[0]!({ ok: true, value: { ...GIFT, state: 'opened' } });
  await settle();
  expect(t.giftReceive).not.toHaveBeenCalled();
  expect(t.giftAck).not.toHaveBeenCalled();
});
it('account switch while opened gifts are being finished: the rest waits for its own account', async () => {
  const t = setupOpen(() => (t.gifts.reset(), 'added'), 'opened');
  t.giftBox.mockResolvedValueOnce({ ok: true, value: { on: true, off: false, sentToday: 0, gifts: [{ ...GIFT, state: 'opened' }, { ...GIFT, id: 2, state: 'opened' }] } });
  t.gifts.openBox();
  await settle();
  expect(t.giftReceive).toHaveBeenCalledTimes(1);
  expect(t.giftAck).not.toHaveBeenCalled();
});
it('failed gift save sends no acknowledgement and the retry confirms exactly once', async () => {
  let full = true;
  const t = setupOpen(() => (full ? 'not_saved' : 'added'));
  t.gifts.openBox();
  await settle();
  t.ui.button('Open')!.click();
  t.answers[0]!({ ok: true, value: { ...GIFT, state: 'opened' } });
  await settle();
  expect(t.giftAck).not.toHaveBeenCalled();
  full = false;
  t.ui.button('Open')!.click();
  t.answers[1]!({ ok: true, value: { ...GIFT, state: 'opened' } });
  await settle();
  expect(t.giftAck).toHaveBeenCalledTimes(1);
  expect(t.toasts.filter((x) => x.includes('is in your bag'))).toHaveLength(1);
});
