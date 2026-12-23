// Gain popups (step BG3 part B): what a call gave (a gains list from the GameAPI) floats above the
// avatar's head as small icons with "x3", in one row, rank-coloured, with a sparkle for ultra_rare
// and legendary. At most POPUP_MAX show at once (the rest wait in a queue), each for POPUP_MS.
// Rendering only: the numbers come from the API. A real-time age (performance.now()), so a hidden
// page never piles popups up. Settings "Popups" switches them off.

import { GEMS_GAIN_ID, GOLD_GAIN_ID, POPUP_MAX, POPUP_MS, RANKS, getFurnitureType, getMaterialType, isMaterialId, sparkles, type Gain, type GainList, type Point, type Rank } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { gainIconUrl } from './itemIcon.ts';
import { rankClassOf } from './rank.ts';
import { markRarity } from './rarity.ts';
import { findEffectsOn, findMoment, spawnBurst } from './findMoment.ts';
import { bigFind, isBigFind, rarityNameEl } from './rarityName.ts';
import { goldIconName } from './pixelIconsCurrency.ts';
import { flyToBag } from './flyToBag.ts';
import { gemCrystalUrl } from './gemCrystal.ts';
import { pixelIconUrl } from './pixelIcons.ts';

/** The share of a popup's life after which an item's picture leaves for the bag (the chip fades from 0.75). */
const BAG_FLY_AT = 0.7;

interface Shown {
  node: HTMLElement;
  born: number;
  /** PERF 17 DEC: its width, measured once (a chip never changes size). */
  w?: number;
  /** An item (no money): near its end its picture flies into the bag. */
  bag?: boolean;
}

export interface GainPopups {
  /** Queues a gains list. Ignored when popups are off or the page is hidden. `note` (e.g. "(+2 menu)") is added after the money chip's amount. */
  show(gains: GainList, note?: string): void;
  setEnabled(on: boolean): void;
  /** True while popups are switched on (Settings). */
  enabled(): boolean;
  clear(): void;
  /** Call every frame. head = the screen point above the avatar's head (CSS px), or null. */
  update(head: Point | null): void;
  /** What shows now and what waits (for tests). */
  counts(): { shown: number; queued: number };
}

/** The item's display name, or null when the id is not a material or furniture type (gear, potions ...). */
function gainName(id: string): string | null {
  try {
    return isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name;
  } catch {
    return null;
  }
}

/** One chip: the icon and "x3" (rank-coloured border, a sparkle on ultra_rare and legendary). */
export function gainChip(g: Gain): HTMLElement {
  const chip = el('div', `gain-chip ${rankClassOf(g.rank)}`);
  const img = el('img');
  // Use the amount gained, not the current wallet balance.
  const money = g.itemId === GEMS_GAIN_ID || g.itemId === GOLD_GAIN_ID;
  img.src = g.itemId === GOLD_GAIN_ID ? pixelIconUrl(goldIconName(g.count)) : g.itemId === GEMS_GAIN_ID ? gemCrystalUrl(g.count) : gainIconUrl(g.itemId, g.rank);
  img.alt = '';
  img.draggable = false;
  if (money) chip.classList.add('gain-money', g.itemId === GOLD_GAIN_ID ? 'gain-gold' : 'gain-gems');
  chip.append(img, el('span', '', money ? `+${g.count}` : g.count > 1 ? `x${g.count}` : ''));
  // OB-8 rarity: the rank word for hover and screen readers ('x3 (Rare)'); money has no rank.
  if (!money) markRarity(chip, `x${g.count}`, g.rank);
  // Rarity name style: a rare, ultra rare or legendary find shows its name in silver, gold or rainbow.
  const nm = money || g.rank === 'common' ? null : gainName(g.itemId);
  if (nm) {
    chip.classList.add('has-name');
    chip.append(rarityNameEl(nm, g.rank));
  }
  if (sparkles(g.rank)) {
    chip.classList.add('sparkle');
    for (let i = 0; i < 4; i++) chip.appendChild(el('span', `sparkle-star s${i}`));
  }
  return chip;
}

/**
 * GB1 (tester 4 Dec day #3): `onMoney` takes the GEMS of a gains list instead of a boxed "+N" chip: on the next update() it gets the
 * sum and the head point now (a function: the avatar walks, the camera follows) and returns true when it showed them (the 3D gem beat
 * flies them from your head into the pill, one "+N" pop); false = the boxed money chip as before (in a run, no pill).
 */
export type MoneyRoute = (amount: number, head: () => Point | null) => boolean;

