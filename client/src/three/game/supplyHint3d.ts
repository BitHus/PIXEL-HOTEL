// A4 OUT OF SUPPLY LINE (docs/PLAN-FIRST-HOUR-13DEC.md "THE CLIFF"): in the tavern, when nothing can be served and nothing brews or cooks,
// ONE plain line under the top bar names the missing thing and where it comes from ("Out of turnips: grow more on your land"). The rule is
// shared/src/supplyHint.ts; this file only asks the API every POLL_MS and shows the line. Quiet while a panel, the menu, a run, the
// first-steps guide card or a New card is on screen. A tap, or its reading time running out (OP-2), hides that same line until the missing
// thing changes or you walk into the tavern again. No save, no money.
// 27 DEC: goods in the bag while the taps or the counter are empty (nobody comes then): that line stays until they are filled.
import { recipeViewer } from '../../api/recipeViewer.ts';
import './supplyHint3d.css';
import { buyInstead, CROP_TYPES, lowAleLine, readingMs, supplyGoal, supplyHint, isRestock, type GameAPI, type Plant, type Player, type SupplyHint } from '@pixel-hotel/shared';
import { squareEnabled } from '../square/squareFlag.ts';
import { afterHarvest } from './plantedSupply.ts';
import { el, setHidden } from '../../ui/dom.ts';
import { stageOpen } from './stageStore.ts';

export interface SupplyHint3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  /** True while the avatar is in the tavern (not on a run, not on the land). */
  inTavern(): boolean;
  /** True while a panel or the menu is open or a run is on. */
  busy(): boolean;
  /** After walking back from the seed stall. No travel until the player chooses it. */
  seedWalk?(): (() => void) | null;
  /** 27 DEC: the line says the taps or the food counter are empty while the goods are in the bag: a tap on it opens that station. */
  restock?(kind: 'tap' | 'counter'): void;
  /** Optional: true while the first-steps guide runs (else the guide card on screen counts). */
  guideOn?(): boolean;
  warnLowAle?(line: string): boolean;
}

export interface SupplyHint3d {
  tick(now: number): void;
  /** e2e: the line now (null = none shown). */
  shown(): string | null;
}

const POLL_MS = 2000;

/** Adjust planting advice only. Brewing and cooking still require real stock. */
export function plantingLine(base: SupplyHint, bag: Player['materials'], plants: readonly Pick<Plant, 'seed' | 'with'>[]): SupplyHint | null {
  if (!base.item || (base.kind !== 'grow' && base.kind !== 'plant')) return base;
  const plan = afterHarvest(bag, plants);
  if (plan[base.item] === bag[base.item]) return buyInstead(base);
  const next = supplyGoal(plan, true, recipeViewer());
  if (!next) return null;
  const crop = CROP_TYPES.find(c => c.id === next.crop);
  if (!crop) return base;
  if (next.go === 'land') return { kind: 'plant', item: crop.id, line: `Plant ${crop.seedName.toLowerCase()} on your land` };
  const where = squareEnabled() ? 'at the Seed Barrow' : 'in Catalog → Seeds';
  return { kind: 'buy', item: crop.id, line: `${crop.seedName} ${where}` };
}

/** The line to show for a hint, or null: a tapped-away hint stays away until its kind or item changes. */
export function supplyLineOf(h: SupplyHint | null, dismissed: string | null): string | null {
  if (!h) return null;
  return keyOf(h) === dismissed ? null : h.line;
}

export const keyOf = (h: SupplyHint): string => `${h.kind}:${h.kind === 'menu' ? h.line : h.item ?? ''}`;

/** OP-2: how long the line stays before it goes away by itself: its reading time plus a moment to look where it points. */
export const SUPPLY_LINE_EXTRA_MS = 2500;
export function supplyLineMs(text: string): number {
  return readingMs(text) + SUPPLY_LINE_EXTRA_MS;
}

