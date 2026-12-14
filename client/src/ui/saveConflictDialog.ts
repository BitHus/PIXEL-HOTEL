// The save conflict question (ON-5): this device and the cloud both changed since the last sync. Shows both saves by time, the newest is the
// preselected default; the player picks which one to keep (the other is replaced) or decides later. Reuses the confirm panel look.
// O2 (14 Dec): each side also shows level, renown rank, coins, things and 'last played' (shared/src/saveSummary.ts), when known.
// O1 (14 Dec): askLoadCloud = the one-tap card when ONLY the cloud moved on ('You played on another device. Load that save?').

import { newestSide, summaryLines, type SaveSummary } from '@pixel-hotel/shared';
import { saveTime } from './accountText.ts';
import { el, textButton } from './dom.ts';

export type ConflictChoice = 'local' | 'cloud' | null;

/** O2: the contents of both sides (null = unknown: the card shows the time only). */
export interface ConflictDetails {
  local: SaveSummary | null;
  cloud: SaveSummary | null;
  now: number;
}

let open: ((c: ConflictChoice) => void) | null = null;

/** One modal card (shade + panel); `build` fills it and returns the button to focus. Resolves with the finish value (null = closed). */
function modal(parent: HTMLElement, build: (box: HTMLElement, finish: (c: ConflictChoice) => void) => HTMLElement): Promise<ConflictChoice> {
  open?.(null);
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade');
    const box = el('div', 'ui-panel confirm-panel conflict-panel');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const finish = (c: ConflictChoice): void => {
      if (open !== finish) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(c);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finish(null);
    };
    const focus = build(box, finish);
    shade.appendChild(box);
    shade.addEventListener('pointerdown', (e) => {
      if (e.target === shade) finish(null);
    });
    parent.appendChild(shade);
    open = finish;
    window.addEventListener('keydown', onKey, true);
    focus.focus();
  });
}

function sideCard(title: string, at: number, sum: SaveSummary | null, now: number | null, tag: string | null, newest: boolean): HTMLElement {
  const c = el('div', `conflict-card inset${newest ? ' newest' : ''}`);
  c.append(el('div', 'catalog-name', title));
  const lines = now === null ? [] : summaryLines(sum, now);
  // The facts first; the exact save time stays as the last line (the 'ago' line already says it when facts are known).
  for (const line of lines.slice(0, -1)) c.append(el('div', 'catalog-sub conflict-fact', line));
  c.append(el('div', 'catalog-sub', lines.length > 0 ? `${lines[lines.length - 1]} (${saveTime(at)})` : `Saved ${saveTime(at)}`));
  if (tag) c.append(el('div', 'catalog-sub', tag));
  return c;
}

export function askSaveConflict(parent: HTMLElement, localAt: number, remoteAt: number, details?: ConflictDetails): Promise<ConflictChoice> {
  return modal(parent, (box, finish) => {
    const newest = newestSide(localAt, remoteAt);
    const now = details?.now ?? null;
    const keepLocal = textButton('Keep this device', () => finish('local'));
    const useCloud = textButton('Use the cloud save', () => finish('cloud'));
    const later = textButton('Decide later', () => finish(null));
    later.classList.add('quiet');
    const preferred = newest === 'local' ? keepLocal : useCloud;
    preferred.classList.add('primary', 'confirm-yes');
    const buttons = el('div', 'confirm-buttons conflict-buttons');
    buttons.append(later, keepLocal, useCloud);
    box.append(
      el('h2', 'panel-title plate', 'Two different saves'),
      el('p', 'panel-note', 'This device and the cloud both changed since they last matched. Pick the save to keep. The other one is replaced.'),
      sideCard('This device', localAt, details?.local ?? null, now, newest === 'local' ? 'Newest' : 'Older', newest === 'local'),
      sideCard('The cloud', remoteAt, details?.cloud ?? null, now, newest === 'cloud' ? 'Newest' : 'Older', newest === 'cloud'),
      buttons,
    );
    return preferred;
  });
}

/**
 * O1: only the cloud moved on (another device played). One card: Load (the game reloads with it; this device's save becomes the backup)
 * or Not now (nothing changes). True = load.
 */
export async function askLoadCloud(parent: HTMLElement, localAt: number | null, remoteAt: number, details: ConflictDetails): Promise<boolean> {
  const c = await modal(parent, (box, finish) => {
    const load = textButton('Load that save', () => finish('cloud'));
    load.classList.add('primary', 'confirm-yes');
    const notNow = textButton('Not now', () => finish(null));
    notNow.classList.add('quiet');
    const buttons = el('div', 'confirm-buttons conflict-buttons');
    buttons.append(notNow, load);
    box.append(el('h2', 'panel-title plate', 'Played on another device'), el('p', 'panel-note', 'You played on with this account somewhere else. Load that save here?'));
    box.append(sideCard('The cloud (newer)', remoteAt, details.cloud, details.now, null, true));
    if (localAt !== null) box.append(sideCard('This device', localAt, details.local, details.now, 'Kept as the backup if you load', false));
    box.append(buttons);
    return load;
  });
  return c === 'cloud';
}
