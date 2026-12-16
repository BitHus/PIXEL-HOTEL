// K1 slice 3 THE TAVERN NIGHT (3D): the bell (a row in the bar's Menu panel; the HUD's OPEN sign held), the time left under the sign,
// "Last round!", a warm light that swells over the tavern while the night runs, and the NIGHT CARD (one panelShell panel) at the end.
// Every number comes from the GameAPI (TavernView.night / nightCard / nightRestMs); the rules are shared/src/tavernNight.ts.
import * as THREE from 'three';
import { NIGHT_LAST_ROUND_MS, NIGHT_MS, RUSH_MS, RUSH_TARGET, canReplayRush, openingRush, replayRush, serveRushRound, type RushRound, type FurnitureItem, type GameAPI, type NightFix } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { catchSupper } from '../game/catchSupper.ts';
import { hex, U } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { bellLine, bellRefusedText, bestSeatName, clockText, nightCardRows, nightEndText, nightWhyRows, whyFixLabel, whyRefillText } from './nightText.ts';
import type { TavernStore } from './tavernStore.ts';
import { signatureNightRows } from './signature3d.ts';
import { nightGoals } from './nightGoals.ts';

export interface Night3dHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  room: RoomView3d;
  scene: THREE.Scene;
  /** The HUD chip under the OPEN sign (null = no night). */
  setChip(leftMs: number | null, lastRound: boolean, rush?: string | null): void;
}

/** The warm night light at full swell (intensity of one point light over the room). */
const NIGHT_GLOW = 14;

/** A second read in the same simulation tick mustn't move the deadline later. */
export function nightDeadline(previous: number | null, readAt: number, leftMs: number | undefined): number | null {
  if (leftMs === undefined) return null;
  return Math.min(previous ?? Infinity, readAt + leftMs);
}

export function rushScore(rush: RushRound | null, left: number | null): string | null {
  if (!rush || left === null) return null;
  const elapsed = NIGHT_MS - left - rush.startMs;
  const { served, finishedMs } = rush.attempt;
  // Even a winning delivery at exactly 1:30 gets three seconds of confirmation.
  if (finishedMs !== null) return elapsed < Math.max(RUSH_MS, finishedMs + 3000) ? `✓ ${clockText(finishedMs)}` : null;
  return elapsed <= RUSH_MS ? `${served}/${RUSH_TARGET} · ${clockText(RUSH_MS - elapsed)}` : null;
}

