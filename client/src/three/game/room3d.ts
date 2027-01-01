// THE ROOM PANEL in 3D (the 2D ui/roomPanel + game/shopPanels room hooks): for the room you are in: level, size, appeal (tavern),
// comfort stars (hotel), Upgrade with its price (asks first), the floor and wall swatches of your unlocked styles (free, shown at
// once), Paint cells / Paint soil (build/paint3d.ts), and in the tavern and cellar the Rooms cards (open the tavern or the cellar,
// open the cellar). Every change is one GameAPI call; the caller redraws the room that comes back. No rules here.
import { themeLine } from '../../ui/themeLine.ts';
import { getMaterialType, innDoorSpots, type MaterialId, pondCharmLine, restoreJobs, wornJobs, roomScore, upgradeCost, type DoorRoom, type FurnitureItem, type GameAPI, type Room } from '@pixel-hotel/shared';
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
  });

  async function draw(): Promise<void> {
    const room = h.room();
    const [p, tavern] = await Promise.all([api.getPlayer(), room.kind === 'shop' ? api.getTavern() : Promise.resolve(null)]);
    gems = p.wallet.gems;
    const stars = room.kind === 'hotel' ? roomScore(room, h.items()) : null;
    panel.refresh(room, gems, p.unlockedStyles, tavern ? tavern.appeal : null, stars, { tavernId: p.shopRoomId, cellarId: p.cellarRoomId }, room.kind === 'hotel' || room.kind === 'shop' ? themeLine(room, h.items()) : null);
    // TW0: the world type chips (suite only), from the stored room (the drawn one may be older than the last tag change).
    const stored = (await api.getRoom(room.id)) ?? room;
    // THE RUN-DOWN TAVERN: what is left to mend here, and what it takes (the spots themselves are in the room).
    const worn = wornJobs(stored);
    if (worn.length) {
      const list = document.createElement('div');
      list.className = 'catalog-sub worn-list';
      const all = restoreJobs(stored.kind).length;
      list.append(`To mend here (${all - worn.length} of ${all} done)`);
      for (const j of worn) {
        const row = document.createElement('div');
        const have = (Object.entries(j.cost) as [MaterialId, number][]).map(([id, n]) => `${getMaterialType(id).name.toLowerCase()} ${Math.min(n, p.materials[id] ?? 0)}/${n}`);
        row.textContent = have.length ? `${j.do}: ${have.join(', ')}` : j.do;
        list.append(row);
      }
      (panel.el.querySelector('.panel-section') ?? panel.el).prepend(list);
    }
    const picker = worldTypePicker(stored, { api, changed: () => void draw(), refused: () => toast('That room cannot carry a world type.') });
    if (picker) (panel.el.querySelector('.panel-section') ?? panel.el).append(picker);
    // FH-S: the hotel shape is picked here now (not in the start flow), only while the suite is empty at level 1.
    const shapes = hotelShapePicker(stored, h.items(), p.hotelRoomId, {
      api,
      ui: h.ui,
      changed: (next) => {
        toast('Your room has its new shape.');
        panels.close();
        void h.openRoom(next.id);
      },
      refused: () => toast('The room changed. Reopen Remodel to try again.'),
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
