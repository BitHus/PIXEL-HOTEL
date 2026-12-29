// THE CELLAR LEDGER card (R22-KITCHEN-2): the wall slate up close: every cask with how far it is, the beds and who waits upstairs.
import { el, textButton } from './dom.ts';
import { caskIconUrl, materialIconUrl } from './itemIcon.ts';
import { bedsLine, rowName, waitingLine, type Ledger } from './ledgerText.ts';
import { panelShell } from './panelShell.ts';
import './ledgerPanel.css';

export function createLedgerPanel(parent: HTMLElement, hooks: { openRack(uid: number, slot: number): void; upstairs(): void }) {
  const shell = panelShell(parent, 'workshop-panel ledger-panel', 'Cellar ledger');
  const line = (img: string, text: string): HTMLElement => {
    const d = el('div', 'ledger-line');
    const i = el('img');
    i.src = img;
    i.alt = '';
    d.append(i, el('span', '', text));
    return d;
  };
  let key = '';
  return {
    el: shell.el,
    update(l: Ledger): void {
      const next = JSON.stringify([l.rows.map((r) => [r.rackUid, r.slot, r.mugs, r.drink, r.say, r.value, r.fan, r.upstairs, r.packed]), l.beds, l.waiting, l.party]);
      if (next === key) return;
      key = next;
      const slate = el('div', 'ledger-slate');
      slate.append(el('div', 'ledger-line', l.party));
      for (const r of l.rows) {
        const b = el('button', `ledger-row tier-${r.tier}${r.best ? ' best' : ''}`);
        b.type = 'button';
        const img = el('img');
        img.src = caskIconUrl(r.drink, r.tier);
        img.alt = '';
        b.append(img, el('span', 'ledger-name', rowName(r)), el('span', 'ledger-say', r.say));
        b.append(el('span', 'ledger-value', r.value));
        if (r.fan) b.append(el('span', 'ledger-value', r.fan));
        if (r.packed) b.disabled = true;
        else b.addEventListener('click', r.upstairs ? hooks.upstairs : () => hooks.openRack(r.rackUid, r.slot));
        slate.append(b);
      }
      if (!l.rows.length) slate.append(el('div', 'ledger-empty', 'No cask is ripening. Fill one in the cellar.'));
      if (l.beds) slate.append(line(materialIconUrl('brown_cap'), bedsLine(l.beds)));
      const foot = el('div', 'ledger-foot');
      if (l.waiting) foot.append(el('span', '', waitingLine(l.waiting)));
      foot.append(textButton('Go upstairs', hooks.upstairs));
      shell.body.replaceChildren(slate, foot);
    },
  };
}
