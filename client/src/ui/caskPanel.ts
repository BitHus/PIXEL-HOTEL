// The Cask panel (step K2b): opened by tapping a keg rack in the tavern. A rack has CASK_SLOTS slots; each is a card: a free slot lets you pick a
// brewed drink from the bag and a number of mugs (Fill), a ripening slot shows the drink, the mugs, a bar along the way to the top tier the rack allows (CEL-5: vintage, reserve in a level 2 cellar), the tier chip
// and Collect. R22-KITCHEN-2: the rack's casks are a row of round heads (a ring fills as the drink ripens); the one you tap shows its card below,
// with Taste: a sip that says how far it is. 24 Dec: NOW OR LATER, the two choices side by side in gems a mug; waiting is never a mistake, nor is taking it.
// Collecting early gives fresh mugs. Words and numbers: ui/caskText.ts (tested). Classes are the artist's (ui.css, ART-K2).

import { moneyText } from './moneyWord.ts';
import { CASK_SLOTS, DRINK_TYPES, TIER_DRINK_TYPES, caskItem, type Bonuses, type DrinkId, getDrinkType, getMaterialType, isBaseDrinkId, type BaseDrinkId, type Cask, type MaterialId } from '@pixel-hotel/shared';
import { CASK_HINT, CASK_RESERVE_LOCKED_TEXT, caskChoice, caskSlotViews, caskStatusText, caskWait, tierLabel, type CaskPick, type CaskSlotView } from './caskText.ts';
import { el, textButton } from './dom.ts';
import { caskIconUrl } from './itemIcon.ts';
import { gemImg, iconBox, panelShell } from './panelShell.ts';
import { rankName } from './rank.ts';
import './caskHeads.css';

export interface CaskHooks {
  skills?(): Bonuses;
  tapHint?(item: DrinkId, mugs: number): string;
  /** Put qty fresh mugs of a drink from the bag into a slot of the rack. */
  fill(rackUid: number, slot: number, drink: BaseDrinkId, qty: number): void;
  /** A sip from a slot (3D only; without it there is no Taste button). */
  taste?(rackUid: number, slot: number): void;
  /** Collect a slot (the mugs at their current tier). */
  collect(rackUid: number, slot: number): void;
  /** Every cask of the cellar at once (3D: the ledger; a tall rack may stand before its board on the wall). */
  all?(): void;
}

export interface CaskPanel {
  readonly el: HTMLElement;
  /** The rack the panel is about (set before showing it). */
  open(rackUid: number, slot?: number, title?: string): void;
  readonly rackUid: number | null;
  /** The casks of the tavern and the bag (call when either changed). */
  update(casks: readonly Cask[], materials: Partial<Record<MaterialId, number>>, caps?: Readonly<Record<number, 'vintage' | 'reserve'>>, slots?: number): void;
  /** Moves the bars on (about once a second while the panel is open). */
  tick(): void;
}

