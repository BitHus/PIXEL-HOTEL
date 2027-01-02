// SAFETY (28 Dec): a report carries the line that was on screen when Report was tapped, also when the other says something nice while
// you choose the reason. Real player card and people list, tiny DOM.
import { START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { asEl, Part } from '../../ui/testDom.ts';
import { createLiveChat3d, type LiveChat3dDeps } from './liveChat3d.ts';
import { createPlayerCard3d, type PlayerCardDeps } from './playerCard3d.ts';

vi.mock('../charMaker/preview3d.ts', () => ({ createLookPreview: () => ({ el: new Part(), setLook() {}, dispose() {} }) }));
beforeEach(() => {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => vi.unstubAllGlobals());

const bo = { sid: 7, name: 'Bo', self: false, look: { ...START_LOOK } };
const says = (lineId: number, text: string): LiveServerMessage => ({ t: 'chat', sid: 7, lineId, name: 'Bo', text, at: 0 });

function card() {
  const ui = new Part();
  const report = vi.fn();
  const toast = vi.fn();
  let hear = (_: LiveServerMessage): void => {};
  const c = createPlayerCard3d({
    ui: asEl(ui), store: { avatars: () => [bo] }, pick: () => 7, inSpace: () => true, wave() {}, toast,
    socket: { ready: true, profile() {}, mute: () => false, report, onMessage: (fn: typeof hear) => void (hear = fn) },
  } as unknown as PlayerCardDeps);
  return { ui, report, toast, c, hear: (m: LiveServerMessage) => hear(m) };
}

it('player card warns when unmute cannot be sent and keeps the confirmed state', () => {
  const t = card();
  t.hear({ t: 'mute_state', sid: 7, on: true });
  t.c.open(7);
  t.ui.button('Unmute')!.click();
  expect(t.toast).toHaveBeenCalledWith(expect.stringContaining('Unmute not sent'));
  expect(t.ui.button('Unmute')).toBeDefined();
  t.c.close();
});

it('player card: the line from before Report opened goes along', () => {
  const t = card();
  t.hear(says(11, 'something nasty'));
  t.c.open(7);
  t.ui.button('Report')!.click();
  t.hear(says(12, 'Hi'));
  t.ui.button('Rude')!.click();
  expect(t.report).toHaveBeenCalledWith(7, 'rude', 11);
  t.c.close();
});
it('player card: nothing said yet when Report opened: the first line after it goes along', () => {
  const t = card();
  t.c.open(7);
  t.ui.button('Report')!.click();
  t.hear(says(12, 'something nasty'));
  t.ui.button('Rude')!.click();
  expect(t.report).toHaveBeenCalledWith(7, 'rude', 12);
  t.c.close();
});
it('people list: the same', () => {
  const report = vi.fn();
  const ui = new Part();
  const box = new Part();
  const chat = createLiveChat3d({
    ui: asEl(ui), socket: { ready: true, chat() {}, mute() {}, report }, store: { you: 1, avatars: () => [bo] }, remote: { headOf: () => null },
    toScreen: () => ({ x: 0, y: 0 }), bus: { post() {}, on: () => () => {} }, health: async () => null, inSpace: () => true, toast() {}, rules: null, changed() {},
  } as unknown as LiveChat3dDeps);
  chat.apply(says(11, 'something nasty'), 0);
  chat.renderPeople(asEl(box), 0);
  box.button('Report')!.click();
  chat.apply(says(12, 'Hi'), 1);
  box.button('Rude')!.click();
  expect(report).toHaveBeenCalledWith(7, 'rude', 11);
});
