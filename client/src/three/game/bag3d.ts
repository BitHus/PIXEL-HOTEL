import type { BagOutfit } from '../charMaker/avatar3d.ts';
// THE BAG AND THE CATALOG (3D, split out of main.ts, NOTES MAIN SPLIT): the inventory (hotbar, bag drawer, its slot picks) and the
// catalog, which reads the bag's free pieces as "owned". A picked block or seed goes to the block play, or to the realm while it is on.
// No rules here.
import { type GameAPI, type Player, type Room } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Build3d } from '../build/build3d.ts';
import type { Realm3d } from '../realm/realm3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { BlockPlay3d } from './blockPlay3d.ts';
import { setupCatalog3d } from './catalog3d.ts';
import { setupInventory3d, type HotbarTool, type Inventory3dHooks } from './inventory3d.ts';
import type { Prebuild } from '../models/prebuild.ts';
import { bucketIconUrl, gearIconUrl } from '../../ui/itemIcon.ts';
import { BUCKET_TOOL, CAN_TOOL } from '../realm/realmTools.ts';

export interface Bag3dHooks {
  holdTool(id: import('../people/look3d.ts').HeldId | null): void;
  api: GameAPI;
  bagOutfit: BagOutfit;
  ui: HTMLElement;
  panels: Panels;
  menu: Inventory3dHooks['menu'];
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
  dropToward(): { x: number; y: number };
  canOpenDrawer(bag: boolean): boolean;
  /** THE BAR IN A RUN (runSlots.ts): the mine or the crypt that is on, or null. Read only once the runs are there. */
  run?: Inventory3dHooks['run'];
  /** The player came back from the GameAPI: level and wallet first, then the catalog refreshes, then onPlayer (the guides). */
  wallet(p: Player): void;
  onPlayer(p: Player): void;
  /** A style went onto the room you are in (the catalog redrew it). */
  roomRedrawn(): void;
  /** L2c THE CARNIVAL PET (pet/companion3d.ts): passed to the bag (its Let out / Put away). */
  companion?: Inventory3dHooks['companion'];
  /** TOOLS 21 DEC: the tool card's 'Go there' and 'Forge' (null = not open yet). */
  travel?: Inventory3dHooks['travel'];
  forge?: Inventory3dHooks['forge'];
  findOpened?: Inventory3dHooks['findOpened'];
  showPlaced?: Inventory3dHooks['showPlaced'];
  /** BUILT AHEAD (models/prebuild.ts): the bag's furniture and the hotbar at every refresh. */
  prebuild?: Prebuild['want'];
}

export async function setupBag3d(h: Bag3dHooks) {
  const { api, ui, panels, toast, view, build } = h;
  let catalog: ReturnType<typeof setupCatalog3d> | null = null;
  /** The bag once its setup returned (its first onPlayer can come before). */
  let inv: Awaited<ReturnType<typeof setupInventory3d>> | null = null;
  const inventory = await setupInventory3d({
    holdTool: h.holdTool,
    bagOutfit: h.bagOutfit,
    api, ui, panels, menu: h.menu, toast, info: h.info,
    room: () => view.room,
    startPlacing: (id) => build.startPlacing(id),
    // BAG ITEM WILL NOT PLACE (owner 5 Dec): a piece that came into the bag without an items answer (claw prize, craft, gift) is read here.
    bagItems: async (bag, hotbar) => {
      h.prebuild?.(bag, hotbar);
      if (build.bagStale(bag)) build.setItems(await api.getItems());
    },
    // Blocks and seeds go to the block play (game/blockPlay3d.ts); in THE BLOCK REALM every block and seed works (no room kind).
    selectMaterial: (id) => {
      const realm = h.realm();
      let ok = true;
      if (realm?.active) realm.select(id);
      else ok = h.blocks.select(id);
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
    ...(h.companion ? { companion: h.companion } : {}),
    ...(h.travel ? { travel: h.travel } : {}),
    ...(h.forge ? { forge: h.forge } : {}),
    ...(h.findOpened ? { findOpened: h.findOpened } : {}),
    ...(h.showPlaced ? { showPlaced: h.showPlaced } : {}),
    dropped: h.dropped,
    dropToward: h.dropToward,
    ...(h.run ? { run: h.run } : {}),
    canOpenDrawer: () => h.canOpenDrawer(true),
    drawerOpened: () => { if (build.idleInTavern) build.build.set(false); },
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
    canUseHere: () => !h.realm()?.active && h.canOpenDrawer(false),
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
    wear: (trial) => view.setTrial(trial),
    startPlacing: (id) => build.startPlacing(id),
  });
  inv = inventory;
  return { inventory, catalog };
}
