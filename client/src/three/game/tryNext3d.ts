// GP3-1 TRY NEXT (3D): a Menu tile (no HUD button, owner rule) opens a small card with the 3 nearest unfinished goals from different
// loops. Every goal has a one-line why and a Go button: it opens the right panel, or says where to tap when the thing stands in the
// tavern. The ranking is shared/src/tryNext.ts (pure); this file only reads the GameAPI views and draws.
import { recipeViewer } from '../../api/recipeViewer.ts';
import { bookFacts, explorePlaces, firstMix, gearFacts, secondTableCost, supplyGoal, tryNext, type ExplorePlace, type GameAPI, type MaterialId, type StageView, type TryNextFacts, type TryNextGoal } from '@pixel-hotel/shared';
import { replayGuide } from './oldHand3d.ts';
import { stageOpen } from './stageStore.ts';
import { afterHarvest } from './plantedSupply.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import { renderedIcon } from '../../ui/tabIcons.ts';
import { furnitureIconUrl } from '../../ui/itemIcon.ts';
import { HUD_ICON, type HudIcon } from '../core/hudIcons.ts';
import { seedBarrowRoute, worldsPanel } from '../square/worldsRoute.ts';
import { TRAVEL_PICK_EVENT, TRAVEL_ROOMS_EVENT } from './travelTabs.ts';
import { squareEnabled } from '../square/squareFlag.ts';
import { BEACH_SEEN_KEY, OWN_ROOM_SEEN_KEY } from './ownRoomSeen.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { FROG_TOUR_EVENT } from './frogTour3d.ts';
import './tryNext3d.css';

// Match each goal to the picture on its menu tile or the station in the catalog.
const GOAL_ICON: Record<Exclude<TryNextGoal['loop'], 'brew' | 'cook' | 'table' | 'explore'>, IconName> = {
  commission: HUD_ICON.commissions, supply: 'sprout', plant: 'shovel',
  quest: HUD_ICON.quests, book: HUD_ICON.book, gear: HUD_ICON.workshop,
};

const PLACE_ICON: Record<ExplorePlace, IconName> = { splice: 'sprout', lake: HUD_ICON.pond, crypt: HUD_ICON.crypt, mine: 'pickaxe', beach: 'map', hotel: HUD_ICON.room, online: HUD_ICON.online };

function goalIcon({ loop, place }: TryNextGoal): SVGSVGElement {
  if (loop === 'explore') return pixelIcon(PLACE_ICON[place!]);
  if (loop === 'table') return renderedIcon(furnitureIconUrl('table'));
  if (loop === 'brew' || loop === 'cook') return renderedIcon(furnitureIconUrl(loop === 'brew' ? 'brewing_barrel' : 'stove'));
  return pixelIcon(GOAL_ICON[loop]);
}

export interface TryNext3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  /** The device storage: was the player in the own hotel room (ownRoomSeen.ts). */
  storage: Pick<SaveStorage, 'get'>;
  /** One-world mode hides the land pin on Travel. */
  oneWorld?: boolean;
  /** FH-C1: the tavern's garden door opens the land (oneWorld.ts landDoorOn): Go on a land goal says the way instead of opening the map. */
  landDoor?: boolean;
  /** The current tavern has a working garden door even before the Travel pin unlocks. */
  gardenHere?(): boolean;
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** Opens the tavern's commission board. */
  openCommissions(): void;
  seedWalk?(title: string): (() => void) | undefined;
}

// T14-2: exclude hidden farm goals before ranking so another goal can fill the third slot.
// The garden door still reaches land in one-world mode, even though neither pin is shown.
export function nextLandGoals(farm: TryNextFacts['farm'], materials: Partial<Record<MaterialId, number>>, stage: StageView, oneWorld = false, land?: TryNextFacts['land'], gardenHere = false) {
  const landOpen = (!stage.staged || stage.open.includes('land')) && stageOpen('land');
  return { farm: landOpen && !oneWorld ? farm : null, supply: supplyGoal(materials, landOpen || gardenHere, recipeViewer()), land: landOpen ? (land ?? null) : null };
}

