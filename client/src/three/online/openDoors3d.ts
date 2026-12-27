// OPEN DOORS LIST (PLAN-NEXT-8DEC job 6; server flag PB_DOORS): a small Lantern Dark card of the player rooms open right now ('Open, on
// the list' doors of online players), one row each: the public name and how many are inside; tap a row = visit (the same visit by name
// as typing it, house rules first). Opened from the Grand Hotel notice board and the square Today board. No rules here.
// HOOK (artist / ui): .ui-panel + classes od3d-* (rows are buttons, at least 44 px).
import { openDoorText, type OpenDoor } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { DOORS_EMPTY_TEXT } from './openDoorsModel.ts';
import './onlineCards3d.css';

/** No answer this long = no connection (ms). */
const DOORS_WAIT_MS = 5_000;

export interface OpenDoors3dDeps {
  ui: HTMLElement;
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
  const card = el('div', 'ui-panel od3d');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Open doors');
  // Place, width and look: onlineCards3d.css (under the top bar; below the guide card while it shows).
  card.style.display = 'none';
  const head = el('div', 'od3d-head');
  const x = el('button', 'btn od3d-x', '×');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  head.append(el('strong', 'od3d-title', 'Open doors'), x);
  const lead = el('p', 'od3d-lead', 'Rooms open right now. Tap one to walk in.');
  const list = el('div', 'od3d-rows');
  card.append(head, lead, list);
  d.ui.appendChild(card);
  let isOpen = false;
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
    isOpen = false;
    stopWait();
    card.style.display = 'none';
  };
  x.addEventListener('click', close);

  function refresh(): void {
    if (!isOpen) return;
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

  return {
    open() {
      isOpen = true;
      card.style.display = 'flex';
      d.ask();
      refresh();
    },
    close,
    refresh,
    get isOpen() {
      return isOpen;
    },
  };
}
