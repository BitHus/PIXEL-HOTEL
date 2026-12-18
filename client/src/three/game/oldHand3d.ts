// F5-10 OLD-HAND START (ROADMAP FH-S; TR's top start complaint): a NEW game on a device that already played offers ONCE "Skip the guide
// and open every place"; yes = api.setOldHand(true) (shared/src/oldHand.ts: staged off) + the guide's forced steps skipped (event
// 'guide-skip-all', progress3d.ts). Settings > Controls 'First-hour guide' undoes it (staged again + 'guide-replay') or offers it later.
// Device keys only here; the rule is shared.
import type { GameAPI } from '@pixel-hotel/shared';
import { ARCHIVE_LIST_KEY } from '../../api/epoch.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { GameMenu } from '../core/gameMenu3d.ts';
import { el, textButton } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import './oldHand3d.css';

export const PLAYED_KEY = 'pb_played';

export const OLD_HAND_TEXT = {
  title: 'Played before?',
  lead: 'Skip the guide and open every place now.',
  sub: 'You can undo it in Settings.',
  skip: 'Skip the guide',
  stay: 'Show me around',
  done: 'Every place is open. Have fun!',
  undone: 'The guide and the first hour start again.',
} as const;

/** True when this device played a game before: a started game was seen here, or the great reset archived an old world. */
export function playedBefore(storage: SaveStorage): boolean {
  if (storage.get(PLAYED_KEY) === '1') return true;
  const archives = storage.get(ARCHIVE_LIST_KEY);
  return archives !== null && archives !== '' && archives !== '[]';
}

/** Remembers that this device has a game (called for every game that is not new). */
export function markPlayed(storage: SaveStorage): void {
  storage.set(PLAYED_KEY, '1');
}

async function skip(api: GameAPI, toast: Toast): Promise<void> {
  if (!(await api.setOldHand(true))) return;
  window.dispatchEvent(new CustomEvent('guide-skip-all'));
  toast(OLD_HAND_TEXT.done);
}

/** The one-time card for a new game on a device that played before. */
export function offerOldHand(o: { api: GameAPI; ui: HTMLElement; toast: Toast }): void {
  void o.api.getPlayer().then((p) => {
    if (p.staged !== true || p.oldHand === true) return;
    ask(o.ui).then((yes) => (yes ? skip(o.api, o.toast) : undefined));
  });
}

/** Settings > Controls: the undo of the old-hand start, or the same skip later (a staged save only). */
export function addOldHandSetting(o: { api: GameAPI; menu: GameMenu; ui: HTMLElement; toast: Toast }): void {
  let state: 'staged' | 'skipped' | 'none' = 'none';
  const read = (): void => {
    void o.api.getPlayer().then((p) => {
      state = p.oldHand === true ? 'skipped' : p.staged === true ? 'staged' : 'none';
    });
  };
  read();
  o.menu.addSetting(
    () => (state === 'skipped' ? 'First-hour guide: skipped' : 'First-hour guide: on'),
    () => {
      if (state === 'skipped') {
        void o.api.setOldHand(false).then((ok) => {
          if (!ok) return;
          window.dispatchEvent(new CustomEvent('guide-replay'));
          o.toast(OLD_HAND_TEXT.undone);
          read();
        });
        return;
      }
      if (state === 'staged') {
        o.menu.close();
        ask(o.ui).then((yes) => (yes ? skip(o.api, o.toast).then(read) : undefined));
        return;
      }
      o.toast('Every place is already open.');
    },
    'Skip the guided first hour and open every place, or bring the guide back',
    'Controls',
  );
}

function ask(parent: HTMLElement): Promise<boolean> {
  const t = OLD_HAND_TEXT;
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade');
    const box = el('div', 'ui-panel confirm-panel old-hand');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const finish = (v: boolean): void => {
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finish(false);
    };
    const what = el('div', 'confirm-what inset');
    const info = el('div', 'confirm-info');
    info.append(el('div', 'catalog-sub', t.lead), el('div', 'catalog-sub', t.sub));
    what.append(info);
    const stay = textButton(t.stay, () => finish(false));
    stay.classList.add('quiet');
    const go = textButton(t.skip, () => finish(true));
    go.classList.add('confirm-yes', 'primary');
    const buttons = el('div', 'confirm-buttons');
    buttons.append(stay, go);
    box.append(el('h2', 'panel-title plate', t.title), what, buttons);
    shade.append(box);
    shade.addEventListener('pointerdown', (e) => {
      if (e.target === shade) finish(false);
    });
    window.addEventListener('keydown', onKey, true);
    parent.append(shade);
  });
}
