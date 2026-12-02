// HOTBAR and BAG in 3D: the 2D HTML pieces (ui/hotbar, ui/bagPanel, ui/press) over the canvas, wired like game/hotbarBag.ts in 2D.
// A furniture slot starts placing (build/build3d.ts); a block or seed slot is handed to `selectMaterial` (the blocks/farm worker's hook,
// three/blocks/); moving, tidying and the long press go through the GameAPI.
import {
  countInInventory, fitsRoomKind, getBlockType, getFurnitureType, getMaterialType, isBlockId, isMaterialId, isSeedId, rankOf,
  roomDropsHere, type GameAPI, type Inventory, type MaterialId, type Player, type Room,
} from '@pixel-hotel/shared';
import { createBagPanel } from '../../ui/bagPanel.ts';
import { askDrop } from '../../ui/dropDialog.ts';
import { openItemCard } from '../../ui/itemCard.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { createHotbar } from '../../ui/hotbar.ts';
import { iconButton } from '../../ui/dom.ts';
import { watchLayout } from '../../ui/layoutVars.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';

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
  /** THE BLOCK REALM: true while every block and seed works where the player is (no room kind greys them out). */
  anywhere?(): boolean;
}

export async function setupInventory3d(h: Inventory3dHooks) {
  const { api, toast, panels } = h;
  let inv: Inventory = await api.getInventory();
  let selected: number | null = null;
  let material: string | null = null;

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
      if (bag.carrying) return bag.dropOn({ area: 'hotbar', index });
      const id = inv.hotbar[index];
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
      void api.hotbarToBag(index).then(() => refresh());
      toast('Moved to the bag.');
    },
  });

  const bag = createBagPanel(h.ui, {
    onPlace: (typeId) => {
      if (countInInventory(inv.furniture, typeId) === 0) return toast(`No ${getFurnitureType(typeId).name} left in the bag.`);
      const i = inv.hotbar.indexOf(typeId);
      select(i >= 0 ? i : selected);
      if (h.startPlacing(typeId)) panels.close();
    },
    onMove: (from, to) =>
      void api.moveSlot(from, to).then((l) => {
        if (!l) toast('That cannot go there.');
        return refresh();
      }),
    onTidy: (tab, how) => void api.tidyBag(tab, how).then(() => refresh()),
    onCarry: (on) => hotbar.setChoosing(on),
    onDrop: (id) => void dropFromBag(id),
    onInfo: (id) => openItemCard(h.ui, id),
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
  panels.add('bag', bag.el, undefined, () => bag.endCarry(), bag.frame);
  // The Bag button sits at the right end of the hotbar (as in 2D).
  const bagButton = iconButton('bag', 'Bag (I)', () => panels.toggle('bag'), 'hotbar-bag');
  hotbar.el.appendChild(bagButton);
  panels.onChange(() => bagButton.classList.toggle('on', panels.open === 'bag'));
  watchLayout(h.ui, h.info, [hotbar.el]);

  async function refresh(): Promise<void> {
    inv = await api.getInventory();
    const p = await api.getPlayer();
    h.onPlayer(p);
    const room = h.room();
    const m = inv.materials;
    if (material !== null && (m[material as keyof typeof m] ?? 0) === 0) {
      putAway();
      select(null);
    }
    const usable = (typeId: string): boolean => countInInventory(inv.furniture, typeId) > 0 && fitsRoomKind(getFurnitureType(typeId), room);
    bag.refresh({
      layout: { hotbar: inv.hotbar, bag: inv.bag },
      count: (id) => (isMaterialId(id) ? (m[id] ?? 0) : countInInventory(inv.furniture, id)),
      usable,
    });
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
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return;
    if (e.key === 'i' || e.key === 'I') panels.toggle('bag');
  });

  await refresh();
  return {
    hotbar,
    bag,
    refresh,
    get inventory(): Inventory {
      return inv;
    },
    /** The hotbar hides while a ghost is being placed (as in 2D). */
    setPlacing(on: boolean) {
      hotbar.setHidden(on);
      if (!on) select(material === null ? null : selected);
    },
  };
}

export type Inventory3d = Awaited<ReturnType<typeof setupInventory3d>>;
