// THE RECIPE BOOK (vault 'Recepten vrijspelen'): what you can cook and brew, found by an ingredient from your bag. Three tabs: Food, Drinks and
// To find (at most six silhouettes with one sentence, never a counter). A page says what goes in, where the rest comes from, how long it takes,
// what it is worth and how it tastes. An open slot ("any fish") is one page with its value range and what each thing in your bag makes of it.
import { getMaterialType, isDrinkId, stationMaking, TRIAL_POT_MAX, TRIAL_POT_MIN, TRIAL_POT_RENOWN, type MaterialId, type Player, type PotResult, type RecipeBookView } from '@pixel-hotel/shared';
import { cookTimeText, needChip, shortageLines } from './cookingPanel.ts';
import { el, textButton } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { moneyWords } from './moneyWord.ts';
import { panelShell, tabBar } from './panelShell.ts';
import { rankName } from './rank.ts';
import { bookIngredients, bookPages, pageDetail, trialChoices, trialWords, valueWords, type BookPage } from './recipeBookModel.ts';
import './recipeBook.css';

export type RecipeTab = 'food' | 'drinks' | 'find';

export interface RecipeBookHooks {
  /** Where a missing ingredient comes from. */
  where(id: MaterialId): string | null;
  /** Goes to a free stove or barrel with this dish or drink open; null = not from here. */
  make(): ((item: string) => void) | null;
  /** Lays out the pages that wait for a choice. */
  choose(): void;
  tryPot(items: readonly MaterialId[]): Promise<PotResult | null>;
}

export const picture = (id: MaterialId, cls = 'rb-pic'): HTMLImageElement => {
  const img = el('img', cls);
  img.src = materialIconUrl(id);
  img.alt = '';
  img.draggable = false;
  return img;
};

/** The words under a page's name: taste, time and value. */
export function pageFacts(p: ReturnType<typeof pageDetail>): HTMLElement {
  const row = el('div', 'rb-facts');
  row.append(
    ...p.tastes.map((t) => el('span', 'rb-taste', t)),
    el('span', '', cookTimeText(p.ms)),
    el('span', '', p.drink ? `${p.mugs} mugs, ${valueWords(p.value)} ${moneyWords()} each` : `${valueWords(p.value)} ${moneyWords()}`),
  );
  return row;
}

/** What goes in, and where the missing things come from. */
export function pageNeeds(p: ReturnType<typeof pageDetail>, where: (id: MaterialId) => string | null): HTMLElement[] {
  const needs = el('div', 'recipe-needs rb-needs');
  for (const i of p.inputs) needs.append(needChip(i.id, i.have, i.need));
  if (p.open) needs.append(el('span', 'rb-any', `${p.inputs.length ? '+ ' : ''}${p.open.need} × ${p.open.label}`));
  return [needs, ...shortageLines(p.inputs, where)];
}

