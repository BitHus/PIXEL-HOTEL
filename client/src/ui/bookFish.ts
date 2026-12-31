// THE FISH BOOK (29 Dec 2026; rules in shared fishBook.ts): the Book's Fish tab. Seven pages of six cards, and a tap on a card opens that fish
// large over the page: turn it (three/game/fishViewer3d.ts), your biggest on a ruler, the Book's own facts. Not caught yet = its dark shape and
// one line where to go. A page that is full gets one short moment, keeps its gold frame and lets you see its fish in gold.
import {
  allFishRecords,
  bestFish,
  FISH_PAGES,
  fishHint,
  fishPageFound,
  fishPageFull,
  fishPageOf,
  fishTrophyProgress,
  fishWeightG,
  formatWeight,
  newlyFullPages,
  type BookEntry,
  type Player,
} from '@pixel-hotel/shared';
import { bookCardFacts, type BookFact } from './bookCardText.ts';
import { el, textButton } from './dom.ts';
import { rankName, setRank } from './rank.ts';
import './bookFish.css';

export type FishLook = 'real' | 'shadow' | 'gold';
export interface FishViewer {
  /** Shows a fish in `host` (`enter` = it was just opened: it swims in). False = something else was asked meanwhile. */
  show(host: HTMLElement, id: string, look: FishLook, enter: boolean): Promise<boolean>;
  turn(d: -1 | 1): void;
  stop(): void;
}

/** How long the moment of a full page plays (bookFish.css fish-hop and fish-gold). */
export const PAGE_MOMENT_MS = 2400;

export interface FishBookHost {
  frame: HTMLElement;
  card(e: BookEntry, p: Player, over: { status: string; open: () => void }): HTMLElement;
  pictureUrl(e: BookEntry): string;
  factList(facts: readonly BookFact[]): HTMLElement;
  /** 'Show on my card' and the like (empty = nothing). */
  extras(id: string, p: Player): HTMLElement[];
  redraw(): void;
  viewer?: () => Promise<FishViewer>;
  /** The sound of a full page. */
  pageFull?: () => void;
}

export interface FishBook {
  /** The page as nodes for the grid. */
  page(entries: readonly BookEntry[], p: Player): HTMLElement[];
  /** The Book was just opened: back to the pages, the one with news in front. */
  opened(p: Player): void;
  open(id: string): void;
  close(): void;
}

