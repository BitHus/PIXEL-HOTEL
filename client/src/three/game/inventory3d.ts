// HOTBAR and INVENTORY DRAWER in 3D: the 2D hotbar (ui/hotbar, ui/press) over the canvas is the drawer's peek; the bag is the drawer
// that slides up from it (game/inventoryDrawer3d.ts, 2.19; the old side Bag panel stays 2D only). BAG 10 DEC (owner): the hotbar holds only
// what the player put there (a tap in the bag; nothing jumps in by itself, a used-up stack leaves its slot). A furniture slot starts placing
// (build/build3d.ts); a block or seed slot is handed to `selectMaterial` (the blocks/farm worker's hook, three/blocks/); moving, the
// long press and the Drop button go through the GameAPI.
import {
  chainLine, countInInventory, couldTryPairs, fitsRoomKind, getBlockType, getFurnitureType, getMaterialType, glowingSeeds, hotbarAutoFill, hotbarBare, hotbarPutSlot, HOTBAR_SLOTS, isBlockId, isMaterialId, isSeedId, markGlowed, rankOf,
  roomDropsHere, type GameAPI, type Inventory, type MaterialId, type Player, type Room, type SeedId,
  wardrobeSpares,
} from '@pixel-hotel/shared';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { askDrop } from '../../ui/dropDialog.ts';
import { openItemCard, setItemCardLineage, setItemCardStock } from '../../ui/itemCard.ts';
import { attachItemTip, TIP_ATTR, tipItem } from '../../ui/itemTip.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { createHotbar } from '../../ui/hotbar.ts';
import { iconButton } from '../../ui/dom.ts';
import { watchLayout } from '../../ui/layoutVars.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { createInventoryDrawer } from './inventoryDrawer3d.ts';
import { furnitureMix } from './furnitureMix.ts';
import { inventoryEntries } from './inventoryModel3d.ts';

export interface Inventory3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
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
  /** May the inventory drawer open now (no run owns the screen, not placing or painting)? Default yes. */
  canOpenDrawer?(): boolean;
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
  bagItems?(items: Inventory['furniture']): void | Promise<void>;
}

/** One hotbar tool slot (REALM WATER 3D bucket, FV7 watering can): its tool id for pickTool, its name, icon, water marker and tip. */
export interface HotbarTool {
  id: string;
  name: string;
  icon: string;
  full: boolean;
  title: string;
}

/** Why the hotbar hides: a ghost being placed / paint mode ('placing'), the castle square or carnival ('square'). */
export type HotbarHideReason = 'placing' | 'square';

/**
 * HOTBAR VANISHED IN THE REALM (owner 4 Dec): each owner keeps its OWN reason (one shared flag let the last writer win). The square's
 * reason never hides the bar in the realm: the realm can open while the square never ran its exit (Travel / land hook). Pure.
 */
export function hotbarHidden(reasons: ReadonlySet<HotbarHideReason>, inRealm: boolean): boolean {
  return reasons.has('placing') || (reasons.has('square') && !inRealm);
}

/** The hotbar index of each tool: the last empty slots from the right, the LAST tool in the last empty slot. Pure. */
export function toolSlotsAt(hotbar: readonly (string | null | undefined)[], tools: readonly { id: string }[]): Map<number, string> {
  const out = new Map<number, string>();
  let t = tools.length - 1;
  for (let i = hotbar.length - 1; i >= 0 && t >= 0; i--) if (!hotbar[i]) out.set(i, tools[t--]!.id);
  return out;
}

