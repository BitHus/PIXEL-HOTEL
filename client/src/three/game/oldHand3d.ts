// F5-10 OLD-HAND START (ROADMAP FH-S): Settings > Controls 'First-hour guide' skips the guided first hour and removes staged unlocks
// (api.setOldHand(true), shared/src/oldHand.ts: staged off, + event 'guide-skip-all', progress3d.ts) or brings it back (staged again +
// 'guide-replay'). OWNER 18 DEC: the tutorial is the DEFAULT for every new game with no question: the one-time 'Played before? Skip the
// guide / Show me around' card a new game on a device that played before got is GONE (with its device key pb_played); this Settings row
// is the only way out of the guide.
import type { GameAPI } from '@pixel-hotel/shared';
import type { GameMenu } from '../core/gameMenu3d.ts';
import { el, textButton } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import './oldHand3d.css';

export const OLD_HAND_TEXT = {
  title: 'Skip the guide?',
  lead: 'Skip the guide. The mine still needs level 3.',
  sub: 'You can undo it in Settings.',
  skip: 'Skip the guide',
  stay: 'Keep the guide',
  done: 'Guide skipped. Level limits still apply.',
  undone: 'The guide and the first hour start again.',
} as const;

async function skip(api: GameAPI, toast: Toast): Promise<void> {
  if (!(await api.setOldHand(true))) return;
  window.dispatchEvent(new CustomEvent('guide-skip-all'));
  toast(OLD_HAND_TEXT.done);
}

/** 'Replay guide' (tryNext3d.ts): after a skip it is the same undo as the row in Settings, so that row tells the truth again. */
export async function replayGuide(api: Pick<GameAPI, 'getPlayer' | 'setOldHand'>): Promise<void> {
  if ((await api.getPlayer()).oldHand && !(await api.setOldHand(false))) return;
  window.dispatchEvent(new CustomEvent('guide-replay'));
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
  window.addEventListener('guide-replay', read);
  o.menu.addSetting(
    () => (state === 'skipped' ? 'First-hour guide: skipped' : 'First-hour guide: on'),
    () => {
      if (state === 'skipped') {
        void o.api.setOldHand(false).then((ok) => {
          if (!ok) return;
          window.dispatchEvent(new CustomEvent('guide-replay'));
          o.toast(OLD_HAND_TEXT.undone);
        });
        return;
      }
      if (state === 'staged') {
        o.menu.close();
        ask(o.ui).then((yes) => (yes ? skip(o.api, o.toast).then(read) : undefined));
        return;
      }
      o.toast('No guide to skip.');
    },
    'Skip or restart the guide. Level limits still apply.',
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
    // OWNER 18 DEC: leaving the guide is never the eye-catching choice: 'Keep the guide' is the one primary, the skip a quiet text button.
    const stay = textButton(t.stay, () => finish(false));
    stay.classList.add('primary');
    const go = textButton(t.skip, () => finish(true));
    go.classList.add('confirm-yes', 'quiet');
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
