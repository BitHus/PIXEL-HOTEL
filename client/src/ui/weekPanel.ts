// THIS WEEK (Bouwlijst 55): the wall calendar's page up close. One paper note per weekly thing (shared thisWeek.ts): its picture, what it is and
// where; a red wax tick when it is seen to. Only here when you look: no count, no time left, no button, nothing that calls you.
import type { WeekThing } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { gainIconUrl } from './itemIcon.ts';
import { panelShell } from './panelShell.ts';
import { pixelIcon } from './pixelIcons.ts';
import './weekPanel.css';

export const WEEK_QUIET = 'A quiet week. The page fills as your tavern gets known.';

/** faceOf: the picture of a named visitor, null when there is none. */
export function createWeekPanel(parent: HTMLElement, faceOf: (visitor: string) => string | null) {
  const shell = panelShell(parent, 'week-panel', 'This week');
  const pic = (src: string, cls = ''): HTMLImageElement => {
    const i = el('img', cls);
    i.src = src;
    i.alt = '';
    i.draggable = false;
    return i;
  };
  const note = (t: WeekThing): HTMLElement => {
    const n = el('div', `week-note${t.done ? ' done' : ''}`);
    n.dataset.week = t.id;
    const art = el('div', `week-art n${Math.min(3, t.items.length)}`);
    const face = t.visitor ? faceOf(t.visitor) : null;
    if (face) art.append(pic(face, 'week-face'));
    else if (t.items.length) art.append(...t.items.slice(0, 3).map((id) => pic(gainIconUrl(id))));
    else art.append(pixelIcon(t.visitor ? 'avatar' : 'star'));
    n.append(art, el('div', 'week-title', t.title), el('div', 'week-line', t.line), el('div', 'week-where', t.where));
    if (t.done) n.append(el('span', 'week-done', 'Done'));
    return n;
  };
  return {
    el: shell.el,
    update(things: readonly WeekThing[]): void {
      const page = el('div', 'week-page');
      page.append(...(things.length ? things.map(note) : [el('p', 'week-quiet', WEEK_QUIET)]));
      shell.body.replaceChildren(page);
    },
  };
}
