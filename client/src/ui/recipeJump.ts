import { el, textButton } from './dom.ts';

/** Keep the title clear of the panel's 16px scroll fade. Only the recipe panel should move. */
export function jumpToRecipe(body: Pick<HTMLElement, 'scrollTop' | 'getBoundingClientRect'>, card: Pick<HTMLElement, 'focus' | 'getBoundingClientRect'>): void {
  const offset = card.getBoundingClientRect().top - body.getBoundingClientRect().top;
  body.scrollTop = Math.max(0, body.scrollTop + offset - 20);
  card.focus({ preventScroll: true });
}

/** Only an already visible recipe with the chalkboard star gets a shortcut. Keep the ready-first order intact. */
export function showRecipeGrid(body: HTMLElement, top: HTMLElement, list: HTMLElement, cards: HTMLElement[]): void {
  const focused = list.querySelector('.recipe-card:focus .crave-star')?.getAttribute('data-recipe');
  list.replaceChildren(...cards);
  const star = list.querySelector<HTMLElement>('.crave-star');
  const name = star?.dataset.recipe;
  const card = star?.closest<HTMLElement>('.recipe-card');
  if (!name || !card) return;

  // The card itself can take focus even when ingredients are missing and its action is disabled.
  card.tabIndex = -1;
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', name);
  if (focused === name) card.focus({ preventScroll: true });
  const button = textButton('', () => jumpToRecipe(body, card), 'recipe-jump');
  button.setAttribute('aria-label', `Jump to this week's favourite, ${name}`);
  const icon = el('span', 'recipe-jump-star', '\u2605');
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon, el('span', '', `This week: ${name}`), el('span', 'recipe-jump-arrow'));
  top.append(button);
}
