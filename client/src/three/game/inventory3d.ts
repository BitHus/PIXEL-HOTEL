import { refreshBagBait } from './bagBait.ts';
import type { BagOutfit } from '../charMaker/avatar3d.ts';
// HOTBAR and INVENTORY DRAWER in 3D: the 2D hotbar (ui/hotbar, ui/press) over the canvas is the drawer's peek; the bag is the drawer
// that slides up from it (game/inventoryDrawer3d.ts, 2.19; the old side Bag panel stays 2D only). BAG 10 DEC (owner): the hotbar holds only
// what the player put there (a tap in the bag; nothing jumps in by itself, a used-up stack leaves its slot). A furniture slot starts placing
// (build/build3d.ts); a block or seed slot is handed to `selectMaterial` (the blocks/farm worker's hook, three/blocks/); moving, the
// long press and the Drop button go through the GameAPI.
import {
  chainLine, countInInventory, couldTryPairs, fitsRoomKind, getBlockType, getFurnitureType, getMaterialType, glowingSeeds, hotbarAutoFill, hotbarBare, hotbarPutSlot, HOTBAR_SLOTS, isBlockId, isMaterialId, isSeedId, markGlowed, rankOf,
  roomDropsHere, type GameAPI, type Inventory, type MaterialId, type Player, type Room, type SeedId,
  GEAR_PIECES, getClothing,
} from '@pixel-hotel/shared';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { askDrop } from '../../ui/dropDialog.ts';
import { openItemCard, setItemCardLineage, setItemCardStock } from '../../ui/itemCard.ts';
import { attachItemTip, TIP_ATTR, tipItem } from '../../ui/itemTip.ts';
import { gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { starterTool, starterTools } from '../../ui/starterTools.ts';
import { createHotbar } from '../../ui/hotbar.ts';
import { iconButton } from '../../ui/dom.ts';
import { watchLayout } from '../../ui/layoutVars.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { bagIcon, createInventoryDrawer } from './inventoryDrawer3d.ts';
import { furnitureMix } from './furnitureMix.ts';
import { isPunchOn, onPunchChange, setPunchOn } from './punchToggle3d.ts';

import { pairSlots } from './pairSlots.ts';
import { knownPair } from './knownPair.ts';
import { inventoryEntries, type InvEntry } from './inventoryModel3d.ts';

export interface Inventory3dHooks {
  holdTool(id: import('../people/look3d.ts').HeldId | null): void;
  api: GameAPI;
  bagOutfit: BagOutfit;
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

/** Starting tools and their forged replacements share the same held models and Punch behaviour. */
export function handTool(id: string) {
  const slot = starterTool(id)?.slot ?? GEAR_PIECES.find(g => g.id === id)?.slot;
  if (slot === 'weapon' || slot === 'rod') return { model: slot === 'weapon' ? 'sword' : 'rod', punch: false } as const;
  if (slot === 'pickaxe' || slot === 'axe' || slot === 'shovel') return { model: slot, punch: true } as const;
  return null;
}

/** Water shortcuts respond immediately and consume the second tap. Other tools act on the second tap. */
export function hotbarToolTaps() {
  let last: { id: string; at: number } | null = null;
  return (id: string | null, now: number): boolean => {
    const pair = last !== null && last.id === id && now - last.at <= 380;
    last = id && !pair ? { id, at: now } : null;
    return id === '@bucket' || id === '@can' ? !pair : pair;
  };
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
  let restoreChill = false;
  const dropTool = (): void => {
    if (toolHeld === null) return;
    toolHeld = null;
    h.holdTool(null);
    if (restoreChill) {
      restoreChill = false;
      setPunchOn(false);
    }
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

  let rendered: (InvEntry | null)[] = [];
  let quickId: string | null = null;
  let quickSlot: number | null = null;
  let reserving: Promise<void> | null = null;
  // Only free a real slot when there is no visible space. Return its entire stack to the bag.
  async function pinQuick(id: string): Promise<void> {
    if (reserving) await reserving;
    if ([...toolAt.values()].includes(toolKey(id))) return;
    if (toolHeld && toolHeld === quickId && quickId !== id) { dropTool(); select(null); }
    quickId = id;
    const visible = inv.hotbar.slice(0, visibleSlots());
    const tools = h.toolSlots?.() ?? [];
    const reserve = tools.length;
    const tool = tools.findIndex(t => t.id === toolKey(id));
    const need = (tool < 0 ? reserve + 1 : reserve - tool) - visible.filter(v => !v).length;
    if (need > 0) {
      const targets = visible.map((v, i) => v && i !== selected ? i : -1).reverse().filter(i => i >= 0);
      reserving = (async () => {
        for (const index of targets.slice(0, need)) {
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
  const toolKey = (id: string): string => id === 'bucket' ? '@bucket' : id === 'watering_can' ? '@can' : id;
  const gearId = (id: string): string => id === '@bucket' ? 'bucket' : id === '@can' ? 'watering_can' : id;
  const equipped = (id: string): boolean => h.bagOutfit.wearing(id) || material === id || toolHeld === toolKey(id)
    || (material === null && selected !== null && inv.hotbar[selected] === id);
  const action = (e: InvEntry): string | null => {
    if (e.kind === 'clothes' && getClothing(e.id)?.slot !== 'hair') return equipped(e.id) ? 'Take off' : 'Wear';
    if (e.kind !== 'tool') return null;
    if (handTool(e.id) || e.id === 'bucket' || e.id === 'watering_can') return equipped(e.id) ? 'Put away' : 'Equip';
    return null;
  };
  async function equip(e: InvEntry): Promise<void> {
    if (reserving) await reserving;
    if (equipping || !action(e)) return;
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
    const key = toolKey(e.id);
    if (quickId !== e.id && ![...toolAt.values()].includes(key)) await pinQuick(e.id);
    // Pinning may have awaited an inventory refresh that replaced this starter with an upgrade.
    if (!stacks.some(s => s.id === e.id)) return;
    if (toolHeld === key) {
      dropTool();
      select(null);
    } else {
      const water = key === '@bucket' || key === '@can';
      if (water && !h.toolSlots?.().some(t => t.id === key)) return toast('Use this tool on your land.');
      putAway();
      dropTool();
      toolHeld = key;
      const tool = handTool(e.id);
      if (water) h.pickTool?.(key);
      else if (tool) {
        h.holdTool(tool.model);
        if (tool.punch) {
          restoreChill = !isPunchOn();
          setPunchOn(true);
          toast(e.name + ' ready. Tap a matching block to break it.');
        } else toast(e.name + ' in hand.');
      }
      paintBar();
      select([...toolAt].find(([, v]) => v === key)?.[0] ?? quickSlot);
    }
    drawer.refresh(stacks);
  }
  const adjacent = (stock: Inventory, a: string, b: string): boolean => {
    const row = stock.hotbar.slice(0, visibleSlots());
    return row.includes(a) && row.includes(b) && Math.abs(row.indexOf(a) - row.indexOf(b)) === 1;
  };

  async function changePair(result: string, a: string, b: string, remove: boolean): Promise<void> {
    const stock = await api.getInventory();
    const pair = knownPair(result, (await api.getPlayer()).splicesFound ?? [], stock.materials);
    if (!pair || pair.missing.length || pair.a !== a || pair.b !== b || adjacent(stock, a, b) !== remove) {
      return toast('Your bag changed. Check the seed again.');
    }
    const plan = remove ? [a, b].map(id => ({ evict: stock.hotbar.indexOf(id) }))
      : pairSlots(stock, a, b, visibleSlots(), toolReserve() + Number(quickId !== null));
    if (!plan) return toast('No room for a pair on this hotbar.');
    for (const step of plan) {
      const updated = 'evict' in step ? await api.hotbarToBag(step.evict) : await api.moveSlot(step.from, step.to);
      if (!updated) return toast('Could not finish moving the pair. Check your bag.');
    }
    toast(remove ? 'Both seeds returned to your bag.' : 'Both seeds are on your hotbar.');
  }

  function showCard(id: string): void {
    const pair = knownPair(id, foundMixes, inv.materials);
    if (!pair) return openItemCard(h.ui, id);
    const pinned = adjacent(inv, pair.a, pair.b);
    openItemCard(h.ui, id, { ...pair, pinned, run() {
      if (reserving) return;
      reserving = changePair(id, pair.a, pair.b, pinned).catch(() => { toast('Could not move both seeds.'); })
        .finally(async () => {
          try {
            await refresh();
            if (material !== null) {
              const slot = inv.hotbar.indexOf(material);
              if (slot < 0) { putAway(); select(null); }
              else select(slot);
            } else if (toolHeld === null) select(null);
            drawer.refresh(stacks);
          } finally { reserving = null; }
        });
    } });
  }
  const toolTap = hotbarToolTaps();
  const hotbar = createHotbar(h.ui, {
    onTap: (index) => {
      if (h.ui.querySelector('.confirm-shade .item-card')) return;
      const shortcut = index === quickSlot ? quickId : toolAt.get(index);
      const accept = toolTap(rendered[index]?.kind === 'tool' ? shortcut ?? null : null, performance.now());
      if (shortcut) {
        const e = stacks.find(s => s.id === gearId(shortcut));
        if (e) {
          if (action(e)) {
            if (e.kind === 'tool' && !accept) return;
            void equip(e);
          }
          else showCard(e.id);
        }
        return;
      }
      const id = rendered[index]?.id;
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
    // The delegated item tip handles long presses without moving a stack.
    onHold: () => {},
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
  attachItemTip(hotbar.el, h.ui, () => inspected(), { mouseHold: true, showCard });
  // GP3-4 COULD TRY: seeds with an untried splice partner in the bag get a ring in Seeds (pair keys that already glowed: device storage).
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
    equipped,
    action,
    equip: e => void equip(e),
    quick: e => pinQuick(e.id),
    slotAt: i => rendered[i] ?? null,
    clearQuick: e => {
      if (e.id !== quickId) {
        if (toolTap(toolKey(e.id), performance.now())) void equip(e);
        return;
      }
      if (toolHeld === e.id) { dropTool(); select(null); }
      quickId = null;
      paintBar();
      drawer.refresh(stacks);
    },
    canOpen: () => !hotbar.el.hidden && (h.canOpenDrawer?.() ?? true),
    changed: (open) => {
      if (open) { h.ui.classList.add('bag-used'); panels.close(); }
    },
    place: (typeId) => {
      if (countInInventory(inv.furniture, typeId) === 0) return toast(`No ${getFurnitureType(typeId).name} left in the bag.`);
      dropTool();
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
    card: showCard,
    drop: (id) => void dropFromBag(id),
    canDrop: (id) => isMaterialId(id) && getMaterialType(id).noDrop !== true && roomDropsHere(h.room().kind),
    usable: (typeId) => countInInventory(inv.furniture, typeId) > 0 && fitsRoomKind(getFurnitureType(typeId), h.room()),
  });
  // A side panel and the drawer never show together.
  panels.onChange(() => {
    if (panels.open !== null) drawer.close();
  });
  watchLayout(h.ui, h.info, [hotbar.el]);

  // I2c: the first block you own goes into a free hotbar slot by itself, once per device (shared/hotbarAutoFill.ts).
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
    if (reserving) await reserving;
    quickId = null;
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
    drawer.refresh(stacks);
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
    const m = inv.materials;
    refreshBagBait(m);
    if (material !== null && (m[material as keyof typeof m] ?? 0) === 0) {
      putAway();
      select(null);
    }
    const bagSeeds = (Object.keys(m) as MaterialId[]).filter((id): id is SeedId => isSeedId(id) && (m[id] ?? 0) > 0);
    tryPairs = couldTryPairs(bagSeeds, p.splicesFound ?? []);
    glowing = new Set(glowingSeeds(tryPairs, glowed));
    setItemCardLineage(() => ({ found: p.splicesFound, seen: p.seen }));
    const liveTools = h.toolSlots?.() ?? [];
    const tools = GEAR_PIECES.filter(g => p.gear.includes(g.id)).map(g => {
      const live = liveTools.find(t => t.id === toolKey(g.id));
      return { id: g.id, name: g.name, icon: live?.icon ?? gearIconUrl(g.id), title: live?.title ?? 'Used automatically' };
    });
    stacks = inventoryEntries(inv, p.wardrobe, [...starterTools(p.gear), ...tools], p.potions);
    paintBar();
    drawer.refresh(stacks);
  }

  /** Render only live stacks. A quick shortcut occupies an empty visible slot and never writes a copy into the save. */
  function paintBar(): void {
    const room = h.room();
    const tools = h.toolSlots?.() ?? [];
    const slots = inv.hotbar.map((id, i) => stacks.find(s => s.id === id && s.hotbar === i) ?? null);
    const at = toolSlotsAt(slots.slice(0, visibleSlots()).map(s => s?.id ?? null), tools);
    const before = quickSlot;
    quickSlot = null;
    for (const [i, key] of at) slots[i] = stacks.find(e => e.id === gearId(key)) ?? null;
    const quick = stacks.find(e => e.id === quickId);
    if (!quick || slots.includes(quick)) quickId = null;
    else {
      const free = slots.slice(0, visibleSlots()).indexOf(null);
      if (free >= 0) { slots[free] = quick; quickSlot = free; }
      else quickId = null;
    }
    if (toolHeld !== null) {
      const slot = slots.findIndex(e => e && toolKey(e.id) === toolHeld);
      if (slot < 0 || (toolHeld.startsWith('@') && !at.has(slot))) { dropTool(); select(null); }
      else select(slot);
    } else if (selected !== null && (!slots[selected] || selected === before || toolAt.has(selected))) select(null);
    toolAt = at;
    rendered = slots;
    hotbar.refresh(slots.map(e => {
      if (!e) return { typeId: null, count: 0, usable: false, name: '' };
      const usable = e.kind === 'furniture' ? fitsRoomKind(getFurnitureType(e.id), room)
        : e.tab === 'seeds' || e.tab === 'blocks' ? h.anywhere?.() === true || (isBlockId(e.id) ? getBlockType(e.id).placeIn.includes(room.kind) : room.kind === 'farm') : true;
      return { typeId: e.id, icon: bagIcon(e), count: e.count, usable, name: e.name };
    }));
    hotbar.el.classList.toggle('hotbar-bare', hotbarBare(inv) && slots.every(s => !s));
    hotbar.el.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((slot, i) => {
      const e = slots[i];
      slot.classList.toggle('tool-slot', e?.id === 'bucket');
      slot.classList.toggle('tool-full', tools.some(t => t.id === at.get(i) && t.full));
      if (e) tipItem(slot, e.id);
      else delete slot.dataset[TIP_ATTR];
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

  onPunchChange(on => {
    if (!on && toolHeld && handTool(toolHeld)?.punch) {
      dropTool();
      select(null);
      drawer.refresh(stacks);
    }
  });
  window.addEventListener('resize', () => { paintBar(); if (drawer.isOpen) drawer.refresh(stacks); });
  await refresh();
  return {
    hotbar,
    drawer,
    refresh,
    get inventory(): Inventory {
      return inv;
    },
    /** The block or seed in the hand (null = none). */
    /** A purchase uses the same slot moves and tool selection as a tap in the bag. */
    async pinPurchase(id: string): Promise<void> {
      const entry = stacks.find(e => e.id === id && (e.tab === 'blocks' || e.tab === 'seeds'));
      if (!entry) return toast('This stack is no longer in your bag.');
      h.ui.classList.add('bag-used');
      await putOnBar(entry);
    },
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
