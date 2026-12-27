// OPEN DOORS LIST (PLAN-NEXT-8DEC job 6; server flag PB_DOORS): a side panel (ui/panels.ts, 27 Dec) of the player rooms open right now ('Open, on
// the list' doors of online players), one row each: the public name and how many are inside; tap a row = visit (the same visit by name
// as typing it, house rules first). Opened from the Grand Hotel notice board and the square Today board. No rules here.
// HOOK (artist / ui): classes od3d-* (rows are buttons, at least 44 px).
import { openDoorText, type OpenDoor } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { DOORS_EMPTY_TEXT } from './openDoorsModel.ts';
import './onlineCards3d.css';

/** No answer this long = no connection (ms). */
const DOORS_WAIT_MS = 5_000;

export interface OpenDoors3dDeps {
  ui: HTMLElement;
  panels: Panels;
  /** The rows known now (null = not asked yet, or no connection). */
  rows(): OpenDoor[] | null;
  /** Ask the server again (as soon as it allows). */
  ask(): void;
  /** Visit by public name (house rules first); true = in. */
  visit(name: string): Promise<boolean>;
  visitAgain(): OpenDoor | null;
  revisit(name: string): Promise<boolean>;
}

export interface OpenDoors3d {
  open(): void;
  close(): void;
  /** Draws the rows again (while open). */
  refresh(): void;
  readonly isOpen: boolean;
}

export function createOpenDoors3d(d: OpenDoors3dDeps): OpenDoors3d {
  const { el: card, body } = panelShell(d.ui, 'od3d', 'Open doors');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Open doors');
  const lead = el('p', 'od3d-lead', 'Rooms open right now. Tap one to walk in.');
  const list = el('div', 'od3d-rows');
  body.append(lead, list);
  let busy = false;
  /** Runs while there are no rows to show; over = say so instead of 'Looking...' for ever. */
  let wait: ReturnType<typeof setTimeout> | null = null;
  let waited = false;
  const stopWait = (): void => {
    if (wait !== null) clearTimeout(wait);
    wait = null;
    waited = false;
  };

  const close = (): void => {
    if (d.panels.open === 'openDoors') d.panels.close();
  };

  function refresh(): void {
    if (d.panels.open !== 'openDoors') return;
    const rows = d.rows();
    if (rows === null) {
      wait ??= setTimeout(() => {
        waited = true;
        refresh();
      }, DOORS_WAIT_MS);
      return list.replaceChildren(el('div', 'od3d-note', waited ? 'No connection right now. The list comes back by itself.' : 'Looking...'));
    }
    stopWait();
    if (rows.length === 0) return list.replaceChildren(el('div', 'od3d-note', DOORS_EMPTY_TEXT));
    const last = d.visitAgain();
    const recent = last && rows.find(r => r.name === last.name);
    const ordered = recent ? [recent, ...rows.filter(r => r !== recent)] : rows;
    list.replaceChildren(
      ...ordered.map((r) => {
        const again = r === recent;
        const b = el('button', 'btn od3d-row', again ? 'Visit again' : openDoorText(r));
        if (again) b.append(el('strong', 'od3d-host', openDoorText(r)));
        b.type = 'button';
        b.dataset.name = r.name;
        b.addEventListener('click', () => {
          if (busy) return;
          busy = true;
          void (again ? d.revisit(r.name) : d.visit(r.name))
            .then((ok) => ok && close())
            .finally(() => {
              busy = false;
            });
        });
        return b;
      }),
    );
  }

  const draw = (): void => {
    stopWait(); // another panel may have closed this one: every opening waits afresh
    d.ask();
    refresh();
  };
  d.panels.add('openDoors', card, draw);
  return {
    open: () => (d.panels.open === 'openDoors' ? draw() : d.panels.show('openDoors')),
    close,
    refresh,
    get isOpen() {
      return d.panels.open === 'openDoors';
    },
  };
}
