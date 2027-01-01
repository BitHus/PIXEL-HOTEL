import { afterEach, expect, it, vi } from 'vitest';
import type { GameAPI, Guest, StageId, TavernClientEvent } from '@pixel-hotel/shared';
import { setupStaging3d, STAGE_CARD_AT_KEY, STAGE_SEEN_KEY } from './staging3d.ts';
import { setStageView, stageLockLine } from './stageStore.ts';
import { guideBlockEvents } from './guideEvents3d.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  setStageView(null);
});

async function fixture(id: 'land' | 'workshop' | 'lake' = 'land', inGarden = false, extra: { harvested?: () => boolean; used?: StageId[]; placeNow?: () => StageId | null; inTavern?: () => boolean; chestDue?: () => boolean; guideOn?: () => boolean; guideStepActive?: () => boolean } = {}) {
  class Node extends EventTarget {
    hidden = false;
    click() { this.dispatchEvent(new Event('click')); }
    children: Node[] = [];
    textContent = '';
    attrs = new Map<string,string>();
    setAttribute(k:string, v:string) { this.attrs.set(k,v); }
    append(...nodes: Node[]) { this.children.push(...nodes); }
  }
  vi.stubGlobal('document', { createElement: () => new Node() });
  let land = inGarden;
  const defaultView = new EventTarget();
  vi.stubGlobal('window', defaultView);
  const body = {classList:{contains:(name:string) => land && name === 'in-realm3d'}};
  let cardUp = '';
  const ui = Object.assign(new Node(), { classList: { contains: () => false }, querySelector: (s: string) => (s === cardUp ? {} : null), ownerDocument: { defaultView, body, querySelector: () => null } });
  const data = new Map<string,string>();
  const store = { get: (k: string) => data.get(k) ?? null, set: (k: string,v: string) => !!data.set(k,v), remove: (k: string) => { data.delete(k); } };
  let notify!: (e: TavernClientEvent) => void;
  let busy = false;
  let guests: Guest[] = [];
  const api = {
    getStaging: async () => ({staged:true, open:[id], used: extra.used ?? []}),
    getTavern: vi.fn(async () => ({guests, renown: { renown: 20 }})),
    getPlayer: async () => ({seen:{}, level: 1, wallet: { gems: 100 }}),
    onTavern(fn: typeof notify) { notify = fn; },
  };
  const stage = setupStaging3d({api:api as unknown as GameAPI, ui:ui as unknown as HTMLElement, store, busy:()=>busy, clock:()=>42_000, harvested: () => true, ...extra});
  stage.tick(0);
  await new Promise(resolve => setTimeout(resolve, 0)); // allow the first tick's poll to finish
  stage.tick(1);
  const [title,ok] = [ui.children[0]!.children[1]!, ui.children[0]!.children[4]!];
  const card = ui.children[0]!;
  if (id === 'land') expect(title.textContent).toBe('Your land');
  if (Object.keys(extra).length === 0) expect(card.hidden).toBe(inGarden && id !== 'land');
  return {
    api, stage, card, data, ok: () => ok.dispatchEvent(new Event('click')),
    tips: card.children[5]!, title, how: card.children[3]!,
    act(kind:string, onLand = true) {
      land = onLand;
      guideBlockEvents(kind, [], {c:1,r:2}, null);
    },
    panel: (on:boolean) => (busy = on),
    otherCard: (selector: string) => (cardUp = selector),
    update(...list: Partial<Guest>[]) {
      guests = list as Guest[];
      notify({t:'guests',guests});
    },
  };
}

it('skipping the guide takes a waiting card away for good', async () => {
  const f = await fixture('workshop');
  f.panel(true);
  f.stage.tick(2);
  f.api.getStaging = async () => ({ staged: false, open: ['workshop'], used: [] });
  window.dispatchEvent(new Event('guide-skip-all'));
  f.panel(false);
  f.stage.tick(3);
  expect(f.card.hidden).toBe(true);
  await f.stage.refresh();
  f.stage.tick(4);
  expect(f.card.hidden).toBe(true);
});