export function createCaskPanel(parent: HTMLElement, hooks: CaskHooks, now: () => number = Date.now): CaskPanel {
  const shell = panelShell(parent, 'workshop-panel cask-panel', 'Keg rack');
  const heads = el('div', 'cask-heads');
  const list = el('div', 'catalog-list cask-list');
  shell.body.append(heads, list, el('div', 'panel-info', CASK_HINT));
  if (hooks.all) shell.body.append(textButton('All casks', () => hooks.all!()));
  let chosen: number | null = null;
  let drawn = '';
  let uid: number | null = null;
  let casks: readonly Cask[] = [];
  let caps: Readonly<Record<number, 'vintage' | 'reserve'>> = {};
  let slotCount: number = CASK_SLOTS;
  let materials: Partial<Record<MaterialId, number>> = {};
  /** What the player picked per free slot: the drink and the number of mugs. */
  const picked = new Map<number, { drink: BaseDrinkId; qty: number }>();

  /** One half of the choice: the mug of that stage, what it pays, when. */
  const half = (p: CaskPick, drink: BaseDrinkId, mugs: number, best: boolean): HTMLElement => {
    const b = el('div', `cask-half tier-${p.tier}${p.inMs ? ' later' : ''}`);
    const img = el('img');
    img.src = caskIconUrl(drink, p.tier);
    img.alt = '';
    const pay = el('span', 'cask-pay');
    pay.append(gemImg(), el('b', '', String(p.each * mugs)));
    b.append(el('span', 'cask-when', p.inMs ? caskWait(p.inMs) : best ? 'At its best' : 'Now'), img, el('span', 'cask-stage', tierLabel(p.tier)), pay);
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', `${p.inMs ? caskWait(p.inMs) : 'Now'}: ${tierLabel(p.tier)}, ${moneyText(p.each * mugs)} for ${mugs} ${mugs === 1 ? 'mug' : 'mugs'}`);
    return b;
  };
  const choice = (drink: BaseDrinkId, startedAt: number, mugs: number, at: number, cap: CaskSlotView['cap'], skills?: Bonuses): HTMLElement => {
    const c = caskChoice({ drink, startedAt }, at, cap, skills);
    const row = el('div', 'cask-choice');
    row.append(half(c.now, drink, mugs, !c.later));
    if (c.later) row.append(el('span', 'cask-or', 'or'), half(c.later, drink, mugs, false));
    return row;
  };

  const card = (v: CaskSlotView, rack: number, at: number, skills?: Bonuses): HTMLElement => {
    const row = el('div', v.cask ? `cask-card tier-${v.tier}` : 'cask-card empty');
    if (v.cask) {
      const d = getMaterialType(v.cask.drink);
      const head = el('div', 'tap-head');
      head.append(rankName('span', 'tap-name', `${v.cask.mugs} x ${d.name}`, v.cask.drink), el('span', `cask-tier tier-${v.tier}`, tierLabel(v.tier)));
      const bar = el('div', 'cask-bar');
      const fill = el('div', 'cask-fill');
      const percent = Math.round(v.progress * 100);
      fill.style.setProperty('--fill-pct', `${percent}%`);
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', `${d.name} ripening to ${tierLabel(v.cap)}`);
      bar.setAttribute('aria-valuenow', String(percent));
      bar.append(fill);
      const actions = el('div', 'tap-actions');
      if (v.nextInMs === 0 && v.cap === 'vintage') actions.append(el('div', 'catalog-sub', CASK_RESERVE_LOCKED_TEXT));
      actions.append(...(hooks.taste ? [textButton('Taste', () => hooks.taste!(rack, v.slot))] : []), textButton('Collect', () => hooks.collect(rack, v.slot), v.nextInMs === 0 ? 'primary' : ''));
      row.append(iconBox(caskIconUrl(v.cask.drink, v.tier)), head, bar, choice(v.cask.drink, v.cask.startedAt, v.cask.mugs, at, v.cap, skills));
      if (hooks.tapHint && v.tier !== 'fresh') {
        const item = caskItem(v.cask, at, v.cap, skills);
        row.append(el('div', 'catalog-sub cask-tap-hint', hooks.tapHint(item, v.cask.mugs)));
      }
      row.append(actions);
      return row;
    }
    const options = DRINK_TYPES.filter((d): d is typeof d & { id: BaseDrinkId } => isBaseDrinkId(d.id) && (materials[d.id] ?? 0) > 0);
    const pick = picked.get(v.slot);
    const opt = options.find((d) => d.id === pick?.drink) ?? options[0];
    row.append(iconBox(caskIconUrl(opt?.id ?? 'root_ale', 'fresh'), opt ? '' : 'dim'), el('div', 'tap-head', `Slot ${v.slot + 1}: empty`));
    if (!opt) {
      const aged = TIER_DRINK_TYPES.some((d) => (materials[d.id] ?? 0) > 0);
      row.append(el('div', 'catalog-sub', aged ? 'Only fresh mugs ripen here. The aged mugs in your bag go on a tap.' : 'No brewed drink in your bag. Brew one at a barrel and collect it.'));
      return row;
    }
    const inBag = materials[opt.id] ?? 0;
    const max = Math.min(inBag, getDrinkType(opt.id).mugs);
    const qty = Math.min(max, Math.max(1, pick && pick.drink === opt.id ? pick.qty : max));
    const controls = el('div', 'tap-actions');
    if (options.length > 1) {
      const chips = el('div', 'tap-chips');
      for (const o of options) {
        chips.append(textButton(`${o.name} (${materials[o.id]})`, () => { picked.set(v.slot, { drink: o.id, qty: 99 }); draw(); }, o.id === opt.id ? 'on' : ''));
      }
      controls.append(chips);
    }
    const minus = textButton('-', () => { picked.set(v.slot, { drink: opt.id, qty: qty - 1 }); draw(); }, 'cook-step');
    const plus = textButton('+', () => { picked.set(v.slot, { drink: opt.id, qty: qty + 1 }); draw(); }, 'cook-step');
    minus.disabled = qty <= 1;
    plus.disabled = qty >= max;
    const step = el('div', 'menu-price');
    step.append(minus, el('span', 'menu-price-num', `${qty} mug${qty === 1 ? '' : 's'}`), plus);
    controls.append(step, textButton('Fill', () => { picked.delete(v.slot); hooks.fill(rack, v.slot, opt.id, qty); }, 'primary'));
    // The amount you have, and why + stops here.
    controls.prepend(el('div', 'catalog-sub cask-have', `${opt.name} in your bag: ${inBag}.${plus.disabled && inBag > max ? ` One cask holds ${max}.` : ''}`));
    row.append(choice(opt.id, at, qty, at, v.cap, skills), controls);
    return row;
  };

  /** The round head of one cask: its drink inside a ring that fills towards the best this rack gives. */
  const headOf = (v: CaskSlotView, on: boolean): HTMLElement => {
    const b = el('button', `cask-head${v.cask ? ` tier-${v.tier}` : ' empty'}${v.cask && v.nextInMs === 0 ? ' best' : ''}${on ? ' on' : ''}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', v.cask ? `${v.cask.mugs} ${getMaterialType(v.cask.drink).name}, ${caskStatusText(v)}` : `Empty cask ${v.slot + 1}`);
    b.style.setProperty('--fill-pct', `${Math.round(v.progress * 100)}%`);
    if (v.cask) {
      const img = el('img');
      img.src = caskIconUrl(v.cask.drink, v.tier);
      img.alt = '';
      b.append(img, el('b', '', String(v.cask.mugs)));
    } else b.append(el('span', 'cask-plus', '+'));
    b.addEventListener('click', () => { chosen = v.slot; draw(); });
    return b;
  };

  const draw = (): void => {
    if (uid === null) {
      heads.replaceChildren();
      list.replaceChildren();
      return;
    }
    const rack = uid;
    const at = now();
    const skills = hooks.skills?.();
    const views = caskSlotViews(casks, rack, at, caps[rack] ?? 'vintage', slotCount, skills);
    // Opens on what is ready, else on a filled cask, else on the first place.
    const v = views.find((x) => x.slot === chosen) ?? views.find((x) => x.cask && x.nextInMs === 0) ?? views.find((x) => x.cask) ?? views[0]!;
    chosen = v.slot;
    // A redraw every second must not take the button from under a finger: only what changed is replaced.
    const next = JSON.stringify([rack, chosen, views.map((x) => [x.cask, x.tier, Math.round(x.progress * 100), Math.ceil(x.nextInMs / 60_000)]), v.cask ? hooks.tapHint?.(caskItem(v.cask, at, v.cap, skills), v.cask.mugs) : [materials, picked.get(v.slot)]]);
    if (next === drawn) return;
    drawn = next;
    const focus = heads.contains(document.activeElement);
    heads.replaceChildren(...views.map((x) => headOf(x, x === v)));
    if (focus) heads.querySelector<HTMLElement>('.on')?.focus();
    list.replaceChildren(card(v, rack, at, skills));
  };

  draw();
  return {
    el: shell.el,
    open(u, slot, title = 'Keg rack') { shell.title.textContent = title; uid = u; chosen = slot ?? null; picked.clear(); draw(); },
    get rackUid() { return uid; },
    update(c, m, k = {}, n = CASK_SLOTS) { casks = c; materials = m; caps = k; slotCount = n; draw(); },
    tick() {
      // Only occupied cards change with time; free slots keep the player's picked number (a redraw keeps it in `picked`).
      if (casks.some((c) => c.rackUid === uid)) draw();
    },
  };
}