/** FH-C1: the way to your land, for Try next and the welcome card: through the garden door (said as a toast) or the Travel map. */
export function goToLand(h: { panels: Panels; toast: Toast; landDoor: boolean }, then = 'then plant your seeds'): void {
  if (h.landDoor) {
    h.panels.close();
    h.toast(`Take the garden door in your tavern, ${then}.`);
  } else {
    h.panels.show('travel');
    h.toast(`Pick Your land on the map, ${then}.`);
  }
}

/** The Menu's Online tile (online/onlineTile3d.ts): not there = this page plays solo; 'Go online' = no account on this device yet. */
const onlineTile = (): HTMLElement | null => document.querySelector<HTMLElement>('.gm3d-tile[data-tile="online"]');

/** Go on a place never tried: the map with it picked, the hotel's room list (My room on top), or the same way in as the Online tile. */
export function goExplore(place: Exclude<ExplorePlace, 'splice'> | 'plank_peg', tile: () => HTMLElement | null = onlineTile): void {
  if (place === 'online') tile()?.click();
  else window.dispatchEvent(place === 'hotel' ? new CustomEvent(TRAVEL_ROOMS_EVENT) : new CustomEvent(TRAVEL_PICK_EVENT, { detail: place }));
}

export function setupTryNext3d(h: TryNext3dHooks) {
  const { api, panels, toast } = h;
  const shell = panelShell(h.ui, 'trynext-panel', 'Try next');
  const intro = el('div', 'catalog-sub');
  const list = el('div', 'tn-list');
  shell.body.append(intro, list);
  panels.add('trynext', shell.el);
  h.addToMenu('tryNext', 'Try next', 'Try next: three things you could do now', () => {
    guideEnd = false;
    open();
  });
  // LF6: while the guide shows, Try next is a button inside the guide card (game/guideCard3d.ts); its Menu tile steps aside.
  window.addEventListener('trynext-open', (e) => {
    guideEnd = (e as CustomEvent<{ guideEnd?: boolean } | null>).detail?.guideEnd === true;
    open();
  });
  // LF6: 'First steps' left the Menu; the replay is a quiet button at the foot of this card (progress3d.ts hears 'guide-replay').
  const replay = el('button', 'btn small tn-replay', 'Replay guide');
  replay.type = 'button';
  replay.addEventListener('click', () => {
    panels.close();
    void replayGuide(api);
  });
  // FRAWG'S TOUR (2 Jan, frogTour3d.ts): he goes on where you stopped, or shows you everything (also an older save); never by himself.
  const tour = el('button', 'btn small tn-replay', 'Tour with Frawg');
  tour.type = 'button';
  tour.addEventListener('click', () => {
    panels.close();
    window.dispatchEvent(new CustomEvent(FROG_TOUR_EVENT));
  });
  shell.strip.append(tour, replay);

  /** Opened by the end of the first steps: the panel says so itself (no toast beside it). */
  let guideEnd = false;
  const landDoor = (): boolean => !!(h.landDoor || h.oneWorld);
  const go = (g: TryNextGoal): void => {
    if (g.place === 'splice') goToLand({ panels, toast, landDoor: landDoor() }, 'then plant one seed and use the other on it');
    else if (g.go === 'explore') {
      if (g.place === 'online') panels.close(); // the tile opens its own panel or the name card
      goExplore(g.place!);
    } else if (g.go === 'commissions') h.openCommissions();
    else if (g.go === 'tavern') {
      panels.close();
      toast(g.loop === 'table' ? 'Open your bag, tap the chair, then Place. Put it at your table.' : g.loop === 'brew' ? 'Tap the brewing barrel with your batch.' : 'Tap the stove cooking your dish.');
    } else if (g.go === 'travel') {
      panels.show('travel');
      // BIG-LAND-6: only an old farm room with plants still has its pin (shared farmPlaceShown).
      toast('Pick Your farm on the map: harvest what still grows there.');
    } else if (g.go === 'land') {
      goToLand({ panels, toast, landDoor: landDoor() }, g.loop === 'plant' ? 'then punch the ripe plants' : 'then plant your seeds');
    } else if (g.go === 'square') {
      // 28 DEC: the chairs' stall in view and marked; the bare map opened on you, with Plank & Peg out of sight.
      if (worldsPanel() === 'townMap') return g.loop === 'table' ? goExplore('plank_peg') : panels.show('townMap');
      panels.close();
      if (g.loop === 'table') return void toast('Buy chairs at Plank & Peg on Castle Square.');
      toast('Buy seeds at the green Seed Barrow on Castle Square.');
    } else if (g.go === 'forge') window.dispatchEvent(new CustomEvent('forge-open')); // T13B-7: the Workshop on its Forge tab (progress3d.ts)
    else panels.show(g.go);
  };

  async function refresh(): Promise<void> {
    const tz = new Date().getTimezoneOffset();
    const [p, inv, t, farm, board, quests, stage] = await Promise.all([api.getPlayer(), api.getInventory(), api.getTavern(), api.getFarm(), api.getCommissionBoard(tz), api.getQuestBoard(tz), api.getStaging()]);
    const landGoals = nextLandGoals(farm, inv.materials, stage, h.oneWorld, farm.land, h.gardenHere?.());
    const doorTitle = landGoals.supply?.title;
    let planning = inv.materials;
    if (landGoals.supply && landGoals.land && (landGoals.land.growing || landGoals.land.ripe)) {
      const realm = await api.getRealm(0).catch(() => null);
      if (realm) {
        planning = afterHarvest(inv.materials, Object.values(realm.realm.plants));
        landGoals.supply = supplyGoal(planning, true, recipeViewer());
      }
    }
    const goals = tryNext({
      now: t.at,
      commissions: board,
      brews: t.brews,
      cooks: t.cooks,
      ...landGoals,
      explore: explorePlaces(stage, { roomSeen: h.storage.get(OWN_ROOM_SEEN_KEY) !== null, beachSeen: squareEnabled() ? h.storage.get(BEACH_SEEN_KEY) !== null : undefined, canMix: firstMix(inv.materials as Record<string, number | undefined>, p.splicesFound), canGoOnline: onlineTile()?.textContent?.includes('Go online') === true }),
      table: t.company ? { gems: p.wallet.gems, chairs: t.company.buy, cost: secondTableCost(t.company.buy) } : null,
      quests: [...quests.daily, ...(quests.event?.rows ?? [])],
      book: bookFacts(p),
      gear: gearFacts(p.gear, inv.materials as Record<string, number | undefined>),
      // T13C-3: a staged save never gets a goal for a place the Menu still hides (the Book, the Workshop, the board).
      open: stage.staged ? stage.open : undefined,
    });
    // Staging can leave fewer than three suggestions.
    intro.textContent = (guideEnd ? 'You run a tavern now! ' : '') + (goals.length === 1 ? 'One thing to try now.' : 'Pick what to do next.');
    intro.hidden = goals.length === 0;
    if (goals.length === 0) {
      list.replaceChildren(el('div', 'catalog-sub', 'No goals yet. Explore, plant a seed or pour a drink to get started.'));
      return;
    }
    list.replaceChildren(
      ...goals.map((g) => {
        const row = el('div', 'tn-row');
        const text = el('div', 'tn-text');
        const title = el('div', 'tn-title');
        title.append(goalIcon(g), g.title);
        text.append(title, el('div', 'tn-why', g.why));
        const directions = g.go === 'tavern' || g.go === 'square' || ((g.go === 'land' || g.place === 'splice') && landDoor());
        const supply = g.go === 'square' && g.loop === 'supply';
        const seeds = supply ? seedBarrowRoute(planning) : undefined;
        // The door rechecks the actual bag; only the shopping list includes plants on the land.
        const walk = seeds ?? (supply && doorTitle ? h.seedWalk?.(doorTitle) : undefined);
        const label = seeds ? 'Walk to seeds' : walk ? 'Walk to door' : supply && worldsPanel() === 'townMap' ? 'Map' : directions ? 'Where?' : g.go === 'travel' || g.go === 'land' || (g.go === 'explore' && g.place !== 'online' && g.place !== 'hotel') ? 'Map' : 'Open';
        const b = el('button', 'btn small tn-go', label);
        b.type = 'button';
        if (walk) b.style.cssText = 'max-width:92px;height:auto;white-space:normal;overflow-wrap:anywhere';
        b.setAttribute('aria-label', `${label} — ${g.title}`);
        b.addEventListener('click', walk ?? (() => go(g)));
        row.append(text, b);
        return row;
      }),
    );
  }

  function open(): void {
    tour.hidden = h.ui.classList.contains('g2-on'); // the first steps come first
    void refresh().then(() => panels.show('trynext'));
  }
  return { open, refresh };
}
