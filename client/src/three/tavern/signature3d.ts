// D-TR6 HOUSE SIGNATURE (3D). The rule is shared/src/signature.ts; the view is TavernView.signature. This file only shows: a row in the bar's Menu
// panel (the signature's name, or how to get one) with a Rename button (the next word pair; GameAPI renameSignature), and one line on the night card.
// Renown only: nothing here pays.
import { signatureHint, signatureLine, signatureNightLine, type GameAPI, type SignatureView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Signature3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
}

/** The night card rows (one line, none while there is no signature). */
export function signatureNightRows(v: SignatureView | null | undefined): HTMLElement[] {
  if (!v) return [];
  const row = el('div', 'night-why night-why-signature');
  row.append(el('span', 'night-why-text', signatureNightLine(v)));
  return [row];
}

export function setupSignature3d(h: Signature3dHooks) {
  return {
    /** The signature row in the bar's Menu panel (above the menu list, after the house cheer row). */
    decorateMenu(panel: HTMLElement): void {
      const list = panel.querySelector('.catalog-list');
      if (!list?.parentElement) return;
      let row = panel.querySelector<HTMLElement>('.signature-row');
      if (!row) {
        row = el('div', 'renown-row signature-row');
        list.parentElement.insertBefore(row, list);
      }
      const v = h.store.view.signature;
      if (!v) {
        row.replaceChildren(el('span', 'catalog-sub', signatureHint()));
        return;
      }
      const rename = el('button', 'btn small signature-rename', 'Rename');
      rename.type = 'button';
      rename.addEventListener('click', () => {
        void h.api.renameSignature().then(async (next) => {
          if (next) h.toast(`Your house signature is now ${next.name}.`);
          await h.store.refresh();
          const name = row?.querySelector('.signature-name');
          if (name) name.textContent = next ? signatureLine(next) : signatureHint();
        });
      });
      row.replaceChildren(el('span', 'renown-row-name signature-name', signatureLine(v)), rename);
    },
  };
}
