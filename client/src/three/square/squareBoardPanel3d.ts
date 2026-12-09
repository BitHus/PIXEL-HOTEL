// THE SQUARE'S TODAY BOARD panel (docs/PLAN-NEXT-8DEC.md 3 job 9): one Lantern Dark side panel (panelShell, one panel at a time) with the
// lines of shared squareBoardToday.ts: each a small card, a title and one sentence. A newcomer gets the one empty line. Informs only:
// no buttons, nothing to buy, nothing timed. No rules here. JOB 6: under the 'Open doors' line, one button per open room (online, PB_DOORS;
// tap = visit by public name, the same visit as typing it) and 'All open doors' when there are more than TODAY_DOOR_ROWS.
import { openDoorText, type OpenDoor, type TodayExtras, type TownToday } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import './squareBoardPanel3d.css';

export const TODAY_PANEL_ID = 'squareToday' as const;
/** JOB 6: open rooms shown as rows on the board at most (the rest behind 'All open doors'). */
export const TODAY_DOOR_ROWS = 4;

/** JOB 6: the open doors under the board's doors line. */
export interface TodayDoors {
  rows: OpenDoor[];
  visit(name: string): void;
  /** Opens the full list card; false = not usable. */
  all(): boolean;
}

export interface TodayPanel {
  open(): Promise<void>;
  readonly el: HTMLElement;
}

export function createTodayPanel(h: { ui: HTMLElement; panels: Panels; today(extras?: TodayExtras): Promise<TownToday>; extras?(): TodayExtras; doors?(): TodayDoors | null }): TodayPanel {
  const shell = panelShell(h.ui, 'square-today-panel', 'Today in town');

  async function draw(): Promise<void> {
    const b = await h.today(h.extras?.() ?? {});
    const list = el('div', 'st-lines');
    for (const l of b.lines) {
      const card = el('div', `st-line st-${l.id}`);
      card.append(el('span', 'st-title', l.title), el('span', 'st-text', l.text));
      list.appendChild(card);
      if (l.id === 'doors') addDoorRows(card);
    }
    const parts: HTMLElement[] = [list];
    if (b.empty) parts.push(el('p', 'st-empty', b.empty));
    shell.body.replaceChildren(...parts);
  }

  /** JOB 6: one button per open room (tap = visit) under the doors line. */
  function addDoorRows(card: HTMLElement): void {
    const d = h.doors?.();
    if (!d || d.rows.length === 0) return;
    for (const r of d.rows.slice(0, TODAY_DOOR_ROWS)) {
      const b = el('button', 'btn st-door', `Visit ${openDoorText(r)}`);
      b.type = 'button';
      b.dataset.name = r.name;
      b.addEventListener('click', () => {
        h.panels.close();
        d.visit(r.name);
      });
      card.appendChild(b);
    }
    if (d.rows.length > TODAY_DOOR_ROWS) {
      const all = el('button', 'btn st-door st-door-all', 'All open doors');
      all.type = 'button';
      all.addEventListener('click', () => {
        h.panels.close();
        d.all();
      });
      card.appendChild(all);
    }
  }

  h.panels.add(TODAY_PANEL_ID, shell.el);
  return {
    el: shell.el,
    async open() {
      shell.body.replaceChildren();
      h.panels.show(TODAY_PANEL_ID);
      await draw();
    },
  };
}