export function createFishBook(h: FishBookHost): FishBook {
  let at = 0;
  let player: Player | null = null;
  let entries: readonly BookEntry[] = [];
  let shown: string | null = null;
  let gold = false;
  /** Full pages whose moment has not been seen yet, and the one playing now. */
  const waiting = new Set<number>();
  let moment: { page: number; from: number } | null = null;
  let viewer: Promise<FishViewer | null> | null = null;

  const view = el('div', 'fish-view');
  view.hidden = true;
  h.frame.append(view);
  const entry = (id: string): BookEntry | undefined => entries.find((e) => e.id === id);
  const pageFull = (id: string): boolean => player !== null && fishPageFull(FISH_PAGES[fishPageOf(id)]!, player.seen);

  const close = (): void => {
    if (!shown) return;
    const was = shown;
    shown = null;
    view.hidden = true;
    view.replaceChildren();
    h.frame.classList.remove('fish-open');
    void viewer?.then((v) => shown === null && v?.stop());
    h.frame.querySelector<HTMLElement>(`.fish-card[data-fish="${was}"]`)?.focus({ preventScroll: true });
  };
  // Escape goes one step back: from the fish to its page; the next one closes the Book as always.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !shown || view.offsetParent === null) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }, true);

  const stage = el('div', 'fish-stage');
  const flat = el('img', 'fish-flat');
  flat.alt = '';
  flat.draggable = false;
  const render = (enter: boolean): void => {
    const id = shown;
    const e = id && entry(id);
    if (!id || !e || !player) return;
    const caught = player.seen[id] !== undefined;
    const look: FishLook = !caught ? 'shadow' : gold && pageFull(id) ? 'gold' : 'real';
    stage.classList.toggle('shadow', !caught);
    if (enter) {
      stage.classList.remove('live');
      flat.src = h.pictureUrl(e);
    }
    if (!h.viewer) return;
    // The flat picture stands in until the model is there, and stays when it cannot come.
    viewer ??= h.viewer().catch(() => null);
    void viewer
      .then((v) => (shown === id ? v?.show(stage, id, look, enter) : false))
      .then((ok) => ok && shown === id && stage.classList.add('live'))
      .catch(() => undefined);
  };

  const words = (e: BookEntry, p: Player): HTMLElement[] => {
    if (p.seen[e.id] === undefined) return [el('div', 'fish-hint', fishHint(e.id, p))];
    const out: HTMLElement[] = [];
    const best = bestFish(p, e.id);
    if (best) {
      const g = allFishRecords(p)[e.id]?.g || fishWeightG(e.id, best.cm);
      const big = el('div', 'fish-best');
      big.append(el('span', 'fish-best-label', 'Your biggest'), el('span', 'fish-best-cm', `${best.cm} / ${e.cm!.max} cm`), el('span', 'fish-best-g', g ? formatWeight(g) : ''));
      const rule = el('div', 'fish-rule');
      rule.style.setProperty('--at', `${(best.at * 100).toFixed(1)}%`);
      const won = fishTrophyProgress(p, e.id);
      if (won) rule.style.setProperty('--trophy', `${(((won.fromCm - e.cm!.min) / Math.max(1, e.cm!.max - e.cm!.min)) * 100).toFixed(1)}%`);
      rule.append(el('b'), el('i')); // the gold end of the ruler: a trophy for the wall from there
      const ends = el('div', 'fish-rule-ends');
      ends.append(el('span', '', `${e.cm!.min} cm`), el('span', '', `${e.cm!.max} cm`));
      out.push(big, rule, ends);
      if (won) out.push(el('div', `fish-trophy${won.short > 0 ? '' : ' won'}`, won.perfect ? `Perfect size: they grow no longer. Its trophy is yours.` : won.short > 0 ? `Trophy for your wall from ${won.fromCm} cm: ${won.short} cm to go` : 'You earned its trophy for your wall'));
    }
    out.push(h.factList(bookCardFacts(p, e).filter((f) => !['Best', 'Size', 'Next stamp'].includes(f.label)).map((f) => (f.label === 'Where' ? { ...f, value: fishHint(e.id, p) } : f))), ...h.extras(e.id, p));
    return out;
  };

  const text = el('div', 'fish-words');
  /** `enter` = just opened; else only the words follow the save (the fish keeps hanging in the player's hand). */
  const drawView = (enter: boolean): void => {
    const e = shown && entry(shown);
    if (!e || !player) return close();
    const p = player;
    text.replaceChildren(...words(e, p));
    if (!enter) return;
    const caught = p.seen[e.id] !== undefined;
    // Closing waits a tick: a click on a node that is gone mid-click reads as a tap outside the panel.
    const back = textButton('‹', () => setTimeout(close, 0), 'fish-back');
    back.setAttribute('aria-label', `Back to ${FISH_PAGES[fishPageOf(e.id)]!.name}`);
    const name = caught ? rankName('div', 'fish-name', e.name, e.id) : el('div', 'fish-name', 'Not caught yet');
    if (caught) setRank(name, e.id, e.rank);
    const top = el('div', 'fish-top');
    top.append(back, name);
    const turner = (d: -1 | 1): HTMLElement => {
      const b = textButton(d < 0 ? '↶' : '↷', () => void viewer?.then((v) => v?.turn(d)), `fish-turn ${d < 0 ? 'left' : 'right'}`);
      b.setAttribute('aria-label', d < 0 ? 'Turn left' : 'Turn right');
      return b;
    };
    const wrap = el('div', 'fish-stage-wrap');
    if (!stage.contains(flat)) stage.prepend(flat);
    wrap.append(stage);
    if (h.viewer) wrap.append(turner(-1), turner(1));
    if (h.viewer && caught && pageFull(e.id)) {
      const b = textButton(gold ? 'Own colours' : 'See in gold', () => {
        gold = !gold;
        b.textContent = gold ? 'Own colours' : 'See in gold';
        render(false);
      }, 'fish-gold-btn');
      wrap.append(b);
    }
    view.replaceChildren(top, wrap, text);
    view.hidden = false;
    h.frame.classList.add('fish-open');
    view.scrollTop = 0;
    render(true);
    back.focus({ preventScroll: true });
  };
  const open = (id: string): void => {
    if (fishPageOf(id) < 0) return;
    at = fishPageOf(id);
    shown = id;
    gold = false;
    drawView(true);
  };

  return {
    page(all, p) {
      entries = all;
      player = p;
      if (waiting.has(at)) {
        waiting.delete(at);
        moment = { page: at, from: performance.now() };
        h.pageFull?.();
      }
      const page = FISH_PAGES[at]!;
      const full = fishPageFull(page, p.seen);
      const flip = (d: -1 | 1): HTMLButtonElement => {
        const b = textButton(d < 0 ? '‹' : '›', () => {
          at = (at + d + FISH_PAGES.length) % FISH_PAGES.length;
          // A tick later, like Back.
          setTimeout(() => {
            h.redraw();
            h.frame.querySelector<HTMLElement>(d < 0 ? '.fish-flip.prev' : '.fish-flip.next')?.focus({ preventScroll: true });
          }, 0);
        }, `fish-flip ${d < 0 ? 'prev' : 'next'}`);
        b.setAttribute('aria-label', d < 0 ? 'Page before' : 'Next page');
        return b;
      };
      const box = el('section', `fish-page${full ? ' full' : ''}`);
      const since = moment?.page === at ? performance.now() - moment.from : PAGE_MOMENT_MS;
      if (since < PAGE_MOMENT_MS) {
        box.classList.add('now');
        // Coming back from a fish shows the page again, and that would start the animation again.
        setTimeout(() => box.classList.remove('now'), PAGE_MOMENT_MS - since);
        box.style.setProperty('--since', `${Math.round(since)}ms`); // a redraw in the middle goes on where it was
      }
      const title = el('div', 'fish-title');
      title.append(el('span', 'fish-title-name', page.name), el('span', 'fish-title-n', full ? 'Page full! Tap a fish to see it in gold' : `${fishPageFound(page, p.seen)} of ${page.fish.length} caught`));
      const bar = el('div', 'fish-bar-top');
      bar.append(flip(-1), title, flip(1));
      const cards = el('div', 'fish-cards');
      page.fish.forEach((id, i) => {
        const best = bestFish(p, id);
        const c = h.card(entry(id)!, p, { status: best ? `${best.cm} / ${entry(id)!.cm!.max} cm` : 'Caught', open: () => open(id) });
        const won = fishTrophyProgress(p, id);
        if (won && won.short === 0) c.classList.add('trophy');
        c.classList.add('fish-card');
        c.dataset.fish = id;
        c.style.setProperty('--i', String(i));
        cards.append(c);
      });
      const dots = el('div', 'fish-dots');
      dots.setAttribute('aria-hidden', 'true');
      FISH_PAGES.forEach((q, i) => dots.append(el('i', `${i === at ? 'on' : ''}${fishPageFull(q, p.seen) ? ' full' : ''}`.trim())));
      box.append(bar, cards, dots);
      if (shown) drawView(false);
      return [box];
    },
    opened(p) {
      close();
      for (const i of newlyFullPages(p.seen, p.bookOpenedAt)) waiting.add(i);
      const news = [...waiting][0] ?? FISH_PAGES.findIndex((q) => q.fish.some((id) => (p.seen[id]?.firstSeenAt ?? -Infinity) > p.bookOpenedAt));
      if (news >= 0) at = news;
    },
    open,
    close,
  };
}