export function createGainPopups(parent: HTMLElement, enabled: boolean, onMoney?: MoneyRoute, toBag = false): GainPopups {
  const layer = el('div', 'popup-layer');
  parent.appendChild(layer);
  let on = enabled;
  let queue: Gain[] = [];
  /** A note shown beside a queued money chip (the pay split, e.g. "(+2 menu)"). */
  const notes = new WeakMap<Gain, string>();
  let shown: Shown[] = [];
  /** A find burst waits for the next update(), which knows where the head is. */
  let pendingBurst: Rank | null = null;
  /** GB1: gems waiting for onMoney (the next update knows the head). */
  let moneyWait = 0;
  let lastHead: Point | null = null;
  const headNow = (): Point | null => lastHead;

  const fill = (now: number): void => {
    while (shown.length < POPUP_MAX && queue.length > 0) {
      const g = queue.shift()!;
      const node = gainChip(g);
      node.classList.add('gain-popup');
      const note = notes.get(g);
      if (note) node.append(el('span', 'gain-note', note));
      layer.appendChild(node);
      shown.push({ node, born: now, bag: toBag && g.itemId !== GEMS_GAIN_ID && g.itemId !== GOLD_GAIN_ID });
    }
  };

  let barH = 62;
  let barAt = -Infinity;
  let layerH = 0;

  return {
    show(gains, note) {
      if (document.hidden) return;
      const items = gains.filter((g) => g.count > 0 && g.itemId !== GEMS_GAIN_ID && g.itemId !== GOLD_GAIN_ID);
      const rankIx = (r: Rank): number => RANKS.indexOf(r);
      // FIND MOMENT (ui/findMoment.ts): one place for every source (break, harvest, chest, catch, pack): the best rank among the items.
      const top = items.reduce<Rank>((b, g) => (rankIx(g.rank) > rankIx(b) ? g.rank : b), 'common');
      const burst = findMoment(top);
      if (burst) pendingBurst = burst;
      if (!on) return;
      let added = gains.filter((g) => g.count > 0);
      if (onMoney) {
        moneyWait += added.reduce((n, g) => n + (g.itemId === GEMS_GAIN_ID ? g.count : 0), 0);
        added = added.filter((g) => g.itemId !== GEMS_GAIN_ID);
      }
      const money = note ? added.find((g) => g.itemId === GEMS_GAIN_ID) : undefined;
      if (money && note) notes.set(money, note);
      queue.push(...added);
      // BIG FIND banner for a legendary find, rate limited, never blocks input.
      const best = items.find((g) => isBigFind(g.rank));
      const bn = best ? gainName(best.itemId) : null;
      if (best && bn && findEffectsOn()) bigFind(parent, bn, best.rank);
    },
    enabled() {
      return on;
    },
    setEnabled(next) {
      on = next;
      if (!on) this.clear();
    },
    clear() {
      for (const s of shown) s.node.remove();
      shown = [];
      queue = [];
      moneyWait = 0;
    },
    update(head) {
      const now = performance.now();
      for (const s of shown.filter((x) => now - x.born >= POPUP_MS)) s.node.remove();
      shown = shown.filter((s) => now - s.born < POPUP_MS);
      lastHead = head ? { x: head.x, y: head.y } : null;
      if (moneyWait > 0 && head && onMoney) {
        const n = moneyWait;
        moneyWait = 0;
        if (!onMoney(n, headNow) && on) queue.unshift({ itemId: GEMS_GAIN_ID, count: n, rank: 'common' });
      }
      fill(now);
      layer.hidden = head === null;
      if (!head) {
        pendingBurst = null;
        return;
      }
      if (pendingBurst) {
        spawnBurst(layer, { x: head.x, y: head.y - 30 }, pendingBurst);
        pendingBurst = null;
      }
      // One row, centred above the head, rising a little while it lives; chips side by side.
      // Keep clear of the hotbar and its name plate at the bottom edge (--bar-h).
      // PERF 17 DEC: nothing shown = no layout reads; the bar height is read at most once a second (it was every frame).
      if (shown.length === 0) return;
      if (now - barAt > 1000) {
        barH = parseFloat(getComputedStyle(layer).getPropertyValue('--bar-h')) || 62;
        layerH = layer.clientHeight || window.innerHeight;
        barAt = now;
      }
      const floorY = layerH - barH - 80;
      const widths = shown.map((s) => (s.w ??= s.node.offsetWidth || 36));
      const total = widths.reduce((a, w) => a + w, 0) + 4 * Math.max(0, shown.length - 1);
      let x = head.x - total / 2;
      shown.forEach((s, i) => {
        const k = (now - s.born) / POPUP_MS;
        if (s.bag && k > BAG_FLY_AT) {
          s.bag = false;
          const img = s.node.querySelector('img');
          const r = img?.getBoundingClientRect();
          if (img && r && flyToBag(img.src, { x: r.x + r.width / 2, y: r.y + r.height / 2 })) img.style.visibility = 'hidden';
        }
        const rise = 14 + 18 * k;
        s.node.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.min(head.y - rise - 26, floorY))}px)`;
        s.node.style.opacity = k > 0.75 ? String(Math.max(0, (1 - k) / 0.25)) : '1';
        x += (widths[i] ?? 36) + 4;
      });
    },
    counts() {
      return { shown: shown.length, queued: queue.length };
    },
  };
}
