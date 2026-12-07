// K1 slice 6 WEEKLY CRAVINGS (3D): the chalkboard card on the bar's Menu tab (this week and the next two: one drink and one dish each;
// three rows on a phone, three columns on PC; no countdown) and a star on craved menu rows and order chips. Display only: the weeks come
// from GameAPI.getCravings, the craved ids of now from TavernView.craved, the pay from GuestOrder.craved (shared/src/cravings.ts).
import { guideEvent } from '../game/guideEvents3d.ts';
import { festivalLine, foundPairings, isCraved, marketNote, PAIRINGS, type CalendarWeek, type GameAPI, type WeekCravings, type WeeklyRoundUp } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { cravingHow, cravingLine, pairingsLine, weekLabel } from './commissionText.ts';
import type { TavernStore } from './tavernStore.ts';
import { stageOpen } from '../game/stageStore.ts';

const STAR = '★';

function star(): HTMLElement {
  const s = el('span', 'crave-star', STAR);
  s.title = 'Craved this week: pays 15% more';
  s.setAttribute('aria-label', 'craved this week');
  s.style.color = 'var(--gold, #feae34)';
  s.style.marginLeft = '4px';
  return s;
}

export function setupCravings3d(h: { api: GameAPI; store: TavernStore }) {
  let board: { open: boolean; fromRank: number; weeks: WeekCravings[] } | null = null;
  let week = -1;
  const load = async (): Promise<void> => {
    board = await h.api.getCravings();
    week = board.weeks[0]?.week ?? -1;
  };
  void load();

  // D-TR7 + EE6: the calendar wall (festivals per week) and last week's round-up line, read once per week.
  let cal: { weeks: CalendarWeek[]; roundUp: WeeklyRoundUp } | null = null;
  let calWeek = -2;
  const refreshCalendar = (card: HTMLElement): void => {
    const paint = (): void => {
      if (!cal) return;
      const up = card.querySelector<HTMLElement>('.craving-roundup');
      if (up) up.textContent = cal.roundUp.line;
      for (const w of cal.weeks) {
        const c = card.querySelector<HTMLElement>(`.craving-week[data-week="${w.week}"]`);
        if (!c || c.querySelector('.craving-fest')) continue;
        for (const f of w.festivals) c.append(el('div', 'catalog-sub craving-fest', festivalLine(f)));
      }
    };
    if (calWeek === week) return paint();
    calWeek = week;
    void h.api
      .getTavernCalendar()
      .then((r) => {
        cal = r;
        paint();
      })
      .catch(() => undefined);
  };

  // GP3-10: the found pairings line, read from Player.seen (one read at a time; never names an unfound pair).
  let pairsBusy = false;
  const refreshPairs = (card: HTMLElement): void => {
    if (pairsBusy) return;
    pairsBusy = true;
    void h.api
      .getPlayer()
      .then((p) => {
        const line = card.querySelector<HTMLElement>('.craving-pairs');
        if (line) line.textContent = pairingsLine(foundPairings(p.seen), PAIRINGS.length);
      })
      .catch(() => undefined)
      .finally(() => {
        pairsBusy = false;
      });
  };

  /** The chalkboard above the Menu list + stars on craved rows (tavernPanels decorateMenu). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    // A new week since the last read: read again (cheap, pure on the API side).
    if (board && board.weeks[0] && Date.now() >= board.weeks[0].startMs + 7 * 86_400_000) void load();
    if (!board) return void load().then(() => decorateMenu(panel));
    // STAGED DISCOVERY: the chalkboard (and the stars) wait until the cravings are open (game/stageStore.ts).
    if (!stageOpen('cravings')) {
      panel.querySelector('.craving-board')?.remove();
      return;
    }
    let card = panel.querySelector<HTMLElement>('.craving-board');
    if (!card) {
      card = el('div', 'craving-board');
      list.parentElement.insertBefore(card, list);
    }
    const key = `${week}:${board.open}`;
    if (card.dataset.key !== key) {
      card.dataset.key = key;
      const cols = el('div', 'renown-cards craving-weeks');
      board.weeks.forEach((w, i) => {
        const c = el('div', `renown-card craving-week${i === 0 && board!.open ? ' now' : ''}`);
        c.dataset.week = String(w.week);
        c.append(el('div', 'catalog-name', weekLabel(i)), el('div', 'renown-unlock', cravingLine(w)));
        cols.append(c);
      });
      const note = marketNote(week); // I5: one calm weekly line, no price, no timer
      card.replaceChildren(el('div', 'catalog-name', 'Cravings'), el('div', 'catalog-sub craving-roundup'), el('div', 'catalog-sub', cravingHow(board.open, board.fromRank)), cols,
        ...(note ? [el('div', 'catalog-sub craving-market', `At the market this week: ${note.good} is up front at ${note.stall}.`)] : []),
        el('div', 'catalog-sub craving-pairs'));
    }
    refreshPairs(card);
    refreshCalendar(card);
    guideEvent('craving_seen');
    const craved = h.store.view.craved ?? [];
    for (const row of panel.querySelectorAll<HTMLElement>('.menu-row[data-item]')) {
      const want = isCraved(row.dataset.item!, craved);
      const name = row.querySelector('.catalog-name');
      const has = name?.querySelector('.crave-star');
      if (want && name && !has) name.append(star());
      else if (!want && has) has.remove();
    }
  };

  /** Stars on order chips whose order is craved (after the strip synced). */
  const decorateStrip = (ui: HTMLElement): void => {
    if (!stageOpen('cravings')) return;
    for (const chip of ui.querySelectorAll<HTMLElement>('.orders-chip[data-guest]')) {
      const g = h.store.view.guests.find((x) => String(x.id) === chip.dataset.guest);
      const want = (g?.order?.craved ?? 0) > 0;
      const has = chip.querySelector('.crave-star');
      if (want && !has) {
        const s = star();
        s.style.position = 'absolute';
        s.style.top = '-4px';
        s.style.right = '-2px';
        s.style.marginLeft = '0';
        chip.append(s);
      } else if (!want && has) has.remove();
    }
  };

  return { decorateMenu, decorateStrip };
}
