// K1 slice 3 THE TAVERN NIGHT (3D): the bell (a row in the bar's Menu panel; the HUD's OPEN sign held), the time left under the sign,
// "Last round!", a warm light that swells over the tavern while the night runs, and the NIGHT CARD (one panelShell panel) at the end.
// Every number comes from the GameAPI (TavernView.night / nightCard / nightRestMs); the rules are shared/src/tavernNight.ts.
import * as THREE from 'three';
import { getMaterialType, NIGHT_QUIET_LINE, nightBestSold, nightGuest, nightPlate, regularLook, regularOf, type Guest, type NightCard, type NightPlate, type MaterialId, MIXED_ROUND_ENABLED, NIGHT_GOALS_ENABLED, NIGHT_LAST_ROUND_MS, NIGHT_MS, RUSH_REMATCH_ENABLED, RUSH_MS, RUSH_TARGET, canReplayRush, openingRush, replayRush, serveRushRound, type RushRound, type GameAPI, type NightFix } from '@pixel-hotel/shared';
import { actionKey, el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast, ToastAction } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { carryMenuAction } from './carryMenu.ts';
import { refillWords, tillRefill } from './quickRefill.ts';
import { disposeThumbs, thumbOfLook } from '../charMaker/thumbs3d.ts';
import { lookOf, type Look } from '../people/look3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { hatchStocked } from './hatchStocked.ts';
import { catchSupper } from '../game/catchSupper.ts';
import { hex, U } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { type IconName, pixelIconUrl } from '../../ui/pixelIcons.ts';
import { crateLine, bellLine, bellRefusedText, clockText, nightCardRows, nightEndText, nightWhyRows, whyFixLabel, whyRefillText } from './nightText.ts';
import type { TavernStore } from './tavernStore.ts';
import { MIXED_MS, mixedOffer, mixedServed, mixedStep, matchesInvitation, type MixedRound } from './mixedRound.ts';
import { nightGoals } from './nightGoals.ts';
import './nightSummary.css';

export interface Night3dHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  room: RoomView3d;
  scene: THREE.Scene;
  bagChanged(): void;
  menuIds(): readonly MaterialId[];
  planGuest(): { id: string; label: string } | null | undefined;
  openRegulars(guestId: string, button: HTMLButtonElement): void;
  /** The bar's menu, on its Menu tab. */
  openMenu(): void;
  /** The guest as drawn in the room (clothes and season included). */
  guestLook(g: Guest): Look;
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

export function nightBadge(rush: RushRound | null, mixed: MixedRound | null, left: number | null): string | null {
  if (left === null) return null;
  if (mixed?.phase === 'active') return mixedServed(mixed) + '/2 - ' + clockText(MIXED_MS - mixed.startLeft + left);
  // A fast win can leave time on the old rush clock. Only show a later replay.
  if (!mixed || (rush && NIGHT_MS - rush.startMs < mixed.startLeft)) return rushScore(rush, left);
  if (mixed.phase === 'won' && mixed.finishedMs !== undefined) {
    const sinceWin = mixed.startLeft - mixed.finishedMs - left;
    if (sinceWin >= 0 && sinceWin < 3000) return '2/2 ✓ ' + clockText(mixed.finishedMs);
  }
  return null;
}

/** CALM NIGHT: `enabled` = the RUSH_REMATCH_ENABLED kill switch (off = no "Race again", no hold-OPEN rematch, no hint toast). */
export function rushReplayReady(rush: RushRound | null, left: number | null, last: boolean, enabled = RUSH_REMATCH_ENABLED): boolean {
  return enabled && !last && rush !== null && left !== null && canReplayRush(rush, NIGHT_MS - left);
}

