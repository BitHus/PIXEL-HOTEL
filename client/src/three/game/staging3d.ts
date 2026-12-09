// STAGED DISCOVERY in the 3D client (owner 8 Dec "fewer things but more fun"; rules shared/src/staging.ts, ladder shared/data/staging.json).
// No rules here: it asks api.getStaging() now and then, keeps the answer in stageStore.ts (the Travel map reads it), hides the Menu tiles of
// things that are not open yet, and shows ONE "New" card at a time for a thing that just opened (title, one line, what to do first, Got it).
// A New card waits while the first-steps guide runs, a panel or the menu is open, or a run is on: nothing competes with the guide's step.
// The cards already shown are device storage (no save change); a fresh staged game (nothing open yet) starts the list again.
import './staging3d.css';
import { parseStageSeen, stageCardsDue, stageStep, type GameAPI, type StageId } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { setStageView, stageOpen } from './stageStore.ts';

export const STAGE_SEEN_KEY = 'pixel-hotel.stage-seen';

/** The Menu tiles (data-tile) of staged things. */
export const TILE_STAGE: Readonly<Record<string, StageId>> = { workshop: 'workshop', book: 'book', skills: 'skills', commissions: 'commissions' };

export interface Staging3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  store: SaveStorage;
  /** True while the first-steps guide still runs, a panel or the menu is open, or a run is on: no card then. */
  busy(): boolean;
}

export interface Staging3d {
  /** Called by the frame loop; polls the API every POLL_MS. */
  tick(now: number): void;
  /** Ask again at once (after a big change). */
  refresh(): Promise<void>;
}

const POLL_MS = 1500;

export function setupStaging3d(h: Staging3dHooks): Staging3d {
  let seen: StageId[] = parseStageSeen(h.store.get(STAGE_SEEN_KEY));
  let due: StageId[] = [];
  let at = -Infinity;
  let asking = false;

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
  card.append(tag, title, line, how, ok);
  h.ui.append(card);
  let showing: StageId | null = null;
  ok.addEventListener('click', () => {
    if (showing === null) return;
    seen = [...seen, showing];
    h.store.set(STAGE_SEEN_KEY, seen.join(','));
    showing = null;
    card.hidden = true;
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

  async function refresh(): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      const v = await h.api.getStaging();
      setStageView(v);
      // A fresh staged game (nothing open yet) starts the shown list again (a tester's second new game on this device).
      if (v.staged && v.open.length === 0 && seen.length > 0) {
        seen = [];
        h.store.set(STAGE_SEEN_KEY, '');
      }
      due = stageCardsDue(v.staged, v.open, seen);
      hideTiles();
    } finally {
      asking = false;
    }
  }

  const showNext = (): void => {
    if (showing !== null) {
      if (h.busy()) card.hidden = true; // a panel or the guide came back: the card waits, it is not lost
      else card.hidden = false;
      return;
    }
    const next = due.find((id) => !seen.includes(id));
    if (!next || h.busy()) return;
    const s = stageStep(next);
    showing = next;
    title.textContent = s.title;
    line.textContent = s.line;
    how.textContent = s.how;
    card.hidden = false;
  };

  return {
    tick(now: number): void {
      if (now - at >= POLL_MS) {
        at = now;
        void refresh();
      }
      showNext();
    },
    refresh,
  };
}
