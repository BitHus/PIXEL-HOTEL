// CATALOG in 3D: the 2D catalog panel (ui/catalogPanel) and its buy flows from game/shopPanels.ts: every buy asks first (confirmBuy),
// then one GameAPI call. Furniture goes into the bag (the first purchase of a game goes straight into placing); a bought floor or wall
// is put on the room you are in. Packs open with the 2D pack flow.
import {
  blockPrice, catalogPrice, CROP_TYPES, BLOCK_PACK, fitsRoomKind, getBlockType, getClothing, getFurnitureType, getMaterialType, getStyle,
  hatCatalogPrice, SEED_PACK, stylePrice, type GameAPI, type Player, type Room,
} from '@pixel-hotel/shared';
import { createCatalogPanel, growText, WHERE } from '../../ui/catalogPanel.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { createGainPopups } from '../../ui/gainPopups.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { createPackFlow } from '../../ui/packOpening.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { stylePreviewUrl } from '../../render/styleArt.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import './shop3d.css';

export interface Catalog3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  room(): Room;
  gold(): number;
  /** Bag, wallet and items changed. */
  refresh(): Promise<void>;
  /** A style went onto the room you are in (redraw it). */
  roomChanged(room: Room): void;
  startPlacing(typeId: string): boolean;
}

export function setupCatalog3d(h: Catalog3dHooks) {
  const { api, ui, toast, panels } = h;
  const popups = createGainPopups(ui, true);
  const packFlow = createPackFlow({
    ui,
    api,
    popups,
    toast,
    // The new piece is unlocked: the Avatar panel (charMaker/avatar3d.ts) opens, where it is picked.
    wear: () => panels.show('avatar'),
    refresh: () => h.refresh(),
  });

  const catalog = createCatalogPanel(ui, {
    buyItem: async (typeId) => {
      const t = getFurnitureType(typeId);
      const sure = await confirmBuy(ui, { name: t.name, detail: `Goes into your bag. For ${WHERE[t.placeIn]}.`, price: catalogPrice(typeId), image: furnitureIconUrl(typeId), gold: h.gold(), cls: 'buy-sheet' });
      if (!sure) return;
      const r = await api.buyCatalog(typeId);
      if (!r) return toast(`Not enough ${moneyWords()}.`);
      popups.show(r.gains);
      await h.refresh();
      if (r.first && fitsRoomKind(t, h.room())) {
        panels.close();
        if (h.startPlacing(typeId)) return;
      }
      toast(`${t.name} is in your bag.`);
    },
    buySeeds: async (seed) => {
      const m = getMaterialType(seed);
      const crop = CROP_TYPES.find((c) => c.seed === seed);
      const price = crop?.seedPrice ?? 0;
      const detail = crop ? `Plant it in the soil of your farm: fully grown in ${growText(crop)}, then punch it. The crop is worth ${crop.baseValue}.` : 'Plant it in the soil of your farm.';
      const sure = await confirmBuy(ui, { name: m.name, detail, price, image: materialIconUrl(seed), gold: h.gold(), cls: 'buy-sheet', title: 'Buy this?', yes: 'Buy 1', more: { label: `Buy ${SEED_PACK}`, price: price * SEED_PACK } });
      if (!sure) return;
      const qty = sure === 'more' ? SEED_PACK : 1;
      const ok = await api.buySeeds(seed, qty);
      if (ok) popups.show(ok);
      toast(ok ? `${m.name}: ${qty} in your bag.` : `Not enough ${moneyWords()}.`);
      await h.refresh();
    },
    buyBlock: async (id) => {
      const b = getBlockType(id);
      const price = blockPrice(id);
      const sure = await confirmBuy(ui, {
        name: b.name,
        detail: `Place it in a free cell of your rooms. ${b.hardness} punch${b.hardness === 1 ? '' : 'es'} to break; it comes back to your bag.`,
        price,
        image: materialIconUrl(b.id),
        gold: h.gold(),
        cls: 'buy-sheet',
        title: 'Buy this?',
        yes: 'Buy 1',
        more: { label: `Buy ${BLOCK_PACK}`, price: price * BLOCK_PACK },
      });
      if (!sure) return;
      const qty = sure === 'more' ? BLOCK_PACK : 1;
      const got = await api.buyBlocks(id, qty);
      if (got) popups.show(got);
      toast(got ? `${b.name}: ${qty} in your bag.` : `Not enough ${moneyWords()}.`);
      await h.refresh();
    },
    buyHat: async (id) => {
      const c = getClothing(id);
      const price = hatCatalogPrice(id);
      if (!c || price === null) return;
      if (!(await confirmBuy(ui, { name: c.name, detail: 'A hat: yours forever.', price, image: clothingIconUrl(id), gold: h.gold(), cls: 'buy-sheet' }))) return;
      const ok = await api.buyHat(id);
      toast(ok ? `${c.name} is yours.` : `Not enough ${moneyWords()}.`);
      await h.refresh();
    },
    openPack: (pack) => void packFlow.open(pack),
    buyStyle: async (kind, id) => {
      const s = getStyle(kind, id);
      const sure = await confirmBuy(ui, { name: s.name, detail: `${kind === 'floor' ? 'Floor' : 'Wall'}: yours forever, put on this room now.`, price: stylePrice(s), image: stylePreviewUrl(kind, id), gold: h.gold(), cls: 'buy-sheet' });
      if (!sure) return;
      if (!(await api.buyStyle(kind, id))) return toast(`Not enough ${moneyWords()}.`);
      const next = await api.applyStyle(h.room().id, kind, id);
      if (next && next.id === h.room().id) h.roomChanged(next);
      toast(`Your new ${kind} is on!`);
      await h.refresh();
    },
  });
  catalog.el.classList.add('shop3d'); // SHOP ART (2 Dec): the 3D shop skin, three/game/shop3d.css
  // Opening the catalog reads the live wallet (RUN 3D-2 #1), so the purse and the prices never show an old number.
  panels.add('catalog', catalog.el, () => void h.refresh());

  return {
    catalog,
    /** Redraws prices, tags and the purse (call after any wallet or room change). */
    refresh(p: Player, owned: Record<string, number>) {
      catalog.refresh(p.wallet.gems, p.unlockedStyles, h.room(), { gems: p.wallet.gems, unlocked: p.unlockedClothing, spares: p.clothingSpares, owned });
    },
  };
}