it.each(['planted','harvested','broken','placed','spliced'])('folds once on %s and respects the reader afterwards', async kind => {
  const t = await fixture();
  const text = t.how.textContent;
  expect(text).toContain('garden door');
  t.act('broken',false);
  t.act('refused');
  expect(t.how.hidden).toBe(false);
  t.act(kind);
  expect(t.tips.textContent).toBe('Land tips');
  expect(t.tips.attrs.get('aria-expanded')).toBe('false');
  expect(t.card.children.slice(0,5).every(n => n.hidden)).toBe(true);
  t.ok();
  expect(t.data.size).toBe(0);
  t.update({regular:'hob_wicket', phase:'enter'});
  expect(t.card.hidden).toBe(true);
  t.update();
  t.stage.tick(2);
  expect(t.card.hidden).toBe(false);
  expect(t.title.hidden).toBe(true);
  t.tips.dispatchEvent(new Event('click'));
  t.act('harvested');
  await t.stage.refresh();
  t.stage.tick(3);
  expect(t.tips.attrs.get('aria-expanded')).toBe('true');
  expect(t.how.hidden).toBe(false);
  expect(t.how.textContent).toBe(text);
  t.ok();
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('land');
});

it('keeps a manual fold through panels and a manual reopen through the first action', async () => {
  const t = await fixture();
  t.tips.dispatchEvent(new Event('click'));
  t.panel(true);
  t.stage.tick(2);
  t.panel(false);
  t.stage.tick(3);
  expect(t.title.hidden).toBe(true);
  t.tips.dispatchEvent(new Event('click'));
  t.act('planted');
  expect(t.title.hidden).toBe(false);
});

it('waits for a successful harvest before introducing the park even without the guide', async () => {
  const t = await fixture('lake', false, { harvested: () => false });
  expect(t.card.hidden).toBe(true);
  t.act('planted');
  await t.stage.refresh();
  t.stage.tick(2);
  expect(t.title.textContent).toBe('');
  t.act('harvested');
  t.act('refused', false);
  await t.stage.refresh();
  t.stage.tick(3);
  expect(t.title.textContent).toBe('The park');
  expect(t.card.hidden).toBe(false);
});

it('keeps Town park off the crop beds and restores the unread card on return', async () => {
  const t = await fixture('lake', true);
  t.act('harvested');
  t.stage.tick(2);
  expect(t.card.hidden).toBe(true);
  t.act('refused', false);
  t.stage.tick(3);
  expect(t.title.textContent).toBe('The park');
  expect(t.card.hidden).toBe(false);
  t.act('planted');
  t.stage.tick(4);
  t.ok();
  expect(t.data.size).toBe(0);
  t.act('refused', false);
  t.stage.tick(5);
  t.ok();
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('lake');
});

it('27 Dec: Show me reads the card and asks the map for that place; a card without a place on the map has no such button', async () => {
  const t = await fixture('lake');
  const show = t.card.children[6]!;
  const asked: unknown[] = [];
  vi.stubGlobal('dispatchEvent', (e: CustomEvent) => asked.push([e.type, e.detail]));
  expect(show.hidden).toBe(false);
  show.click();
  expect(asked).toEqual([['travel-pick', 'lake']]);
  expect(t.card.hidden).toBe(true);
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('lake');
  show.click();
  expect(asked).toHaveLength(1);
  expect((await fixture('workshop')).card.children[6]!.hidden).toBe(true);
});

it('leaves other New cards alone', async () => {
  const t = await fixture('workshop');
  t.act('harvested');
  expect(t.title.hidden).toBe(false);
  expect(t.tips.hidden).toBe(true);
  t.ok();
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('workshop');
});

it('lets Hob arrive and ask before the next poll, then returns the unread card once', async () => {
  const t = await fixture();
  t.update({regular:'hob_wicket', phase:'enter'});
  expect(t.card.hidden).toBe(true);
  t.ok(); // a late click from the disappearing button cannot dismiss the explanation
  for (const phase of ['to_seat','order','eat','leave'] as const) {
    t.update({regular:'hob_wicket', phase});
    t.stage.tick(100);
    expect(t.card.hidden).toBe(true);
  }
  t.panel(true);
  t.update();
  t.stage.tick(200);
  expect(t.card.hidden).toBe(true);
  expect(t.data.size).toBe(0);
  t.panel(false);
  t.stage.tick(300);
  expect(t.card.hidden).toBe(false);
  t.ok();
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('land');
  expect(t.data.get(STAGE_CARD_AT_KEY)).toBe('42000');
  t.stage.tick(400);
  expect(t.card.hidden).toBe(true);
});

