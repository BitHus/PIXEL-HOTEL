import { el, textButton } from './dom.ts';

/** Keep the title clear of the panel's 16px scroll fade. Only the recipe panel should move. */
export function jumpToRecipe(body: Pick<HTMLElement, 'scrollTop' | 'getBoundingClientRect'>, card: Pick<HTMLElement, 'focus' | 'getBoundingClientRect'>): void {
  const offset = card.getBoundingClientRect().top - body.getBoundingClientRect().top;
  body.scrollTop = Math.max(0, body.scrollTop + offset - 20);
  card.focus({ preventScroll: true });
}

/** Shortcuts only point to rendered recipes. Keep the ready-first order intact. */
export function showRecipeGrid(body: HTMLElement, top: HTMLElement, list: HTMLElement, cards: HTMLElement[], beforeJump?: (card: HTMLElement) => void): void {
  const focused = list.querySelector('.recipe-card:focus')?.getAttribute('aria-label');
  list.replaceChildren(...cards);
  const star = list.querySelector<HTMLElement>('.crave-star');
  const weekly = star?.closest<HTMLElement>('.recipe-card');
  const caught = list.querySelector<HTMLElement>('[data-catch-recipe]');

  function addShortcut(card: HTMLElement, name: string, favourite: boolean): void {
    // A card can take focus even when ingredients are missing and Cook is disabled.
    card.tabIndex = -1;
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', name);
    if (focused === name) card.focus({ preventScroll: true });
    const button = textButton('', () => {
      beforeJump?.(card); // Measure after moving any recipe-specific actions.
      jumpToRecipe(body, card);
    }, 'recipe-jump');
    if (favourite) {
      button.setAttribute('aria-label', "Jump to this week's favourite, " + name);
      const icon = el('span', 'recipe-jump-star', '\u2605');
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon);
    }
    button.append(el('span', '', (favourite ? 'This week: ' : 'Your catch: ') + name), el('span', 'recipe-jump-arrow'));
    top.append(button);
  }

  if (weekly && star?.dataset.recipe) addShortcut(weekly, star.dataset.recipe, true);
  if (caught && caught !== weekly && caught.dataset.catchRecipe) addShortcut(caught, caught.dataset.catchRecipe, false);
}
