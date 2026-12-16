import type { BagOutfit } from '../charMaker/avatar3d.ts';
// THE BAG AND THE CATALOG (3D, split out of main.ts, NOTES MAIN SPLIT): the inventory (hotbar, bag drawer, its slot picks) and the
// catalog, which reads the bag's free pieces as "owned". A picked block or seed goes to the block play, or to the realm while it is on.
// No rules here.
import { mountPunchToggle } from './punchToggle3d.ts';
import { isFoodSeed, type GameAPI, type Player, type Room } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Build3d } from '../build/build3d.ts';
import type { Realm3d } from '../realm/realm3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { BlockPlay3d } from './blockPlay3d.ts';
import { setupCatalog3d } from './catalog3d.ts';
import { setupInventory3d, type HotbarTool } from './inventory3d.ts';
import { createSeedPouch3d, type SeedPouch3d } from './seedPouch3d.ts';
import { bucketIconUrl, gearIconUrl } from '../../ui/itemIcon.ts';
import { BUCKET_TOOL } from '../realm/realmWater3d.ts';
import { CAN_TOOL } from '../realm/realmWatering3d.ts';

export interface Bag3dHooks {
  api: GameAPI;
  bagOutfit: BagOutfit;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  info: HTMLElement;
  view: RoomView3d;
  build: Build3d;
  blocks: BlockPlay3d;
  /** THE BLOCK REALM (set up later, after the runs; null until then). */
  realm(): Realm3d | null;
  gold(): number;
  /** ROOM DROPS: something was dropped (the drops view steps at once). */
  dropped(): void;
  canOpenDrawer(): boolean;
  /** The player came back from the GameAPI: level and wallet first, then the catalog refreshes, then onPlayer (the guides). */
  wallet(p: Player): void;
  onPlayer(p: Player): void;
  /** A style went onto the room you are in (the catalog redrew it). */
  roomRedrawn(): void;
}

export async function setupBag3d(h: Bag3dHooks) {
  const { api, ui, panels, toast, view, build } = h;
  let catalog: ReturnType<typeof setupCatalog3d> | null = null;
  /** The bag once its setup returned (its first onPlayer can come before). */
  let inv: Awaited<ReturnType<typeof setupInventory3d>> | null = null;
  /** FV5 SEED POUCH (made after the bag; a seed taken in the hand from anywhere moves to its front). */
  let pouch: SeedPouch3d | null = null;
  const inventory = await setupInventory3d({
    bagOutfit: h.bagOutfit,
    api, ui, panels, toast, info: h.info,
    room: () => view.room,
    startPlacing: (id) => build.startPlacing(id),
    // BAG ITEM WILL NOT PLACE (owner 5 Dec): a piece that came into the bag without an items answer (claw prize, craft, gift) is read here.
    bagItems: async (bag) => {
      if (build.bagStale(bag)) build.setItems(await api.getItems());
    },
    // Blocks and seeds go to the block play (game/blockPlay3d.ts); in THE BLOCK REALM every block and seed works (no room kind).
    selectMaterial: (id) => {
      const realm = h.realm();
      let ok = true;
      if (realm?.active) realm.select(id);
      else ok = h.blocks.select(id);
      if (ok) pouch?.note(id);
      return ok;
    },
    anywhere: () => h.realm()?.active === true,
    // REALM WATER 3D: the forged bucket sits in the hotbar's last empty slot while in the realm (no new button); FV7: the forged
    // watering can (while watering is on) in the empty slot before it.
    toolSlots: () => {
      const realm = h.realm();
      const out: HotbarTool[] = [];
      if (realm?.canSlot()) out.push({ id: CAN_TOOL, name: 'Watering can', icon: gearIconUrl('watering_can'), full: false, title: 'Watering can: tap a young plant' });
      const b = realm?.bucketSlot() ?? null;
      if (b) out.push({ id: BUCKET_TOOL, name: 'Bucket', icon: bucketIconUrl(b.full), full: b.full, title: `Bucket (${b.full ? 'full of water' : 'empty'})` });
      return out;
    },
    pickTool: (id) => h.realm()?.select(id),
    dropped: h.dropped,
    canOpenDrawer: h.canOpenDrawer,
    onPlayer: (p) => {
      h.wallet(p);
      const owned: Record<string, number> = {};
      for (const [id, n] of Object.entries(p.materials)) if (n) owned[id] = n;
      for (const f of inv?.inventory.furniture ?? []) if (f.roomId === null) owned[f.typeId] = (owned[f.typeId] ?? 0) + 1;
      catalog?.refresh(p, owned);
      h.onPlayer(p);
    },
  });
  catalog = setupCatalog3d({
    canUseHere: () => !h.realm()?.active && h.canOpenDrawer(),
    pinPurchase: id => inventory.pinPurchase(id),
    bagOutfit: h.bagOutfit,
    api, ui, panels, toast,
    room: () => view.room,
    gold: h.gold,
    refresh: async () => {
      build.setItems(await api.getItems());
      await inventory.refresh();
    },
    roomChanged: (r: Room) =>
      void api.getItems().then((it) => {
        view.setRoom(r, it);
        h.roomRedrawn();
      }),
    startPlacing: (id) => build.startPlacing(id),
  });
  // 2.5: the punch / chill toggle at the hotbar's left end.
  const bar = ui.querySelector<HTMLElement>('.hotbar');
  if (bar && !bar.querySelector('.punch-toggle3d')) mountPunchToggle(bar);
  inv = inventory;
  // FV5 SEED POUCH: on a field (farm soil, a dirt / grass top on the land) the last seeds you used sit above the hotbar, one tap each.
  pouch = createSeedPouch3d({
    ui,
    counts: () => inventory.inventory.materials as Record<string, number | undefined>,
    held: () => inventory.held,
    onField: () => {
      const realm = h.realm();
      return realm?.active ? realm.onField() : h.blocks.onField();
    },
    // Farm soil takes food crops only; on the land every seed has a block top to go on.
    fits: (id) => h.realm()?.active === true || isFoodSeed(id),
    pick: (id) => inventory.pickMaterial(id),
  });
  return { inventory, catalog, pouch };
}
