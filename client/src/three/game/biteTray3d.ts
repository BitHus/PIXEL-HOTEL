// WHAT BITES NOW (23 Dec): two or three fish shapes at the jetty (shared fishBites.ts says which). A fish you know is in its own colour with
// its name; one you never caught is a dark shape called 'New'. Look only: nothing to tap, it fades in once the player stands still and goes
// when the line is out or the player walks off.
import './biteTray3d.css';
import { getCatchType, PALETTE, RANK_COLORS, type BiteNow } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';

const STILL_MS = 450;
const DARK = '#0b1a2a';

export function createBiteTray(ui: HTMLElement) {
  const box = el('div', 'bite-tray');
  box.setAttribute('role', 'note');
  const row = el('div', 'bite-row');
  box.append(el('div', 'bite-title', 'Biting now'), row);
  ui.append(box);
  let key = '';
  let count = 0;
  let still = 0;
  let on = false;
  return {
    get on(): boolean {
      return on;
    },
    set(list: readonly BiteNow[]): void {
      const next = list.map((b) => b.id + b.fresh).join();
      if (next === key) return;
      key = next;
      count = list.length;
      row.replaceChildren(
        ...list.map((b) => {
          const t = getCatchType(b.id);
          const cell = el('div', `bite rk-${b.rank}${b.fresh ? ' fresh' : ''}`);
          cell.style.setProperty('--rank', PALETTE[RANK_COLORS[b.rank]] ?? '#ffffff');
          const water = el('div', 'bite-water');
          const shape = el('i');
          shape.style.setProperty('--shape', `url("${gainIconUrl(b.id)}")`);
          shape.style.setProperty('--fish', b.fresh ? DARK : (PALETTE[t.color] ?? '#c0cbdc'));
          water.append(shape);
          cell.append(water, el('span', '', b.fresh ? 'New' : t.name));
          return cell;
        }),
      );
    },
    /** Per frame: `want` = the player is at the jetty with nothing else going on. */
    frame(want: boolean, dtMs: number): void {
      still = want && count > 0 ? still + dtMs : 0;
      const next = still >= STILL_MS;
      if (next === on) return;
      on = next;
      box.classList.toggle('on', on);
    },
  };
}
