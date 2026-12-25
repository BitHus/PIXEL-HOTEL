// The Taps panel (step T1): opened by tapping a tap stand on the bar. Each tap of each stand shows its drink, the mugs left
// (of TAP_CAP) and a level bar. Load moves mugs of ONE drink from the bag onto the tap (a number with - / + or Fill); Unload gives
// them back. A drink is on the menu only while a tap holds it. The numbers come from shared/src/taps.ts (tapCards, tested).

import { guardPanelPress } from './panelPress.ts';
import { DRINK_TYPES, TAP_CAP, TIER_DRINK_TYPES, getMaterialType, isDrinkId, recalled, tapCards, type MaterialId, type Tap, type TapCard, type TavernView } from '@pixel-hotel/shared';
import './tapBrew.css';
import { el, textButton } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { helpFold, iconBox, panelShell } from './panelShell.ts';
import { rankName } from './rank.ts';
import type { EmptySlot } from './slotNeedText.ts';

/** A row of TAP_CAP little mugs, the first `mugs` of them full (UI round 5). Low = the last few mugs, shown red. */
export function mugGauge(mugs: number, cap: number = TAP_CAP): HTMLElement {
  const g = el('div', 'mug-gauge' + (mugs > 0 && mugs <= TAP_LOW_MUGS ? ' low' : ''));
  g.setAttribute('role', 'img');
  g.setAttribute('aria-label', `${mugs} of ${cap} mugs`);
  for (let i = 0; i < cap; i++) g.append(el('i', i < mugs ? 'on' : ''));
  return g;
}

/** A tap with this many mugs or fewer shows the red level bar. */
const TAP_LOW_MUGS = 3;

export const TAPS_HINT = 'Load a tap with a brewed drink: guests can only order a drink that is on a tap.';
export const TAP_EMPTY_TEXT = 'Tap is empty';

export interface TapsHooks {
  /** Move qty mugs of a drink from the bag onto a tap. */
  load(standUid: number, slot: number, drink: MaterialId, qty: number): void;
  /** Give qty mugs (or all) back to the bag. */
  unload(standUid: number, slot: number, qty: number | 'all'): void;
  /** 3e REFILL LOOP: tops up every tap that holds (or held) a drink from the bag. Missing = no button. */
  refillAll?(): void;
  /** What stands or brews at the barrels: a finished batch is collected, not brewed again. Missing = the plain line. */
  barrel?(): { drink: MaterialId; ready: boolean } | null;
  /** What an empty tap needs next (slotNeeds.ts). */
  emptySlot?(uid: number, slot: number): EmptySlot | undefined;
  emptyTap?(uid: number, slot: number, item: MaterialId): { label: string; run(): void } | undefined;
}

export interface TapsPanel {
  readonly el: HTMLElement;
  /** The stands on the bar, the taps and the bag (call when any of them changed). */
  update(standUids: readonly number[], taps: readonly Tap[], materials: Partial<Record<MaterialId, number>>, capMax?: number, lastLoaded?: TavernView['lastLoaded']): void;
}

/** What an empty tap says when the bag holds no brewed drink. */
export function noDrinkText(barrel: { drink: MaterialId; ready: boolean } | null): string {
  if (!barrel) return 'No brewed drink in your bag. Brew one at a barrel and collect it.';
  const name = getMaterialType(barrel.drink).name;
  return barrel.ready ? `${name} is ready at the barrel. Collect it there, then load it here.` : `${name} is still brewing at the barrel. Collect it when it is done.`;
}

