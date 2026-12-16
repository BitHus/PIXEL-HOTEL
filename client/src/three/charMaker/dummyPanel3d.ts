// D24. A local coat rack displays a copy of a saved outfit. No clothing moves and no look is equipped.
import type { Raycaster } from 'three';
import { clothingCount, getClothing, isPublicRoomId, WORN_FIELDS, type FurnitureItem, type GameAPI, type Player } from '@pixel-hotel/shared';
import { browserStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { clothingIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { rackLook, rackOutfits, savedRackOutfit, setRackOutfit } from './dummyStore.ts';
import { OUTFITS_KEY, parseOutfits, type Outfit } from './wardrobeModel3d.ts';
import './dummyPanel3d.css';

interface RackHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
}

export function setupRackPanel3d({ api, ui, panels, toast, view }: RackHooks) {
  const shell = panelShell(ui, 'rack-panel', 'Coat rack');
  const storage = browserStorage();
  let player: Player | undefined;
  let items: readonly FurnitureItem[] | undefined;
  let racks: FurnitureItem[] = [];
  let active: number | null = null;
  let busy = false;
  panels.add('rack', shell.el, undefined, () => { active = null; });

  const canDisplay = (p: Player): boolean => view.room.ownerId === p.id && !isPublicRoomId(view.room.id)
    && (view.room.kind === 'hotel' || view.room.kind === 'shop');

  function owned(uid: number, p: Player): FurnitureItem | undefined {
    if (!canDisplay(p)) return;
    return view.items.find(i => i.uid === uid && i.typeId === 'coat_rack' && i.roomId === view.room.id && i.ownerId === p.id);
  }

  // Every room switch or furniture change replaces the array. Bag refreshes also recheck ownership.
  function update(p?: Player): void {
    if (p) player = p;
    if (!player || (!p && items === view.items)) return;
    const hadRacks = racks.length > 0;
    if (items !== view.items) {
      items = view.items;
      racks = items.filter(i => i.typeId === 'coat_rack' && i.roomId === view.room.id);
      if (active !== null && !owned(active, player)) panels.close();
    }
    if (hadRacks || racks.length) {
      view.setRackOutfits(canDisplay(player) ? rackOutfits(player, racks) : new Map());
    }
  }

  function draw(p: Player, item: FurnitureItem): void {
    const current = savedRackOutfit(p, item);
    const outfits = parseOutfits(storage.get(OUTFITS_KEY));
    shell.body.replaceChildren(el('div', 'catalog-sub', 'Only on this device. Your clothes stay in your Wardrobe.'));
    const render = (o: Outfit, label: string, remove: boolean) => {
      const row = el('div', 'rack-row');
      const detail = el('div', 'rack-detail');
      const ids = WORN_FIELDS.map(f => o.pieces[f] ?? '').filter(Boolean);
      const name = (id: string) => getClothing(id)?.name ?? 'Unknown piece';
      const missing = ids.filter(id => clothingCount(p, id) < 1);
      const ready = !!rackLook(p, o);
      const summary = ready ? ids.map(name).join(', ') : missing.length ? 'Missing ' + missing.map(name).join(', ') : 'Save a complete outfit first.';
      detail.append(el('strong', '', label), el('div', 'catalog-sub', summary));
      const icons = el('div', 'rack-pieces');
      for (const id of ids) {
        if (!getClothing(id)) continue;
        const icon = el('img');
        icon.alt = '';
        icon.src = clothingIconUrl(id);
        icons.append(icon);
      }
      if (icons.childElementCount) detail.append(icons);
      const btn = el('button', 'btn small', remove ? 'Remove' : 'Show');
      btn.type = 'button';
      btn.disabled = !remove && !ready;
      btn.setAttribute('aria-label', remove ? 'Remove display' : 'Show ' + label.toLowerCase());
      btn.addEventListener('click', () => void change(item.uid, remove ? null : o));
      row.append(detail, btn);
      shell.body.append(row);
    };
    if (current) render(current, rackLook(p, current) ? 'On this rack' : 'Display paused', true);
    if (!outfits.some(Boolean)) shell.body.append(el('p', '', 'Save a look in your Wardrobe, then tap this rack to display it.'));
    outfits.forEach((o, i) => { if (o) render(o, 'Outfit ' + (i + 1), false); });
    const wardrobe = el('button', 'btn small rack-wardrobe', 'Open Wardrobe');
    wardrobe.type = 'button';
    wardrobe.onclick = () => panels.show('wardrobe');
    shell.body.append(wardrobe);
    shell.body.scrollTop = 0;
  }

  async function change(uid: number, outfit: Outfit | null): Promise<void> {
    if (busy || active !== uid || panels.open !== 'rack') return;
    busy = true;
    try {
      const p = await api.getPlayer();
      const item = owned(uid, p);
      if (!item || active !== uid || panels.open !== 'rack') return;
      if (outfit && !rackLook(p, outfit)) {
        draw(p, item);
        return;
      }
      if (!setRackOutfit(p, item, outfit)) {
        toast('Could not save this display on your device.');
        return;
      }
      update(p);
      panels.close();
      toast(outfit ? 'Outfit on display.' : 'Display removed.');
    } finally {
      busy = false;
    }
  }

  // A delayed click from the tap that opened the panel must never pick or remove an outfit.
  let pressed: Element | null = null;
  shell.body.addEventListener('pointerdown', e => { pressed = e.target instanceof Element ? e.target.closest('button') : null; });
  shell.body.addEventListener('pointercancel', () => { pressed = null; });
  shell.body.addEventListener('click', e => {
    if (e.detail && e.target instanceof Element && e.target.closest('button') !== pressed) e.stopPropagation();
    pressed = null;
  }, true);

  return {
    onPlayer: (p: Player) => update(p),
    update: () => update(),
    tap(ray: Raycaster): boolean {
      update();
      if (!racks.length || !player || !canDisplay(player)) return false;
      const item = view.pick(ray);
      if (!item || !owned(item.uid, player)) return false;
      active = item.uid;
      pressed = null;
      draw(player, item);
      panels.show('rack');
      return true;
    },
  };
}
