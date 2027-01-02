// CATALOG in 3D: the 2D catalog panel (ui/catalogPanel) and its buy flows from game/shopPanels.ts: every buy asks first (confirmBuy),
// then one GameAPI call. Furniture goes into the bag (the first purchase of a game goes straight into placing); a bought floor or wall
// is put on the room you are in. Packs open with the 2D pack flow.
import { moneyText } from '../../ui/moneyWord.ts';
import {
  WORLD_LOCK_ID, isPreciousBlock, blockPrice, catalogPrice, findAtSquare, CROP_TYPES, SEED_YIELD, BLOCK_PACK, fitsRoomKind, getBlockType, getClothing, getFurnitureType, getMaterialType, getStyle,
  GEAR_TYPES, hatCatalogPrice, isPublicRoomId, tailorPrice, SEED_PACK, stylePrice, type GainList, type MaterialId, type GameAPI, type PackType, type Player, type Room, type ShopGearId,
  seasonAt, seasonForceFrom, shopHubOn, SHOP_HUB_ENABLED, type StallId, type StyleKind,
  clothingCount, ownedClothing, PREP_BONUS,
  wardrobeSpares,
} from '@pixel-hotel/shared';
import { createCatalogPanel, growText } from '../../ui/catalogPanel.ts';
import { el, textButton } from '../../ui/dom.ts';
import { placesAtOnce, whereFor } from './homeRoom.ts';
import { seedPlans } from './seedPlans.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { haveText, kindLine, type BuyFacts } from '../../ui/buyFacts.ts';
import { itemFacts } from '../../ui/itemLinks.ts';
import { createShopHubPanel } from '../../ui/shopHubPanel.ts';
import { stylePurchase } from '../../ui/stylePurchase.ts';
import { createGainPopups } from '../../ui/gainPopups.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl, potionIconUrl } from '../../ui/itemIcon.ts';
import { createPackFlow } from '../../ui/packOpening.ts';
import { bookPageOf } from '../../ui/bookPage.ts';
import { stageOpen } from './stageStore.ts';
import { gearEffect } from '../../ui/workshopPanel.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { stylePreviewUrl } from '../../render/stylePaint.ts';
import { moneyWords, refusedBuyText } from '../../ui/moneyWord.ts';
import { askGoSquare, shopPacksOnly } from '../square/squareFlag.ts';
import { haptic } from '../core/haptics3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import './shop3d.css';
import { setupStyleTrial3d } from '../build/styleTrial3d.ts';
import type { StyleTrial } from '../build/styleTrial.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { eventTopLineFor } from './eventTop.ts';

/** UI-HUB: the hub's season tile asks for the event's own panel with this window event (detail = the event id; game/midwinter3d.ts listens). */
export const HUB_EVENT_OPEN = 'pb-hub-event';

/** Land has its own controls. These tips describe blocks placed in rooms. */
const roomShapeTips = {
  fence: 'In rooms, fences block your path. Tap one with a fence selected to turn it.',
  pane: 'In rooms, panes block your path. Tap one with a pane selected to turn it.',
  slab: 'In rooms, you can walk up this half step. Guests go around it.',
  post: 'In rooms, posts block your path. Nothing goes on top.',
  stairs: 'In rooms, new stairs rise away from you. Tap them with stairs selected to turn them.',
  full: '',
};

/** UI-HUB: the tile hub is on unless ?shophub=0 or the stored device choice says so (shared shopHubOn). */
export function shopHubEnabled(): boolean {
  let stored: string | null = null;
  try {
    stored = globalThis.localStorage?.getItem('pb_shop_hub') ?? null;
  } catch {
    stored = null;
  }
  const q = new URLSearchParams(pageSearch()).get('shophub');
  return shopHubOn(SHOP_HUB_ENABLED, q, stored);
}

