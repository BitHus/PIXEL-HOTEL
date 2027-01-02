import { firstHint } from '../core/hintOnce.ts';
import { recipeViewer } from '../../api/recipeViewer.ts';
import { refreshBagBait } from './bagBait.ts';
import type { BagOutfit } from '../charMaker/avatar3d.ts';
// HOTBAR and INVENTORY DRAWER in 3D: the 2D hotbar (ui/hotbar, ui/press) over the canvas is the drawer's peek; the bag is the drawer
// that slides up from it (game/inventoryDrawer3d.ts, 2.19; the old side Bag panel stays 2D only). BAG 10 DEC (owner): the hotbar holds only
// what the player put there (a tap in the bag; nothing jumps in by itself, a used-up stack leaves its slot). A furniture slot starts placing
// (build/build3d.ts); a block or seed slot is handed to `selectMaterial` (the blocks/farm worker's hook, three/blocks/); moving, the
// long press and the Drop button go through the GameAPI.
import {
  chainLine, countInInventory, fitsRoomKind, getBlockType, getFurnitureType, getMaterialType, hotbarBare, hotbarPutSlot, HOTBAR_SLOTS, isBlockId, isMaterialId, isSeedId, rankOf,
  roomDropsHere, type PlacedPlace, type GameAPI, type Inventory, type MaterialId, type Player, type Room,
  BASIC_TOOL, GEAR_PIECES, isBasicTool, isWeaponId, ownedHandWeapons, ownedWeapon, wieldedWeapon, getClothing, isCompanionPet, couldTryPairs, couldTryPartners, glowingSeeds, markGlowed,
  SOUTH_BEACH_ROOM_ID, type GearId, type HandSlot,
  GEMS_GAIN_ID, type Sized, type ClosedFind, type SurpriseTier, findStacks, SURPRISE_TIER_RANK,
} from '@pixel-hotel/shared';
import { findIconUrl, openFindCard } from '../../ui/findCard.ts';
import { setRunBagExtra } from '../../ui/runBar.ts';
import { itemName } from '../../ui/itemLinks.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { askDrop } from '../../ui/dropDialog.ts';
import { anyItemIconUrl, openItemCard, setItemCardLineage, setItemCardStock, setItemCardTool, type ToolCardAction } from '../../ui/itemCard.ts';
import { toolCard, toolReadyToast, toolSlotOf, toolUse, toolWorksAt, type ToolHome, type ToolSpot } from '../../ui/toolCard.ts';
import { attachItemTip, TIP_ATTR, tipItem } from '../../ui/itemTip.ts';
import { gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { starterTool, starterTools } from '../../ui/starterTools.ts';
import { createHotbar } from '../../ui/hotbar.ts';
import { DESKTOP_SLOTS, desktopRow } from './desktopBar.ts';
import { iconButton, textButton, typing } from '../../ui/dom.ts';
import { watchLayout } from '../../ui/layoutVars.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast, ToastPart } from '../../ui/toast.ts';
import { bagIcon, createInventoryDrawer } from './inventoryDrawer3d.ts';
import { furnitureMix } from './furnitureMix.ts';

import { pairSlots } from './pairSlots.ts';
import { cardPair, notMetLine } from './knownPair.ts';
import { whereIs } from './whereIs.ts';
import { setHandPicture } from '../core/handButton3d.ts';
import { HUD_ICON } from '../core/hudIcons.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';
import { RUN_FOOD, RUN_POTION, runBarWord, runExtras, runSlots, usableRunTool, type RunBarSource } from './runSlots.ts';
import { inventoryEntries, type InvEntry } from './inventoryModel3d.ts';

export interface Inventory3dHooks {
  /** TOOLS 21 DEC: the way to a tool's own place (the card's 'Go there'), or null while that place is not open yet. */
  travel?(home: ToolHome): (() => void) | null;
  /** TOOLS 21 DEC: opens the forge, or null while the workshop is not open yet. */
  forge?(): (() => void) | null;
  holdTool(id: import('../people/look3d.ts').HeldId | null): void;
  api: GameAPI;
  bagOutfit: BagOutfit;
  ui: HTMLElement;
  panels: Panels;
  menu: Pick<import('../core/gameMenu3d.ts').GameMenu, 'isOpen'>;
  toast: Toast;
  /** The info block top-left (the panel layout keeps clear of it). */
  info: HTMLElement;
  room(): Room;
  startPlacing(typeId: string): boolean;
  /** A block or seed slot was picked (null = put away). False = this place does not take it (yet). */
  selectMaterial(id: string | null): boolean;
  onPlayer(p: Player): void;
  /** ROOM DROPS: something was dropped on the floor (the drops view steps at once). */
  dropped?(): void;
  /** The ground direction toward the eye: a dropped thing lands on the player's near side, never hidden behind the doll. */
  dropToward?(): { x: number; y: number };
  /** May the inventory drawer open now (no run owns the screen, not placing or painting)? Default yes. */
  canOpenDrawer?(): boolean;
  drawerOpened?(): void;
  /** THE BAR IN A RUN (runSlots.ts): the mine or the crypt that is on, or null. */
  run?(): RunBarSource | null;
  /** R21-HB-E: points at the things of this id in the room on screen. False = none here. */
  showPlaced?(id: string): boolean;
  /** THE BLOCK REALM: true while every block and seed works where the player is (no room kind greys them out). */
  anywhere?(): boolean;
  /**
   * REALM WATER 3D + FV7: the held TOOLS shown in the hotbar's last empty slots (the realm's bucket in the last one, the watering can
   * before it; never saved in the layout). `full` = the water marker. Empty = none.
   */
  toolSlots?(): HotbarTool[];
  /** A tool went into the hand (its id) or was put away (null). */
  pickTool?(id: string | null): void;
  /** The bag's furniture as the GameAPI just returned it (every refresh): the build side keeps its own item list in step with it. */
  bagItems?(items: Inventory['furniture'], hotbar: Inventory['hotbar']): void | Promise<void>;
  /** SAVE 95: a closed pouch or chest opens (the doll cheers, its sound). */
  findOpened?(tier: SurpriseTier): void;
  /** L2c THE CARNIVAL PET (pet/companion3d.ts): which pet follows you, and let one out / put it away. */
  companion?: { out(): string | null; toggle(id: string): Promise<void> };
}

/** One hotbar tool slot (REALM WATER 3D bucket, FV7 watering can): its tool id for pickTool, its name, icon, water marker and tip. */
export interface HotbarTool {
  id: string;
  name: string;
  icon: string;
  full: boolean;
  title: string;
}

/** Public places keep inventory access without applying actions to the room behind them.
 * Travel can still open the realm before the square exits. */
export function inventoryMode(placing: boolean, town: boolean, inRealm: boolean) {
  if (placing) return 'hidden';
  return town && !inRealm ? 'browse' : 'play';
}

/** The hotbar index of each tool: the last empty slots from the right, the LAST tool in the last empty slot. Pure. */
export function toolSlotsAt(hotbar: readonly (string | null | undefined)[], tools: readonly { id: string }[]): Map<number, string> {
  const out = new Map<number, string>();
  let t = tools.length - 1;
  for (let i = hotbar.length - 1; i >= 0 && t >= 0; i--) if (!hotbar[i]) out.set(i, tools[t--]!.id);
  return out;
}

/** Starting tools and their forged replacements share the same held models and Punch behaviour. */
export function handTool(id: string) {
  if (isWeaponId(id)) return { model: `fight_${id}`, punch: false } as const; // WEAPONS IN THE HAND: its own shape and swing
  const slot = starterTool(id)?.slot ?? GEAR_PIECES.find(g => g.id === id)?.slot;
  if (slot === 'weapon' || slot === 'rod') return { model: slot === 'weapon' ? 'sword' : 'rod', punch: false } as const;
  if (slot === 'net') return { model: 'net', punch: false } as const;
  if (slot === 'pickaxe' || slot === 'axe' || slot === 'shovel') return { model: slot, punch: true } as const;
  return null;
}

/** One tap on a hotbar tool takes it in the hand or puts it away (26 Dec: the hand decides, so swapping must be one tap). The second tap of
 *  a quick pair is swallowed, so an old double-tap does not undo itself. */
export function hotbarToolTaps() {
  let last: { id: string; at: number } | null = null;
  return (id: string | null, now: number): boolean => {
    const pair = last !== null && last.id === id && now - last.at <= 380;
    last = id && !pair ? { id, at: now } : null;
    return id !== null && !pair;
  };
}

/**
 * THE HAND STAYS (owner 27 Dec: a chosen thing never leaves the hand because you tapped something else): only another slot, a double tap in
 * the bag or putting it away yourself changes it. So a stack that merely lands on the bar goes into an EMPTY hand, never over a full one.
 */
export const barTakesHand = (chosen: boolean, tool: string | null, stack: string | null): boolean => chosen || (tool === null && stack === null);

/** A Hold offer may add a shortcut only in a gap left after painting the other tools. */
export function canAddShortcut(rendered: readonly ({ id: string } | null)[], id: string): boolean {
  return rendered.includes(null) && !rendered.some(entry => entry?.id === id);
}

/** Older tool shortcuts that fit alongside the latest bag selection. */
export function besideTools<T extends Pick<InvEntry, 'id' | 'kind'>>(
  slots: readonly (T | null)[], stacks: readonly T[], beside: readonly string[], quick: T | undefined, visible = slots.length,
): T[] {
  const out: T[] = [];
  const reserve = quick && !slots.includes(quick) ? 1 : 0;
  const gaps = slots.slice(0, visible).filter(s => !s).length - reserve;
  for (const id of beside) {
    if (out.length >= gaps) break;
    const e = stacks.find(s => s.id === id && s.kind === 'tool');
    if (!e || e === quick || slots.includes(e) || out.includes(e)) continue;
    out.push(e);
  }
  return out;
}

/** The slot a new stack may push off a full bar: the last filled one that does not hold what is in the hand. Pure. */
export function slotToGive(hotbar: readonly (string | null)[], held: string | null): number | null {
  for (let i = hotbar.length - 1; i >= 0; i--) if (hotbar[i] && hotbar[i] !== held) return i;
  return null;
}

/** The forged tools the bag shows. An old save can still hold several swords: only the best one counts (wieldWeapon refuses the others), so only that one has a row. Pure. */
export const shownTools = (gear: readonly GearId[]) =>
  GEAR_PIECES.filter(g => gear.includes(g.id) && !isBasicTool(g.id) && (g.slot !== 'weapon' || g.id === ownedWeapon(gear)?.id));

/** A forged tool takes the place of the one it replaces (hand, shortcuts): the row of `id`, else the row of the same tool slot. Pure. */
export function toolNow(id: string, rows: readonly { id: string; kind: string }[]): string {
  if (rows.some(r => r.id === id)) return id;
  const slot = toolSlotOf(id);
  return (slot && rows.find(r => r.kind === 'tool' && toolSlotOf(r.id) === slot)?.id) || id;
}

/** A tool the doll can hold: a tap on its bar slot takes it or puts it away in every place (S27c-1); only the can and bucket need land. */
export const holdableTool = (id: string): boolean => !!handTool(id) || id === 'bucket' || id === 'watering_can';

export async function setupInventory3d(h: Inventory3dHooks) {
  const { api, toast, panels } = h;
  let placing = false;
  let town = false;
  const mode = () => inventoryMode(placing, town, h.anywhere?.() === true);
  const browsing = () => mode() === 'browse';
  let inv: Inventory = await api.getInventory();
  const mouse = matchMedia('(pointer: fine) and (hover: hover)');
  let row = inv.hotbar;
  setItemCardStock((id) => inv.materials[id] ?? 0);
  let selected: number | null = null;
  let material: string | null = null;
  let putAwayNotice: { id: string; text: readonly ToastPart[] } | null = null;
  // Called only once the room or land has accepted the block or seed.
  function takeMaterial(id: string): void {
    material = id;
    redrawBag();
    if (putAwayNotice?.id === id) {
      toast.clear?.(putAwayNotice.text);
      putAwayNotice = null;
    }
  }
  /** REALM WATER 3D + FV7: the slots that show a tool now (index -> tool id) and the tool in the hand (null = none). */
  let toolAt = new Map<number, string>();
  let toolHeld: string | null = null;
  /** The hand of the save is read once, on the first refresh. */
  let handRead = false;
  /** The can and the bucket only work on your land: elsewhere they wait in the hand, and the land gets them back on the way in. */
  let waterLive = false;
  /** WEAPONS IN THE HAND: the bag row of the weapon last held (null = the sword you forged). */
  let weaponNow: string | null = null;
  let runWord = '';
  /** The potions and lunch box this run has shown (runExtras); null = no run. */
  let extrasShown: string[] | null = null;
  const spot = (): ToolSpot => (h.anywhere?.() === true ? 'land' : h.room().id === SOUTH_BEACH_ROOM_ID ? 'beach' : town ? 'town' : h.room().kind);
  /** South Beach shows the bag to look at only, but its tools do work there. */
  const beachTool = (e: InvEntry | null | undefined): boolean => e?.kind === 'tool' && spot() === 'beach' && toolWorksAt(e.id, 'beach');
  const dropTool = (): void => {
    if (toolHeld === null) return;
    toolHeld = null;
    void api.holdTool(null); // the rules read the same hand (Player.equipped.hand)
    h.holdTool(null);
    h.pickTool?.(null);
  };

  /** The accepted block or seed takes the tool's place (putting the tool away also clears the land's pick, so it is picked again). */
  const swapTool = (id: string): void => {
    if (toolHeld === null) return;
    dropTool();
    h.selectMaterial(id);
  };

  /** The big hand button shows what is in the hand (core/handButton3d.ts). */
  const VERB: Partial<Record<string, string>> = { pickaxe: 'Dig', shovel: 'Dig', axe: 'Chop', rod: 'Fish' };
  const showHand = (): void => {
    const e = toolHeld !== null ? stacks.find(s => toolKey(s.id) === toolHeld) : material !== null ? stacks.find(s => s.id === material) : undefined;
    const verb = e?.kind === 'tool' ? VERB[toolSlotOf(e.id) ?? ''] : undefined;
    setHandPicture(e ? { id: e.id, url: bagIcon(e), ...(verb ? { verb } : {}) } : null);
  };
  const run = (): RunBarSource | null => h.run?.() ?? null;
  const select = (index: number | null): void => {
    selected = index;
    hotbar.setSelected(index);
    showHand();
    redrawBag();
  };
  const putAway = (): void => {
    if (material !== null) h.selectMaterial(null);
    material = null;
  };
  /** The open bag says what is in the hand (the check mark, 'in your hand'): drawn again when that changes (playtest 25 Dec). */
  function redrawBag(): void {
    if (drawer.isOpen) drawer.refresh(stacks);
  }

  let rendered: (InvEntry | null)[] = [];
  let quickId: string | null = null;
  let quickSlot: number | null = null;
  /** TESTER 18 DEC M2: the tool shortcut (a rod on the hotbar) is device state, never the save: kept across a reload (paintBar still drops
   *  it when the tool is gone or no visible slot is free). Read once, on the first refresh. */
  const QUICK_KEY = 'hotbarQuickTool';
  let quickRead = false;
  /** The hand tools whose shortcut the newest one took over: they stay on the bar too while there are free slots (26 Dec: with the tool in
   *  the hand deciding, axe and rod are swapped all the time). Device state as well. */
  const BESIDE_KEY = 'hotbarToolsBeside';
  let beside: string[] = [];
  const setBeside = (ids: string[]): void => {
    beside = ids;
    try {
      storage.set(BESIDE_KEY, ids.join());
    } catch {
      /* as below */
    }
  };
  const setQuick = (id: string | null): void => {
    if (id !== null && quickId !== id) setBeside([...beside, ...(quickId !== null && handTool(quickId) ? [quickId] : [])].filter((x, i, all) => x !== id && all.indexOf(x) === i).slice(-4));
    quickId = id;
    try {
      if (id === null) storage.remove(QUICK_KEY);
      else storage.set(QUICK_KEY, id);
    } catch {
      /* a blocked storage only means the shortcut is not kept over a reload */
    }
  };
  let reserving: Promise<void> | null = null;
  // Only free a real slot when there is no visible space. Return its entire stack to the bag.
  async function pinQuick(id: string): Promise<void> {
    if (reserving) await reserving;
    if ([...toolAt.values()].includes(toolKey(id))) return;
    const visible = row;
    const tools = h.toolSlots?.() ?? [];
    const reserve = tools.length;
    const tool = tools.findIndex(t => t.id === toolKey(id));
    const need = (tool < 0 ? reserve + 1 : reserve - tool) - visible.filter(v => !v).length;
    // A full bar only makes room for something you use from it (a tool, your pet): a tap on food or clothes never moves a stack.
    if (need > 0 && !isCompanionPet(id) && !stacks.some(e => e.id === id && e.kind === 'tool')) return;
    setQuick(id);
    if (need > 0) {
      const targets = visible.map((v, i) => v && i !== selected ? i : -1).reverse().filter(i => i >= 0);
      reserving = (async () => {
        for (const index of targets.slice(0, need)) {
          if (index >= HOTBAR_SLOTS) { pinExtra(index, null); continue; }
          if (!await api.hotbarToBag(index)) { toast('No free hotbar slot.'); break; }
        }
        await refresh();
      })();
      try { await reserving; } finally { reserving = null; }
      return;
    }
    paintBar();
  }
  let stacks: InvEntry[] = [];
  let equipping = false;
  /** Tool `e` goes into the hand: on the doll, on the bar and in the save (the rules read it there). A block or seed leaves the hand. */
  function grip(e: InvEntry): void {
    putAway();
    dropTool();
    toolHeld = toolKey(e.id);
    const slot = toolSlotOf(e.id) as HandSlot;
    if (slot === 'weapon') weaponNow = isWeaponId(e.id) ? e.id : null;
    if (slot === 'weapon') void api.wieldWeapon((starterTool(e.id) ? BASIC_TOOL.weapon : e.id) as GearId); // which weapon, too
    else void api.holdTool(slot);
    const tool = handTool(e.id);
    if (tool) h.holdTool(tool.model);
    else if (h.toolSlots?.().some(t => t.id === toolHeld)) {
      waterLive = true;
      h.pickTool?.(toolHeld);
    }
    paintBar(); // marks its slot too, also on the bar of a run (S27b-2: a second look here knew only the bar outside a run)
  }
  const toolKey = (id: string): string => id === 'bucket' ? '@bucket' : id === 'watering_can' ? '@can' : id;
  const gearId = (id: string): string => id === '@bucket' ? 'bucket' : id === '@can' ? 'watering_can' : id;
  const equipped = (id: string): boolean => h.bagOutfit.wearing(id) || material === id || toolHeld === toolKey(id)
    || (material === null && selected !== null && row[selected] === id);
  const action = (e: InvEntry): string | null => {
    if (e.kind === 'clothes' && getClothing(e.id)?.slot !== 'hair') return equipped(e.id) ? 'Take off' : 'Wear';
    if (h.companion && isCompanionPet(e.id)) return h.companion.out() === e.id ? 'Put away' : 'Let out';
    if (e.kind !== 'tool' || (browsing() && !beachTool(e))) return null;
    if (!handTool(e.id) && e.id !== 'bucket' && e.id !== 'watering_can') return null;
    if (equipped(e.id)) return 'Put away';
    return toolWorksAt(e.id, spot()) ? 'Equip' : null; // TOOLS 21 DEC: elsewhere a double-tap opens its card ('Go there')
  };
  /** `bar` = a tap on the hotbar: a tool goes in the hand or away also where it does no work (the card's button stays 'Go there'). */
  async function equip(e: InvEntry, bar = false): Promise<void> {
    if (reserving) await reserving;
    if (equipping || !(action(e) || (bar && e.kind === 'tool' && holdableTool(e.id)))) return;
    if (e.kind === 'clothes') {
      equipping = true;
      try {
        if (!(await h.bagOutfit.toggle(e.id))) toast('Could not change this piece.');
      } finally {
        equipping = false;
        drawer.refresh(stacks);
      }
      return;
    }
    if (isCompanionPet(e.id)) {
      equipping = true;
      try {
        await h.companion?.toggle(e.id);
      } finally {
        equipping = false;
        drawer.refresh(stacks);
      }
      return;
    }
    const key = toolKey(e.id);
    const water = key === '@bucket' || key === '@can';
    if (water && toolHeld !== key && !h.toolSlots?.().some(t => t.id === key)) return toast('Use this tool on your land.');
    // Putting a hand-only tool away moves no stack.
    if (toolHeld !== key && quickId !== e.id && ![...toolAt.values()].includes(key)) await pinQuick(e.id);
    // Pinning may have awaited an inventory refresh that replaced this starter with an upgrade.
    if (!stacks.some(s => s.id === e.id)) return;
    if (toolHeld === key) {
      dropTool();
      select(null);
      paintBar();
    } else {
      grip(e);
      if (!water) toast(toolReadyToast(e, bagIcon(e)));
    }
    drawer.refresh(stacks);
  }
  const adjacent = (stock: Inventory, a: string, b: string): boolean => {
    const row = stock.hotbar;
    return row.includes(a) && row.includes(b) && Math.abs(row.indexOf(a) - row.indexOf(b)) === 1;
  };

  async function changePair(result: string, a: string, b: string, remove: boolean): Promise<void> {
    const stock = await api.getInventory();
    const pair = cardPair(result, (await api.getPlayer()).splicesFound ?? [], stock.materials);
    if (!pair || pair.missing.length || pair.a !== a || pair.b !== b || adjacent(stock, a, b) !== remove) {
      return toast('Your bag changed. Check the seed again.');
    }
    const plan = remove ? [a, b].map(id => ({ evict: stock.hotbar.indexOf(id) }))
      : pairSlots(stock, a, b, HOTBAR_SLOTS, toolReserve() + Number(quickId !== null));
    if (!plan) return toast('No room for a pair on this hotbar.');
    for (const step of plan) {
      const updated = 'evict' in step ? await api.hotbarToBag(step.evict) : await api.moveSlot(step.from, step.to);
      if (!updated) return toast('Could not finish moving the pair. Check your bag.');
    }
    toast(remove ? 'Both seeds returned to your bag.' : 'Both seeds are on your hotbar.');
  }

  function showCard(id: string): void {
    if (id.startsWith('find:')) return void lookInside(id);
    const pair = cardPair(id, foundMixes, inv.materials);
    if (!pair) return openItemCard(h.ui, id);
    const pinned = adjacent(inv, pair.a, pair.b);
    openItemCard(h.ui, id, { ...pair, pinned, run() {
      if (reserving) return;
      reserving = changePair(id, pair.a, pair.b, pinned).catch(() => { toast('Could not move both seeds.'); })
        .finally(async () => {
          try {
            await refresh();
            if (material !== null) {
              const slot = row.indexOf(material);
              if (slot < 0) { putAway(); select(null); }
              else select(slot);
            } else if (toolHeld === null) select(null);
            drawer.refresh(stacks);
          } finally { reserving = null; }
        });
    } });
  }
  // SAVE 95 POUCHES AND CHESTS IN THE BAG (shared closedFinds.ts, ui/findCard.ts): closed until you open them, here or out of the run bag.
  let finds: readonly ClosedFind[] = [];
  let wardrobe: Readonly<Record<string, number>> = {};
  async function lookInside(key: string): Promise<void> {
    const held = new Set((await api.getRun())?.run.heldFinds); // the run stands still behind the card
    toast.clear?.(); // its 'in your bag' line has an Open button too
    openFindCard({
      ui: h.ui,
      stacks: () => findStacks(finds),
      open: async (ids) => {
        const opened = await api.openFinds(ids);
        await refresh();
        return opened;
      },
      held: () => held,
      owned: () => new Set(Object.keys(wardrobe).filter((id) => (wardrobe[id] ?? 0) > 0)),
      nameOf: (id) => (id === GEMS_GAIN_ID ? 'Gems' : itemName(id)),
      iconOf: (id) => (id === GEMS_GAIN_ID ? pixelIconUrl('payGem') : anyItemIconUrl(id)),
      reduced: prefersReducedMotion,
      sound: (tier) => h.findOpened?.(tier),
    }, key);
  }
  setRunBagExtra((close) => {
    const stacks = findStacks(finds);
    if (stacks.length === 0) return null;
    return textButton(`Pouches and chests: ${finds.length}${run()?.place === 'crypt' ? '' : ' (safe)'}`, () => { close(); void lookInside(stacks[0]!.key); });
  });
  /** The dot on the Bag button: a find you have not had the bag open for (this device). */
  const FINDS_SEEN_KEY = 'findsSeen';
  function markFinds(seen: boolean): void {
    const newest = Math.max(0, ...finds.map((f) => f.id));
    if (seen && newest > 0) try { storage.set(FINDS_SEEN_KEY, String(newest)); } catch { /* the dot only shows again */ }
    bagButton.classList.toggle('find-new', !seen && newest > Number(storage.get(FINDS_SEEN_KEY) ?? 0));
  }
  // TOOLS 21 DEC: a tool's card shows its tiers and what comes next, with the one or two things you can do with it now.
  setItemCardTool((id) => {
    const pet = isCompanionPet(id) && run() === null ? stacks.find((s) => s.id === id) : undefined;
    const petAct = pet ? action(pet) : null;
    if (pet && petAct) return { tiers: [], lines: [], actions: [{ label: petAct, run: () => void equip(pet) }] };
    const card = toolCard(id, gearNow as Player['gear'], (m) => inv.materials[m] ?? 0);
    const use = toolUse(id);
    if (!use) return null;
    const actions: ToolCardAction[] = [];
    const e = stacks.find((s) => s.id === id && s.kind === 'tool');
    const act = e ? action(e) : null;
    if (e && act) actions.push({ label: act, run: () => void equip(e) });
    else if (e && !toolWorksAt(id, spot())) {
      const go = h.travel?.(use.home);
      if (go) actions.push({ label: 'Go there', run: () => { drawer.close(); go(); } });
    }
    const forge = card?.ready ? h.forge?.() : null;
    if (forge) actions.push({ label: 'Forge', run: () => { drawer.close(); forge(); } });
    return { tiers: card?.tiers ?? [], lines: [use.where, ...(card ? [card.next] : [])], actions };
  });
  const toolTap = hotbarToolTaps();
  const hotbar = createHotbar(h.ui, {
    overlays: { menu: h.menu, panels },
    onTap: (index) => {
      if (h.ui.querySelector('.confirm-shade .item-card')) return;
      const r = run();
      if (r) return runTap(r, rendered[index] ?? null);
      if (drawer.movePicked(index)) return;
      // L2c: a pet on the hotbar: a tap lets it out or puts it away (it never goes into the hand), on the square too: it follows you there.
      const pet = rendered[index];
      if (pet && h.companion && isCompanionPet(pet.id)) return void equip(pet);
      if (browsing() && pet?.kind !== 'tool') {
        const entry = rendered[index];
        // 27 DEC (play test: the pickaxe stayed in the hand on the square): an empty slot is the fist, in every place.
        if (!entry) {
          dropTool();
          putAway();
          select(index);
        } else if (!h.ui.querySelector('dialog[open]')) showCard(entry.id);
        return;
      }
      const shortcut = index === quickSlot ? quickId : toolAt.get(index);
      const accept = toolTap(rendered[index]?.kind === 'tool' ? shortcut ?? null : null, performance.now());
      if (shortcut) {
        const e = stacks.find(s => s.id === gearId(shortcut));
        if (e) {
          if (!holdableTool(e.id)) showCard(e.id);
          else if (accept) void equip(e, true);
        }
        return;
      }
      const id = rendered[index]?.id;
      if (!id) {
        dropTool();
        putAway();
        return select(index);
      }
      if (isSeedId(id) || isBlockId(id)) {
        const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id).name;
        if (material === id) {
          putAway();
          select(null);
          putAwayNotice = { id, text: [{ name, rank: rankOf(id) }, ' put away.'] };
          return toast(putAwayNotice.text);
        }
        if ((inv.materials[id] ?? 0) === 0) return toast(['No ', { name, rank: rankOf(id) }, ' left.']);
        if (!h.selectMaterial(id)) return toast([{ name, rank: rankOf(id) }, ': blocks and seeds cannot be used in this room.']); // refused: the hand stays
        swapTool(id);
        takeMaterial(id);
        const tryKeys = couldTry().get(id as never) ?? [];
        if (glowingSeeds(new Map([[id as never, tryKeys]]), glowed).length) {
          glowed = markGlowed(glowed, tryKeys);
          const mates = couldTryPartners(id as never, tryKeys).map(s => getMaterialType(s).name);
          toast([{ name, rank: rankOf(id) }, notMetLine(name, mates)]);
        }
        select(index);
        return paintBar();
      }
      // Placing a piece borrows the screen, not the hand: what you held is there again after it.
      if (countInInventory(inv.furniture, id) === 0) return toast(['No ', { name: getFurnitureType(id).name, rank: rankOf(id) }, ' left in the bag.']);
      if (h.startPlacing(id)) panels.close();
    },
    // The delegated item tip handles long presses without moving a stack.
    onHold: () => {},
  }, DESKTOP_SLOTS);

  /** A run slot puts the pickaxe, net or weapon in hand. Potions and food are used at once. */
  function runTap(r: RunBarSource, e: InvEntry | null): void {
    if (!e) return;
    if (e.id === RUN_POTION) return r.potions <= 0 ? toast('No potions: buy them at the Blacksmith.') : r.healthy ? toast('You are not hurt.') : r.drink();
    if (e.id === RUN_FOOD) return r.food <= 0 ? toast('Lunch box empty. Pack food at the crypt entrance.') : r.eat();
    const slot = e.kind === 'tool' ? toolSlotOf(e.id) : null;
    if (usableRunTool(r.place, slot)) {
      if (toolHeld !== toolKey(e.id)) grip(e);
      return;
    }
    toast(r.place === 'crypt' ? `${e.name}: not in the crypt. Your weapon does the work.` : `${e.name}: not in the mine.`);
  }

  /** Things can lie here: your land, or a room of your own (a hotel hall or a visit shows no Drop button). */
  const dropsHere = (): boolean => h.anywhere?.() === true || (h.room().ownerId === playerId && roomDropsHere(h.room().kind));
  /** ROOM DROPS: the Drop button (amount stepper, a second ask for ranked or big stacks), then GameAPI dropItem. */
  async function dropFromBag(id: string): Promise<void> {
    if (browsing()) return;
    if (!isMaterialId(id)) return;
    if (!dropsHere()) return toast('Drop things in your rooms, tavern or land.');
    const type = getMaterialType(id);
    const qty = await askDrop(h.ui, { name: type.name, rank: type.rank, have: inv.materials[id] ?? 0, image: materialIconUrl(id) });
    if (qty < 1) return;
    const r = await api.dropItem(id as MaterialId, qty, h.dropToward?.());
    if (!r.ok) {
      const why: Record<string, string> = { room_full: 'Too many things lie on the ground here.', no_drop: 'This cannot be dropped.', not_enough: 'You do not have that many.' };
      return toast(why[r.problem] ?? 'You cannot drop that here.');
    }
    toast(`Dropped ${qty} x ${type.name}.`);
    h.dropped?.();
    await refresh();
  }
  // The Bag button sits at the right end of the hotbar (as in 2D): it opens the drawer.
  const bagButton = iconButton('bag', 'Bag (I)', () => { const r = run(); if (r) r.openBag(); else drawer.toggle(); }, 'hotbar-bag');
  hotbar.el.appendChild(bagButton);
  attachItemTip(hotbar.el, h.ui, () => inspected(), { mouseHold: true, showCard });
  const storage = prefixedStorage(browserStorage());
  const EXTRA_KEY = 'hotbarExtra';
  let extras = (storage.get(EXTRA_KEY) ?? '').split(',').map(id => id || null);
  function pinExtra(slot: number, id: string | null): void {
    extras = extras.map(old => old === id ? null : old);
    extras[slot - HOTBAR_SLOTS] = id;
    try { storage.set(EXTRA_KEY, extras.join()); } catch { /* session only */ }
  }
  // GP3-6 / GP3-12: the gear owned, read on every refresh, so a bar's loop line names the next forge piece.
  let gearNow: readonly string[] = [];
  let sizesNow: Sized['fishSizes'];
  const fishBag = (): Sized => ({ materials: inv.materials, ...(sizesNow ? { fishSizes: sizesNow } : {}) });
  let foundMixes: readonly string[] = [];
  /** SPLICE READY (GP3-4 COULD TRY): seeds in the bag that make something with another bag seed in a pair never found glow until you pick them up once (this visit only). */
  let glowed: string[] = [];
  const couldTry = () => couldTryPairs(Object.keys(inv.materials).filter(k => isSeedId(k) && (inv.materials[k as MaterialId] ?? 0) > 0) as never, foundMixes);
  /** R21-HB-E WHERE IS IT: what stands in your rooms (read with every refresh while the bag is open). */
  let placed: Record<string, PlacedPlace[]> = {};
  let playerId: number | null = null;
  const drawer = createInventoryDrawer({
    whereIs: (query) => whereIs(query, placed, browsing() || h.anywhere?.() === true || h.room().ownerId !== playerId ? null : h.room().id),
    showPlaced: (id) => { if (h.showPlaced?.(id) === false) toast('It is not here any more.'); },
    fishBag,
    furnitureMix: id => furnitureMix(id, foundMixes, inv.materials),
    next: (id) => chainLine({ materials: inv.materials as Record<string, number | undefined>, gear: gearNow, recipes: recipeViewer()?.recipes ?? [] }, id),
    ui: h.ui,
    hotbar: hotbar.el,
    bagButton,
    storage,
    equipped,
    action,
    toolNote: e => toolUse(e.id)?.where ?? null,
    equip: e => void equip(e),
    quick: e => pinQuick(e.id),
    slots: () => rendered,
    isQuick: id => (id === quickId || beside.includes(id)) && rendered.some(s => s?.id === id),
    clearQuick: e => {
      if (beside.includes(e.id)) setBeside(beside.filter(x => x !== e.id));
      else if (e.id !== quickId) {
        if (toolTap(toolKey(e.id), performance.now())) void equip(e);
        return;
      }
      if (toolHeld === e.id) { dropTool(); select(null); }
      if (e.id === quickId) setQuick(null);
      paintBar();
      drawer.refresh(stacks);
    },
    canOpen: () => !hotbar.el.hidden && (h.canOpenDrawer?.() ?? true)
      && !(browsing() && h.ui.querySelector('dialog[open], .confirm-shade')),
    changed: (open) => {
      if (!open) return;
      h.drawerOpened?.();
      markFinds(true);
      h.ui.classList.add('bag-used');
      panels.close();
      // Collect can change dishes and mugs without a wallet change or a successful carry.
      void refresh();
    },
    place: (typeId) => {
      if (browsing()) return;
      if (countInInventory(inv.furniture, typeId) === 0) return toast(`No ${getFurnitureType(typeId).name} left in the bag.`);
      if (h.startPlacing(typeId)) panels.close();
    },
    use: (e, take) => void putOnBar(e, take),
    inspected: () => inspected(),
    inspectKnown: () => inspectKnown,
    toHotbar: async (e, slot) => {
      if (slot >= HOTBAR_SLOTS) {
        if (slot >= row.length) return;
        // Desktop shortcuts point into the bag. Release a saved stack before pinning it.
        if (!e.bagSlot) {
          if (e.hotbar === null || inv.hotbar[e.hotbar] !== e.id) return;
          if (!await api.hotbarToBag(e.hotbar)) return toast('That cannot go there.');
        }
        pinExtra(slot, e.id);
        await refresh();
        return pickOnBar(e.id, false);
      }
      const from = e.bagSlot ?? (e.hotbar !== null ? { area: 'hotbar' as const, index: e.hotbar } : null);
      if (!from) return;
      const moved = await api.moveSlot(from, { area: 'hotbar', index: slot });
      if (!moved) toast('That cannot go there.');
      await refresh();
      if (moved) pickOnBar(e.id, false);
    },
    toBag: (e) => {
      if (e.hotbar === null) return;
      if (material === e.id) putAway();
      if (selected === e.hotbar) select(null);
      if (e.hotbar >= HOTBAR_SLOTS) {
        pinExtra(e.hotbar, null);
        void refresh();
        return;
      }
      void api.hotbarToBag(e.hotbar).then((l) => {
        if (!l) toast('That slot is empty already.');
        return refresh();
      });
    },
    card: showCard,
    drop: (id) => void dropFromBag(id),
    canDrop: (id) => !browsing() && isMaterialId(id) && getMaterialType(id).noDrop !== true && dropsHere(),
    usable: (typeId) => !browsing() && countInInventory(inv.furniture, typeId) > 0 && fitsRoomKind(getFurnitureType(typeId), h.room()),
  });
  panels.onChange(() => {
    if (panels.open !== null) drawer.close();
  });
  watchLayout(h.ui, h.info, [hotbar.el]);

  // BAG 10 DEC: the one-time hint line for INSPECT (hold / right-click) goes once this device has inspected an item.
  const INSPECT_KEY = 'bagInspected';
  let inspectKnown = storage.get(INSPECT_KEY) === '1';
  function inspected(): void {
    if (inspectKnown) return;
    inspectKnown = true;
    try {
      storage.set(INSPECT_KEY, '1');
    } catch {
      /* a blocked storage only means the hint shows again next time */
    }
  }
  /** The held tools keep the hotbar's last empty slots. */
  const toolReserve = (): number => h.toolSlots?.().length ?? 0;
  /** After a stack landed on the hotbar: `chosen` (a double tap) or an empty hand takes it; else the hand keeps what it holds. */
  function pickOnBar(id: string, chosen: boolean): void {
    const i = row.indexOf(id);
    if (i < 0) return;
    if (!barTakesHand(chosen, toolHeld, material)) {
      if (material !== id && (isSeedId(id) || isBlockId(id)) && firstHint('bag.hold')) toast('On your bar. Tap it there to hold it.');
      return paintBar();
    }
    if (chosen && !isSeedId(id) && !isBlockId(id) && (toolHeld !== null || material !== null)) return paintBar();
    if (browsing()) return select(i);
    dropTool();
    if (isSeedId(id) || isBlockId(id)) {
      if (material === id) return select(i);
      const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id).name;
      if ((inv.materials[id] ?? 0) > 0 && h.selectMaterial(id)) takeMaterial(id);
      else {
        putAway();
        toast([{ name, rank: rankOf(id) }, ': on the hotbar, but not usable in this place.']);
      }
      return select(i);
    }
    putAway();
    select(i);
  }
  /**
   * BAG 10 DEC (owner: "when you click on it in the inventory, it moves to the hotbar"): a tap on a furniture piece, block or seed puts it
   * on the hotbar (shared hotbarPutSlot: the first free slot, a full bar replaces the picked slot, else the last; the replaced stack goes
   * back to the bag) and picks it.
   */
  let putting: Promise<void> = Promise.resolve();
  /** One at a time: the second tap of a double tap comes while the first is still moving the stack. */
  function putOnBar(e: { id: string; hotbar: number | null }, chosen: boolean): Promise<void> {
    putting = putting.then(() => putOne(e, chosen)).catch(() => toast('That cannot go on the hotbar.'));
    return putting;
  }
  async function putOne(e: { id: string; hotbar: number | null }, chosen: boolean): Promise<void> {
    if (reserving) await reserving;
    // Reserve a held tool. paintBar keeps an unheld shortcut wherever space remains.
    const keep = quickId !== null && toolHeld === toolKey(quickId);
    const give = slotToGive(row, material);
    const put = hotbarPutSlot(row, e.id, chosen && selected !== null && !toolAt.has(selected) ? selected : give, toolReserve() + Number(keep));
    if (!put) return;
    if (put.move && put.slot >= HOTBAR_SLOTS) {
      pinExtra(put.slot, e.id);
    } else if (put.move) {
      if (put.evict !== null) {
        if (!(await api.hotbarToBag(put.slot))) return toast('That slot is empty already.');
        inv = await api.getInventory();
      }
      const area = isMaterialId(e.id) ? 'materials' : 'furniture';
      const index = put.from ?? inv.bag[area].indexOf(e.id);
      const from: Parameters<typeof api.moveSlot>[0] = put.from === undefined ? { area, index } : { area: 'hotbar' as const, index };
      if (index < 0 || !(await api.moveSlot(from, { area: 'hotbar', index: put.slot }))) {
        await refresh();
        return toast('That cannot go on the hotbar.');
      }
    }
    await refresh();
    pickOnBar(e.id, chosen);
    drawer.refresh(stacks);
  }

  async function refresh(): Promise<void> {
    applyMode(); // Realm entry and exit can change the mode even when the square remains mounted.
    inv = await api.getInventory();
    await h.bagItems?.(inv.furniture, inv.hotbar);
    const p = await api.getPlayer();
    gearNow = p.gear;
    finds = p.closedFinds ?? [];
    wardrobe = p.wardrobe;
    markFinds(drawer.isOpen);
    sizesNow = p.fishSizes;
    playerId = p.id;
    if (drawer.isOpen) placed = await api.getPlacedPlaces();
    foundMixes = p.splicesFound ?? [];
    h.onPlayer(p);
    const m = inv.materials;
    refreshBagBait(m);
    if (material !== null && (m[material as keyof typeof m] ?? 0) === 0) {
      putAway();
      select(null);
    }
    setItemCardLineage(() => ({ found: p.splicesFound, seen: p.seen, bag: fishBag() }));
    const liveTools = h.toolSlots?.() ?? [];
    const tools = shownTools(p.gear).map(g => { // TOOLS 21 DEC: a basic tier shows as its starter row
      const live = liveTools.find(t => t.id === toolKey(g.id));
      return { id: g.id, name: g.name, icon: live?.icon ?? gearIconUrl(g.id), title: live?.title ?? toolUse(g.id)?.where ?? 'Worn by itself' };
    });
    const weapons = ownedHandWeapons(p.gear).map(w => ({ id: w.id, name: w.name, icon: gearIconUrl(w.id), title: w.line }));
    weaponNow = wieldedWeapon(p)?.id ?? null;
    stacks = inventoryEntries(inv, p.wardrobe, [...starterTools(p.gear), ...tools, ...weapons], p.potions, finds);
    row = inv.hotbar;
    if (mouse.matches) {
      const bag = stacks.filter(e => e.bagSlot && (e.kind === 'furniture' || e.tab === 'blocks' || e.tab === 'seeds'));
      row = desktopRow(inv.hotbar, extras, bag.map(e => e.id));
      for (let i = HOTBAR_SLOTS; i < row.length; i++) {
        const entry = bag.find(e => e.id === row[i]);
        if (entry) entry.hotbar = i;
        else if (extras[i - HOTBAR_SLOTS]) pinExtra(i, null);
      }
    }
    if (!quickRead) {
      quickRead = true;
      if (quickId === null) quickId = storage.get(QUICK_KEY) ?? null;
      if (!beside.length) beside = (storage.get(BESIDE_KEY) ?? '').split(',').filter(id => id && id !== quickId);
    }
    if (quickId !== null) quickId = toolNow(quickId, stacks);
    beside = beside.map(id => toolNow(id, stacks));
    if (toolHeld !== null && !toolHeld.startsWith('@')) toolHeld = toolNow(toolHeld, stacks);
    paintBar();
    const water = liveTools.some(t => t.id === toolHeld);
    if (water && !waterLive) h.pickTool?.(toolHeld);
    waterLive = water;
    if (!handRead) {
      handRead = true;
      const had = rowOf(p.equipped?.hand ?? '');
      if (had && toolHeld === null && material === null) grip(had);
      else if (toolHeld === null) void api.holdTool(null);
    }
    drawer.refresh(stacks);
  }

  /** The bag row of a tool slot; of the weapons the one you hold, else the sword (the first). */
  const rowOf = (slot: string): InvEntry | undefined => {
    const rows = stacks.filter(s => s.kind === 'tool' && toolSlotOf(s.id) === slot);
    return rows.find(s => s.id === weaponNow) ?? rows[0];
  };

  /** The bar of a run over the painted slots (runSlots.ts): your own slots, a pickaxe or weapon when you have none on it, the potions and lunch box you carry. */
  function runPaint(r: RunBarSource, slots: (InvEntry | null)[]): void {
    const best = (slot: string): string | undefined => {
      const rows = stacks.filter(s => s.kind === 'tool' && toolSlotOf(s.id) === slot);
      return (rows.find(s => toolKey(s.id) === toolHeld) ?? (slot === 'weapon' ? rowOf(slot) : rows.at(-1)))?.id;
    };
    const extra: InvEntry[] = [
      { id: RUN_POTION, kind: 'potion', tab: 'food', name: 'Potion', rank: 'common', count: r.potions, hotbar: null, bagSlot: null },
      { id: RUN_FOOD, kind: 'potion', icon: pixelIconUrl(HUD_ICON.food), tab: 'food', name: 'Lunch box', rank: 'common', count: r.food, hotbar: null, bagSlot: null },
    ];
    extrasShown = runExtras(extrasShown, r);
    const ids = runSlots(slots.map(s => s?.id ?? null), { pickaxe: best('pickaxe'), weapon: best('weapon'), net: best('net') }, r.place, id => (stacks.some(s => s.id === id && s.kind === 'tool') ? toolSlotOf(id) : null), extrasShown);
    ids.forEach((id, i) => { slots[i] = id === null ? null : extra.find(e => e.id === id) ?? stacks.find(s => s.id === id) ?? null; });
  }

  /** Render only live stacks. A quick shortcut occupies an empty visible slot and never writes a copy into the save. */
  function paintBar(): void {
    const room = h.room();
    const tools = h.toolSlots?.() ?? [];
    const slots = row.map((id, i) => stacks.find(s => s.id === id && s.hotbar === i) ?? null);
    const at = toolSlotsAt(slots.map(s => s?.id ?? null), tools);
    const before = quickSlot;
    quickSlot = null;
    for (const [i, key] of at) slots[i] = stacks.find(e => e.id === gearId(key)) ?? null;
    const quick = stacks.find(e => e.id === quickId);
    for (const e of besideTools(slots, stacks, beside, quick)) {
      const free = slots.indexOf(null);
      slots[free] = e;
      at.set(free, toolKey(e.id));
    }
    if (!quick || slots.includes(quick)) quickId = null;
    else {
      const free = slots.indexOf(null);
      if (free >= 0) { slots[free] = quick; quickSlot = free; }
      else quickId = null;
    }
    const r = run();
    if (r) runPaint(r, slots);
    else extrasShown = null;
    if (r) bagButton.dataset.run = `${r.bag}/${r.bagMax}`;
    else delete bagButton.dataset.run;
    if (toolHeld !== null) {
      const slot = slots.findIndex(e => e && toolKey(e.id) === toolHeld);
      if (!stacks.some(e => toolKey(e.id) === toolHeld)) dropTool(); // it is not yours any more
      select(slot < 0 || toolHeld === null ? null : slot); // a full bar stays as it is: the tool is in the hand only
    } else if (material !== null) {
      const slot = slots.findIndex(e => e?.id === material);
      select(slot < 0 ? null : slot);
    } else if (selected !== null && (!slots[selected] || selected === before || toolAt.has(selected))) select(null);
    toolAt = at;
    rendered = slots;
    hotbar.refresh(slots.map(e => {
      if (!e) return { typeId: null, count: 0, usable: false, name: '' };
      if (r) {
        const usable = e.id === RUN_POTION ? r.potions > 0 && !r.healthy : e.id === RUN_FOOD ? r.food > 0 : e.kind === 'tool' && usableRunTool(r.place, toolSlotOf(e.id));
        return { typeId: e.id, icon: e.icon ?? bagIcon(e), count: e.count, usable, name: e.name, keep: true };
      }
      const usable = e.kind === 'furniture' ? fitsRoomKind(getFurnitureType(e.id), room)
        : e.tab === 'seeds' || e.tab === 'blocks' ? h.anywhere?.() === true || (isBlockId(e.id) ? getBlockType(e.id).placeIn.includes(room.kind) : room.kind === 'farm') : true;
      return { typeId: e.id, icon: bagIcon(e), count: e.count, usable, name: e.name };
    }));
    hotbar.el.classList.toggle('hotbar-bare', hotbarBare(inv) && slots.every(s => !s));
    const ready = new Set(glowingSeeds(couldTry(), glowed));
    hotbar.el.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((slot, i) => {
      const e = slots[i];
      slot.classList.toggle('splice-ready', !!e && ready.has(e.id as never) && selected !== i);
      slot.classList.toggle('tool-slot', e?.id === 'bucket');
      slot.classList.toggle('tool-full', tools.some(t => t.id === at.get(i) && t.full));
      if (e && !e.id.startsWith('@')) tipItem(slot, e.id);
      else delete slot.dataset[TIP_ATTR];
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'i' || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (!run()) drawer.toggle(); // In the mine and crypt the run bar owns I.
  });

  function applyMode(): void {
    const current = mode();
    h.ui.classList.toggle('town-bag', current === 'browse' && !run());
    if (current === 'hidden' && !hotbar.el.hidden) drawer.close();
    hotbar.setHidden(current === 'hidden');
  }

  mouse.addEventListener('change', () => void refresh());
  window.addEventListener('resize', () => { paintBar(); if (drawer.isOpen) drawer.refresh(stacks); });
  await refresh();
  return {
    hotbar,
    drawer,
    refresh,
    get inventory(): Inventory {
      return inv;
    },
    /** SAVE 95: the mine, the crypt or the water just put closed finds in the bag: says so once, with Open on the toast. */
    async found(got: readonly ClosedFind[]): Promise<void> {
      await refresh();
      const best = findStacks(got)[0];
      if (!best) return;
      const more = got.length > 1 ? ` and ${got.length - 1} more` : '';
      toast([{ name: best.name, rank: SURPRISE_TIER_RANK[best.tier], icon: findIconUrl(best) }, `${more}: in your bag.`], { label: run()?.place === 'crypt' ? 'Look' : 'Open', topic: 'find', guarded: true, run: () => void lookInside(best.key) });
    },
    /** The block or seed in the hand (null = none). */
    /** A purchase uses the same slot moves and tool selection as a tap in the bag. */
    async pinPurchase(id: string): Promise<void> {
      const entry = stacks.find(e => e.id === id && (e.tab === 'blocks' || e.tab === 'seeds'));
      if (!entry) return toast('This stack is no longer in your bag.');
      h.ui.classList.add('bag-used');
      await putOnBar(entry, false);
    },
    get held(): string | null {
      return material;
    },
    /** THE HAND in a run: the pickaxe, the insect net or the weapon chosen on the bar. */
    get runHand(): 'pickaxe' | 'weapon' | 'net' | null {
      const slot = toolHeld === null ? null : toolSlotOf(gearId(toolHeld));
      return slot === 'weapon' || slot === 'pickaxe' || slot === 'net' ? slot : null;
    },
    /** Called after every step of a run: the bar is drawn again only when what it shows changed. */
    runChanged(): void {
      const word = runBarWord(run());
      if (word === runWord) return;
      if (!runWord || !word) { drawer.close(); applyMode(); }
      runWord = word;
      paintBar();
    },
    /** FV5 SEED POUCH: take a seed (or block) in the hand like the bag's Hold, or put it away (null). False = refused (toast said why). */
    pickMaterial(id: string | null): boolean {
      if (id !== null && browsing()) return false;
      if (id === null) {
        putAway();
        select(null);
        return true;
      }
      const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id as MaterialId).name;
      if ((inv.materials[id as MaterialId] ?? 0) === 0) {
        toast(['No ', { name, rank: rankOf(id) }, ' left.']);
        return false;
      }
      if (!h.selectMaterial(id)) {
        toast([{ name, rank: rankOf(id) }, ': not in this place.']);
        return false;
      }
      swapTool(id);
      takeMaterial(id);
      const i = row.indexOf(id);
      select(i >= 0 ? i : null);
      return true;
    },
    /** The hotbar hides while a ghost is being placed (as in 2D). */
    setPlacing(on: boolean) {
      const ended = placing && !on;
      placing = on;
      applyMode();
      if (ended) paintBar(); // the slot of what is in the hand is marked again
    },
    /** The 'Hold axe' button of a refusal (toolTake3d.ts): the tool of `slot` goes into the hand, wherever you stand. False = you have none. */
    async holdSlot(slot: HandSlot): Promise<boolean> {
      if (reserving) await reserving;
      const find = () => rowOf(slot);
      if (!find()) await refresh(); // just taken
      const e = find();
      if (!e || !handTool(e.id)) return false;
      if (toolHeld === toolKey(e.id)) return true;
      if (canAddShortcut(rendered, e.id)) setQuick(e.id);
      grip(e);
      drawer.refresh(stacks);
      return true;
    },
    /** Square, beach, castle and carnival share the public inventory. */
    setSquare(on: boolean) {
      town = on;
      applyMode();
    },
  };
}

export type Inventory3d = Awaited<ReturnType<typeof setupInventory3d>>;
