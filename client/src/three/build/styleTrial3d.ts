// TRY IT ON (R21-HB-A): from the Catalog your own room wears a floor or wall style before you buy it. The panel steps aside, a small bar
// has the price, Put back and Keep (Keep = the normal buy, with its question). The trial lives only in the room view (roomView.ts
// setTrial): no GameAPI call, no save. Another room, a run, build or paint mode, or any panel puts the room back.
import './styleTrial3d.css';
import { getStyle, styleKey, stylePrice, type GameAPI, type Room, type StyleKind } from '@pixel-hotel/shared';
import { stylePreviewUrl } from '../../render/stylePaint.ts';
import { el, textButton, typing } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import { priceTag } from '../../ui/panelShell.ts';
import { canWearStyles, coveredCells, type StyleTrial } from './styleTrial.ts';

export interface StyleTrial3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  /** The stored room you are in (never the trial look). */
  room(): Room;
  gold(): number;
  /** In a room and free (no run, land, build or paint mode). */
  canUseHere(): boolean;
  /** Draws the room with this style on, or as it is stored (null). */
  wear(trial: StyleTrial | null): void;
  /** The Catalog's own buy: asks first, buys and puts the style on. */
  buy(kind: StyleKind, id: string): Promise<void>;
}

export interface StyleTrial3d {
  canTry(): boolean;
  start(kind: StyleKind, id: string): void;
  /** The wallet changed: the price's colour follows. */
  refresh(): void;
}

/** How often a running trial checks that you are still free in the same room. */
const WATCH_MS = 200;

export function setupStyleTrial3d(h: StyleTrial3dHooks): StyleTrial3d {
  let trial: StyleTrial | null = null;
  let roomId = 0;
  let watch = 0;
  let buying = false;

  // The paint bar's frame and place (ui.css, hud3d.css): the two are never open together.
  const bar = el('div', 'ui-panel paint-bar try-bar');
  bar.hidden = true;
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Try it on');
  const swatch = el('span', 'style-swatch try-swatch');
  const name = el('div', 'try-name');
  const note = el('div', 'try-note');
  const price = el('div', 'try-price');
  const words = el('div', 'try-words');
  words.append(name, note);
  const what = el('div', 'try-what');
  what.append(swatch, words, price);
  const back = textButton('Put back', () => stop());
  const keep = textButton('Keep', () => void buy());
  keep.classList.add('primary');
  const buttons = el('div', 'try-buttons');
  buttons.append(back, keep);
  bar.append(what, buttons);
  h.ui.appendChild(bar);

  const canTry = (): boolean => h.canUseHere() && canWearStyles(h.room());

  function draw(): void {
    if (!trial) return;
    const s = getStyle(trial.kind, trial.id);
    swatch.style.backgroundImage = `url(${stylePreviewUrl(trial.kind, trial.id)})`;
    name.textContent = s.name;
    note.textContent = coveredCells(h.room(), trial) > 0 ? 'Only you see this. Keep covers painted cells.' : 'Only you see this.';
    price.replaceChildren(priceTag(stylePrice(s), h.gold(), 'gems', 'payGem'));
  }

  function stop(): void {
    if (!trial) return;
    trial = null;
    window.clearInterval(watch);
    bar.hidden = true;
    h.wear(null);
  }

  async function buy(): Promise<void> {
    if (!trial || buying) return;
    const { kind, id } = trial;
    buying = true;
    try {
      await h.buy(kind, id);
      // Bought: the stored room wears it now. Cancelled or short of gems: the trial stays on.
      if ((await h.api.getPlayer()).unlockedStyles.includes(styleKey(kind, id))) stop();
    } finally {
      buying = false;
    }
  }

  h.panels.onChange(() => {
    if (h.panels.open !== null) stop();
  });
  window.addEventListener(
    'keydown',
    (e) => {
      // The buy question on top keeps its own Escape.
      if (!trial || e.key !== 'Escape' || typing(e) || document.querySelector('.confirm-shade')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      stop();
    },
    true,
  );

  return {
    canTry,
    start(kind, id) {
      if (!canTry()) return;
      h.panels.close();
      window.clearInterval(watch);
      trial = { kind, id };
      roomId = h.room().id;
      h.wear(trial);
      draw();
      bar.hidden = false;
      watch = window.setInterval(() => {
        if (h.room().id !== roomId || !canTry()) stop();
      }, WATCH_MS);
    },
    refresh: draw,
  };
}
