// The run bag (step 9): in the dungeon it takes the hotbar's place at the bottom center. 12 slots
// (materials as stacks with a count, each furniture item in its own slot), the gold found on this
// run, and the potion button (also the Q key) with how many potions are left. Step 9b: the food
// button (also the E key) next to it eats from the lunch box, with how many are left. In the mine
// (step 9c) the food button is a Leave button (walk out now with everything); ore stacks in the bag.

import './runHud.css';
import { setRank } from './rank.ts';
import { RUN_BAG_SLOTS, abandonPreviewLine, getFoodType, getFurnitureType, getMaterialType, type DungeonRun } from '@pixel-hotel/shared';
import { el, iconButton, textButton, typing } from './dom.ts';
import { furnitureIconUrl, gemIconUrl, materialIconUrl } from './itemIcon.ts';
import { pixelIcon } from './pixelIcons.ts';
import { confirmBuy } from './confirmBuy.ts';
import { moneyWords } from './moneyWord.ts';
import { walkShortcut } from './walkShortcut.ts';

/** SAVE 95: one button in the run bag for the closed pouches and chests in the bag at home, set by the game (inventory3d.ts); null = none. */
let extra: ((close: () => void) => HTMLElement | null) | null = null;
export function setRunBagExtra(f: typeof extra): void {
  extra = f;
}

export interface RunBar {
  readonly el: HTMLElement;
  refresh(run: DungeonRun, redraw?: boolean): void;
  setHidden(hidden: boolean): void;
}

