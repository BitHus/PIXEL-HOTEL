// The Food stash panel (3e, owner 19 Nov): opened by tapping the serving hatch. The stash slots on top, the cooked dishes in the bag below.
// ONE CLICK moves a dish each way (a dish in the bag = into the stash, as many as fit; a slot = all its plates back to the bag); no stepper, no Fill.
// A dish is on the menu only while a slot holds it. Refill all tops up every slot that holds or held a dish. The numbers: shared/src/refill.ts stashView.

import { getMaterialType, hatchFill, stashView, type MaterialId, type StashSlot } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { helpFold, iconBox, panelShell } from './panelShell.ts';
import { rankName } from './rank.ts';
import type { EmptySlot } from './slotNeedText.ts';

export const STASH_HINT = 'Guests can only order a dish that is in the food stash. Tap a dish in your bag to put it out; tap a slot to take it back. Refill when a slot runs low.';
export const STASH_EMPTY_TEXT = 'The food stash has none';

/** One line under the hatch while the bar has no food counter: where to get one. */
export const COUNTER_TIP = 'A second food counter on your bar holds 4 more dishes, right where you serve. Hoop & Stave on the castle square sells one.';

export interface StashHooks {
  /** What an empty slot needs next (slotNeeds.ts): its line, and where a tap on it goes. */
  emptySlot?(pieceUid: number, slot: number): EmptySlot | undefined;
  putOnMenu?(dish: MaterialId): void;
  stock?(pieceUid: number, slot: number, dish: MaterialId, qty: number): void;
  /** One click on a dish in the bag: into the stash (as many as fit). */
  put(dish: MaterialId): void;
  /** One click on a slot: all its plates back to the bag. */
  take(pieceUid: number, slot: number): void;
  /** Refill all: every slot with (or that had) a dish, from the bag. */
  refillAll(): void;
}

/** A one-plate shortcut for a specific dish chosen in Regulars. Ordinary bag buttons still load a full stack. */
export interface HatchTarget {
  dish: MaterialId;
  run?: () => void;
}

export interface StashPanel {
  readonly el: HTMLElement;
  update(pieceUids: readonly number[], stash: readonly StashSlot[], lastLoaded: Readonly<Record<string, MaterialId>> | undefined, materials: Partial<Record<MaterialId, number>>, needs?: readonly { dish: MaterialId; missing: number }[], offMenu?: readonly MaterialId[], target?: HatchTarget, counters?: readonly number[]): void;
}

