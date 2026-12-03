// D-TR2 HOUSE CHEER + D-TR15 PACKED HOUSE MARKS + FULL-HOUSE PARTY (3D). The rules are shared/src/houseCheer.ts + packedHouse.ts; the view is
// TavernView.house (houseView.ts). This file only shows: a gauge row under the renown row in the bar's Menu panel (marks earned on its sub line),
// the body class 'house-roaring' while the gauge is roaring (the OPEN sign glow hooks on it in CSS), a toast per mark, and the party: confetti over
// every seated guest + the whole room cheers. Nothing is paid by any of it.
import type { HouseView, TavernClientEvent } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { GuestViews3d } from './guests3d.ts';
import type { TavernStore } from './tavernStore.ts';
import { houseMarksLine, markToast, PARTY_TOAST } from './houseCheerText.ts';

export interface HouseCheer3dHooks {
  store: TavernStore;
  toast: Toast;
  guests: GuestViews3d;
  particles?: Particles3d;
}

/** Confetti colours (bright, festive; tints of the 'dust' preset, which falls like paper). */
const CONFETTI: [number, number, number][] = [
  [0.99, 0.91, 0.38],
  [0.89, 0.23, 0.27],
  [0.39, 0.78, 0.3],
  [0.16, 0.6, 0.9],
  [0.98, 0.68, 0.2],
];

export function setupHouseCheer3d(h: HouseCheer3dHooks) {
  const house = (): HouseView | undefined => h.store.view.house;

  const syncGlow = (): void => {
    document.body.classList.toggle('house-roaring', house()?.tier === 'roaring' && house()?.cheer !== null);
  };
  h.store.onChange(syncGlow);

  const party = (): void => {
    for (const g of h.store.view.guests) {
      if (!g.seated) continue;
      const head = h.guests.headOf(g.id);
      if (!head) continue;
      for (let k = 0; k < CONFETTI.length; k++) h.particles?.burst('dust', head.x, head.y + 0.6, head.z, 4, CONFETTI[k]);
    }
    const first = h.store.view.guests.find((g) => g.seated);
    if (first) h.guests.react({ x: first.x, y: first.y }, 12, 'cheer', 2000);
  };

  return {
    /** The gauge row in the bar's Menu panel (menuGroups3d puts it right under the renown row). */
    decorateMenu(panel: HTMLElement): void {
      const v = house();
      const list = panel.querySelector('.catalog-list');
      if (!v || v.cheer === null || !list?.parentElement) return;
      let row = panel.querySelector<HTMLElement>('.house-cheer-row');
      if (!row) {
        row = el('div', 'renown-row house-cheer-row');
        list.parentElement.insertBefore(row, list);
      }
      const track = el('div', 'renown-bar house-cheer-bar');
      const fill = el('div', `renown-fill house-cheer-fill house-cheer-${v.tier}`);
      fill.style.width = `${v.cheer}%`;
      track.append(fill);
      const marks = houseMarksLine(v);
      row.replaceChildren(el('span', 'renown-row-name', v.text), track, ...(marks ? [el('span', 'catalog-sub', marks)] : []));
    },
    onEvent(e: TavernClientEvent): void {
      if (e.t === 'packed_mark') h.toast(markToast(e.name, e.xp));
      if (e.t === 'party') {
        party();
        h.toast(PARTY_TOAST);
      }
    },
  };
}