export function createRunBar(parent: HTMLElement, onPotion: () => void, onEat: () => void, onLeave: () => void, onAbandon?: () => void, onStuck?: () => void): RunBar {
  let currentRun: DungeonRun | undefined;
  const bar = el('div', 'ui-hud run-bar');
  bar.hidden = true;
  const grid = el('div', 'run-slots');
  const slots: { root: HTMLElement; img: HTMLImageElement; count: HTMLElement }[] = [];
  for (let i = 0; i < RUN_BAG_SLOTS + 4; i++) { // MG-7: up to 4 more slots with the Satchel / Pack mule skills (hidden past the run's limit)
    const root = el('div', 'slot run-slot');
    const img = el('img', 'slot-icon');
    img.alt = '';
    img.draggable = false;
    const count = el('span', 'slot-count');
    root.append(img, count);
    grid.appendChild(root);
    slots.push({ root, img, count });
  }
  // The bag is a small pill (bag icon + used/12); a tap opens the 12 slots above it (a drawer), a second tap closes it.
  const bagBtn = el('button', 'run-bag-pill') as HTMLButtonElement;
  bagBtn.type = 'button';
  bagBtn.title = 'Run bag (I)';
  bagBtn.setAttribute('aria-expanded', 'false');
  const bagCount = el('span', 'run-bag-count', '0/12');
  bagBtn.append(pixelIcon('bag'), bagCount);
  const drawer = el('div', 'ui-panel run-drawer');
  drawer.hidden = true;
  const lunchHint = el('div', 'run-hint');
  drawer.append(grid, lunchHint);
  // I AM STUCK (23 Dec): the run has no Menu, so it waits quietly in the bag's drawer. It asks once; the rule may still refuse.
  const stuck = onStuck ? textButton('I am stuck', () => {
    if (!drawer.hidden) bagBtn.click();
    void confirmBuy(parent, {
      name: 'Back to the start of this floor?',
      title: 'Are you stuck?',
      detail: 'You keep your bag and your run goes on. Nothing heals, and foes stay where they are.',
      price: null,
      noPrice: true,
      yes: 'Take me there',
      no: 'Stay here',
    }).then((ok) => ok && onStuck());
  }, 'run-stuck') : null;
  if (stuck) drawer.prepend(stuck);
  const openBag = (open: boolean): void => {
    if (drawer.hidden !== open) return; // as it is (the mine and the crypt each have a bar in the same HUD)
    drawer.hidden = !open;
    drawer.querySelector('.run-finds')?.remove();
    const more = open ? extra?.(() => openBag(false)) : null;
    if (more) {
      more.classList.add('run-finds');
      drawer.append(more);
    }
    bagBtn.classList.toggle('open', open);
    bagBtn.setAttribute('aria-expanded', String(open));
    // P24-2 (24 Dec): on a phone the drawer reaches under the fight discs; they step aside while it is open (runHud.css).
    parent.classList.toggle('run-bag-open', open);
  };
  bagBtn.addEventListener('click', () => openBag(drawer.hidden !== false));
  // A tap on the world closes the bag, so the fight discs are back at once.
  window.addEventListener('pointerdown', (e) => {
    if (!drawer.hidden && e.target instanceof HTMLCanvasElement) openBag(false);
  }, true);
  const side = el('div', 'run-side');
  const gold = el('div', 'run-gold');
  const goldText = el('span', '', '0');
  gold.append(pixelIcon('coin'), goldText);
  gold.title = `${moneyWords(true)} found on this run: they go into your purse when you leave (half is lost if you die)`;
  // The gems picked up on this run (step BG4): shown in the crypt and the mine; kept on Leave, half lost on death in the crypt.
  const gems = el('div', 'run-gold run-gems');
  const gemImg = el('img');
  gemImg.src = gemIconUrl();
  gemImg.alt = '';
  gemImg.draggable = false;
  const gemText = el('span', '', '0');
  gems.append(gemImg, gemText);
  gems.title = `${moneyWords(true)} found on this run (the crypt: half is lost if you die)`;
  const potion = iconButton('potion', 'Drink a potion (Q)', onPotion, 'potion-btn');
  const potionCount = el('span', 'btn-badge', '0');
  potion.append(potionCount, el('span', 'key-hint', 'Q'));
  const food = iconButton('food', 'Eat from the lunch box (E)', onEat, 'potion-btn food-btn');
  const foodCount = el('span', 'btn-badge', '0');
  food.append(foodCount, el('span', 'key-hint', 'E'));
  const leave = textButton('Leave', onLeave, 'run-leave');
  leave.title = 'Walk out of the mine now, with everything';
  // Crypt: a clear Abandon button (only shown when the coder wires onAbandon). It always asks first.
  const abandon = textButton('Abandon', () => {
    const run = currentRun;
    if (!run || run.status !== 'active') return;
    void confirmBuy(parent, {
      name: 'Leave the crypt now?',
      title: 'Abandon run?',
      detail: `${abandonPreviewLine(run)} Leave by the stairs to keep everything.${onStuck ? ' Stuck? Open your run bag.' : ''}`,
      price: null,
      noPrice: true,
      yes: 'Abandon',
      no: 'Keep going',
      risky: true,
    }).then((ok) => ok && onAbandon?.());
  }, 'run-leave run-abandon');
  abandon.title = 'Check what you would lose before giving up';
  abandon.hidden = true;
  const buttons = el('div', 'run-buttons');
  buttons.append(potion, food, leave, abandon);
  side.append(gold, gems);
  bar.append(bagBtn, side, buttons, drawer);
  parent.appendChild(bar);

  window.addEventListener('keydown', (e) => {
    if (bar.hidden || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (e.key === 'Escape' && !drawer.hidden && !document.querySelector('.confirm-shade')) {
      e.preventDefault();
      return openBag(false);
    }
    const k = walkShortcut(e);
    if (k === 'i') { e.preventDefault(); bagBtn.click(); return; }
    if (k !== 'q' && k !== 'e') return;
    e.preventDefault();
    if (k === 'q') onPotion();
    else onEat();
  });

  return {
    el: bar,
    refresh(run, redraw = true) {
      // Ground drops and protection can change even when the visible slots stay the same.
      currentRun = run;
      if (!redraw) return;
      const limit = run.player.bagSlots ?? RUN_BAG_SLOTS;
      slots.forEach((s, i) => {
        s.root.hidden = i >= limit;
        const item = run.bag.slots[i];
        s.root.classList.toggle('empty', !item);
        setRank(s.root, !item ? null : item.kind === 'material' ? item.id : item.typeId);
        s.img.hidden = !item;
        if (!item) {
          s.count.textContent = '';
          s.root.title = 'Empty';
          return;
        }
        if (item.kind === 'material') {
          s.img.src = materialIconUrl(item.id);
          s.count.textContent = item.qty > 1 ? String(item.qty) : '';
          s.root.title = `${getMaterialType(item.id).name} x${item.qty}`;
        } else {
          s.img.src = furnitureIconUrl(item.typeId);
          s.count.textContent = '';
          s.root.title = getFurnitureType(item.typeId).name;
        }
      });
      const used = run.bag.slots.filter(Boolean).length;
      bagCount.textContent = `${used}/${limit}`;
      bagBtn.classList.toggle('full', used >= limit);
      goldText.textContent = String(run.bag.gold);
      gemText.textContent = String(run.bag.gems);
      const p = run.player;
      potionCount.textContent = String(p.potions);
      potion.disabled = p.potions <= 0 || p.hp >= p.maxHp || run.status !== 'active';
      const mine = run.place === 'mine';
      food.hidden = mine;
      leave.hidden = !mine;
      abandon.hidden = mine || !onAbandon;
      abandon.disabled = run.status !== 'active';
      leave.disabled = run.status !== 'active';
      if (stuck) stuck.disabled = run.status !== 'active';
      gold.hidden = mine;
      foodCount.textContent = String(p.food.length);
      food.disabled = p.food.length === 0 || run.status !== 'active';
      lunchHint.hidden = mine || p.food.length > 0;
      lunchHint.textContent = 'Lunch box empty. Pack food at the crypt entrance.';
      food.classList.toggle('empty', p.food.length === 0);
      food.title = p.food.length === 0 ? lunchHint.textContent : `Eat (E): ${p.food.map((id) => getFoodType(id).name).join(', ')}`;
    },
    setHidden(hidden) {
      if (hidden) currentRun = undefined;
      bar.hidden = hidden;
      if (hidden) openBag(false);
    },
  };
}