export function createStashPanel(parent: HTMLElement, hooks: StashHooks): StashPanel {
  const shell = panelShell(parent, 'workshop-panel taps-panel stash-panel', 'Food counter'); // the guide and the toasts use the same name
  const list = el('div', 'catalog-list');
  shell.body.append(list);
  let args: Parameters<StashPanel['update']> = [[], [], undefined, {}];

  const draw = (): void => {
    const [pieces, stash, memo, materials, needs = [], offMenu = [], target, counters = []] = args;
    if (pieces.length === 0) {
      list.replaceChildren(el('div', 'panel-info', 'There is no food counter in your tavern. Place one (Bag or Catalog, Tavern) to serve dishes.'));
      return;
    }
    const v = stashView(pieces, stash, memo, materials);
    const waiting = el('div', 'stash-waiting');
    if (needs.length && hooks.stock) {
      waiting.append(el('strong', '', 'Waiting orders'));
      for (const { dish, missing } of needs) {
        const have = materials[dish] ?? 0;
        const fill = hatchFill(v.slots, dish, missing, have);
        const row = el('div', 'stash-shortfall');
        const name = getMaterialType(dish).name;
        const label = el('div', '', name);
        label.append(el('div', 'catalog-sub', `${missing} needed · ${have} in bag`));
        row.append(iconBox(materialIconUrl(dish)), label);
        if (fill) {
          const button = textButton(`Stock ${fill.qty}`, () => {
            button.disabled = true;
            hooks.stock?.(fill.pieceUid, fill.slot, dish, fill.qty);
          }, 'primary');
          button.setAttribute('aria-label', `Stock ${fill.qty} × ${name}`);
          row.append(button);
        } else row.append(el('span', 'catalog-sub', have > 0 ? 'Free a slot' : 'Cook more'));
        waiting.append(row);
      }
    }
    // The artist's classes: .stash-slots > .stash-slot (+ .empty, .low, .dry) > icon, .stash-name, .stash-count; .stash-bag > .stash-dish.
    const slots = el('div', 'stash-slots');
    // THE TAVERN LOOP: with a food counter the slots stand under two headings, the counter on the bar first (it is filled and served first).
    let shelf: boolean | null = null;
    v.slots.forEach((s, i) => {
      const onBar = counters.includes(s.pieceUid);
      if (counters.length > 0 && onBar !== shelf) slots.append(el('div', 'catalog-sub stash-shelf', onBar ? 'On the bar' : 'In the kitchen'));
      shelf = onBar;
      const action = s.dish ? undefined : hooks.emptySlot?.(s.pieceUid, s.slot);
      const dish = s.dish ?? action?.item ?? s.remembered;
      const label = s.dish ? `${getMaterialType(s.dish).name}` : s.remembered ? `${getMaterialType(s.remembered).name}: empty` : 'Empty';
      const b = textButton('', () => s.dish ? hooks.take(s.pieceUid, s.slot) : action?.run(), `stash-slot tap-row${s.dish ? '' : ' empty'}${s.low ? ' low' : ''}${s.remembered || action ? ' dry' : ''}`);
      b.disabled = !s.dish && !action;
      b.title = s.dish ? `Slot ${i + 1}: take ${s.plates} back to the bag` : `Slot ${i + 1}: tap a dish below to put it here`;
      if (action) {
        b.title = `Slot ${i + 1}, empty. ${action.name}: ${action.line}. ${action.label}`;
        b.setAttribute('aria-label', b.title);
      }
      b.replaceChildren(
        iconBox(materialIconUrl(dish ?? 'roasted_turnip'), dish && s.dish ? '' : 'dim'),
        s.dish ? rankName('span', 'stash-name', label, s.dish) : el('span', 'stash-name', action?.name ?? label),
        el('span', 'stash-count', action?.line ?? `${s.plates}/${s.cap}`),
      );
      slots.append(b);
    });
    const refill = textButton('Refill all', () => hooks.refillAll(), 'primary stash-refill');
    refill.hidden = !v.canRefill;
    const bag = el('div', 'stash-bag');
    if (v.bag.length === 0) bag.append(el('div', 'catalog-sub', 'No cooked dishes in your bag. Cook some at a stove and collect them.'));
    for (const d of v.bag) {
      const b = textButton('', () => hooks.put(d.dish), 'stash-dish');
      b.title = `Put ${getMaterialType(d.dish).name} in the stash`;
      // A limit says itself: no slot can take this dish now, so the button would only be refused.
      const fits = hatchFill(v.slots, d.dish, d.inBag, d.inBag);
      b.disabled = !fits;
      const name = rankName('span', 'stash-name', getMaterialType(d.dish).name, d.dish);
      b.replaceChildren(iconBox(materialIconUrl(d.dish)), name, el('span', 'stash-count', fits ? `x${d.inBag}` : `x${d.inBag}, no free slot`));
      bag.append(b);
    }
    list.replaceChildren(helpFold(hooks.emptySlot ? STASH_HINT + ' An empty slot says what it needs: tap it to go there.' : STASH_HINT), slots, refill, el('div', 'catalog-sub stash-bag-head', 'In your bag'), bag);
    if (counters.length === 0) list.append(el('div', 'catalog-sub stash-counter-tip', COUNTER_TIP));
    if (hooks.putOnMenu && offMenu.length) {
      const section = el('div', 'stash-waiting stash-off-menu');
      section.append(el('strong', '', 'Off menu'));
      for (const dish of offMenu) {
        const name = getMaterialType(dish).name;
        const row = el('div', 'stash-shortfall');
        const button = textButton('Put on menu', () => {
          button.disabled = true;
          hooks.putOnMenu?.(dish);
        }, 'primary stash-put-on-menu');
        button.setAttribute('aria-label', 'Put on menu: ' + name);
        row.append(iconBox(materialIconUrl(dish)), el('div', '', name), button);
        section.append(row);
      }
      list.prepend(section);
    }
    if (target) {
      const section = el('div', 'stash-waiting stash-target');
      const row = el('div', 'stash-shortfall');
      const name = getMaterialType(target.dish).name;
      const label = el('div', '', name);
      label.append(el('div', 'catalog-sub', `${materials[target.dish]} in bag`));
      row.append(iconBox(materialIconUrl(target.dish)), label);
      if (target.run) {
        const button = textButton('Stock 1', () => {
          button.disabled = true;
          target.run?.();
        }, 'primary');
        button.setAttribute('aria-label', 'Stock 1 × ' + name);
        row.append(button);
      } else row.append(el('span', 'catalog-sub', 'Free a slot'));
      section.append(row);
      list.prepend(section);
    }
    if (waiting.childElementCount) list.prepend(waiting);
  };

  draw();
  return {
    el: shell.el,
    update(...a) { args = a; draw(); },
  };
}
