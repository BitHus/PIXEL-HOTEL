// L2c: the carnival's two cards (Lantern Dark side panels, 44 px targets): the GAME BOOTH card (what the game is, what a round needs
// for a prize token, the ticket cost, Play) and the PRIZE TENT card (the odds of one roll, shown BEFORE any token is spent; Draw).
// Everything shown comes from GameAPI.getCarnival; Play and Draw are one GameAPI call each (carnival3d.ts). No rules here.
import {
  carnivalBestLine, getCarnivalBooth, getClothing, getFurnitureType, getMaterialType, type CarnivalGameId, type CarnivalPrize, type CarnivalView, type ClawView, type MaterialId, type Rank,
} from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { clawBlock, clawTriesLine, oddsLine, playBlock, prizeLineParts, ticketsLine, tokensLine } from './carnivalText.ts';
import './carnival3d.css';

export interface CarnivalPanelsHooks {
  ui: HTMLElement;
  panels: Panels;
  view(): Promise<CarnivalView>;
  claw(): Promise<ClawView>;
  /** FUN 19 Dec: the device best of a game (score only); without it the booth card shows no 'Your best' line. */
  best?(game: CarnivalGameId): number;
  /** Play was pressed at this booth (the caller takes the ticket through the GameAPI and opens the game). */
  play(boothId: string): void;
  /** Draw was pressed: one GameAPI call; null = refused (the caller already said why). */
  draw(): Promise<{ prize: CarnivalPrize; spare: boolean } | null>;
}

/** A prize's display name. */
export function prizeName(p: CarnivalPrize): string {
  if (p.kind === 'gems') return `${p.qty} gems`;
  if (p.kind === 'furniture') return getFurnitureType(p.id).name;
  if (p.kind === 'clothing') return getClothing(p.id)?.name ?? p.id;
  return getMaterialType(p.id as MaterialId).name;
}

const button = (text: string, cls = 'btn'): HTMLButtonElement => {
  const b = el('button', cls, text);
  b.type = 'button';
  return b;
};

export function createCarnivalPanels(h: CarnivalPanelsHooks) {
  const { panels } = h;

  // ---------- the game booth card ----------
  const booth = panelShell(h.ui, 'carnival-panel carnival-booth-panel', 'Game booth');
  const who = el('div', 'carn-who');
  const blurb = el('p', 'carn-line');
  const win = el('p', 'carn-line carn-win');
  const mine = el('p', 'carn-line carn-best');
  const have = el('p', 'carn-line carn-have');
  const fair = el('p', 'carn-note', 'Win a prize token for the Prize Tent. No gems are paid out here.');
  booth.body.append(who, blurb, win, mine, have, fair);
  const playBtn = button('Play');
  const boothClose = button('Close');
  booth.strip.append(playBtn, boothClose);
  let boothId = '';
  let drawId = 0;
  async function drawBooth(): Promise<void> {
    playBtn.disabled = true;
    const request = ++drawId;
    const game = getCarnivalBooth(boothId)?.game;
    const [v, claw] = await Promise.all([h.view(), game === 'claw' ? h.claw() : null]);
    if (request !== drawId) return;
    const b = v.booths.find((x) => x.id === boothId);
    if (!b) return;
    booth.title.textContent = b.name;
    who.textContent = `${b.keeper} keeps this booth.`;
    blurb.textContent = b.blurb;
    win.textContent = b.winLine;
    const bestLine = game && h.best ? carnivalBestLine(game, h.best(game)) : null;
    mine.textContent = bestLine ?? '';
    mine.hidden = bestLine === null;
    const block = playBlock(v, boothId);
    const clawProblem = claw && clawBlock(claw);
    have.textContent = block ?? ticketsLine(v.tickets);
    if (claw) have.textContent += ` ${clawTriesLine(claw)}`;
    if (clawProblem && claw && claw.free + claw.tokens > 0) have.textContent += ` ${clawProblem}`;
    playBtn.disabled = !!(block || clawProblem);
    playBtn.textContent = `Play (${v.ticketsPerGame} ticket${v.ticketsPerGame === 1 ? '' : 's'})`;
  }
  playBtn.addEventListener('click', () => {
    if (!playBtn.disabled) h.play(boothId);
  });
  boothClose.addEventListener('click', () => panels.close());
  panels.add('carnivalBooth', booth.el, () => void drawBooth());

  // ---------- the prize tent card ----------
  const prize = panelShell(h.ui, 'carnival-panel carnival-prize-panel', 'Prize Tent');
  const pWho = el('div', 'carn-who');
  const pHave = el('p', 'carn-line carn-have');
  const oddsHead = el('h3', 'carn-sub', 'Prize odds');
  const odds = el('div', 'carn-odds');
  const pFair = el('p', 'carn-note', 'A rank is drawn first, then a prize. Duplicates become spares.');
  const result = el('div', 'carn-result');
  result.setAttribute('aria-live', 'polite');
  prize.body.append(pWho, pHave, oddsHead, odds, pFair, result);
  const drawBtn = button('Draw (1 token)');
  const prizeClose = button('Close');
  prize.strip.append(drawBtn, prizeClose);
  let busy = false;
  async function drawPrize(): Promise<void> {
    const v = await h.view();
    prize.title.textContent = v.prizeBooth.name;
    pWho.textContent = `${v.prizeBooth.keeper} minds the prizes.`;
    pHave.textContent = v.gate.open ? tokensLine(v.tokens) : v.gate.line;
    odds.replaceChildren(
      ...v.odds.map((row) => {
        const o = oddsLine(row);
        const line = el('div', 'carn-odds-row');
        const head = el('div', 'carn-odds-head');
        head.append(rarityNameEl(o.rank, row.rank as Rank), el('span', 'carn-odds-chance', o.chance));
        line.append(head, el('div', 'carn-odds-kinds', o.kinds));
        return line;
      }),
    );
    drawBtn.disabled = busy || !v.prizeBooth.canDraw;
  }
  drawBtn.addEventListener('click', () => {
    if (drawBtn.disabled || busy) return;
    busy = true;
    drawBtn.disabled = true;
    void h.draw().then((r) => {
      busy = false;
      if (r) {
        const name = prizeName(r.prize);
        // The name once, in its rank colour, inside the sentence (was: the sentence, then the name again in brackets).
        const [before, named, after] = prizeLineParts(r.prize, name, r.spare);
        result.replaceChildren(el('span', '', before), ...(named ? [rarityNameEl(named, r.prize.rank)] : []), el('span', '', after));
      }
      void drawPrize();
    });
  });
  prizeClose.addEventListener('click', () => panels.close());
  panels.add('carnivalPrize', prize.el, () => {
    result.replaceChildren();
    void drawPrize();
  });

  return {
    openBooth(id: string): void {
      boothId = id;
      if (panels.open === 'carnivalBooth') void drawBooth();
      else panels.show('carnivalBooth');
    },
    openPrizes(): void {
      panels.show('carnivalPrize');
    },
    refresh(): void {
      if (panels.open === 'carnivalBooth') void drawBooth();
      if (panels.open === 'carnivalPrize') void drawPrize();
    },
  };
}

export type CarnivalPanels = ReturnType<typeof createCarnivalPanels>;
