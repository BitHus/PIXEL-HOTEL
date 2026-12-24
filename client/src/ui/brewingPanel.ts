// The Brewing panel (step 9t part C): opened by tapping a brewing barrel in the tavern. A barrel brews ONE drink at a time in
// real time (shared/data/drinks.json). Empty: one card per recipe (icon, name, the crops with what you own, short ones grey,
// time, mugs, value of one mug) and a Brew button. Brewing: the drink, a progress bar and the time left. Ready: Collect (the
// mugs never reach the bag by themselves). More barrels = more brews at once.

import { recipeViewer } from '../api/recipeViewer.ts';
import { guardPanelPress } from './panelPress.ts';
import { brewCards, brewLengthMs, brewMs, brewMugsOf, brewReadyInMs, getDrinkType, getMaterialType, canBrewAgain, type Bonuses, type Brew, type BrewCard, type MaterialId } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { jumpToRecipe, showRecipeGrid } from './recipeJump.ts';
import './recipeGrid.css';
import { brewGarden, gardenInputs } from './brewGarden.ts';
import './brewGarden.css';
import { createAgainMemory, type AgainMemory } from './againMemory.ts';
import { helpFold, iconBox, panelShell } from './panelShell.ts';
import { stationHead, stationWork } from './stationWork.ts';
import { rankName } from './rank.ts';
import { againRow, cookTimeText, needChip, recipeCraving, recipeHead, shortageLines, shortText, vesselBar } from './cookingPanel.ts';
import { moneyWords } from './moneyWord.ts';
import { cropWarning, showCropHint } from './showFirst.ts';
import type { SeenMap } from '@pixel-hotel/shared';

export interface BrewingHooks {
  seen?(): SeenMap;
  harvestDrink?(): BrewCard['id'] | undefined;
  skills?(): Bonuses;
  /** PACE 23 Dec: how long a brew started now takes (the first ones are short); absent = the recipe's time. */
  timeOf?(drink: BrewCard['id']): number;
  craved?(drink: BrewCard['id']): boolean;
  splicesFound?(): readonly string[];
  ingredientHint?(id: MaterialId): string | null;
  /** Start a brew of `drink` in the open barrel. */
  start(barrelUid: number, drink: BrewCard['id']): void;
  /** Collect the finished brew of the open barrel. */
  collect(barrelUid: number): void;
  /** What each barrel brewed last (absent = only what this panel saw). */
  again?: AgainMemory<BrewCard['id']>;
  /** EV3-1: event recipes (drinks.json `event`) show while this says their event runs (absent = never). */
  eventDrinks?(): boolean;
}

export interface BrewingPanel {
  readonly el: HTMLElement;
  /** The barrel the panel is about (set before showing it). */
  open(barrelUid: number, drink?: BrewCard['id']): void;
  readonly barrelUid: number | null;
  /** What the player owns (call after the bag changed). */
  refresh(materials: Partial<Record<MaterialId, number>>): void;
  /** What brews now (all barrels) and the clock they are read against. */
  setBrews(brews: readonly Brew[]): void;
  /** Counts the time down (about once a second while the panel is open). */
  tick(): void;
}

