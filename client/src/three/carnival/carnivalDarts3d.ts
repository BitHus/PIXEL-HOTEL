// L2c THREE DARTS (the carnival's darts booth): DARTS 2.0 as a small card. Press on the board and swipe UP: the direction aims, the
// length is the power (sweet spot 0.7). Three darts make a round; the total is reported on the minigame bus (a booth may be listening).
// Rules: shared dartsAim.ts swipeToDart + pastimes.ts throwDartsAimed (the same throw as a tavern dartboard). The roll uses Math.random
// like the tavern board does; nothing is paid here. PC: Space / Enter throws a straight dart at the power the bar shows.
// FUN 19 Dec: a chalk line keeps THIS WEEK's best and the best ever (device prefs dartsBest / dartsWeek / dartsWeekBest; rules in
// shared minigameBests.ts; score only, no reward). Paid and free rounds both count: the score is the same throw.
import {
  CARNIVAL_DARTS_PER_ROUND, DART_RING_MIN, DART_SWEET_POWER, dartsBestLine, dartsEndLine, keyDartPower, recordBests, swipeToDart, throwDartsAimed, weekBestAt, type WeeklyBest,
} from '@pixel-hotel/shared';
import { loadPrefs, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { audio3d } from '../audio/audio3d.ts';
import { againButton, mayRestart, registerMinigame, reportMinigame } from './minigameBus.ts';

/** Score sets the distance from the centre. Aim and power set the direction on screen. */
export function dartMark(aim: { x: number; y: number }, power: number, score: number) {
  const dx = aim.x;
  const dy = DART_SWEET_POWER - aim.y * power;
  const distance = Math.hypot(dx, dy);
  const radius = (1 - score / 50) * 42;
  // A straight swipe at sweet power has no direction of error, but luck can still cost points.
  if (!distance) return { left: 50, top: 50 + radius };
  const scale = radius / distance;
  return { left: 50 + dx * scale, top: 50 + dy * scale };
}

export interface CarnivalDartsHooks {
  /** The device storage for the bests. Without it the bests last for the session. */
  storage?: SaveStorage;
  /** A toast line (a new best is said once). */
  toast?: (text: string) => void;
  /** The clock (ms); the week of a best is taken from it. */
  now?: () => number;
}

export function setupCarnivalDarts3d(ui: HTMLElement, panels: Panels, h: CarnivalDartsHooks = {}) {
  const shell = panelShell(ui, 'carnival-panel carnival-darts-panel', 'Three Darts');
  const now = h.now ?? Date.now;
  const prefs = h.storage ? loadPrefs(h.storage) : null;
  let best = prefs?.dartsBest ?? 0;
  let week: WeeklyBest | null = prefs && prefs.dartsWeek >= 0 ? { week: prefs.dartsWeek, best: prefs.dartsWeekBest } : null;
  const chalk = el('div', 'catalog-sub mug-chalk carn-darts-best');
  const showBest = (): void => {
    chalk.textContent = dartsBestLine(best, weekBestAt(week, now()));
  };
  const note = el('p', 'carn-line');
  const board = el('div', 'carn-board');
  board.setAttribute('role', 'button');
  board.setAttribute('aria-label', 'Dartboard. Press and swipe up to throw.');
  board.tabIndex = 0;
  const heart = el('div', 'carn-board-heart');
  const mark = el('div', 'carn-board-mark');
  board.append(heart, mark);
  const track = el('div', 'carn-power');
  const fill = el('div', 'carn-power-fill');
  const sweet = el('div', 'carn-power-sweet');
  sweet.style.bottom = `${Math.round(DART_SWEET_POWER * 100)}%`;
  track.append(fill, sweet);
  const row = el('div', 'carn-darts-row');
  row.append(board, track);
  const throws = el('div', 'carn-throws');
  throws.setAttribute('aria-live', 'polite');
  shell.body.append(chalk, note, row, throws);
  const again = el('button', 'btn', 'Throw again');
  again.type = 'button';
  const closeBtn = el('button', 'btn', 'Close');
  closeBtn.type = 'button';
  shell.strip.append(again, closeBtn);

  let thrown = 0;
  let total = 0;
  let id = -1;
  let x0 = 0;
  let y0 = 0;

  function cancelAim(): void {
    if (id >= 0 && board.hasPointerCapture?.(id)) board.releasePointerCapture(id);
    id = -1;
    showPower(null);
  }

  function reset(): void {
    cancelAim();
    thrown = 0;
    total = 0;
    throws.replaceChildren();
    mark.hidden = true;
    again.hidden = true;
    again.textContent = 'Throw again';
    note.textContent = `Press on the board and swipe up. ${CARNIVAL_DARTS_PER_ROUND} darts, the total counts.`;
    showBest();
  }

  function throwDart(aim: { x: number; y: number }, power: number): void {
    if (panels.open !== 'carnivalDarts' || thrown >= CARNIVAL_DARTS_PER_ROUND) return;
    const r = throwDartsAimed(aim, power, Math.random);
    thrown++;
    total += r.score;
    const hit = dartMark(aim, power, r.score);
    mark.hidden = r.score < DART_RING_MIN;
    mark.style.left = `${hit.left}%`;
    mark.style.top = `${hit.top}%`;
    audio3d.sfx(r.score >= 30 ? 'perfect' : 'place');
    throws.append(el('div', 'carn-throw', `Dart ${thrown}: ${r.text}`));
    if (thrown < CARNIVAL_DARTS_PER_ROUND) return;
    const after = recordBests(best, week, total, now());
    best = after.allTime;
    week = after.week;
    if (h.storage && (after.newAllTime || after.newWeek)) savePrefs(h.storage, { ...loadPrefs(h.storage), dartsBest: best, dartsWeek: week.week, dartsWeekBest: week.best });
    note.textContent = dartsEndLine(total, after);
    showBest();
    if (after.newAllTime) h.toast?.(`New best: ${total} points!`);
    reportMinigame('darts', total);
    againButton(again, 'darts', 'Throw again', true); // the next round takes a ticket (the booth offers it)
  }

  board.addEventListener('pointerdown', (e) => {
    if (id >= 0 || thrown >= CARNIVAL_DARTS_PER_ROUND) return;
    id = e.pointerId;
    x0 = e.clientX;
    y0 = e.clientY;
    board.setPointerCapture?.(id);
    e.preventDefault();
  });
  const showPower = (p: { power: number; sweet: boolean } | null): void => {
    fill.style.height = `${Math.round((p?.power ?? 0) * 100)}%`;
    track.classList.toggle('sweet', p?.sweet ?? false);
  };
  board.addEventListener('pointermove', (e) => {
    if (e.pointerId === id) showPower(swipeToDart(e.clientX - x0, e.clientY - y0));
  });
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (e.pointerId !== id) return;
    id = -1;
    const s = swipeToDart(e.clientX - x0, e.clientY - y0);
    showPower(null);
    if (!cancelled && s) throwDart(s.aim, s.power);
  };
  board.addEventListener('pointerup', (e) => end(e, false));
  board.addEventListener('pointercancel', (e) => end(e, true));
  // PC: a straight dart at a power that swings with the clock (press when the bar is near the mark). The bar shows it while the board has the
  // keyboard focus (:focus-visible, so not after a click or a touch); a swipe has the bar to itself.
  let swinging = false;
  const swing = (): void => {
    swinging = document.activeElement === board;
    if (id < 0) showPower(swinging && thrown < CARNIVAL_DARTS_PER_ROUND && board.matches(':focus-visible') ? keyDartPower(performance.now()) : null);
    if (swinging) requestAnimationFrame(swing);
  };
  board.addEventListener('focus', () => {
    if (swinging) return;
    swinging = true;
    requestAnimationFrame(swing);
  });
  board.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return; // a held key throws one dart, not all three
    throwDart({ x: 0, y: 1 }, keyDartPower(performance.now()).power);
  });
  again.addEventListener('click', () => {
    if (mayRestart('darts', thrown > 0)) reset();
  });
  closeBtn.addEventListener('click', () => panels.close());

  panels.add('carnivalDarts', shell.el, reset, cancelAim);
  registerMinigame('darts', () => panels.show('carnivalDarts'));
  return { open: (): void => panels.show('carnivalDarts') };
}