export interface Catalog3dHooks {
  canUseHere(): boolean;
  pinPurchase(id: string): Promise<void>;
  bagOutfit: import('../charMaker/avatar3d.ts').BagOutfit;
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
  /** TRY IT ON: draws the room you are in with a style on (this screen only), or as it is stored (null). */
  wear(trial: StyleTrial | null): void;
  startPlacing(typeId: string): boolean;
}

export function setupCatalog3d(h: Catalog3dHooks) {
  const { api, ui, toast, panels } = h;
  const privateRoom = () => !isPublicRoomId(h.room().id) && h.canUseHere();
  const offerStack = async (id: MaterialId, reward?: string): Promise<void> => {
    await h.refresh();
    const count = (await api.getInventory()).materials[id] ?? 0;
    const roomId = h.room().id;
    const message = reward
      ? reward + (privateRoom() ? '' : ' Seeds are in your bag.')
      : getMaterialType(id).name + ' in bag: ' + count;
    toast(message, count > 0 && privateRoom() ? {
      label: 'Hotbar',
      run() {
        if (h.room().id !== roomId || !privateRoom()) return;
        panels.close();
        void h.pinPurchase(id);
      },
    } : undefined);
  };
  const offerWear = (id: string, name: string) => {
    const outfit = h.bagOutfit;
    toast(name + ' is in your wardrobe.', !outfit.wearing(id) ? {
      label: 'Wear now',
      run() {
        if (outfit.wearing(id)) return;
        void outfit.toggle(id).then(ok => { if (!ok) toast('Could not wear ' + name + '.'); });
      },
    } : undefined);
  };
  const popups = createGainPopups(ui, true);
  const packFlow = createPackFlow({
    ui,
    api,
    popups,
    toast,
    // The new piece is unlocked: the Avatar panel (charMaker/avatar3d.ts) opens, where it is picked.
    wear: () => panels.show('avatar'),
    offerSeed: offerStack,
    refresh: () => h.refresh(),
    sound: (t) => audio3d.surprise(t),
    book: { has: (id) => stageOpen('book') && bookPageOf(id) !== null, show: (id) => void window.dispatchEvent(new CustomEvent('book-item', { detail: id })) },
  });

  /** The GameAPI calls the buy flows end in. Direct = the catalog's own; at a stall (CS4) = buyAtStall, which refuses what the stall does
   * not sell now and then runs the same rule (same price, same ledger reason). */
  interface BuyCalls {
    catalog(typeId: string): Promise<{ first: boolean; gains: GainList } | null>;
    seeds(seed: Parameters<GameAPI['buySeeds']>[0], qty: number): Promise<GainList | null>;
    blocks(id: string, qty: number): Promise<GainList | null>;
    hat(id: string): Promise<boolean>;
    /** EI-R2: one more copy of a tailor piece. */
    clothes(id: string): Promise<boolean>;
    style(kind: StyleKind, id: string): Promise<boolean>;
    gear(id: ShopGearId): Promise<GainList | null>;
  }
  const direct: BuyCalls = {
    catalog: (id) => api.buyCatalog(id),
    seeds: (seed, qty) => api.buySeeds(seed, qty),
    blocks: (id, qty) => api.buyBlocks(id, qty),
    hat: (id) => api.buyHat(id),
    clothes: (id) => api.buyClothes(id),
    style: (kind, id) => api.buyStyle(kind, id),
    gear: (id) => api.buyGear(id),
  };
  const atStall = (stall: StallId): BuyCalls => ({
    catalog: (id) => api.buyAtStall(stall, 'furniture', id),
    seeds: async (seed, qty) => (await api.buyAtStall(stall, 'seeds', seed, qty))?.gains ?? null,
    blocks: async (id, qty) => (await api.buyAtStall(stall, 'blocks', id, qty))?.gains ?? null,
    hat: async (id) => (await api.buyAtStall(stall, 'hats', id)) !== null,
    clothes: async (id) => (await api.buyAtStall(stall, 'clothes', id)) !== null,
    style: async (kind, id) => (await api.buyAtStall(stall, 'styles', `${kind}:${id}`)) !== null,
    gear: async (id) => (await api.buyAtStall(stall, 'gear', id))?.gains ?? null,
  });

  /** HF1: every buy that went through buzzes once (a refused one stays still). */
  const buzzing = (c: BuyCalls): BuyCalls => {
    const ok = <T>(v: T): T => {
      if (v) haptic('buy');
      return v;
    };
    return {
      catalog: async (id) => ok(await c.catalog(id)),
      seeds: async (seed, qty) => ok(await c.seeds(seed, qty)),
      blocks: async (id, qty) => ok(await c.blocks(id, qty)),
      hat: async (id) => ok(await c.hat(id)),
      clothes: async (id) => ok(await c.clothes(id)),
      style: async (kind, id) => ok(await c.style(kind, id)),
      gear: async (id) => ok(await c.gear(id)),
    };
  };

  /** R21-GT-3: how many you have, in the bag and standing in your rooms. */
  const haveOf = async (id: string): Promise<string> => {
    const [inv, placed] = await Promise.all([api.getInventory(), api.getPlacedCounts()]);
    const bag = (inv.materials[id as MaterialId] ?? 0) + inv.furniture.filter((f) => f.typeId === id).length;
    return haveText(bag, placed[id] ?? 0);
  };
  /** A hat or a piece of clothing: every copy counts, the worn one too. */
  const wearFacts = async (id: string, kind: string): Promise<BuyFacts> => ({
    id,
    kind: kindLine(id, kind),
    where: 'Goes into your wardrobe. Double-tap it in your bag to wear it.',
    have: haveText(clothingCount(await api.getPlayer(), id)),
  });

  // The buy flows (CS1: the castle square's stalls use the same ones: same confirm, same prices and ledger reasons; CS4: through buyAtStall).
  const makeBuys = (raw: BuyCalls) => {
    const call = buzzing(raw);
    return {
    buyItem: async (typeId: string): Promise<void> => {
      const t = getFurnitureType(typeId);
      const detail = typeId === 'prep_table'
        ? `For +${PREP_BONUS.perTable} free dish per batch, place the table and stove fully inside your tavern kitchen so they share an edge.`
        : itemFacts(typeId).line;
      const facts: BuyFacts = { id: typeId, kind: kindLine(typeId, 'Furniture'), where: `Goes into your bag. For ${whereFor(t, h.room())}.`, have: await haveOf(typeId) };
      const sure = await confirmBuy(ui, { name: t.name, detail, price: catalogPrice(typeId), image: furnitureIconUrl(typeId), gold: h.gold(), cls: 'buy-sheet', facts });
      if (!sure) return;
      const r = await call.catalog(typeId);
      if (!r) return toast(refusedBuyText(h.gold(), catalogPrice(typeId)));
      popups.show(r.gains);
      await h.refresh();
      // A public room (the lobby, the castle square) is never placed in: the piece waits in the bag.
      // P24-6: only in the tavern or the hotel room by itself; in the cellar you came for something else (the toast offers Place now).
      if (r.first && placesAtOnce(t, h.room())) {
        panels.close();
        if (h.startPlacing(typeId)) return;
      }
      const roomId = h.room().id;
      toast(t.name + ' is in your bag.', privateRoom() && fitsRoomKind(t, h.room()) ? {
        label: 'Place now',
        run() {
          if (roomId !== h.room().id || !privateRoom() || !fitsRoomKind(t, h.room())) return;
          panels.close();
          h.startPlacing(typeId);
        },
      } : undefined);
    },
    buySeeds: async (seed: Parameters<GameAPI['buySeeds']>[0]): Promise<void> => {
      const m = getMaterialType(seed);
      const crop = CROP_TYPES.find((c) => c.seed === seed);
      if (!crop || crop.seedPrice === null) return;
      const price = crop.seedPrice;
      const { materials } = await api.getInventory();
      const stock = materials[crop.id] ?? 0;
      const seeds = materials[seed] ?? 0;
      const detail = `Punch after ${growText(crop)} for at least ${SEED_YIELD[crop.rank].min} per plant.`;
      const facts: BuyFacts = {
        id: seed,
        kind: kindLine(seed, 'Seed'),
        where: 'Goes into your bag. Sow it in farm soil.',
        have: `${haveText(seeds)}${stock > 0 ? ` · ${crop.name} x${stock}` : ''}`,
      };
      const extra = el('div', 'seed-plans');
      const question = { name: m.name, image: materialIconUrl(seed), gold: h.gold(), cls: 'buy-sheet seed-sheet', facts };
      let chosen: Promise<number> | undefined;
      for (const plan of seedPlans(crop, materials)) {
        const label = plan.name + ' (' + plan.output + ')';
        const row = el('div', 'seed-plan inset');
        const other = plan.missing.length ? ' Also need ' + plan.missing.join(', ') + '.' : '';
        const grow = plan.plant ? 'Plant ' + plan.plant + (plan.plant === 1 ? ' seed.' : ' seeds.') : 'Crop in bag.';
        const note = `${crop.name} x${plan.need}. ${grow}${other}`;
        const info = el('div');
        info.append(el('strong', '', label), el('div', 'catalog-sub', note));
        row.append(info);
        if (plan.buy) {
          const review = textButton('Review ' + plan.buy, () => {
            // confirmBuy closes the picker before opening this exact-quantity receipt.
            chosen = confirmBuy(ui, {
              ...question, title: label, detail: note + ' This buys seeds only.', price: plan.cost, yes: 'Buy ' + plan.buy,
            }).then(ok => ok ? plan.buy : 0);
          });
          review.setAttribute('aria-label', 'Review ' + plan.buy + ' seeds for ' + label + ', ' + moneyText(plan.cost));
          info.append(el('div', 'catalog-sub', plan.buy + (plan.buy === 1 ? ' seed' : ' seeds') + ' for ' + moneyText(plan.cost)));
          row.append(review);
        } else if (plan.plant) {
          row.append(el('span', 'catalog-sub', 'Seeds in bag'));
        }
        extra.append(row);
      }
      const sure = await confirmBuy(ui, { ...question, detail, price, extra, title: 'Buy seeds?', batch: SEED_PACK });
      const qty = chosen ? await chosen : sure === 'more' ? SEED_PACK : sure ? 1 : 0;
      if (!qty) return;
      const ok = await call.seeds(seed, qty);
      if (!ok) return toast(refusedBuyText(h.gold(), price * qty));
      popups.show(ok);
      await offerStack(seed);
    },
    buyBlock: async (id: string): Promise<void> => {
      const b = getBlockType(id);
      const price = blockPrice(id);
      const tip = roomShapeTips[b.shape ?? 'full'];
      // OWN WORLDS: one lock at a time, and none when every world you may keep is kept.
      const isLock = id === WORLD_LOCK_ID;
      if (isLock) {
        const { lock, keptMax } = await api.getWorlds();
        if (lock.problem === 'spare') return toast('You already have a world lock. Place it in a wild world first.');
        if (lock.problem === 'kept_max') return toast(`You already keep ${keptMax} worlds. That is the most.`);
      }
      const facts: BuyFacts = { id, kind: kindLine(id, 'Block'), where: isLock ? 'Goes into your bag. Place it in your wild world.' : 'Goes into your bag. Build with it in your rooms and on your land.', have: await haveOf(id) };
      const sure = await confirmBuy(ui, {
        name: b.name,
        facts,
        detail: isLock
          ? 'Makes a wild world yours for good. Once placed it never comes loose.'
          : isPreciousBlock(id)
          ? 'Once placed in a room, this block cannot be picked up whole. Breaking it may destroy it.'
          : `${tip ? `${tip} Use` : 'In a room, use'} Build to pick this block up whole. Breaking it may destroy it.`,
        price,
        image: materialIconUrl(b.id),
        gold: h.gold(),
        cls: 'buy-sheet',
        title: 'Buy this?',
        ...(isLock ? { yes: 'Buy 1' } : { batch: BLOCK_PACK }),
      });
      if (!sure) return;
      const qty = sure === 'more' ? BLOCK_PACK : 1;
      const got = await call.blocks(id, qty);
      if (!got) return toast(refusedBuyText(h.gold(), price * qty));
      popups.show(got);
      await offerStack(b.id);
    },
    buyHat: async (id: string): Promise<void> => {
      const c = getClothing(id);
      const price = hatCatalogPrice(id);
      if (!c || price === null) return;
      if (!(await confirmBuy(ui, { name: c.name, detail: 'One more copy, yours to keep.', price, image: clothingIconUrl(id), gold: h.gold(), cls: 'buy-sheet', facts: await wearFacts(id, 'Hat') }))) return;
      const ok = await call.hat(id);
      await h.refresh();
      if (ok) offerWear(id, c.name);
      else toast(refusedBuyText(h.gold(), price));
    },
    // EI-R2 THE TAILOR: clothes are counted items (buy a second copy to wear one and trade the other later).
    buyClothes: async (id: string): Promise<void> => {
      const c = getClothing(id);
      const price = tailorPrice(id);
      if (!c || price === null) return;
      if (!(await confirmBuy(ui, { name: c.name, detail: 'One more copy, yours to keep.', price, image: clothingIconUrl(id), gold: h.gold(), cls: 'buy-sheet', facts: await wearFacts(id, 'Clothes') }))) return;
      const ok = await call.clothes(id);
      await h.refresh();
      if (ok) offerWear(id, c.name);
      else toast(refusedBuyText(h.gold(), price));
    },
    buyStyle: async (kind: StyleKind, id: string): Promise<void> => {
      const s = getStyle(kind, id);
      const { where, roomId, risky } = stylePurchase(h.room(), kind);
      const facts: BuyFacts = {
        kind: `${kind === 'floor' ? 'Floor' : 'Wall'} · Stays with you`,
        where,
        have: 'Not yours yet',
      };
      const sure = await confirmBuy(ui, {
        name: s.name, detail: `Buy it once: this ${kind} is yours forever.`, price: stylePrice(s),
        image: stylePreviewUrl(kind, id), gold: h.gold(), cls: 'buy-sheet', facts, risky,
        title: risky ? 'Replace painted floor?' : undefined,
      });
      if (!sure) return;
      if (!(await call.style(kind, id))) return toast(refusedBuyText(h.gold(), stylePrice(s)));
      // CS3: bought at a stall on the castle square (a public room): it is yours; it goes on a room of yours from the Room panel.
      const current = h.room();
      const next = roomId !== null && current.id === roomId && (risky || !stylePurchase(current, kind).risky)
        ? await api.applyStyle(roomId, kind, id)
        : null;
      if (next && next.id === h.room().id) h.roomChanged(next);
      toast(next ? `Your new ${kind} is on!` : `${s.name} is yours (Menu, Remodel).`);
      await h.refresh();
    },
    /** CS3 The Square Anvil's shelf: a health potion (the Blacksmith's own buy: confirm, then buyGear). */
    buyPotion: async (id: string): Promise<void> => {
      const g = GEAR_TYPES.find((x) => x.id === id);
      if (!g) return;
      const facts: BuyFacts = {
        kind: 'Potion · Stays with you',
        where: 'Goes on your belt for the crypt and the mine.',
        have: haveText((await api.getPlayer()).potions),
      };
      if (!(await confirmBuy(ui, { name: g.name, detail: gearEffect(g), price: g.price, image: potionIconUrl(g.id), gold: h.gold(), cls: 'buy-sheet', facts }))) return;
      const ok = await call.gear(g.id);
      if (ok) popups.show(ok);
      toast(ok ? `${g.name}: yours.` : `Not enough ${moneyWords()}, or your potion belt is full.`);
      await h.refresh();
    },
    /** Packs open with the pack card (contents and rank odds before buying, CLAUDE.md 13). */
    openPack: (pack: PackType): Promise<void> => packFlow.open(pack),
    };
  };
  const buys = makeBuys(direct);
  // TRY IT ON (R21-HB-A): only from the Catalog, in a room of your own (a stall on the square has no room to dress).
  const trial = setupStyleTrial3d({ api, ui, panels, room: h.room, gold: h.gold, canUseHere: h.canUseHere, wear: h.wear, buy: buys.buyStyle });
  const hubHooks = { ...buys, tryStyle: () => (trial.canTry() ? trial.start : null) };
  // CS4 SHOP SHRINK (flag SHOP_PACKS_ONLY or ?packsonly=1, only with the square on): the Shop = Packs + Find it (which stall sells X).
  const packsOnly = shopPacksOnly();
  const squareOpts = packsOnly ? {
    packsOnly: true,
    find: (q: string) => findAtSquare(q),
    goSquare: (f: { name: string; seller: string; sign: string }) => {
      panels.close();
      askGoSquare();
      toast(`${f.name}: ask ${f.seller} at ${f.sign}.`);
    },
  } : {};
  // UI-HUB (owner 4 Dec): the Catalog opens on a hub of picture tiles (ui/shopHubPanel.ts). The old tab view below is the fallback
  // (?shophub=0, or localStorage pb_shop_hub = 0) until the tester has seen the hub; delete that branch then.
  const catalog = shopHubEnabled()
    ? createShopHubPanel(ui, hubHooks, {
        ...squareOpts,
        // The season's stall tile shows while a season with an event runs (the Midwinter card owns the stall itself).
        season: () => {
          const s = seasonAt(Date.now(), seasonForceFrom(pageSearch()));
          // BIG-ALL-6: the event card's top line (days left, tickets, pieces in reach) leads the tile's line.
          if (s?.event) return { id: s.event, name: s.name, line: eventTopLineFor(s.event) };
          // The left-over week: the season is over, but the card still has a line while there are tickets to spend.
          const left = eventTopLineFor('midwinter');
          return left ? { id: 'midwinter', name: 'Midwinter', line: left } : null;
        },
        openEvent: (id) => window.dispatchEvent(new CustomEvent(HUB_EVENT_OPEN, { detail: id })),
      })
    : createCatalogPanel(ui, buys, squareOpts);
  if (packsOnly) {
    const title = catalog.el.querySelector('.panel-title');
    if (title) title.textContent = 'Packs';
  }
  catalog.el.classList.add('shop3d'); // SHOP ART (2 Dec): the 3D shop skin, three/game/shop3d.css
  // Opening the catalog reads the live wallet (RUN 3D-2 #1), so the purse and the prices never show an old number.
  panels.add('catalog', catalog.el, () => void h.refresh());

  /** What stands in your rooms (R21-GT-3): read when the open catalog redraws, then drawn once more if it changed. */
  let placed: Record<string, number> = {};
  let placedTurn = 0;
  return {
    catalog,
    buys,
    /** CS4: the same flows for one stall on the castle square (every call goes through GameAPI.buyAtStall). */
    stallBuys: (stall: StallId) => makeBuys(atStall(stall)),
    /** Redraws prices, tags and the purse (call after any wallet or room change). */
    refresh(p: Player, owned: Record<string, number>) {
      trial.refresh();
      const draw = (): void =>
        catalog.refresh(p.wallet.gems, p.unlockedStyles, h.room(), { gems: p.wallet.gems, unlocked: ownedClothing(p), spares: wardrobeSpares(p), owned, placed });
      draw();
      if (catalog.el.hidden) return;
      const turn = ++placedTurn;
      void api.getPlacedCounts().then((now) => {
        if (turn !== placedTurn || JSON.stringify(now) === JSON.stringify(placed)) return;
        placed = now;
        draw();
      });
    },
  };
}
