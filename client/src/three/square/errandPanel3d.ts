// GP3-13 THE ERRAND AT THE SQUARE GATE: one Lantern Dark side panel (panelShell): the townsfolk's ask line, the items needed (bag count),
// a Hand in button. The thank-you note and the gift come as a toast. No rules here (errands.ts through GameAPI).
import type { ErrandView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import './boardPanel3d.css';
import { errandThanksText } from './errandText.ts';

export interface ErrandPanel {
  open(): Promise<void>;
  readonly el: HTMLElement;
}

export function createErrandPanel(h: {
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  errand(): Promise<ErrandView | null>;
  handIn(id: string): Promise<{ thanks: string; giftName: string; tickets?: number } | null>;
}): ErrandPanel {
  const shell = panelShell(h.ui, 'square-board-panel square-errand-panel', 'Errand');

  async function draw(): Promise<void> {
    const v = await h.errand();
    if (!v) {
      shell.body.replaceChildren(el('p', 'sb-note', 'Nobody needs a hand at the gate today. Thank you for all you did.'));
      return;
    }
    const reqs = el('div', 'sb-reqs');
    for (const a of v.ask) {
      const row = el('div', 'sb-req');
      row.append(el('span', 'sb-req-name', `${a.qty} x ${a.name}`), el('span', 'sb-req-have', `You have ${a.have}`));
      reqs.appendChild(row);
    }
    const btn = el('button', 'btn sb-handin', 'Hand in') as HTMLButtonElement;
    btn.disabled = !v.canHandIn;
    btn.style.minHeight = '44px';
    btn.onclick = async () => {
      btn.disabled = true;
      const r = await h.handIn(v.id);
      if (!r) {
        h.toast('You do not have everything yet.');
        await draw();
        return;
      }
      h.panels.close();
      h.toast(errandThanksText(r.thanks, r.giftName, r.tickets));
      // The multi-line form: the phone clamp (2 lines) would cut the gift line; this toast shows up to 5 (boardPanel3d.css .toast-long).
      document.querySelector('#ui .toast')?.classList.add('toast-long');
    };
    shell.body.replaceChildren(
      el('h3', 'sb-sub', `${v.name}, ${v.role}`),
      el('p', 'sb-note', v.askLine),
      reqs,
      el('p', 'sb-note', `In thanks: ${v.giftName}.`),
      btn,
    );
  }

  h.panels.add('squareErrand', shell.el);
  return {
    el: shell.el,
    async open() {
      shell.body.replaceChildren();
      h.panels.show('squareErrand');
      await draw();
    },
  };
}
