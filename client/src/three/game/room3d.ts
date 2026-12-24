// THE ROOM PANEL in 3D (the 2D ui/roomPanel + game/shopPanels room hooks): for the room you are in: level, size, appeal (tavern),
// comfort stars (hotel), Upgrade with its price (asks first), the floor and wall swatches of your unlocked styles (free, shown at
// once), Paint cells / Paint soil (build/paint3d.ts), and in the tavern and cellar the Rooms cards (open the tavern or the cellar,
// build the cellar). Every change is one GameAPI call; the caller redraws the room that comes back. No rules here.
import { themeLine } from '../../ui/themeLine.ts';
import { CELLAR_BUILD_COST, CELLAR_RACK_MAX_BY_LEVEL, innDoorSpots, pondCharmLine, roomScore, upgradeCost, type DoorRoom, type FurnitureItem, type GameAPI, type Room } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { ROOM_NAMES } from '../../ui/infoPanel.ts';
import type { Panels } from '../../ui/panels.ts';
import { CELLAR_LEVEL_GAIN, createRoomPanel } from '../../ui/roomPanel.ts';
import type { Toast } from '../../ui/toast.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { worldTypePicker } from './worldTypePicker3d.ts';
import { hotelShapePicker } from './hotelShapePicker3d.ts';
import { stageOpen } from './stageStore.ts';

export interface Room3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  /** The room you are in and its placed items (as the view last drew them). */
  room(): Room;
  items(): readonly FurnitureItem[];
  /** The Menu tile (or any entry point) that opens the panel. */
  addEntry(open: () => void): void;
  /** A style went on: redraw this room (same size). */
  roomChanged(room: Room): void;
  /** Opens a room by id (an upgrade grew it, or a Rooms card): the full room switch. */
  openRoom(roomId: number): Promise<void>;
  /** Starts painting cells (the panel closes first). */
  startPaint(): void;
  /** Bag, wallet and HUD changed (a cellar was built, an upgrade was paid). */
  refresh(): Promise<void>;
}

export interface Room3d {
  /** Redraws the panel when it is open (a room opened, the wallet changed). */
  refresh(): Promise<void>;
}

/** The toast after building the cellar: where THIS tavern has the way down (stairs behind the bar, the brewhouse's side door, the back wall). */
export function cellarBuiltLine(tavern: DoorRoom): string {
  const door = innDoorSpots(tavern).find((d) => d.id === 'tavern_to_cellar');
  if (door?.stairs) return 'Cellar built! The stairs down are behind the bar.';
  if (door?.tight) return 'Cellar built! Its door is left of the bar.';
  if (door?.side === 'west') return 'Cellar built! Its door is in the side wall of the brewhouse.';
  return `Cellar built! Its door is in the back wall of the ${tavern.annexAbove ? 'kitchen' : 'tavern'}.`;
}

export function setupRoom3d(h: Room3dHooks): Room3d {
  const { api, toast, panels } = h;
  let gems = 0;

  const panel = createRoomPanel(h.ui, {
    upgrade: async (roomId) => {
      const r = h.room();
      const cost = r.id === roomId ? upgradeCost(r) : null;
      if (cost === null) return;
      const detail = (r.kind === 'cellar' && CELLAR_LEVEL_GAIN[r.level]) || `${ROOM_NAMES[r.kind]} to level ${r.level + 1}: ${r.kind === 'farm' ? 'more room for soil and plants' : 'the room grows'}.`;
      if (!(await confirmBuy(h.ui, { name: 'Room upgrade', detail, price: cost, yes: 'Upgrade', gold: gems }))) return;
      const next = await api.upgradeRoom(roomId);
      if (!next) return toast(`Not enough ${moneyWords()}.`);
      const upgrade = next.kind === 'shop' || next.kind === 'cellar' ? `${ROOM_NAMES[next.kind]} upgraded` : 'Upgraded';
      toast(`${upgrade} to level ${next.level}!`);
      panels.close();
      await h.openRoom(next.id);
      await h.refresh();
    },
    applyStyle: (roomId, kind, id) => {
      void api.applyStyle(roomId, kind, id).then(async (next) => {
        if (!next) return toast('That style cannot go on here.');
        if (next.id === h.room().id) h.roomChanged(next);
        await draw();
      });
    },
    startPaint: () => {
      panels.close();
      h.startPaint();
    },
    openRoom: (roomId) => {
      panels.close();
      void h.openRoom(roomId);
    },
    buildCellar: async () => {
      const detail = `A cool room under the tavern. It comes with one keg rack: mugs you leave there ripen and sell for more. Up to ${CELLAR_RACK_MAX_BY_LEVEL[0]} racks at first.`;
      if (!(await confirmBuy(h.ui, { name: 'The cellar', detail, price: CELLAR_BUILD_COST, yes: 'Build', gold: gems }))) return;
      const room = await api.buildCellar();
      if (!room) return toast('The cellar cannot be built yet.');
      toast(cellarBuiltLine(h.room()));
      panels.close();
      await h.refresh();
      await h.openRoom(room.id);
    },
  });

  async function draw(): Promise<void> {
    const room = h.room();
    const [p, tavern] = await Promise.all([api.getPlayer(), room.kind === 'shop' ? api.getTavern() : Promise.resolve(null)]);
    gems = p.wallet.gems;
    const stars = room.kind === 'hotel' ? roomScore(room, h.items()) : null;
    panel.refresh(room, gems, p.unlockedStyles, tavern ? tavern.appeal : null, stars, { tavernId: p.shopRoomId, cellarId: p.cellarRoomId, playerLevel: p.level, cellarHidden: !stageOpen('cellar') }, room.kind === 'hotel' || room.kind === 'shop' ? themeLine(room, h.items()) : null);
    // TW0: the world type chips (suite only), from the stored room (the drawn one may be older than the last tag change).
    const stored = (await api.getRoom(room.id)) ?? room;
    const picker = worldTypePicker(stored, { api, changed: () => void draw(), refused: () => toast('That room cannot carry a world type.') });
    if (picker) (panel.el.querySelector('.panel-section') ?? panel.el).append(picker);
    // FH-S: the hotel shape is picked here now (not in the start flow), only while the suite is empty at level 1.
    const shapes = hotelShapePicker(stored, h.items(), p.hotelRoomId, {
      api,
      changed: (next) => {
        toast('Your room has its new shape.');
        panels.close();
        void h.openRoom(next.id);
      },
      refused: () => toast('Only an empty room can change shape.'),
    });
    if (shapes) (panel.el.querySelector('.panel-section') ?? panel.el).append(shapes);
    // WG8b: one Garden view line in the tavern (a made pond near the tavern door on your land adds appeal).
    if (tavern?.garden) {
      const line = document.createElement('div');
      line.className = 'catalog-sub garden-line';
      line.textContent = pondCharmLine(tavern.garden);
      (panel.el.querySelector('.panel-section') ?? panel.el).append(line);
    }
  }

  panels.add('room', panel.el, () => void draw());
  h.addEntry(() => panels.toggle('room'));

  return {
    async refresh() {
      if (panels.open === 'room') await draw();
    },
  };
}
