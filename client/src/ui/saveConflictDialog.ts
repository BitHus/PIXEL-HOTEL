// The save conflict question (ON-5): this device and the cloud both changed since the last sync. Shows both saves by time, the newest is the
// preselected default; the player picks which one to keep (the other is replaced) or decides later. Reuses the confirm panel look.
// O2 (14 Dec): each side also shows level, renown rank, coins, things and 'last played' (shared/src/saveSummary.ts), when known.
// O1 (14 Dec): askLoadCloud = the one-tap card when ONLY the cloud moved on ('You played on another device. Load that save?').

import { newestSide, summaryLines, type SaveSummary } from '@pixel-hotel/shared';
import './accountSheets.css';
import { saveTime } from './accountText.ts';
import { el, textButton } from './dom.ts';
import { sheetShade } from './sheetShade.ts';

export type ConflictChoice = 'local' | 'cloud' | null;

/** O2: the contents of both sides (null = unknown: the card shows the time only). */
export interface ConflictDetails {
  local: SaveSummary | null;
  cloud: SaveSummary | null;
  now: number;
  /** The game on this device belongs to this OTHER account (a shared phone or PC). */
  owner?: string;
}

let open: ((c: ConflictChoice) => void) | null = null;

/** One modal card (shade + panel); `build` fills it and returns the button to focus. Resolves with the finish value (null = closed). */
function modal(parent: HTMLElement, build: (box: HTMLElement, finish: (c: ConflictChoice) => void) => HTMLElement): Promise<ConflictChoice> {
  open?.(null);
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet conflict-panel');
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
    // Title, then what is asked (scrolls on a small phone), then the buttons (always in sight).
    const body = el('div', 'sheet-body');
    const [title, ...rest] = [...box.children];
    body.append(...rest.slice(0, -1));
    title?.after(body);
    shade.appendChild(box);
    parent.appendChild(shade);
    sheetShade(shade, () => finish(null));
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

/**
 * ANOTHER ACCOUNT'S GAME is on this device: nobody 'changed both sides', so the words and the default differ. The account's own cloud save
 * leads; putting this game over it asks once more. No cloud save yet (remoteAt null) = use this game for the new account, or not.
 */
async function askOtherOwner(parent: HTMLElement, localAt: number, remoteAt: number | null, details: ConflictDetails, owner: string): Promise<ConflictChoice> {
  const card = (title: string, note: string, no: [string, ConflictChoice], others: [string, ConflictChoice][], sides: HTMLElement[]): Promise<ConflictChoice> =>
    modal(parent, (box, finish) => {
      const lead = textButton(no[0], () => finish(no[1]));
      lead.classList.add('primary', 'confirm-yes');
      const buttons = el('div', 'confirm-buttons conflict-buttons');
      buttons.append(...others.map(([label, c]) => {
        const b = textButton(label, () => finish(c));
        b.classList.add('quiet');
        return b;
      }), lead);
      box.append(el('h2', 'panel-title plate', title), el('p', 'panel-note', note), ...sides, buttons);
      return lead;
    });
  const here = sideCard(`${owner}'s game (this device)`, localAt, details.local, details.now, null, false);
  if (remoteAt === null) return card(`This is ${owner}'s game`, `The game on this device was played as ${owner}. Your account has no game online yet. Use this one for your account?`, ['Not now', null], [['Use this game', 'local']], [here]);
  const c = await card(`This is ${owner}'s game`, `The game on this device was played as ${owner}. Your own game is in the cloud.`, ['Load my game', 'cloud'], [['Decide later', null], [`Use ${owner}'s game`, 'local']], [
    sideCard('Your game (the cloud)', remoteAt, details.cloud, details.now, null, true),
    here,
  ]);
  if (c !== 'local') return c;
  return card('Replace your own game?', `Your game in the cloud is replaced by ${owner}'s game.`, ['Keep my game', null], [['Replace it', 'local']], [sideCard('Your game (the cloud)', remoteAt, details.cloud, details.now, 'Will be replaced', false)]);
}

/** The cloud save is from a newer version of the game: this page is an old one. True = reload now. */
export async function askReload(parent: HTMLElement): Promise<boolean> {
  const c = await modal(parent, (box, finish) => {
    const yes = textButton('Reload', () => finish('cloud'));
    yes.classList.add('primary', 'confirm-yes');
    const no = textButton('Not now', () => finish(null));
    no.classList.add('quiet');
    const buttons = el('div', 'confirm-buttons conflict-buttons');
    buttons.append(no, yes);
    box.append(el('h2', 'panel-title plate', 'The game was updated'), el('p', 'panel-note', 'Your cloud save is from a newer version of the game. Reload to get that version. Until then this game is saved on this device only.'), buttons);
    return yes;
  });
  return c === 'cloud';
}

export function askSaveConflict(parent: HTMLElement, localAt: number, remote: number | null, details?: ConflictDetails): Promise<ConflictChoice> {
  if (details?.owner !== undefined) return askOtherOwner(parent, localAt, remote, details, details.owner);
  if (remote === null) return modal(parent, (box, finish) => {
    const later = textButton('Decide later', () => finish(null));
    const buttons = el('div', 'confirm-buttons conflict-buttons');
    buttons.append(later, textButton('Save this game online', () => finish('local')));
    box.append(el('h2', 'panel-title plate', 'No cloud save found'),
      el('p', 'panel-note', 'This account has no cloud save. Save the game on this device to this account?'), buttons);
    return later;
  });
  const remoteAt = remote;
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
 * O1: only the cloud moved on (another device played). One card: Load (the game reloads with it; this device's game is kept, api/beforeCloud.ts)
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
    if (localAt !== null) box.append(sideCard('This device', localAt, details.local, details.now, 'Kept: Settings, Account can bring it back', false));
    box.append(buttons);
    return load;
  });
  return c === 'cloud';
}