export async function setupInventory3d(h: Inventory3dHooks) {
  const { api, toast, panels } = h;
  let inv: Inventory = await api.getInventory();
  setItemCardStock((id) => inv.materials[id] ?? 0);
  let selected: number | null = null;
  let material: string | null = null;
  /** REALM WATER 3D + FV7: the slots that show a tool now (index -> tool id) and the tool in the hand (null = none). */
  let toolAt = new Map<number, string>();
  let toolHeld: string | null = null;
  const dropTool = (): void => {
    if (toolHeld === null) return;
    toolHeld = null;
    h.pickTool?.(null);
  };

  const select = (index: number | null): void => {
    selected = index;
    hotbar.setSelected(index);
  };
  const putAway = (): void => {
    if (material !== null) h.selectMaterial(null);
    material = null;
  };

  const hotbar = createHotbar(h.ui, {
    onTap: (index) => {
      const id = inv.hotbar[index];
      const tool = id ? undefined : toolAt.get(index);
      if (tool !== undefined) {
        // A tool slot: the tool in the hand, or put away again.
        if (toolHeld === tool) {
          dropTool();
          return select(null);
        }
        putAway();
        toolHeld = tool;
        h.pickTool?.(tool);
        return select(index);
      }
      dropTool();
      if (!id) {
        putAway();
        return select(index);
      }
      if (isSeedId(id) || isBlockId(id)) {
        const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id).name;
        if (material === id) {
          putAway();
          select(null);
          return toast([{ name, rank: rankOf(id) }, ' put away.']);
        }
        if ((inv.materials[id] ?? 0) === 0) return toast(['No ', { name, rank: rankOf(id) }, ' left.']);
        if (!h.selectMaterial(id)) return toast([{ name, rank: rankOf(id) }, ': blocks and seeds are not in the 3D rooms yet.']);
        material = id;
        return select(index);
      }
      putAway();
      if (countInInventory(inv.furniture, id) === 0) return toast(['No ', { name: getFurnitureType(id).name, rank: rankOf(id) }, ' left in the bag.']);
      select(index);
      if (h.startPlacing(id)) panels.close();
    },
    onHold: (index) => {
      if (!inv.hotbar[index]) return;
      // ITEM TIP (3.15b): a still finger hold opens the item card at ITEM_TIP_MS (450; right-click on a mouse); when the card is up, the long press (500) that
      // follows does NOT also move the slot to the bag (the drawer still does that).
      if (h.ui.querySelector('.item-card')) return;
      void api.hotbarToBag(index).then(() => refresh());
      toast('Moved to the bag.');
    },
  });

  /** ROOM DROPS: the Drop button (amount stepper, a second ask for ranked or big stacks), then GameAPI dropItem. */
  async function dropFromBag(id: string): Promise<void> {
    if (!isMaterialId(id)) return;
    if (!roomDropsHere(h.room().kind)) return toast('You can drop things in your rooms, the tavern and the farm.');
    const type = getMaterialType(id);
    const qty = await askDrop(h.ui, { name: type.name, rank: type.rank, have: inv.materials[id] ?? 0, image: materialIconUrl(id) });
    if (qty < 1) return;
    const r = await api.dropItem(id as MaterialId, qty);
    if (!r.ok) {
      const why: Record<string, string> = { room_full: 'Too many things lie on the floor here.', no_drop: 'This cannot be dropped.', not_enough: 'You do not have that many.' };
      return toast(why[r.problem] ?? 'You cannot drop that here.');
    }
    toast(`Dropped ${qty} x ${type.name}.`);
    h.dropped?.();
    await refresh();
  }
  // The Bag button sits at the right end of the hotbar (as in 2D): it opens the drawer.
  const bagButton = iconButton('bag', 'Bag (I)', () => drawer.toggle(), 'hotbar-bag');
  hotbar.el.appendChild(bagButton);
  attachItemTip(hotbar.el, h.ui, () => inspected());
  // GP3-4 COULD TRY: seeds with an untried splice partner in the bag glow once (pair keys that already glowed: device storage).
  const storage = prefixedStorage(browserStorage());
  const GLOW_KEY = 'spliceGlowed';
  let glowed: string[] = [];
  try {
    const raw: unknown = JSON.parse(storage.get(GLOW_KEY) ?? '[]');
    if (Array.isArray(raw)) glowed = raw.filter((k): k is string => typeof k === 'string');
  } catch {
    glowed = [];
  }
  let tryPairs = new Map<SeedId, string[]>();
  let glowing = new Set<string>();
  // GP3-6 / GP3-12: the gear owned, read on every refresh, so a bar's loop line names the next forge piece.
  let gearNow: readonly string[] = [];
  let foundMixes: readonly string[] = [];
  const drawer = createInventoryDrawer({
    furnitureMix: id => furnitureMix(id, foundMixes, inv.materials),
    next: (id) => chainLine({ materials: inv.materials as Record<string, number | undefined>, gear: gearNow }, id),
    ui: h.ui,
    hotbar: hotbar.el,
    bagButton,
    storage,
    couldTry: (id) => glowing.has(id),
    couldTryLooked: (id) => {
      glowed = markGlowed(glowed, tryPairs.get(id as SeedId) ?? []);
      glowing = new Set(glowingSeeds(tryPairs, glowed));
      try {
        storage.set(GLOW_KEY, JSON.stringify(glowed));
      } catch {
        /* a blocked storage only means it glows again next time */
      }
    },
    // SH2: the check = the block or seed in your hand, or the furniture slot you picked (spare clothes are never worn).
    equipped: (id) => material === id || (material === null && selected !== null && inv.hotbar[selected] === id),
    canOpen: () => !hotbar.el.hidden && (h.canOpenDrawer?.() ?? true),
    changed: (open) => {
      if (open) panels.close();
    },
    place: (typeId) => {
      if (countInInventory(inv.furniture, typeId) === 0) return toast(`No ${getFurnitureType(typeId).name} left in the bag.`);
      putAway();
      const i = inv.hotbar.indexOf(typeId);
      select(i >= 0 ? i : null);
      if (h.startPlacing(typeId)) panels.close();
    },
    use: (e) => void putOnBar(e),
    inspected: () => inspected(),
    inspectKnown: () => inspectKnown,
    toHotbar: (e, slot) => {
      const from = e.hotbar !== null ? { area: 'hotbar' as const, index: e.hotbar } : e.bagSlot;
      if (!from) return;
      void api.moveSlot(from, { area: 'hotbar', index: slot }).then(async (l) => {
        if (!l) toast('That cannot go there.');
        await refresh();
        if (l) pickOnBar(e.id);
      });
    },
    toBag: (e) => {
      if (e.hotbar === null) return;
      if (material === e.id) putAway();
      if (selected === e.hotbar) select(null);
      void api.hotbarToBag(e.hotbar).then((l) => {
        if (!l) toast('The bag is full.');
        return refresh();
      });
    },
    card: (id) =>
      void api.getPlayer().then((p) => {
        // GP3-11: the splice lineage + "First found" lines read the player's finds.
        setItemCardLineage(() => ({ found: p.splicesFound, seen: p.seen }));
        openItemCard(h.ui, id);
      }),
    drop: (id) => void dropFromBag(id),
    canDrop: (id) => isMaterialId(id) && getMaterialType(id).noDrop !== true && roomDropsHere(h.room().kind),
    usable: (typeId) => countInInventory(inv.furniture, typeId) > 0 && fitsRoomKind(getFurnitureType(typeId), h.room()),
  });
  // A side panel and the drawer never show together.
  panels.onChange(() => {
    if (panels.open !== null) drawer.close();
  });
  watchLayout(h.ui, h.info, [hotbar.el]);

  // I2c: the first seed or block you own goes into a free hotbar slot by itself, once per device (shared/hotbarAutoFill.ts).
  const AUTOFILL_KEY = 'hotbarAutoFilled';
  async function autoFill(): Promise<void> {
    if (storage.get(AUTOFILL_KEY) === '1') return;
    const r = hotbarAutoFill(inv);
    if (r.move) await api.moveSlot(r.move.from, { area: 'hotbar', index: r.move.slot });
    if (r.done) {
      try {
        storage.set(AUTOFILL_KEY, '1');
      } catch {
        /* a blocked storage only means it may fill again next time */
      }
      if (r.move) inv = await api.getInventory();
    }
  }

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
  /** Under 389 px the 6th slot is hidden (punchToggle3d.css). */
  const visibleSlots = (): number => (window.matchMedia('(max-width: 388px)').matches ? HOTBAR_SLOTS - 1 : HOTBAR_SLOTS);
  /** After a stack landed on the hotbar: its slot is picked; a block or seed goes into the hand (a toast says why not). */
  function pickOnBar(id: string): void {
    const i = inv.hotbar.indexOf(id);
    if (i < 0) return;
    dropTool();
    if (isSeedId(id) || isBlockId(id)) {
      if (material === id) return select(i);
      const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id).name;
      if ((inv.materials[id] ?? 0) > 0 && h.selectMaterial(id)) material = id;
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
  async function putOnBar(e: { id: string; hotbar: number | null }): Promise<void> {
    const pickedSlot = selected !== null && !toolAt.has(selected) ? selected : null;
    const put = hotbarPutSlot(inv.hotbar, e.id, pickedSlot, toolReserve(), visibleSlots());
    if (!put) return;
    if (put.move) {
      if (put.evict !== null) {
        if (material === put.evict) putAway();
        if (!(await api.hotbarToBag(put.slot))) return toast('The bag is full.');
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
    pickOnBar(e.id);
    drawer.refresh(inventoryEntries(inv, wardrobeSpares(await api.getPlayer())));
  }

  async function refresh(): Promise<void> {
    applyHidden(); // the realm came or went (its entered / left hooks refresh): the square's reason may stop or start counting
    inv = await api.getInventory();
    await h.bagItems?.(inv.furniture);
    await autoFill();
    const p = await api.getPlayer();
    gearNow = p.gear;
    foundMixes = p.splicesFound ?? [];
    h.onPlayer(p);
    const room = h.room();
    const m = inv.materials;
    if (material !== null && (m[material as keyof typeof m] ?? 0) === 0) {
      putAway();
      select(null);
    }
    const bagSeeds = (Object.keys(m) as MaterialId[]).filter((id): id is SeedId => isSeedId(id) && (m[id] ?? 0) > 0);
    tryPairs = couldTryPairs(bagSeeds, p.splicesFound ?? []);
    glowing = new Set(glowingSeeds(tryPairs, glowed));
    drawer.refresh(inventoryEntries(inv, wardrobeSpares(p)));
    hotbar.refresh(
      inv.hotbar.map((id) => {
        if (id === null) return { typeId: id, count: 0, usable: false, name: '' };
        if (isSeedId(id) || isBlockId(id)) {
          const n = m[id] ?? 0;
          const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id).name;
          const fits = h.anywhere?.() === true || (isBlockId(id) ? getBlockType(id).placeIn.includes(room.kind) : room.kind === 'farm');
          return { typeId: id, count: n, usable: n > 0 && fits, name };
        }
        const count = countInInventory(inv.furniture, id);
        return { typeId: id, count, usable: count > 0 && fitsRoomKind(getFurnitureType(id), room), name: getFurnitureType(id).name };
      }),
    );
    paintTool();
    // LF9 / I2c: before the first placeable thing the bar shows no empty slots (just the punch toggle and Bag); a tool slot keeps it open.
    hotbar.el.classList.toggle('hotbar-bare', hotbarBare(inv) && hotbar.el.querySelector('.tool-slot') === null);
    // ITEM TIP: each filled slot carries its item id (a hold opens the card); an empty slot carries none.
    hotbar.el.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((slot, i) => {
      const id = inv.hotbar[i];
      if (id) tipItem(slot, id);
      else delete slot.dataset[TIP_ATTR];
    });
  }

  /** REALM WATER 3D + FV7: the tools (the realm's bucket, the watering can) in the hotbar's LAST empty slots, a water marker when full. */
  function paintTool(): void {
    const tools = h.toolSlots?.() ?? [];
    const at = toolSlotsAt(inv.hotbar, tools);
    if (toolHeld !== null) {
      // The held tool's slot moved or the tool is gone (left the realm, the slot was filled).
      const now = [...at].find(([, t]) => t === toolHeld)?.[0] ?? null;
      const was = [...toolAt].find(([, t]) => t === toolHeld)?.[0] ?? null;
      if (now === null) {
        dropTool();
        select(null);
      } else if (now !== was) select(now);
    }
    toolAt = at;
    hotbar.el.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((slot, i) => {
      const id = at.get(i);
      const tool = id === undefined ? null : (tools.find((t) => t.id === id) ?? null);
      const on = tool !== null;
      const was = slot.classList.contains('tool-slot');
      slot.classList.toggle('tool-slot', on);
      slot.classList.toggle('tool-full', on && tool.full);
      const img = slot.querySelector<HTMLImageElement>('img.slot-icon');
      if (on) {
        slot.classList.remove('is-empty');
        slot.title = tool.title;
        if (img) {
          img.hidden = false;
          if (img.getAttribute('src') !== tool.icon) img.src = tool.icon;
        }
      } else if (was && img && !inv.hotbar[i]) img.hidden = true;
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return;
    if (e.key === 'i' || e.key === 'I') drawer.toggle();
  });

  const hideReasons = new Set<HotbarHideReason>();
  /** One reason on or off; the bar's hidden state follows all reasons (and the realm, re-read on every refresh). */
  function hideFor(reason: HotbarHideReason, on: boolean): void {
    if (on) hideReasons.add(reason);
    else hideReasons.delete(reason);
    applyHidden();
  }
  function applyHidden(): void {
    const hide = hotbarHidden(hideReasons, h.anywhere?.() === true);
    if (hide && !hotbar.el.hidden) drawer.close();
    hotbar.setHidden(hide);
  }

  await refresh();
  return {
    hotbar,
    drawer,
    refresh,
    get inventory(): Inventory {
      return inv;
    },
    /** The block or seed in the hand (null = none). */
    get held(): string | null {
      return material;
    },
    /** FV5 SEED POUCH: take a seed (or block) in the hand like the bag's Hold, or put it away (null). False = refused (toast said why). */
    pickMaterial(id: string | null): boolean {
      if (id === null) {
        putAway();
        select(null);
        return true;
      }
      dropTool();
      const name = isBlockId(id) ? getBlockType(id).name : getMaterialType(id as MaterialId).name;
      if ((inv.materials[id as MaterialId] ?? 0) === 0) {
        toast(['No ', { name, rank: rankOf(id) }, ' left.']);
        return false;
      }
      if (!h.selectMaterial(id)) {
        toast([{ name, rank: rankOf(id) }, ': not in this place.']);
        return false;
      }
      material = id;
      const i = inv.hotbar.indexOf(id);
      select(i >= 0 ? i : null);
      return true;
    },
    /** The hotbar hides while a ghost is being placed (as in 2D). */
    setPlacing(on: boolean) {
      hideFor('placing', on);
      if (!on) select(material === null ? null : selected);
    },
    /** The castle square / carnival hide the hotbar (their own reason; never in the realm). */
    setSquare(on: boolean) {
      hideFor('square', on);
    },
  };
}

export type Inventory3d = Awaited<ReturnType<typeof setupInventory3d>>;
