// THE PANTRY CARD (R22-KITCHEN-2): a tap on the pantry (or a kitchen / cellar crate) answers one question: what can I make now? Big tiles for
// the dishes and drinks the bag allows (a tap walks to the stove or the barrel with that recipe open), under them what is in store.
import { getMaterialType, type DrinkId, type FoodId, type MaterialId } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { panelShell } from './panelShell.ts';
import { pantryList, shortLine } from './pantryList.ts';
import './pantryCard.css';

export interface PantryHooks {
  cook(food: FoodId): void;
  brew(drink: DrinkId): void;
  hint(id: MaterialId): string | null;
}

export function createPantryCard(parent: HTMLElement, hooks: PantryHooks) {
  const shell = panelShell(parent, 'workshop-panel pantry-panel', 'Pantry');
  let key = '';
  const picture = (id: MaterialId): HTMLImageElement => {
    const img = el('img');
    img.src = materialIconUrl(id);
    img.alt = '';
    return img;
  };
  const tile = (id: MaterialId, name: string, count: string, words: string, run: () => void): HTMLButtonElement => {
    const b = el('button', 'pantry-tile');
    b.type = 'button';
    b.setAttribute('aria-label', words);
    b.append(picture(id), el('span', 'pantry-name', name), el('b', '', count));
    b.addEventListener('click', run);
    return b;
  };
  const section = (title: string, ...kids: HTMLElement[]): HTMLElement[] => {
    const grid = el('div', 'pantry-grid');
    grid.append(...kids);
    return [el('h3', 'pantry-head', title), grid];
  };
  return {
    el: shell.el,
    update(bag: Partial<Record<MaterialId, number>>): void {
      const p = pantryList(bag);
      const next = JSON.stringify(p);
      if (next === key) return; // a guest tick must not take the button from under a finger
      key = next;
      const parts: HTMLElement[] = [];
      if (p.cook.length) parts.push(...section('Cook now', ...p.cook.map((c) => tile(c.id, c.name, `×${c.dishes}`, `Cook ${c.name}, enough for ${c.dishes}`, () => hooks.cook(c.id)))));
      if (p.brew.length) parts.push(...section('Brew now', ...p.brew.map((d) => tile(d.id, d.name, `×${d.mugs}`, `Brew ${d.name}, ${d.mugs} mugs`, () => hooks.brew(d.id)))));
      if (p.short) {
        const box = el('div', 'pantry-short');
        const text = el('div');
        text.append(el('div', '', shortLine(p.short)));
        const hint = hooks.hint(p.short.id);
        if (hint) text.append(el('div', 'pantry-hint', hint));
        box.append(picture(p.short.id), text);
        parts.push(box);
      }
      if (p.store.length) {
        const row = el('div', 'pantry-store');
        for (const s of p.store) {
          const cell = el('span', 'pantry-item');
          cell.title = `${s.count} ${getMaterialType(s.id).name}`;
          cell.append(picture(s.id), el('b', '', String(s.count)));
          row.append(cell);
        }
        parts.push(el('h3', 'pantry-head', 'In store'), row);
      }
      shell.body.replaceChildren(...parts);
    },
  };
}
