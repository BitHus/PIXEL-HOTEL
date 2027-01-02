// STAGED DISCOVERY in the 3D client (owner 8 Dec "fewer things but more fun"; rules shared/src/staging.ts, ladder shared/data/staging.json).
// No rules here: it asks api.getStaging() now and then, keeps the answer in stageStore.ts (the Travel map reads it), hides the Menu tiles of
// things that are not open yet, and shows ONE "New" card at a time for a thing that just opened (title, one line, what to do first, Got it).
// A New card waits while a panel or the menu is open, a run is on or an order waits, and while a guide step is active; a place the player
// has already been to or used gets no card (tester 22 Dec); the first-steps guide also holds cards back until the first
// shift is done (three guests served and nobody at a table), and at most one card shows per STAGE_CARD_GAP_MS (A3, shared/src/staging.ts stageCardNow; the last Got it = device storage).
// The cards already shown are device storage (no save change); a fresh staged game (nothing open yet but the cellar, which everybody has) starts the list again.
import './staging3d.css';
import { parseStageSeen, PLACE_STAGES, servedTotal, stageCardNow, stageCardsDue, stageStep, timelyCards, type GameAPI, type Guest, type Player, type StageId, type StageView } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { cardUp } from '../../ui/cardTurn.ts';
import { el } from '../../ui/dom.ts';
import { setStageView, stageLockLine, stageOpen } from './stageStore.ts';
import { type LockProgress } from './lockText.ts';
import { TRAVEL_PICK_EVENT } from './travelTabs.ts';
import { GUIDE_EVENT, type GuideEventDetail } from './guideEvents3d.ts';

export const STAGE_SEEN_KEY = 'pixel-hotel.stage-seen';
/** A3: when the last New card was closed (Date.now ms, device storage): one card per gap, also across reloads. */
export const STAGE_CARD_AT_KEY = 'pixel-hotel.stage-card-at';

/** The Menu tiles (data-tile) of staged things. BIG-ALL-0 (owner 18 Dec, six pillars first): Quests, Photo and the Wardrobe (with the
 *  tailor's step: its card says 'Wear it: Menu, Wardrobe') wait too. */
export const TILE_STAGE: Readonly<Record<string, StageId>> = { workshop: 'workshop', book: 'book', skills: 'skills', commissions: 'commissions', quests: 'quests', photo: 'photo', wardrobe: 'tailor' };

export interface Staging3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  store: SaveStorage;
  /** True while a panel or the menu is open or a run is on (older wiring also counts the guide here): no card then. */
  busy(): boolean;
  /** 28 DEC: a chest is opening or waits to open: a NEW card lets it go first; one on screen stays. Absent = false. */
  chestDue?(): boolean;
  /** A3: true while the first-steps guide runs; it holds cards back only until the first shift is done. Absent = false. */
  guideOn?(): boolean;
  /** T13B-8: how long the guide's current step has been on the card (played ms): a NEW card waits STAGE_CARD_GUIDE_QUIET_MS after a step change
   *  (one task at a time); a card already up stays. Absent = no hold. */
  guideStepAgeMs?(): number;
  /** TESTER 22 DEC #5: true while the guide has a step on its card (not while it waits for a brew): a NEW card waits. Absent = false. */
  guideStepActive?(): boolean;
  /** TESTER 22 DEC #5: the staged place the player stands in now (null = none): being there counts as seen, no New card for it. */
  placeNow?(): StageId | null;
  /** T14-3: false while the first-steps guide still hides the Worlds disc (hudReveal.ts): a card that says "Open Worlds" waits. Absent = shown. */
  worldsShown?(): boolean;
  /** The guide remembers completed harvests across restarts. */
  harvested?(): boolean;
  /** FH-B: staged things the first-steps guide teaches itself (shared guideTaught: the land chapter): no New card for them. Absent = none. */
  taught?(): readonly StageId[];
  /** 27 DEC: true while the player stands in the own tavern. Orders and visitors there hold a card back only then: elsewhere patience does not
   *  run (guests.ts), an order left open would keep every card away for good. Absent = in the tavern. */
  inTavern?(): boolean;
  /** The device clock (ms); tests pass their own. Default Date.now. */
  clock?(): number;
}

