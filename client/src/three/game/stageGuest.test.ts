import { afterEach, expect, it, vi } from 'vitest';
import type { GameAPI, Guest, TavernClientEvent } from '@pixel-hotel/shared';
import { setupStaging3d, STAGE_CARD_AT_KEY, STAGE_SEEN_KEY } from './staging3d.ts';
import { setStageView } from './stageStore.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  setStageView(null);
});

async function fixture() {
  class Node extends EventTarget {
    hidden = false;
    children: Node[] = [];
    textContent = '';
    setAttribute() {}
    append(...nodes: Node[]) { this.children.push(...nodes); }
  }
  vi.stubGlobal('document', { createElement: () => new Node() });
  const ui = Object.assign(new Node(), { ownerDocument: { querySelector: () => null } });
  const data = new Map<string,string>();
  const store = { get: (k: string) => data.get(k) ?? null, set: (k: string,v: string) => !!data.set(k,v), remove: (k: string) => { data.delete(k); } };
  let notify!: (e: TavernClientEvent) => void;
  let busy = false;
  let guests: Guest[] = [];
  const api = {
    getStaging: async () => ({staged:true, open:['land']}),
    getTavern: vi.fn(async () => ({guests})),
    getPlayer: async () => ({seen:{}}),
    onTavern(fn: typeof notify) { notify = fn; },
  };
  const stage = setupStaging3d({api:api as unknown as GameAPI, ui:ui as unknown as HTMLElement, store, busy:()=>busy, clock:()=>42_000});
  stage.tick(0);
  await new Promise(resolve => setTimeout(resolve, 0)); // allow the first tick's poll to finish
  stage.tick(1);
  const [title,ok] = [ui.children[0]!.children[1]!, ui.children[0]!.children[4]!];
  const card = ui.children[0]!;
  expect(title.textContent).toBe('Your land');
  expect(card.hidden).toBe(false);
  return {
    api, stage, card, data, ok: () => ok.dispatchEvent(new Event('click')),
    panel: (on:boolean) => (busy = on),
    update(...list: Partial<Guest>[]) {
      guests = list as Guest[];
      notify({t:'guests',guests});
    },
  };
}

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
  let done!: (value: {guests:Guest[]}) => void;
  t.api.getTavern.mockImplementationOnce(() => new Promise(resolve => { done = resolve; }));
  const old = t.stage.refresh();
  await vi.waitFor(() => expect(done).toBeDefined());
  t.update({phase:'order',order:{item:'root_ale',price:5,coins:5}});
  expect(t.card.hidden).toBe(true);
  done({guests:[]});
  await old;
  t.stage.tick(100);
  expect(t.card.hidden).toBe(true);
  t.update({phase:'eat'});
  t.stage.tick(200);
  expect(t.card.hidden).toBe(false);
});