export function createTapsPanel(parent: HTMLElement, hooks: TapsHooks): TapsPanel {
  const shell = panelShell(parent, 'workshop-panel taps-panel', 'Taps');
  guardPanelPress(shell.el);
  const list = el('div', 'catalog-list');
  shell.body.append(list);
  let stands: readonly number[] = [];
  let taps: readonly Tap[] = [];
  let materials: Partial<Record<MaterialId, number>> = {};
  let tapCap: number = TAP_CAP;
  let memo: TavernView['lastLoaded'] | undefined;
  const remembered = (c: TapCard) => {
    const id = !c.drink && recalled(memo, 'tap', c.standUid, c.slot);
    return id && isDrinkId(id) ? id : undefined;
  };
  /** What the player picked per tap: the drink and the number to load. */
  const picked = new Map<string, { drink: MaterialId; qty: number }>();
  const actions = new Map<string, { label: string; run(): void }>();
  let drawn = '';

  const card = (c: TapCard, n: number): HTMLElement => {
    const key = `${c.standUid}:${c.slot}`;
    const last = remembered(c);
    const brew = actions.get(key);
    const need = c.mugs === 0 ? hooks.emptySlot?.(c.standUid, c.slot) : undefined;
    // The artist's classes (ui.css, ART-T1): .tap-row (+ .empty) > slot, .tap-head (.tap-name, .tap-count), .tap-level (+ .low) > .tap-fill (--fill-pct), .tap-actions.
    const row = el('div', `tap-row tap-card${c.mugs === 0 ? ' empty' : ''}`);
    const head = el('div', 'tap-head');
    const name = c.drink ? rankName('span', 'tap-name', `Tap ${n}: ${getMaterialType(c.drink).name}`, c.drink) : el('span', 'tap-name', `Tap ${n}: empty`);
    head.append(name, el('span', 'tap-count', `${c.mugs}/${tapCap}`));
    const level = mugGauge(c.mugs, tapCap);
    level.classList.add('tap-level-gauge');

    const controls = el('div', 'tap-controls tap-actions');
    if (brew && last) {
      if (need?.item === last) controls.append(el('p', 'tap-hint', need.line + '.'));
      controls.append(textButton(`${brew.label} · ${getMaterialType(last).name}`, () => actions.get(key)?.run(), 'primary tap-brew'));
    } else if (last) controls.append(el('p', 'tap-hint', `Last served: ${getMaterialType(last).name}`));
    // Load: the drink (an empty tap lets you choose), a number and the buttons.
    const opt = c.options.find((o) => o.drink === picked.get(key)?.drink) ?? c.options.find(o => o.drink === last) ?? c.options[0];
    if (opt) {
      const pick = picked.get(key);
      const qty = Math.min(opt.fits, Math.max(1, pick && pick.drink === opt.drink ? pick.qty : opt.fits));
      if (c.options.length > 1) {
        const chips = el('div', 'tap-chips');
        for (const o of c.options) {
          const chip = textButton(`${getMaterialType(o.drink).name} (${o.inBag})`, () => {
            picked.set(key, { drink: o.drink, qty: Math.min(o.fits, 12) });
            draw();
          }, o.drink === opt.drink ? 'on' : '');
          chips.append(chip);
        }
        controls.append(chips);
      } else controls.append(el('p', 'tap-hint', `In bag: ${getMaterialType(opt.drink).name} (${opt.inBag})`));
      const minus = textButton('-', () => { picked.set(key, { drink: opt.drink, qty: qty - 1 }); draw(); }, 'cook-step');
      const plus = textButton('+', () => { picked.set(key, { drink: opt.drink, qty: qty + 1 }); draw(); }, 'cook-step');
      minus.disabled = qty <= 1;
      plus.disabled = qty >= opt.fits;
      const step = el('div', 'menu-price');
      step.append(minus, el('span', 'menu-price-num', `${qty} mug${qty === 1 ? '' : 's'}`), plus);
      const load = textButton(`Load ${qty}`, () => { picked.delete(key); hooks.load(c.standUid, c.slot, opt.drink, qty); }, 'primary tap-load');
      controls.append(step, load);
      // Fill only when it does something Load does not (25 Dec: 'Load 7' and 'Fill' stood side by side for the same 7).
      if (qty < opt.fits) controls.append(textButton(`Fill ${opt.fits}`, () => { picked.delete(key); hooks.load(c.standUid, c.slot, opt.drink, opt.fits); }));
      // A limit says itself: why + stops here.
      if (plus.disabled) controls.append(el('p', 'tap-hint tap-limit', opt.fits < opt.inBag ? `One tap holds ${tapCap} mugs.` : 'That is all you have.'));
    } else if (!brew && c.mugs === 0 && need && need.item !== last) {
      controls.append(el('p', 'tap-hint', need.line + '.'), textButton(`${need.label} · ${need.name}`, () => hooks.emptySlot?.(c.standUid, c.slot)?.run(), 'primary tap-brew'));
    } else if (!brew && c.mugs === 0) {
      controls.append(el('div', 'catalog-sub', noDrinkText(hooks.barrel?.() ?? null)));
    } else if (c.mugs > 0) {
      const other = [...DRINK_TYPES, ...TIER_DRINK_TYPES].some((d) => d.id !== c.drink && (materials[d.id] ?? 0) > 0);
      controls.append(el('div', 'catalog-sub', c.mugs >= tapCap ? `Full: one tap holds ${tapCap} mugs.` : 'None left in your bag.' + (other ? ' One tap pours one drink: unload it to pour another.' : '')));
    }
    if (c.mugs > 0) {
      controls.append(textButton('Unload 1', () => hooks.unload(c.standUid, c.slot, 1)), textButton('Unload all', () => hooks.unload(c.standUid, c.slot, 'all')));
    }
    row.append(iconBox(materialIconUrl(c.drink ?? last ?? 'root_ale'), c.drink ? '' : 'dim'), head, level, controls);
    return row;
  };

  const draw = (): void => {
    const cards = tapCards(stands, taps, materials, tapCap);
    // Keep the live route fresh without removing a pressed button when stock is unchanged.
    actions.clear();
    const routes = cards.map(c => {
      const last = remembered(c);
      const action = last ? hooks.emptyTap?.(c.standUid, c.slot, last) : undefined;
      if (action) actions.set(`${c.standUid}:${c.slot}`, action);
      const need = c.mugs === 0 ? hooks.emptySlot?.(c.standUid, c.slot) : undefined;
      return [last, action?.label, need?.item, need?.line, need?.label];
    });
    const key = JSON.stringify([cards, routes, [...picked], hooks.barrel?.() ?? null]);
    if (key === drawn) return;
    drawn = key;
    if (cards.length === 0) {
      list.replaceChildren(el('div', 'panel-info', 'There is no tap stand on your bar. Buy one in the catalog (Tavern) and put it on the bar.'));
      return;
    }
    const perStand = new Map<number, number>();
    // Refill all also covers taps that ran dry. A tap emptied by hand has no memory.
    const refill = hooks.refillAll ? textButton('Refill all', () => hooks.refillAll?.(), 'primary tap-refill') : null;
    if (refill) refill.hidden = !cards.some(c => c.options.some(o => o.drink === (c.drink ?? remembered(c))));
    list.replaceChildren(
      helpFold(TAPS_HINT),
      ...(refill ? [refill] : []),
      ...cards.map((c) => {
        perStand.set(c.standUid, (perStand.get(c.standUid) ?? 0) + 1);
        const n = stands.indexOf(c.standUid) * (cards.length / stands.length) + perStand.get(c.standUid)!;
        return card(c, n);
      }),
    );
  };

  draw();
  return {
    el: shell.el,
    update(s, t, m, capMax = TAP_CAP, lastLoaded) { stands = s; taps = t; materials = m; tapCap = capMax; memo = lastLoaded; draw(); },
  };
}