export function setupNight3d(ui: HTMLElement, h: Night3dHooks) {
  const { api, store, panels, toast } = h;
  /** When the store last read the night (ms, Date.now): the chip counts down locally between reads. */
  let readAt = Date.now();
  let deadline = nightDeadline(null, readAt, store.view.night?.leftMs);
  let here = true;
  let cardWanted = store.view.nightCard !== null || store.view.night !== null;
  // Only score nights whose start we witnessed. A reload has no delivery history.
  let rush: RushRound | null = null;
  /** RUN 3D-5 #17: the tavern's pieces as last seen there, so the card names the best seat also when it opens in another room. */
  let tavernItems: readonly FurnitureItem[] | null = null;
  const inTavern = (): boolean => h.room.room.kind === 'shop';
  const keepTavernItems = (): void => {
    if (inTavern()) tavernItems = [...h.room.items];
  };

  // The night card: one panel, a list of rows and a Close button; closing forgets the card (GameAPI closeNightCard).
  const shell = panelShell(ui, 'night-card-panel', 'Tavern night');
  const list = el('div', 'catalog-list night-card');
  const end = el('div', 'catalog-sub');
  shell.body.append(end, list);
  const close = el('button', 'btn', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => panels.close());
  shell.strip.append(close);
  panels.add('night', shell.el, undefined, () => {
    cardWanted = false;
    void api.closeNightCard().then(() => store.refresh());
  });
  const showCard = (): void => {
    const card = store.view.nightCard;
    if (!card) return;
    keepTavernItems();
    const seatName = card.bestSeat ? bestSeatName(card.bestSeat.uid, inTavern() ? h.room.items : [], tavernItems) : null;
    const goals = nightGoals(card);
    const achieved = goals.filter(({ count, target }) => count >= target).length;
    const opening = rush?.opening ?? rush?.attempt;
    end.textContent = `${nightEndText(card)} Night goals: ${achieved}/${goals.length}`;
    list.replaceChildren(
      ...(opening ? [el('div', 'night-row', opening.finishedMs === null
        ? `Opening rush · ${opening.served}/${RUSH_TARGET} served`
        : `✓ Opening rush · ${RUSH_TARGET}/${RUSH_TARGET} in ${clockText(opening.finishedMs)}`)] : []),
      ...(rush?.opening ? [el('div', 'night-row', rush.bestMs === null
        ? `Last rush · ${rush.attempt.served}/${RUSH_TARGET} served`
        : `Fastest rush tonight · ${clockText(rush.bestMs)}`)] : []),
      ...goals.map(({ label, count, target }) => {
        const row = el('div', 'night-row');
        row.append(el('span', 'night-k', label), el('span', 'night-v', `${count >= target ? '✓ ' : ''}${count}/${target}`));
        return row;
      }),
      ...nightCardRows(card, seatName).filter(([k]) => !goals.some(({ label }) => label === k)).map(([k, v]) => {
        const row = el('div', 'night-row');
        row.append(el('span', k.startsWith('of it') ? 'night-k sub' : 'night-k', k), el('span', 'night-v', v));
        return row;
      }),
      // 2.7 WHY LINES: one sentence each, with a one-tap fix where there is one.
      ...nightWhyRows(card).map((line) => {
        const row = el('div', `night-why night-why-${line.kind}`);
        row.append(el('span', 'night-why-text', line.text));
        if (line.fix) {
          const fix = line.fix;
          const b = el('button', 'btn small night-why-fix', whyFixLabel(fix));
          b.type = 'button';
          b.addEventListener('click', () => void runFix(fix, b));
          row.append(b);
        }
        return row;
      }),
      // D-TR6: the house signature dish (signature3d.ts; none = no line).
      ...signatureNightRows(store.view.signature),
    );
    panels.show('night');
  };
  /** A why line's fix: refills right here (the card stays), seats open the catalog, prices the bar's Menu panel. */
  async function runFix(fix: NightFix, b: HTMLButtonElement): Promise<void> {
    if (fix === 'refill_taps' || fix === 'refill_stash') {
      b.disabled = true;
      const checkRefill = fix === 'refill_stash' ? catchSupper.watchRefill(() => store.inv.materials) : null;
      const moved = await api.refillAll(fix === 'refill_taps' ? 'taps' : 'stash');
      toast(whyRefillText(fix, moved));
      if (moved <= 0) b.disabled = false;
      await store.refresh();
      checkRefill?.(moved);
      return;
    }
    panels.show(fix === 'add_seats' ? 'catalog' : 'menu');
  }

  // The warm light: one point light over the middle of the tavern, eased up while a night runs.
  const glow = new THREE.PointLight(hex('orange'), 0, 16, 1.2);
  const placeGlow = (): void => void glow.position.set(h.room.room.w / U / 2, 3.2, h.room.room.h / U / 2);
  placeGlow();
  h.scene.add(glow);

  const leftNow = (): number | null => deadline === null ? null : Math.max(0, deadline - Date.now());
  const drawChip = (): void => {
    const n = store.view.night;
    const left = here ? leftNow() : null;
    h.setChip(left, n?.lastRound === true || (left !== null && left <= NIGHT_LAST_ROUND_MS), rushScore(rush, left));
  };

  /** The bell row at the top of the bar's Menu panel (tavernPanels decorateMenu). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list2 = panel.querySelector('.catalog-list');
    if (!list2?.parentElement) return;
    let row = panel.querySelector<HTMLElement>('.night-bell');
    if (!row) {
      row = el('div', 'night-bell');
      const b = el('button', 'btn small', 'Ring the bell');
      b.type = 'button';
      b.addEventListener('click', () => {
        if (b.dataset.action !== 'replay') return void ring();
        const left = leftNow();
        if (!rush || left === null || !inTavern()) return;
        const next = replayRush(rush, NIGHT_MS - left);
        if (next === rush) {
          decorateMenu(panel);
          toast('Too close to last round for another race.');
          return;
        }
        rush = next;
        panels.close();
        drawChip();
        toast(`Serve ${RUSH_TARGET} orders in ${RUSH_MS / 1000} seconds!`);
      });
      row.append(b, el('span', 'catalog-sub night-bell-line'));
      list2.parentElement.insertBefore(row, list2);
    }
    const n = store.view.night;
    const bell = row.querySelector('button')!;
    const left = leftNow();
    const rest = Math.max(0, store.view.nightRestMs - Math.max(0, Date.now() - readAt));
    const replay = rush !== null && left !== null && !n?.lastRound && canReplayRush(rush, NIGHT_MS - left);
    bell.hidden = n !== null && !replay;
    bell.disabled = !replay && (n !== null || rest > 0);
    bell.dataset.action = replay ? 'replay' : 'bell';
    bell.textContent = replay ? 'Race again' : 'Ring the bell';
    const best = rush?.bestMs;
    row.querySelector('.night-bell-line')!.textContent = replay
      ? `Serve ${RUSH_TARGET} in ${RUSH_MS / 1000}s. ${best == null ? 'Try another rush!' : 'Beat ' + clockText(best) + '!'}`
      : bellLine(n ? { leftMs: left ?? n.leftMs, lastRound: n.lastRound } : null, rest);
  };

  async function ring(): Promise<void> {
    const r = await api.ringBell();
    if (!r.ok) {
      toast(bellRefusedText(r.reason, r.restMs));
      return;
    }
    toast(`Opening rush! Serve ${RUSH_TARGET} orders in ${RUSH_MS / 1000} seconds. Guests arrive twice as often.`);
    await store.refresh();
  }

  store.onChange(() => {
    readAt = Date.now();
    deadline = nightDeadline(deadline, readAt, store.view.night?.leftMs);
    // Catch-up after a long pause can deliver the card without a night-end event.
    if (store.view.night) cardWanted = true;
    drawChip();
    if (cardWanted && store.view.nightCard && panels.open !== 'night') showCard();
  });

  return {
    ring: () => void ring(),
    served(): void {
      const left = leftNow();
      if (!rush || left === null || rush.attempt.finishedMs !== null) return;
      rush = serveRushRound(rush, NIGHT_MS - left);
      drawChip();
    },
    decorateMenu,
    /** A 'night' event from the tavern clock. */
    event(phase: 'start' | 'last_round' | 'end'): void {
      audio3d.night(phase);
      if (phase === 'start') rush = openingRush();
      if (phase === 'last_round') toast('Last round! No new guests now; those finishing may order once more.');
      if (phase === 'end') cardWanted = true;
      void store.refresh();
    },
    enter(): void {
      here = true;
      keepTavernItems();
      placeGlow();
      glow.visible = true;
      drawChip();
    },
    leave(): void {
      keepTavernItems(); // still the tavern's view: the room switch calls leave before it draws the next room
      here = false;
      glow.visible = false;
      drawChip();
    },
    /** Every frame: the light eases toward its goal. */
    update(dt: number): void {
      const goal = store.view.night && here ? NIGHT_GLOW : 0;
      glow.intensity += (goal - glow.intensity) * Math.min(1, dt * 1.5);
    },
    /** About once a second: the chip and the bell line count down. */
    tick(): void {
      drawChip();
      if (panels.open === 'menu') {
        const p = document.querySelector<HTMLElement>('.night-bell')?.closest<HTMLElement>('.panel');
        if (p) decorateMenu(p);
      }
    },
  };
}