export function createBrewingPanel(parent: HTMLElement, hooks: BrewingHooks, now: () => number = Date.now): BrewingPanel {
  const shell = panelShell(parent, 'workshop-panel brewing-panel', 'Brewing barrel');
  guardPanelPress(shell.el);
  const top = el('div', 'cook-top');
  const list = el('div', 'catalog-list recipe-grid');
  shell.body.append(top, list);
  let uid: number | null = null;
  let requested: BrewCard['id'] | undefined;
  let focusPending = false;
  let materials: Partial<Record<MaterialId, number>> = {};
  let warning = cropWarning(undefined, {});
  let brews: readonly Brew[] = [];
  /** GP3-2: the last drink seen brewing at each barrel, for Again. A barrel brews one fixed batch, so there is no Max. */
  const lastDrink = hooks.again ?? createAgainMemory<BrewCard['id']>();

  const expanded = new Set<BrewCard['id']>();
  const gardenFold = (c: BrewCard, found: () => readonly string[]): HTMLElement => {
    const fold = el('details', 'brew-garden');
    const summary = el('summary', '', 'From the garden');
    summary.setAttribute('aria-label', `From the garden for ${getDrinkType(c.id).name}`);
    fold.append(summary);
    const fill = (): void => {
      if (fold.childElementCount > 1) return;
      const guide = brewGarden(c, materials, found());
      for (const crop of guide.crops) {
        const part = el('div', 'garden-crop');
        part.append(el('strong', '', `${crop.name} ${crop.have}/${crop.need}`), el('div', '', `Seeds in bag ${crop.seeds}`));
        if (crop.parents?.length) {
          part.append(el('div', '', 'Known pair'));
          for (const parent of crop.parents) {
            const line = el('div', 'garden-parent');
            const img = el('img');
            img.src = materialIconUrl(parent.id);
            img.alt = '';
            line.append(img, el('span', '', parent.name), el('b', '', String(parent.count)));
            part.append(line);
          }
          if (crop.seeds === 0 && crop.have < crop.need) {
            const ready = crop.parents.every((p) => p.count > 0);
            part.append(el('div', '', ready ? 'Plant both in the same spot before the first ripens.' : 'Gather both seeds to splice.'));
          }
        } else if (crop.parents) {
          part.append(el('div', '', 'Seed pair undiscovered.'));
        }
        fold.append(part);
      }
      fold.append(el('div', 'garden-next', guide.next));
    };
    fold.addEventListener('toggle', () => {
      if (!list.contains(fold)) return;
      if (fold.open) {
        expanded.add(c.id);
        fill();
      } else expanded.delete(c.id);
    });
    if (expanded.has(c.id)) {
      fold.open = true;
      fill();
    }
    return fold;
  };

  const card = (c: BrewCard): HTMLElement => {
    const d = getDrinkType(c.id);
    const skills = hooks.skills?.();
    const row = el('div', `catalog-row recipe-card${c.can ? ' ready' : ' cant'}`);
    if (c.id === requested) {
      row.dataset.tapRecipe = c.id;
      row.tabIndex = -1;
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', d.name);
    }
    const needs = el('div', 'recipe-needs');
    for (const i of c.inputs) needs.append(needChip(i.id, i.have, i.need));
    const info = el('div', 'catalog-info');
    const owned = materials[c.id] ?? 0;
    info.append(rankName('div', 'catalog-name', owned > 0 ? `${d.name} (${owned})` : d.name, c.id));
    info.append(needs, ...shortageLines(c.inputs, hooks.ingredientHint));
    if (hooks.craved?.(c.id)) info.append(recipeCraving(d.name));
    info.append(
      el('div', 'catalog-sub', `${brewMugsOf(c.mugs, skills)} mugs. One mug is worth ${c.value} ${moneyWords()}.${d.tip > 0 ? ' Guests tip extra.' : ''}`),
    );
    const b = textButton('Brew', () => uid !== null && hooks.start(uid, c.id), c.can ? 'primary' : '');
    b.disabled = !c.can;
    showCropHint(b, warning(d.inputs));
    row.append(recipeHead(c.id, hooks.timeOf?.(c.id) ?? brewMs(c.id, skills)), info);
    if (hooks.splicesFound && gardenInputs(c).length) row.append(gardenFold(c, hooks.splicesFound));
    row.append(b);
    if (!c.can) b.title = shortText(c.inputs); // S-6
    return row;
  };

  // Keep the Collect button under a finger through ticks and inventory refreshes.
  let readyKey: string | undefined;
  const render = (): void => {
    const mine = uid === null ? undefined : brews.find((b) => b.barrelUid === uid);
    if (mine) {
      focusPending = false;
      lastDrink.note(mine.barrelUid, `${mine.drink}:${mine.readyAt}`, mine.drink);
      const d = getDrinkType(mine.drink);
      const skills = hooks.skills?.();
      const left = brewReadyInMs(mine, now());
      const mugs = brewMugsOf(d.mugs, skills);
      const key = left > 0 ? undefined : `${mine.barrelUid}:${mine.drink}:${mine.readyAt}:${mugs}`;
      if (key && key === readyKey) return;
      readyKey = key;
      const o = { title: `${mugs} mugs of ${d.name}`, item: mine.drink, inputs: Object.keys(d.inputs) as MaterialId[] };
      if (left > 0) {
        const pct = (1 - left / brewLengthMs(mine, skills)) * 100;
        top.replaceChildren(stationWork('barrel', {
          ...o, pct, bar: vesselBar('tankard', pct, iconBox(materialIconUrl(mine.drink))),
          lines: [el('div', 'catalog-sub station-time', `Brewing: ready in ${cookTimeText(left)}`), el('div', 'catalog-sub', 'It brews while the game is closed too.')],
        }));
      } else {
        top.replaceChildren(stationWork('barrel', {
          ...o, pct: 100, lines: [el('div', 'catalog-sub ready-text', 'Ready!')],
          action: textButton('Collect', () => uid !== null && hooks.collect(uid), 'primary collect-btn'),
        }));
      }
      list.replaceChildren();
      return;
    }
    readyKey = undefined;
    const lastId = lastDrink.last(uid);
    // The barrel still owns the start action. Recheck the crops and season at every redraw.
    const suggested = hooks.harvestDrink?.();
    const eventOpen = hooks.eventDrinks?.() ?? false;
    const harvest = suggested && canBrewAgain(materials, suggested, eventOpen, recipeViewer())
      ? textButton('Brew ' + getDrinkType(suggested).name, () => uid !== null && hooks.start(uid, suggested), 'primary brew-again brew-harvest')
      : null;
    // An event drink out of its season has no card, so it has no Again either.
    const lastCard = lastId && !(harvest && lastId === suggested) ? brewCards(materials, eventOpen, recipeViewer()).find((c) => c.id === lastId) : undefined;
    const again = lastCard && againRow({
      label: `Again: ${getDrinkType(lastCard.id).name}`, cls: 'brew-again', can: lastCard.can, inputs: lastCard.inputs, where: hooks.ingredientHint,
      hint: warning(getDrinkType(lastCard.id).inputs), start: () => { if (uid !== null) hooks.start(uid, lastCard.id); },
    });
    top.replaceChildren(stationHead('barrel', ...(harvest ? [harvest] : []), ...(again ? [again] : []), ...(harvest || again ? [] : [el('div', 'station-plate', 'Pick a brew')]), helpFold('A barrel brews one drink at a time. Nothing is collected for you: tap the barrel when it is ready. More barrels brew more at once. Put the mugs on the menu (tap the bar) so guests can order them.')));
    if (harvest && suggested) showCropHint(harvest, warning(getDrinkType(suggested).inputs));
    // VS 8: cookable first (stable sort keeps the data order inside each group).
    const cards = brewCards(materials, eventOpen, recipeViewer());
    const priority = (c: BrewCard) => c.id === requested ? 3 : !c.can ? 0 : c.id === suggested ? 2 : 1;
    cards.sort((a, b) => priority(b) - priority(a));
    const focused = list.querySelector('[data-tap-recipe]:focus') !== null;
    showRecipeGrid(shell.body, top, list, cards.map(card));
    if (!requested) return;
    const recipe = list.querySelector<HTMLElement>('[data-tap-recipe]');
    if (!recipe) return;
    if (focused) recipe.focus({ preventScroll: true });
    // The panel is still hidden during open(). Later refreshes can also reveal a seasonal recipe.
    if (focusPending) requestAnimationFrame(() => {
      if (!list.contains(recipe) || shell.el.hidden || !focusPending) return;
      focusPending = false;
      jumpToRecipe(shell.body, recipe);
    });
  };

  return {
    el: shell.el,
    get barrelUid() { return uid; },
    open(u, drink) { uid = u; requested = drink; focusPending = !!drink; expanded.clear(); render(); shell.body.scrollTop = 0; },
    refresh(m) { materials = m; warning = cropWarning(hooks.seen?.(), m); render(); },
    setBrews(b) { brews = b; render(); },
    tick() { if (uid !== null && brews.some((b) => b.barrelUid === uid)) render(); },
  };
}