export function rushCardRows(rush: RushRound | null, includeBest = true): string[] {
  if (!rush) return [];
  const result = (label: string, { served, finishedMs }: RushRound['attempt']) =>
    finishedMs === null
      ? `${label} · ${served}/${RUSH_TARGET} served`
      : `✓ ${label} · ${served}/${RUSH_TARGET} in ${clockText(finishedMs)}`;
  const rows = [result('Opening rush', rush.opening ?? rush.attempt)];
  if (rush.opening) {
    rows.push(result('Last rush', rush.attempt));
    if (includeBest && rush.bestMs !== null) rows.push(`Fastest rush tonight · ${clockText(rush.bestMs)}`);
  }
  return rows;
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
  let mixed: MixedRound | null = null;
  let invited = false;
  // R22-TAV-1: what we saw each guest get this night, and how they looked. Not saved: after a reload the card says less, never something untrue.
  let plates: NightPlate[] = [];
  const looks = new Map<number, Look>();
  let offered: MixedRound | null = null;
  const targets = (round: MixedRound) => [
    ...round.tickets.map(t => getMaterialType(t.item).name),
    ...(round.pendingDrinkDishGuestId !== undefined ? ['next drink'] : []),
  ].join(' + ');
  const inTavern = (): boolean => h.room.room.kind === 'shop';

  // The night card: one panel, a list of rows and a Close button; closing forgets the card (GameAPI closeNightCard).
  const shell = panelShell(ui, 'night-card-panel', 'Tavern night');
  const list = el('div', 'catalog-list night-card');
  const end = el('div', 'catalog-sub');
  shell.body.append(list);
  const close = el('button', 'btn', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => panels.close());
  shell.strip.append(close);
  panels.add('night', shell.el, undefined, () => {
    cardWanted = false;
    void api.closeNightCard().then(() => store.refresh());
  });
  /** R21-TR-4 BEST SOLD TONIGHT: one row, at most four pictures with their count; null on a night that sold nothing. */
  const bestSoldRow = (sold: Record<string, number> | undefined): HTMLElement | null => {
    const best = nightBestSold(sold);
    if (best.length === 0) return null;
    const row = el('div', 'night-sold');
    const items = el('div', 'night-sold-items');
    for (const { item, count } of best) {
      const name = getMaterialType(item).name;
      const cell = el('span', 'night-sold-item');
      cell.title = `${name}: ${count} sold`;
      const img = el('img', 'night-sold-icon');
      img.src = materialIconUrl(item);
      img.alt = name;
      img.draggable = false;
      cell.append(img, el('span', 'night-sold-n', `×${count}`));
      items.append(cell);
    }
    row.append(el('div', 'night-k', 'Best sold tonight'), items);
    return row;
  };
  /** V8: the evening chest this night earned, and where it waits. */
  const crateRow = (tier: NightCard['crate']): HTMLElement | null => {
    if (!tier) return null;
    const row = el('div', 'night-crate');
    const img = el('img', 'night-crate-icon');
    img.src = pixelIconUrl(`surprise_chest_${tier}` as IconName);
    img.alt = '';
    img.draggable = false;
    row.append(img, el('span', '', crateLine(tier)));
    return row;
  };
  /** R22-TAV-1: the card opens with one guest of tonight (face, name, their line, what they had); a night without guests gets one mild line. */
  const guestRow = (card: NightCard): HTMLElement | null => {
    const g = nightGuest(card, plates);
    if (!g) return card.served > 0 || nightBestSold(card.sold, 1).length > 0 ? null : el('div', 'night-guest night-guest-quiet', NIGHT_QUIET_LINE);
    const row = el('div', 'night-guest');
    const regular = regularOf(g.regular);
    const look = (g.guestId !== undefined ? looks.get(g.guestId) : undefined) ?? (regular?.look ? lookOf(regularLook(regular)) : undefined);
    if (look) {
      // A phone without a spare WebGL context keeps the name and the line.
      try {
        const face = el('img', 'night-guest-face');
        face.src = thumbOfLook(look, 'head');
        face.alt = '';
        face.draggable = false;
        row.append(face);
      } catch {
        // no picture
      } finally {
        disposeThumbs();
      }
    }
    const text = el('div', 'night-guest-text');
    text.append(el('strong', 'night-guest-name', g.name), el('span', 'night-guest-quote', `"${g.quote}"`));
    if (g.had) text.append(el('span', 'night-guest-had', `Had tonight: ${g.had}`));
    row.append(text);
    return row;
  };
  const showCard = (): void => {
    const card = store.view.nightCard;
    if (!card) return;
    const goals = NIGHT_GOALS_ENABLED ? nightGoals(card) : [];
    const plan = here && inTavern() ? h.planGuest() : null;
    shell.strip.replaceChildren(close);
    if (plan) {
      const b = el('button', 'btn night-plan', plan.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (here && inTavern() && panels.open === 'night' && !b.disabled) h.openRegulars(plan.id, b);
      });
      shell.strip.append(b);
    }
    const achieved = goals.filter(({ count, target }) => count >= target).length;
    end.textContent = nightEndText(card);
    // Keep the result above the scrolling breakdown, even after an unsuccessful retry.
    const summary = el('div', 'night-summary');
    if (goals.length > 0) {
      const score = el('div', 'night-total');
      score.append(el('span', '', 'Night goals'), el('strong', '', `${achieved}/${goals.length}`));
      summary.append(score);
    }
    const guest = guestRow(card);
    const bestSold = bestSoldRow(card.sold);
    const crate = crateRow(card.crate);
    // PLAN-TAVERN-FEEL Slice A (quiet shift): no rush, mixed-round or signature rows on the card; three lines and the why lines.
    // R22-TAV-1: a person first, then what sold, then the numbers, then at most one tip.
    list.replaceChildren(
      ...(guest ? [guest] : []),
      ...(crate ? [crate] : []),
      ...(bestSold ? [bestSold] : []),
      end,
      summary,
      ...goals.map(({ label, count, target }) => {
        const done = count >= target;
        const row = el('div', done ? 'night-row night-goal achieved' : 'night-row night-goal');
        row.append(el('span', 'night-k', label), el('span', 'night-v', `${done ? '✓ ' : ''}${count}/${target}`));
        return row;
      }),
      ...nightCardRows(card).filter(([k]) => !goals.some(({ label }) => label === k)).map(([k, v]) => {
        const row = el('div', 'night-row');
        row.append(el('span', k.startsWith('of it') ? 'night-k sub' : 'night-k', k), el('span', 'night-v', v));
        return row;
      }),
      // 2.7 WHY LINES: one sentence each, with a one-tap fix where there is one.
      ...nightWhyRows(card).slice(0, 1).map((line) => {
        const row = el('div', `night-why night-why-${line.kind}`);
        // LOOK 21 DEC: a reason line reads count (tabular), reason, tip on its own muted line; the rest stays one sentence.
        const m = /^(\d+) guests? (.*?\.) Tip: (.*)$/.exec(line.text);
        if (m) {
          const text = el('span', 'night-why-text');
          text.append(el('span', 'night-why-n', m[1]!), el('span', 'night-why-reason', ' ' + (Number(m[1]) === 1 ? 'guest ' : 'guests ') + m[2]!), el('span', 'night-why-tip', m[3]!));
          row.append(text);
        } else row.append(el('span', 'night-why-text', line.text));
        if (line.fix) {
          const fix = line.fix;
          const b = el('button', 'btn small night-why-fix', whyFixLabel(fix));
          b.type = 'button';
          b.addEventListener('click', () => void runFix(fix, b));
          row.append(b);
        }
        return row;
      }),
    );
    panels.show('night');
  };
  /** A why line's fix: refills right here (the card stays), seats open the catalog, prices the bar's Menu panel. */
  async function runFix(fix: NightFix, b: HTMLButtonElement): Promise<void> {
    if (fix === 'refill_taps' || fix === 'refill_stash') {
      b.disabled = true;
      const checkRefill = fix === 'refill_stash' ? catchSupper.watchRefill(() => store.inv.materials) : null;
      const moved = await api.refillAll(fix === 'refill_taps' ? 'taps' : 'stash');
      if (checkRefill && moved > 0) audio3d.kitchenCue('passBell');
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
  let hintedRush: RushRound | null = null;
  const drawChip = (): void => {
    const n = store.view.night;
    const left = here ? leftNow() : null;
    if (mixed?.phase === 'active' && here) {
      const current = mixedStep(mixed, left, store.view);
      if (current.phase !== 'active') toast(current.phase === 'left' ? 'Mixed round ended. A guest left.' : 'Mixed round time is up.');
      mixed = current;
    }
    const badge = nightBadge(rush, mixed, left);
    h.setChip(left, n?.lastRound === true || (left !== null && left <= NIGHT_LAST_ROUND_MS), badge);
    if (mixed?.phase !== 'active' && rush && hintedRush !== rush && !panels.open && rushReplayReady(rush, left, n?.lastRound ?? true)) {
      hintedRush = rush;
      const time = rush.attempt.finishedMs;
      const result = time === null ? `${rush.attempt.served}/${RUSH_TARGET} served` : `Rush won in ${clockText(time)}`;
      toast(`${result}. Hold OPEN to race again.`);
    }
  };

  function retry(): boolean {
    const left = leftNow();
    if (mixed?.phase === 'active' || !here || !inTavern() || !rush || left === null || !rushReplayReady(rush, left, store.view.night?.lastRound ?? true)) return false;
    rush = replayRush(rush, NIGHT_MS - left);
    drawChip();
    toast(`Serve ${RUSH_TARGET} orders in ${RUSH_MS / 1000} seconds!`);
    return true;
  }

  function startMixed(invitation: MixedRound, menu?: HTMLElement): void {
    if (!MIXED_ROUND_ENABLED || mixed || !here || !inTavern() || (menu ? panels.open !== 'menu' : panels.open)) return;
    const now = mixedOffer(store.view, rush, leftNow(), h.menuIds());
    if (!now || !matchesInvitation(invitation, now)) {
      if (menu) decorateMenu(menu);
      toast('Those orders changed. Check the bell again.');
      return;
    }
    mixed = now;
    offered = null;
    if (menu) panels.close();
    drawChip();
    void store.refresh();
    toast(now.pendingDrinkDishGuestId !== undefined
      ? 'Serve the gold dish and the next gold drink in ' + MIXED_MS / 1000 + 's!'
      : 'Serve the two gold orders in either order. ' + MIXED_MS / 1000 + 's!');
  }

  let refilling = false;
  const atTill = () => here && inTavern() && panels.open === 'menu';
  async function refillAtTill(offer: NonNullable<ReturnType<typeof tillRefill>>, button: HTMLButtonElement) {
    if (refilling || !atTill()) return;
    refilling = button.disabled = true;
    try {
      const loaded = await offer.run();
      if (loaded === undefined) return;
      for (const row of loaded) if (row.kind === 'stash') hatchStocked(row.item);
      if (loaded.some((row) => row.kind === 'tap')) guideEvent('tap_loaded');
      if (loaded.length) {
        audio3d.cask('fill');
        h.bagChanged();
      }
      await store.refresh();
      if (!atTill()) return;
      if (!loaded.length) return toast('Stock changed. Check the till again.');
      const off: { name: string; action: ToastAction }[] = [];
      for (const item of new Set(loaded.map((row) => row.item))) {
        const action = await carryMenuAction(api, item, atTill, () => store.refresh(), toast);
        if (action) off.push({ name: getMaterialType(item).name, action });
      }
      const rest = loaded.length < offer.rows.length ? ' Some slots could not be refilled.' : '';
      const line = off.length > 1 ? ` ${off.length} are off the menu: ${off.map((o) => o.name).join(', ')}.` : off[0] ? ` ${off[0].name} is off the menu.` : '';
      if (atTill()) toast(`${refillWords(loaded)} ready.${rest}${line}`, off.length > 1 ? { label: 'Check menu', run: () => { if (atTill()) h.openMenu(); } } : off[0]?.action);
    } catch {
      if (atTill()) toast('Check the stock at the bar.');
    } finally {
      refilling = button.disabled = false;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (!atTill()) return;
    const key = e.key.toLowerCase();
    if (key !== 'g' && key !== 'r') return;
    const button = document.querySelector<HTMLButtonElement>(key === 'g' ? '.night-mixed' : '.night-refill');
    if (button && actionKey(e, key, button)) button.click();
  });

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
        if (mixed?.phase === 'active') return;
        if (b.dataset.action !== 'replay') return void ring();
        if (!retry()) {
          decorateMenu(panel);
          toast('Too close to last round for another race.');
          return;
        }
        panels.close();
      });
      const challenge = el('button', 'btn night-mixed');
      challenge.type = 'button';
      challenge.hidden = true;
      challenge.style.cssText = 'flex:1 0 100%;min-width:0;height:auto;white-space:normal;overflow-wrap:anywhere;font-size:var(--fs-sm);padding:6px;line-height:1.35';
      row.style.flexWrap = 'wrap';
      challenge.addEventListener('click', () => {
        if (offered) startMixed(offered, panel);
      });
      const refill = el('button', 'btn night-refill');
      refill.type = 'button';
      refill.style.cssText = challenge.style.cssText;
      challenge.title = 'Mixed round [G]';
      refill.title = 'Refill [R]';
      row.append(b, el('span', 'catalog-sub night-bell-line'), challenge, refill);
      list2.parentElement.insertBefore(row, list2);
    }
    const n = store.view.night;
    const bell = row.querySelector('button')!;
    const left = leftNow();
    const rest = Math.max(0, store.view.nightRestMs - Math.max(0, Date.now() - readAt));
    offered = !MIXED_ROUND_ENABLED || mixed || !here || !inTavern() || !n || n.lastRound ? null : mixedOffer(store.view, rush, left, h.menuIds());
    const challenge = row.querySelector<HTMLButtonElement>('.night-mixed')!;
    challenge.hidden = !offered;
    if (offered) {
      const label = 'Mixed round (' + MIXED_MS / 1000 + 's) - ' + targets(offered);
      if (challenge.textContent !== label) challenge.textContent = label;
    }
    const refill = row.querySelector<HTMLButtonElement>('.night-refill')!;
    const offer = tillRefill(store, atTill, api);
    refill.hidden = !offer;
    refill.onclick = offer ? () => void refillAtTill(offer, refill) : null;
    if (offer) {
      const kinds = new Set(offer.rows.map((row) => row.kind));
      const label = `Refill ${kinds.size > 1 ? 'the bar' : kinds.has('tap') ? 'taps' : 'food counter'}: ${refillWords(offer.rows)}`;
      if (refill.textContent !== label) refill.textContent = label;
    }
    const replay = mixed?.phase !== 'active' && rushReplayReady(rush, left, n?.lastRound ?? true);
    bell.hidden = n !== null && !replay;
    bell.disabled = !replay && (n !== null || rest > 0);
    bell.dataset.action = replay ? 'replay' : 'bell';
    bell.textContent = replay ? 'Race again' : 'Ring the bell';
    const best = rush?.bestMs;
    const line = row.querySelector('.night-bell-line')!;
    line.textContent = mixed?.phase === 'active' ? 'Mixed round - serve ' + targets(mixed) : replay
      ? `Serve ${RUSH_TARGET} in ${RUSH_MS / 1000}s. ${best == null ? 'Try another rush!' : 'Beat ' + clockText(best) + '!'}`
      : bellLine(n ? { leftMs: left ?? n.leftMs, lastRound: n.lastRound } : null, rest);
  };

  async function ring(): Promise<boolean> {
    const r = await api.ringBell();
    if (!r.ok) {
      toast(bellRefusedText(r.reason, r.restMs));
      return false;
    }
    toast(`Opening rush! Serve ${RUSH_TARGET} orders in ${RUSH_MS / 1000} seconds. Guests arrive twice as often.`);
    await store.refresh();
    return true;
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
    mixedTickets: () => mixed?.phase === 'active' ? mixed.tickets : undefined,
    /** Resolves false when the bell was refused (GUEST RAMP: the HUD learns 'Hold for bell' only on a real ring). */
    async ring(): Promise<boolean> {
      if (!store.view.night) return ring();
      if (mixed?.phase === 'active') toast('Mixed round - serve ' + targets(mixed));
      else if (!retry()) toast('The tavern night is already on!');
      return true;
    },
    served(guestId: number, item: MaterialId): string | undefined {
      const left = leftNow();
      const guest = left !== null && left > 0 ? store.view.guests.find((g) => g.id === guestId) : undefined;
      if (guest) {
        plates.push(nightPlate(guest, item));
        looks.set(guestId, h.guestLook(guest));
      }
      if (mixed?.phase === 'active') {
        const next = mixedStep(mixed, left, { guestId, item });
        if (next === mixed) return;
        mixed = next;
        drawChip();
        if (next.phase === 'won') return 'Mixed round won in ' + clockText(next.finishedMs!) + '!';
        return next.phase === 'active' ? 'One left - ' + targets(next) : 'Mixed round time is up.';
      }
      if (!rush || left === null || rush.attempt.finishedMs !== null) return;
      rush = serveRushRound(rush, NIGHT_MS - left);
      drawChip();
    },
    decorateMenu,
    /** A 'night' event from the tavern clock. */
    event(phase: 'start' | 'last_round' | 'end'): void {
      audio3d.night(phase);
      if (phase === 'start') {
        invited = false;
        plates = [];
        looks.clear();
        rush = openingRush();
        mixed = offered = null;
      }
      if (phase === 'last_round') toast('Last round! No new guests now; those finishing may order once more.');
      if (phase === 'end') cardWanted = true;
      void store.refresh();
    },
    enter(): void {
      here = true;
      placeGlow();
      glow.visible = true;
      drawChip();
    },
    leave(): void {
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
      const active = mixed?.phase === 'active';
      drawChip();
      if (active && mixed?.phase !== 'active') void store.refresh();
      // Offer once per night on the floor. Keep the menu route when the invitation fades.
      if (MIXED_ROUND_ENABLED && !invited && !mixed && here && inTavern() && !panels.open && store.view.night && !store.view.night.lastRound) {
        const pair = mixedOffer(store.view, rush, leftNow(), h.menuIds());
        if (pair) {
          invited = true;
          toast('Mixed round: ' + targets(pair), {
            label: 'Start ' + MIXED_MS / 1000 + 's', run: () => startMixed(pair),
          });
        }
      }
      if (panels.open === 'menu') {
        const p = document.querySelector<HTMLElement>('.night-bell')?.closest<HTMLElement>('.panel');
        if (p) decorateMenu(p);
      }
    },
  };
}