export interface Staging3d {
  /** Called by the frame loop; polls the API every POLL_MS. */
  tick(now: number): void;
  /** Ask again at once (after a big change). */
  refresh(): Promise<void>;
}

const POLL_MS = 1500;

/** 27 DEC: the places the Map can show: their card has a second button, Show me (the map opens with the place picked; nothing travels). */
export const SHOW_ME_STAGES: readonly StageId[] = ['lake', 'crypt', 'mine', 'worlds', 'carnival'];

/** T13C-4: does the guide step's quiet time (STAGE_CARD_GUIDE_QUIET_MS) hold this card back? A new card and a card waiting off screen: yes;
 *  a card the player is reading: no (it never vanishes because the step moved on). */
export function holdsStepQuiet(showing: boolean, hidden: boolean): boolean {
  return !showing || hidden;
}

/** T14-3 (tester 14 Dec: "Your land" said "Open Worlds and pick Your land" while there was no Worlds button yet): a card whose first step
 *  is to open Worlds waits while the disc is hidden. A card that only offers Worlds as another way ("or open Worlds") does not wait. */
export function waitsForWorlds(how: string, worldsShown: boolean): boolean {
  return !worldsShown && /^Open Worlds\b/.test(how);
}

export function setupStaging3d(h: Staging3dHooks): Staging3d {
  let seen: StageId[] = parseStageSeen(h.store.get(STAGE_SEEN_KEY));
  let harvested = false;
  let due: StageId[] = [];
  let used: readonly StageId[] = [];
  let at = -Infinity;
  let asking = false;
  const clock = h.clock ?? (() => Date.now());
  const storedAt = Number(h.store.get(STAGE_CARD_AT_KEY));
  let lastAt: number | null = Number.isFinite(storedAt) && storedAt > 0 ? storedAt : null;
  let served = 0;
  let guestBusy = false;
  let guestsIn = false;
  let guestRevision = 0;
  const home = (): boolean => h.inTavern?.() ?? true;
  // Regulars speak on arrival and departure too. Other visitors need the space for their order.
  const needsSpace = (guests: readonly Guest[]) => guests.some(g => g.regular || (g.phase === 'order' && g.order !== null));

  // TESTER 21 DEC #3: somebody sits at a table (settling, ordering, drinking until they pay).
  const atTable = (guests: readonly Guest[]) => guests.some(g => g.phase === 'settle' || g.phase === 'order' || g.phase === 'eat');

  const card = el('div', 'ui-panel stage3d');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Something new');
  const tag = el('div', 'stage3d-tag', 'New');
  const title = el('div', 'stage3d-title');
  const line = el('div', 'stage3d-line');
  const how = el('div', 'stage3d-how');
  const ok = el('button', 'btn stage3d-ok', 'Got it');
  ok.type = 'button';
  const tips = el('button', 'btn stage3d-tips');
  tips.type = 'button';
  const show = el('button', 'btn stage3d-ok stage3d-show', 'Show me');
  show.type = 'button';
  card.append(tag, title, line, how, ok, tips, show);
  h.ui.append(card);
  let showing: StageId | null = null;
  // Only the first successful land action folds the explanation. A manual choice
  // lasts across actions, panels and visiting guests. Only Got it counts as read.
  let landFolded: boolean | undefined;
  const drawTips = (): void => {
    const folded = showing === 'land' && landFolded === true;
    tips.hidden = showing !== 'land';
    show.hidden = showing === null || !SHOW_ME_STAGES.includes(showing);
    tips.textContent = folded ? 'Land tips' : 'Hide tips';
    tips.setAttribute('aria-expanded', String(!folded));
    card.setAttribute('data-folded', String(folded));
    for (const part of [tag, title, line, how, ok]) part.hidden = folded;
  };
  tips.addEventListener('click', () => {
    if (showing !== 'land' || card.hidden) return;
    landFolded = !landFolded;
    drawTips();
  });
  h.ui.ownerDocument.defaultView?.addEventListener(GUIDE_EVENT, e => {
    const { name } = (e as CustomEvent<GuideEventDetail>).detail;
    if (name === 'plant_harvested') harvested = true;
    if (landFolded !== undefined || seen.includes('land') || !h.ui.ownerDocument.body.classList.contains('in-realm3d')) return;
    if (!['block_punched', 'block_placed', 'plant_planted', 'splice_done', 'plant_harvested'].includes(name)) return;
    landFolded = true;
    if (showing === 'land') drawTips();
  });
  ok.addEventListener('click', () => {
    if (showing === null || card.hidden || ok.hidden) return;
    seen = [...seen, showing];
    h.store.set(STAGE_SEEN_KEY, seen.join(','));
    lastAt = clock();
    h.store.set(STAGE_CARD_AT_KEY, String(lastAt));
    showing = null;
    card.hidden = true;
  });
  show.addEventListener('click', () => {
    const place = showing;
    if (place === null || card.hidden || show.hidden) return;
    ok.click();
    globalThis.dispatchEvent?.(new CustomEvent(TRAVEL_PICK_EVENT, { detail: place }));
  });

  /** A place already used or visited: no card, also not one still waiting off screen. The land card on screen stays: its tips are for there. */
  const markPlace = (id: StageId): void => {
    if (seen.includes(id) || (showing === id && id === 'land')) return;
    seen = [...seen, id];
    h.store.set(STAGE_SEEN_KEY, seen.join(','));
    if (showing === id) {
      showing = null;
      card.hidden = true;
    }
  };

  // Guest events precede speech in the same update. Do not wait up to POLL_MS or mark the card as read.
  h.api.onTavern(e => {
    if (e.t !== 'guests') return;
    guestRevision++;
    guestBusy = needsSpace(e.guests);
    guestsIn = atTable(e.guests);
    if (guestBusy && home() && showing !== null) card.hidden = true;
  });

  /** One goal at the foot of the Menu: the next unlock. */
  const nextUp = el('p', 'gm3d-next');
  const drawNext = (next: StageView['next'], player?: Player): void => {
    if (!nextUp.parentElement) h.ui.ownerDocument.querySelector('.gm3d-grid')?.append(nextUp);
    const line = next && !h.guideOn?.() ? stageLockLine(next.id) : null;
    nextUp.hidden = line === null;
    nextUp.textContent = line === null ? '' : `Next: ${line}`;
  };

  /** What the player has, for the lock lines. The view says the renown itself, unless its next step only waits for a level. */
  const progressOf = async (next: NonNullable<StageView['next']>, player: Player): Promise<LockProgress> => ({
    renown: next.renownLeft > 0 ? stageStep(next.id).renown - next.renownLeft : (await h.api.getTavern()).renown.renown,
    level: player.level,
  });

  const hideTiles = (): void => {
    for (const [tile, id] of Object.entries(TILE_STAGE)) {
      const b = h.ui.ownerDocument.querySelector<HTMLElement>(`.gm3d-tile[data-tile="${tile}"]`);
      if (b) b.hidden = !stageOpen(id);
    }
    // The Workshop's Bench tab (ui/workshopPanel.ts tabBar) waits for the bench.
    const bench = h.ui.ownerDocument.querySelector<HTMLElement>('.tab-btn[aria-label="Bench"]');
    if (bench) bench.hidden = !stageOpen('bench');
    // The Book's Trophies tab (ui/bookPanel.ts) waits for its ladder step (the API gives no rows before it either).
    const trophyTab = h.ui.ownerDocument.querySelector<HTMLElement>('.tab-btn[aria-label="Trophies"]');
    if (trophyTab) trophyTab.hidden = !stageOpen('trophies');
  };

  // The guide was skipped = everything is open: a card that waited behind the menu must not come back.
  const clearCards = (): void => {
    showing = null;
    due = [];
    card.hidden = true;
  };
  h.ui.ownerDocument.defaultView?.addEventListener('guide-skip-all', clearCards);

  async function refresh(): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      const v = await h.api.getStaging();
      const player = v.next ? await h.api.getPlayer() : undefined;
      const progress = v.next && player ? await progressOf(v.next, player) : undefined;
      setStageView(v, progress);
      drawNext(v.next, player);
      // A fresh staged game (nothing open yet) starts the shown list again (a tester's second new game on this device).
      if (v.staged && v.open.every((id) => id === 'cellar') && seen.length > 0) {
        landFolded = undefined;
        seen = [];
        h.store.set(STAGE_SEEN_KEY, '');
        lastAt = null;
        h.store.set(STAGE_CARD_AT_KEY, '');
      }
      if (!v.staged) clearCards(); // also when the skip came while a look was under way
      used = v.used ?? [];
      if (showing !== null && PLACE_STAGES.includes(showing) && used.includes(showing)) markPlace(showing);
      const pending = stageCardsDue(v.staged, v.open, seen, h.taught?.() ?? [], used);
      const filter = (p: Player, renown: number) => timelyCards(pending, used, p, renown, harvested || !!h.harvested?.());
      const ready = player && progress ? filter(player, progress.renown) : undefined;
      hideTiles();
      // A3: only read the tavern and the served count while a card is due or showing (cheap otherwise).
      if (showing !== null || (ready ?? pending).length > 0) {
        const revision = guestRevision;
        const [tv, p] = await Promise.all([h.api.getTavern(), player ?? h.api.getPlayer()]);
        due = ready ?? filter(p, tv.renown.renown);
        if (revision === guestRevision) {
          guestBusy = needsSpace(tv.guests);
          guestsIn = atTable(tv.guests);
        }
        served = servedTotal(p.seen ?? {});
      } else due = [];
    } finally {
      asking = false;
    }
  }

  const canShow = (fresh = false): boolean => {
    if (fresh && (cardUp(h.ui, 'new') !== null || h.chestDue?.())) return false; // one card at a time (ui/cardTurn.ts)
    const age = fresh ? h.guideStepAgeMs?.() : undefined;
    return stageCardNow({ now: clock(), lastAt, guideOn: h.guideOn?.() ?? false, served, orderWaiting: home() && guestBusy, guestsSeated: fresh && home() && guestsIn, busy: h.busy(), ...(age !== undefined ? { guideStepAgeMs: age } : {}), ...(fresh ? { guideStepActive: h.guideStepActive?.() ?? false } : {}) });
  };

  // Leave the beds tappable during a garden visit. Keep other discoveries unread until the player returns.
  const waitsForReturn = (id: StageId) => id !== 'land' && h.ui.ownerDocument.body.classList.contains('in-realm3d');
  const showNext = (): void => {
    if (showing !== null) {
      // A panel, the guide or an order came back: the card waits, it is not lost. T13C-4 (tester 13 Dec C): a WAITING card comes back
      // like a new one (the guide step's quiet time too): it hid for the barrel's panel, the step moved on, and it popped up beside the
      // new step at once. A card on screen stays.
      card.hidden = waitsForReturn(showing) || !canShow(holdsStepQuiet(true, card.hidden === true));
      return;
    }
    const worlds = h.worldsShown?.() ?? true;
    const taught = h.taught?.() ?? [];
    const next = due.find((id) => !seen.includes(id) && !taught.includes(id) && !waitsForWorlds(stageStep(id).how, worlds));
    if (!next || waitsForReturn(next) || !canShow(true)) return;
    const s = stageStep(next);
    showing = next;
    title.textContent = s.title;
    line.textContent = s.line;
    how.textContent = s.how;
    drawTips();
    card.hidden = false;
  };

  return {
    tick(now: number): void {
      if (now - at >= POLL_MS) {
        at = now;
        void refresh();
      }
      const here = h.placeNow?.() ?? null;
      if (here !== null) markPlace(here);
      showNext();
    },
    refresh,
  };
}
