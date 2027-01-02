import { START_LOOK, type LiveMember, type LiveServerMessage } from '@pixel-hotel/shared';
import { afterEach, expect, it, vi } from 'vitest';
import { asEl, Part } from '../../ui/testDom.ts';
import { createChatBus } from '../core/chatBus.ts';
import { createLiveChat3d } from './liveChat3d.ts';
import { PresenceStore } from './presence.ts';

afterEach(() => vi.unstubAllGlobals());

async function setup() {
  const bus = createChatBus(() => 0);
  const store = new PresenceStore();
  const send = vi.fn();
  const toast = vi.fn();
  const ui = new Part();
  const ensure = vi.fn(async () => true);
  const chat = createLiveChat3d({
    ui: asEl(ui), socket: { ready: true, chat: send, mute: () => false, report: vi.fn() },
    store, bus, remote: { headOf: () => ({ x: 1, y: 2, z: 3 }) }, toScreen: () => ({ x: 0, y: 0 }),
    health: async () => ({ flags: ['PB_CHAT'] }), inSpace: () => !!store.space,
    toast, rules: { ensure }, changed: vi.fn(),
  });
  const receive = (m: LiveServerMessage) => { store.apply(m, 0); chat.apply(m, 0); };
  receive({ t: 'hello', v: 1, you: 1 });
  receive({ t: 'space_state', space: 'square', members: [], at: 0 });
  await Promise.resolve();
  return { bus, receive, send, ensure, chat, ui, store, toast };
}

it('warns on a failed mute and removes speech when presence expires', async () => {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  const { receive, chat, ui, store, toast } = await setup();
  const member: LiveMember = { sid: 2, name: 'Bee', look: { ...START_LOOK }, path: [{ x: 0, y: 0 }], at: 0, facing: 'down', seat: null };
  receive({ t: 'space_state', space: 'park', members: [member], at: 0 });
  receive({ t: 'chat', name: 'Bee', sid: 2, lineId: 7, text: 'hello', at: 0 });
  chat.tick(1);
  expect(ui.textContent).toBe('hello');
  const box = new Part();
  chat.renderPeople(asEl(box), 1);
  box.button('Mute')!.click();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Mute not sent'));
  store.clear();
  chat.tick(2);
  expect(ui.children).toHaveLength(0);
});

it('only sends local input, even when a remote player is called You', async () => {
  const { bus, receive, ensure, send } = await setup();
  receive({ t: 'chat', name: 'You', sid: 2, lineId: 7, text: 'hello', at: 0 });
  expect(bus.lines[0]).toMatchObject({ who: 'You', local: false, text: 'hello' });
  bus.post({ kind: 'say', who: 'You', text: 'display only' });
  expect(ensure).not.toHaveBeenCalled();
  bus.send('hi');
  await Promise.resolve();
  expect(send.mock.calls).toEqual([['hi']]);
});

it('does not forward old input after a room change while accepting the rules', async () => {
  const { bus, receive, send, ensure, chat } = await setup();
  bus.send('hello');
  expect(ensure).toHaveBeenCalledOnce();
  chat.clear();
  receive({ t: 'space_state', space: 'hotel', members: [], at: 1 });
  await Promise.resolve();
  expect(send).not.toHaveBeenCalled();
});

it('keeps quiet players reportable after presence removes them, excluding newcomers', async () => {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  const { receive, chat } = await setup();
  const member: LiveMember = { sid: 2, name: 'Bee', look: { ...START_LOOK }, path: [{ x: 0, y: 0 }], at: 0, facing: 'down', seat: null };
  receive({ t: 'space_state', space: 'hotel', members: [member], at: 0 });
  receive({ t: 'joined', member: { ...member, sid: 3, name: 'Cat' } });
  receive({ t: 'joined', member: { ...member, sid: 4, name: 'Hidden', newcomer: true } });
  for (const sid of [2, 3, 4]) receive({ t: 'left', sid });
  const box = new Part();
  chat.renderPeople(asEl(box), 1);
  expect(box.textContent).toContain('Bee');
  expect(box.textContent).toContain('Cat');
  expect(box.textContent).not.toContain('Hidden');
  expect(box.button('Report')).toBeDefined();
});