export function createRecipeBook(parent: HTMLElement, h: RecipeBookHooks) {
  const shell = panelShell(parent, 'recipe-book tabs-named', 'Recipe book');
  let tab: RecipeTab = 'food';
  let ingredient: MaterialId | undefined;
  let page: string | null = null;
  let view: RecipeBookView | null = null;
  let player: Player | null = null;
  let key = '';
  let listTop = 0;
  const pot: MaterialId[] = [];
  let trying = false;
  let answer = '';

  const mark = tabBar<RecipeTab>(shell.tabs, [['food', 'food', 'Food'], ['drinks', 'pot', 'Drinks'], ['find', 'quest', 'To find']], (id) => {
    tab = id;
    page = null;
    listTop = 0;
    render(true);
  });

  const open = (id: string): void => {
    listTop = shell.body.scrollTop;
    page = id;
    render(true);
    shell.body.querySelector<HTMLElement>('.rb-back')?.focus({ preventScroll: true });
  };

  const tile = (p: BookPage): HTMLElement => {
    const b = el('button', `rb-tile${p.ready ? ' ready' : ''}`);
    b.type = 'button';
    b.dataset.recipe = p.id;
    b.setAttribute('aria-label', `${p.name}, ${valueWords(p.value)} ${moneyWords()}${p.ready ? ', you can make this now' : ''}`);
    b.append(picture(p.icon), el('span', 'rb-name', p.name), el('span', 'rb-value', `${valueWords(p.value)} ${moneyWords()}`));
    if (p.ready) b.append(el('span', 'rb-ready', 'Ready to make'));
    b.addEventListener('click', () => open(p.id));
    return b;
  };

  const search = (me: Player): HTMLElement | null => {
    const ids = bookIngredients(me, tab === 'drinks');
    if (ingredient && !ids.includes(ingredient)) ingredient = undefined;
    if (ids.length === 0) return null;
    const row = el('div', 'rb-search');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Show recipes with');
    for (const id of ids) {
      const b = el('button', 'rb-with');
      b.type = 'button';
      b.title = getMaterialType(id).name;
      b.setAttribute('aria-label', `Recipes with ${getMaterialType(id).name.toLowerCase()}`);
      b.setAttribute('aria-pressed', String(id === ingredient));
      b.append(picture(id, ''));
      b.addEventListener('click', () => {
        ingredient = ingredient === id ? undefined : id;
        const x = row.scrollLeft;
        listTop = 0;
        render(true);
        const next = shell.body.querySelector<HTMLElement>('.rb-search');
        if (next) next.scrollLeft = x;
        shell.body.querySelector<HTMLElement>('.rb-with[aria-pressed=true]')?.focus({ preventScroll: true });
      });
      row.append(b);
    }
    return row;
  };

  const detail = (id: string, me: Player): HTMLElement[] => {
    const p = pageDetail(id, me);
    const make = h.make();
    const verb = p.drink ? 'Brew' : 'Cook';
    const back = textButton('Back', () => {
      page = null;
      render(true);
      shell.body.scrollTop = listTop;
    }, 'rb-back');
    const head = el('div', 'rb-head');
    const words = el('div', 'rb-words');
    words.append(rankName('div', 'rb-title', p.name, p.icon), pageFacts(p));
    head.append(picture(p.icon, 'rb-big'), words);
    const parts: HTMLElement[] = [back, head];

    parts.push(...pageNeeds(p, h.where));

    if (p.open) {
      if (p.open.choices.length === 0) parts.push(el('div', 'rb-note', `You have nothing in your bag for ‘${p.open.label}’.`));
      else {
        const list = el('div', 'rb-choices');
        for (const c of p.open.choices) {
          const row = el('div', `rb-choice${c.ready ? ' ready' : ''}`);
          const text = el('div', 'rb-choice-words');
          text.append(el('div', '', getMaterialType(c.dish).name), el('div', 'rb-value', `${c.value} ${moneyWords()} · ${c.tastes.join(', ')}`));
          row.append(picture(c.member, ''), text);
          if (make) {
            const b = textButton(verb, () => make(c.dish), c.ready ? 'primary' : '');
            b.disabled = !c.ready;
            b.setAttribute('aria-label', `${verb} ${getMaterialType(c.dish).name}`);
            row.append(b);
          }
          list.append(row);
        }
        parts.push(list);
      }
    } else if (make) {
      const b = textButton(verb, () => make(p.icon), `rb-make${p.ready ? ' primary' : ''}`);
      b.disabled = !p.ready;
      parts.push(b);
    }
    if (!make) parts.push(el('div', 'rb-note', p.drink ? 'Brew this at a barrel in your tavern.' : stationMaking(p.id) ? 'Bake this in the bread oven in your tavern.' : 'Cook this at the stove in your tavern.'));
    parts.push(el('div', 'rb-from', p.from));
    return parts;
  };

  const trial = (me: Player): HTMLElement[] => {
    const note = el('div', 'rb-note', 'Trial pot · Try two or three ingredients. You keep them all.');
    const chosen = el('div', 'rb-note', pot.map((id) => getMaterialType(id).name).join(' + '));
    const choices = trialChoices(me.materials, pot);
    const select = el('select', 'rb-trial');
    select.setAttribute('aria-label', 'Add an ingredient to the trial pot');
    select.append(el('option', '', choices.length ? 'Add an ingredient' : pot.length === TRIAL_POT_MAX ? 'Pot full' : 'No ingredients left'));
    for (const { id, left } of choices) select.append(el('option', '', `${getMaterialType(id).name} × ${left}`));
    select.disabled = trying || !choices.length;
    select.addEventListener('change', () => {
      const choice = choices[select.selectedIndex - 1];
      if (!choice) return;
      pot.push(choice.id);
      answer = '';
      render(true);
    });
    const buttons = el('div', 'rb-grid');
    const undo = textButton('Undo', () => {
      pot.pop();
      answer = '';
      render(true);
    });
    undo.disabled = trying || !pot.length;
    const attempt = textButton('Try', async () => {
      trying = true;
      render(true);
      try {
        answer = trialWords(await h.tryPot([...pot]));
      } finally {
        trying = false;
        render(true);
      }
    }, 'primary');
    attempt.disabled = trying || pot.length < TRIAL_POT_MIN;
    buttons.append(undo, attempt);
    const feedback = el('div', 'rb-note', answer);
    feedback.setAttribute('role', 'status');
    return [note, chosen, select, buttons, feedback];
  };

  const toFind = (v: RecipeBookView): HTMLElement[] => {
    if (v.toFind.length === 0) return [el('div', 'rb-note', 'You know every recipe there is to find.')];
    return v.toFind.map((x) => {
      const row = el('div', 'rb-hint');
      row.append(picture(bookIcon(x.id), 'rb-shadow'), el('div', '', x.hint));
      return row;
    });
  };
  const bookIcon = (id: string): MaterialId => pageDetail(id, player!).icon;

  /** Draws only when something changed, so a guest tick never takes a button from under a finger. */
  const render = (force = false): void => {
    if (!view || !player) return;
    const next = JSON.stringify([view, player.materials, h.make() !== null]);
    if (!force && next === key) return;
    key = next;
    const keep = shell.body.scrollTop;
    mark(tab);
    shell.el.classList.toggle('rb-open', page !== null);
    const parts: HTMLElement[] = [];
    if (page) parts.push(...detail(page, player));
    else {
      if (view.offer || view.stepsReady > 0) parts.push(textButton('A new page waits for you', h.choose, 'primary rb-waits'));
      if (tab === 'find') {
        if (!view.pot) parts.push(el('div', 'rb-note', `The trial pot opens at ${TRIAL_POT_RENOWN} renown.`));
        else if (h.make()) parts.push(...trial(player));
        else parts.push(el('div', 'rb-note', 'Try ingredients in the trial pot in your tavern.'));
        parts.push(...toFind(view));
      } else {
        const row = search(player);
        if (row) parts.push(row);
        const grid = el('div', 'rb-grid');
        grid.append(...bookPages(player, tab === 'drinks', ingredient).map(tile));
        parts.push(grid);
      }
    }
    shell.body.replaceChildren(...parts);
    shell.body.scrollTop = force ? 0 : keep;
  };

  return {
    el: shell.el,
    update(v: RecipeBookView, p: Player): void {
      view = v;
      player = p;
      render();
    },
    /** Which part shows next: a tab, or one page. */
    turnTo(to: { tab?: RecipeTab; page?: string }): void {
      if (to.tab) tab = to.tab;
      else if (to.page) tab = isDrinkId(to.page) ? 'drinks' : 'food';
      page = to.page ?? null;
      ingredient = undefined;
      listTop = 0;
      render(true);
    },
  };
}
export type RecipeBook = ReturnType<typeof createRecipeBook>;
