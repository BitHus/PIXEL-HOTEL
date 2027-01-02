// THE RECIPE MOMENTS: a page you just learned (one card, however many pages), and the choice of a renown step (three pages on the table, one is
// yours). One card at a time over the game; a tap closes the news, the choice asks for two (look, then take). Nothing expires.
import { type MaterialId, type Player, recipePage } from '@pixel-hotel/shared';
import { el, onShadeTap, textButton } from './dom.ts';
import { moneyWords } from './moneyWord.ts';
import { pageFacts, pageNeeds, picture } from './recipeBook.ts';
import { bookPage, pageDetail, valueWords } from './recipeBookModel.ts';
import './recipeBook.css';

/** A finger already on its way down when the card came must not close it. */
const TAP_GUARD_MS = 450;

function sheet<T>(parent: HTMLElement, label: string, cls: string, away: T): { box: HTMLElement; done: Promise<T>; close(v: T): void } {
  const shade = el('div', 'confirm-shade');
  const box = el('div', `ui-panel confirm-panel recipe-sheet ${cls}`);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', label);
  box.tabIndex = -1;
  const born = performance.now();
  const before = document.activeElement;
  let settle!: (v: T) => void;
  const done = new Promise<T>((r) => { settle = r; });
  const close = (v: T): void => {
    if (!shade.isConnected) return;
    window.removeEventListener('keydown', onKey, true);
    shade.remove();
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    settle(v);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close(away);
  };
  onShadeTap(shade, () => {
    if (performance.now() - born >= TAP_GUARD_MS) close(away);
  });
  window.addEventListener('keydown', onKey, true);
  box.append(el('h2', 'panel-title plate', label));
  shade.append(box);
  parent.append(shade);
  box.focus({ preventScroll: true });
  return { box, done, close };
}

/** What you just learned. `open` = the player wants to see it in the book. */
export function showRecipeNews(parent: HTMLElement, ids: readonly string[], player: Player, where: (id: MaterialId) => string | null, tip: string | null = null): Promise<'open' | 'ok'> {
  const one = ids.length === 1 ? pageDetail(ids[0]!, player) : null;
  const title = ids.length === 0 ? 'A rumour' : one ? 'New recipe' : `${ids.length} new recipes`;
  const s = sheet<'open' | 'ok'>(parent, title, 'recipe-news', 'ok');
  if (one) {
    const leaf = el('div', 'rs-leaf');
    leaf.append(picture(one.icon, 'rb-big'), el('div', 'rs-name', one.name), el('div', 'rs-from', one.from));
    s.box.append(leaf, ...pageNeeds(one, where));
  } else if (ids.length > 0) {
    const list = el('div', 'rs-list');
    for (const id of ids) {
      const p = bookPage(id, player.materials);
      const row = el('div', 'rs-row');
      row.append(picture(p.icon, ''), el('div', '', p.name));
      list.append(row);
    }
    s.box.append(list);
  }
  if (tip) s.box.append(el('div', 'rb-note', tip));
  const buttons = el('div', 'confirm-buttons');
  if (ids.length > 0) buttons.append(textButton('See the book', () => s.close('open'), 'quiet'));
  buttons.append(textButton('Got it', () => s.close('ok'), 'primary'));
  s.box.append(buttons);
  return s.done;
}

/** Three pages on the table. Null = later: they stay where they are. */
export function showRecipePick(parent: HTMLElement, ids: readonly string[], player: Player, where: (id: MaterialId) => string | null): Promise<string | null> {
  const s = sheet<string | null>(parent, ids.length > 1 ? 'Choose a page' : 'A page for you', 'recipe-pick', null);
  let chosen: string | null = null;
  const row = el('div', 'rs-pages');
  const about = el('div', 'rs-about');
  about.setAttribute('aria-live', 'polite');
  const take = textButton('Take this page', () => chosen && s.close(chosen), 'primary');
  const leaves = ids.map((id) => {
    const p = bookPage(id, player.materials);
    const b = el('button', 'rs-leaf rs-page');
    b.type = 'button';
    b.append(picture(p.icon, 'rb-pic'), el('span', 'rs-name', p.name), el('span', 'rs-from', `${valueWords(p.value)} ${moneyWords()}`), el('span', 'rs-from', recipePage(id)!.tastes.join(', ')));
    b.addEventListener('click', () => look(id));
    row.append(b);
    return [id, b] as const;
  });
  const look = (id: string): void => {
    chosen = id;
    for (const [x, b] of leaves) b.setAttribute('aria-pressed', String(x === id));
    const p = pageDetail(id, player);
    about.replaceChildren(pageFacts(p), ...pageNeeds(p, where));
    take.disabled = false;
  };
  for (const [, b] of leaves) b.setAttribute('aria-pressed', 'false');
  take.disabled = true;
  about.append(el('div', 'rb-note', ids.length > 1 ? 'Tap a page to read it. The others come back later.' : 'Tap the page to read it.'));
  const buttons = el('div', 'confirm-buttons');
  buttons.append(textButton('Later', () => s.close(null), 'quiet'), take);
  s.box.append(row, about, buttons);
  return s.done;
}
