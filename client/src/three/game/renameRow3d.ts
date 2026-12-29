// THE FIRST FIVE MINUTES (29 Dec): the maker gives you a name, so changing it later must be easy: Settings > Controls 'Name: Bramble'. One box, Save.
// The rules are shared/src/playerName.ts, through GameAPI.renamePlayer.
import { cleanDisplayName, DISPLAY_NAME_MAX, type GameAPI, type Player } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import type { GameMenu } from '../core/gameMenu3d.ts';
import './renameRow3d.css';

export function addRenameRow3d(h: { api: GameAPI; menu: GameMenu; ui: HTMLElement; toast: Toast; name: string; renamed(p: Player): void }): void {
  let now = h.name;
  const ask = async (): Promise<void> => {
    const box = el('input', 'cm3d-name-input rename3d');
    box.maxLength = DISPLAY_NAME_MAX;
    box.value = now;
    box.autocomplete = 'off';
    box.spellcheck = false;
    box.setAttribute('aria-label', 'Your name');
    const answer = confirmBuy(h.ui, { title: 'Your name', name: now, detail: `Up to ${DISPLAY_NAME_MAX} letters, digits and spaces.`, price: null, noPrice: true, yes: 'Save', extra: box });
    const save = box.closest('.confirm-panel')?.querySelector<HTMLButtonElement>('.confirm-yes');
    box.addEventListener('input', () => save && (save.disabled = cleanDisplayName(box.value) === null));
    box.focus({ preventScroll: true });
    box.select();
    if (!(await answer) || cleanDisplayName(box.value) === now) return;
    const p = await h.api.renamePlayer(box.value);
    if (!p) return h.toast('Only letters, digits and spaces, please.');
    now = p.name;
    row.querySelector('.gm3d-opt-name')!.textContent = `Name: ${now}`;
    h.renamed(p);
    h.toast(`Hello, ${p.name}!`);
  };
  const row = h.menu.addSetting(() => `Name: ${now}`, () => {
    h.menu.close();
    void ask();
  }, 'Change your name', 'Controls');
}