export function setupSupplyHint3d(h: SupplyHint3dHooks): SupplyHint3d {
  const line = el('button', 'ui-panel supply3d');
  line.type = 'button';
  setHidden(line, true);
  line.setAttribute('aria-live', 'polite');
  h.ui.append(line);
  let hint: SupplyHint | null = null;
  let dismissed: string | null = null;
  let warned = false;
  let at = -Infinity;
  let asking = false;
  // Planting and harvesting require leaving the inn. Read the garden at most once per visit.
  let visit: { plants?: Plant[] } | null = null;
  let garden = false;
  let walked = false;
  /** When the line now on screen first showed (ms, tick clock), null = none. */
  let shownSince: number | null = null;
  line.addEventListener('click', () => {
    if (line.hidden || quiet()) return;
    if (garden) {
      const walk = h.seedWalk?.();
      if (!walk || walked) return;
      walked = true;
      if (hint) dismissed = keyOf(hint);
      setHidden(line, true);
      walk();
      return;
    }
    if (hint && isRestock(hint)) return h.restock?.(hint.kind as 'tap' | 'counter');
    if (hint) dismissed = keyOf(hint);
    setHidden(line, true);
  });

  const visible = (sel: string): boolean => {
    const e = h.ui.querySelector<HTMLElement>(sel);
    return !!e && !e.hidden && e.offsetParent !== null;
  };
  const quiet = (): boolean => !h.inTavern() || h.busy() || (h.guideOn ? h.guideOn() : visible('.g2.ui-panel')) || visible('.stage3d.ui-panel') || visible('.toast .toast-action');

  async function ask(): Promise<void> {
    if (asking || !visit) return;
    const here = visit;
    asking = true;
    try {
      const [p, tv, menuRows] = await Promise.all([h.api.getPlayer(), h.api.getTavern(), h.api.getMenu()]);
      if (here !== visit) return;
      const base = tv.open === false ? null : supplyHint({ materials: p.materials, tavern: tv, menuRows, landOpen: stageOpen('land'), who: p });
      const low = !warned && h.warnLowAle && !base && tv.open !== false && !tv.guests.some(g => g.phase === 'order')
        ? lowAleLine(p.materials, tv, p) : null;
      if (low || base?.kind === 'grow' || base?.kind === 'plant') {
        if (!here.plants) {
          here.plants = [];
          const { land } = await h.api.getFarm();
          if (here !== visit) return;
          if (land?.growing || land?.ripe) here.plants = Object.values((await h.api.getRealm(0)).realm.plants);
        }
        if (here !== visit) return;
        hint = base && plantingLine(base, p.materials, here.plants);
        if (low && !h.busy() && !h.seedWalk?.()) {
          const line = lowAleLine(afterHarvest(p.materials, here.plants), tv, p);
          if (line && h.warnLowAle?.(line)) warned = true;
        }
      } else hint = base;
      if (hint === null) dismissed = null; // stock came back: the next shortage may speak again
    } catch {
      hint = null;
    } finally {
      asking = false;
    }
  }

  return {
    tick(now: number): void {
      if (!h.inTavern()) {
        visit = null;
        hint = null;
        at = -Infinity;
        walked = false;
        setHidden(line, true);
        shownSince = null;
        dismissed = null; // back in the tavern the line may speak once more
        return;
      }
      visit ??= {};
      if (!asking && now - at >= POLL_MS) {
        at = now;
        void ask();
      }
      // Reuse the same 44px slot as the shortage. Looking in the bag only pauses the offer.
      const hidden = quiet();
      const offer = !hidden && !walked && !!h.seedWalk?.();
      if (garden !== offer) {
        garden = offer;
        line.classList.toggle('supply-garden', garden);
      }
      const text = hidden ? null : garden ? 'Walk to garden' : supplyLineOf(hint, dismissed);
      if (text === null) {
        setHidden(line, true);
        shownSince = null;
        return;
      }
      if (line.textContent !== text) {
        line.textContent = text;
        shownSince = null;
      }
      shownSince ??= now;
      // OP-2 (owner 17 Dec: "Out of turnips" stayed on screen in three shots): the line shows for its reading time, then goes away
      // like a tap would; the same shortage speaks again only after the stock changed or the next time you walk into the tavern.
      if (!garden && hint && !isRestock(hint) && now - shownSince >= supplyLineMs(text)) {
        dismissed = keyOf(hint);
        setHidden(line, true);
        shownSince = null;
        return;
      }
      setHidden(line, false);
    },
    shown: () => (line.hidden ? null : line.textContent),
  };
}