it('keeps quiet during a live order even if an earlier empty poll completes late', async () => {
  const t = await fixture();
  t.update({phase:'enter'});
  expect(t.card.hidden).toBe(false);
  expect(t.api.getTavern).toHaveBeenCalledTimes(1);
  let done!: (value: {guests:Guest[]; renown:{renown:number}}) => void;
  t.api.getTavern.mockImplementationOnce(() => new Promise(resolve => { done = resolve; }));
  const old = t.stage.refresh();
  await vi.waitFor(() => expect(done).toBeDefined());
  t.update({phase:'order',order:{item:'root_ale',price:5,coins:5}});
  expect(t.card.hidden).toBe(true);
  done({guests:[], renown:{renown:20}});
  await old;
  t.stage.tick(100);
  expect(t.card.hidden).toBe(true);
  t.update({phase:'eat'});
  t.stage.tick(200);
  expect(t.card.hidden).toBe(false);
});

it('tester 22 Dec: a used place gets no card, now or later', async () => {
  const t = await fixture('lake', false, { used: ['lake'] });
  expect(t.card.hidden).toBe(true);
});

it('tester 22 Dec: standing in the place counts as seen; a card waiting for it is dropped', async () => {
  let here: StageId | null = null;
  const t = await fixture('lake', false, { placeNow: () => here });
  expect(t.card.hidden).toBe(false);
  here = 'lake';
  t.stage.tick(2);
  expect(t.card.hidden).toBe(true);
  expect(t.data.get(STAGE_SEEN_KEY)).toBe('lake');
  here = null;
  t.stage.tick(3);
  expect(t.card.hidden).toBe(true);
});

it('LOCKS SAY HOW FAR: the poll fills the renown and level; a step that only waits for a level reads the tavern', async () => {
  const t = await fixture();
  Object.assign(t.api, {
    getStaging: async () => ({ staged: true, open: ['land', 'lake', 'crypt', 'mine'], next: { id: 'worlds', renownLeft: 190, level: 1 } }),
    getPlayer: async () => ({ seen: {}, wallet: { gems: 100 }, level: 3 }),
  });
  await t.stage.refresh();
  expect(stageLockLine('worlds')).toContain('120 of 310 renown');
  Object.assign(t.api, {
    getStaging: async () => ({ staged: true, open: ['land', 'lake', 'crypt'], next: { id: 'mine', renownLeft: 0, level: 3 } }),
    getTavern: async () => ({ guests: [], renown: { renown: 90 } }),
    getPlayer: async () => ({ seen: {}, wallet: { gems: 100 }, level: 2 }),
  });
  await t.stage.refresh();
  expect(stageLockLine('mine')).toContain('Level 2 of 3');
  expect(stageLockLine('worlds')).toContain('90 of 310 renown');
});

it('27 Dec: an order left open at home holds no card back while the player is elsewhere; home again it waits', async () => {
  let home = false;
  const t = await fixture('lake', false, { inTavern: () => home });
  t.update({phase:'order',order:{item:'root_ale',price:5,coins:5}}, {regular:'hob_wicket', phase:'eat'});
  await t.stage.refresh();
  t.stage.tick(2);
  expect(t.title.textContent).toBe('The park');
  expect(t.card.hidden).toBe(false);
  home = true;
  t.stage.tick(3);
  expect(t.card.hidden).toBe(true);
  home = false;
  t.stage.tick(4);
  expect(t.card.hidden).toBe(false);
});

it('28 Dec: one card at a time: a New card waits for a chest, a catch or an offer; one being read stays', async () => {
  let chest = true;
  const t = await fixture('workshop', false, { chestDue: () => chest });
  expect(t.card.hidden).toBe(true);
  chest = false;
  for (const up of ['.surprise-card:not([hidden])', '.catch-show', '.toast.toast-chip:not([hidden])']) {
    t.otherCard(up);
    t.stage.tick(2);
    expect(t.card.hidden).toBe(true);
  }
  t.otherCard('');
  t.stage.tick(3);
  expect(t.card.hidden).toBe(false);
  chest = true;
  t.stage.tick(4);
  expect(t.card.hidden).toBe(false);
  t.panel(true); // a line goes out, a panel opens
  t.stage.tick(5);
  expect(t.card.hidden).toBe(true);
});
