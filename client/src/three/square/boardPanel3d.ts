// CS2 THE SQUARE'S NOTICE BOARD (docs/PLAN-CASTLE-SQUARE.md 0, 5.6): one Lantern Dark side panel (panelShell, one panel at a time): this week's
// and next week's cravings (the tavern chalkboard's rotation), your open commission requests (read only: handed in at your tavern's board),
// and the house rules. Nothing to buy, nothing timed. No rules here.
import { RENOWN_RANKS, type SquareBoard } from '@pixel-hotel/shared';
import { renownLock } from '../game/lockText.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import './boardPanel3d.css';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface BoardPanel {
  open(): Promise<void>;
  readonly el: HTMLElement;
}

export function createBoardPanel(h: { ui: HTMLElement; panels: Panels; board(): Promise<SquareBoard>; renown(): Promise<number> }): BoardPanel {
  const shell = panelShell(h.ui, 'square-board-panel', 'Notice board');

  async function draw(): Promise<void> {
    const [b, renown] = await Promise.all([h.board(), h.renown()]);
    const rankLock = (rank: number): string => renownLock(renown, RENOWN_RANKS.find((k) => k.rank === rank)?.renown ?? 0).locked;
    const sub = (t: string): HTMLElement => el('h3', 'sb-sub', t);
    const weeks = el('div', 'sb-weeks');
    for (const w of b.weeks) {
      const card = el('div', 'sb-week');
      card.append(el('span', 'sb-week-label', w.label), el('span', 'sb-week-item', w.drink), el('span', 'sb-week-item', w.dish));
      weeks.appendChild(card);
    }
    const craveNote = el(
      'p',
      'sb-note',
      b.cravingsOpen ? 'Your guests crave these. A craved drink or dish pays a little more.' : `Guests ask for these later: ${rankLock(b.cravingFromRank)}`,
    );
    const reqs = el('div', 'sb-reqs');
    if (!b.commissionsOpen) reqs.appendChild(el('p', 'sb-note', `Requests come later: ${rankLock(b.commissionFromRank)}`));
    else if (b.requests.length === 0) reqs.appendChild(el('p', 'sb-note', EMPTY_LINES.board));
    else
      for (const r of b.requests) {
        const row = el('div', `sb-req${r.filled ? ' done' : ''}`);
        row.append(el('span', 'sb-req-name', `${r.qty} x ${r.name}`), el('span', 'sb-req-have', r.filled ? '✓ Handed in' : `You have ${r.have}`));
        reqs.appendChild(row);
      }
    if (b.commissionsOpen) reqs.appendChild(el('p', 'sb-note', stageLockLine('commissions') ?? 'Hand them in at the board in your tavern.'));
    const rules = el('ul', 'sb-rules');
    for (const r of b.rules) rules.appendChild(el('li', '', r));
    shell.body.replaceChildren(sub('Cravings'), weeks, craveNote, sub('Requests'), reqs, sub('House rules'), rules);
  }

  h.panels.add('squareBoard', shell.el);
  return {
    el: shell.el,
    async open() {
      shell.body.replaceChildren();
      h.panels.show('squareBoard');
      await draw();
    },
  };
}
