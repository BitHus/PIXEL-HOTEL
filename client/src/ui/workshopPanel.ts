// The Workshop (step 9, one button in the right-edge column, two tabs so the column stays short):
// - Crafting: the 7 recipes (shared/data/recipes.json). Each row: what it makes, the ingredients
//   with how many you have (short ones in red), and Craft (greyed out without all ingredients).
//   Furniture goes into the bag; a floor or wall is unlocked forever (then it shows "Owned").
// - Blacksmith: health potions (carry at most 3). Buying asks first (confirmBuy, in main.ts).
// - Forge (step 9c, docs/UI-REFERENCE.md "Mine"): smelting on the left (3 ore + a small fee -> 1
//   bar), the gear upgrade tree on the right: Sword, Armor, Pickaxe, Axe and Fishing rod (steps 9c and 9f), each tier in a row, the
//   current tier highlighted, the next one with its bars and a Forge button. On a phone the two
//   parts stack.
// - Dye tub (SH1 + SH4, 3 Dec): crops (and coal) -> one of eight dyes; 4 clear glass + 1 dye -> 4 stained glass blocks. Items go into the bag.
// - RF (10 Dec): the Crafting tab ends with a 'Rare finds' header: the 12 pieces made around one rare find each (shared/src/rareFinds.ts).
// - Bench (SH7 + GP3-3, 7 Dec; only with the benchTry hook): free-form discovery grid, ui/workshopBench.ts.

import { moneyText } from './moneyWord.ts';
import { drawWhenShown } from './lazyDraw.ts';
import { confirmSmelt } from './confirmSmelt.ts';
import { rankName } from './rank.ts';
import {
  FORGE,
  GEAR_PIECES, isBasicTool,
  GEAR_TYPES,
    nextPiece,
  forgeSlotOpen,
  pickaxeEffect,
  axeEffect,
  shovelEffect,
  ownedPiece,
  type BarId,
  type GearPiece,
  type GearSlot,
  recipesAt,
  getRecipe,
  isRareFindPiece,
  rareFindsReady,
  findStyle,
  getFurnitureType,
  getMaterialType,
  styleKey,
  type GearType,
  type MaterialId,
  type Player,
  type Rank,
  type Recipe,
  RANK_NAMES,
  maxCrafts,
  setFound,
  orderOpen,
  orderSet,
  type ItemSet,
  makesItem,
  makesStyle,
  recipeQty,
  maxSmelts,
  rodUpgradesFor,
  pullHoldS,
  rodUpgradeCost,
  ROD_UPGRADES_ENABLED,
  type RodUpgrade,
  pickUpgradesFor,
  pickUpgradeCost,
  PICK_UPGRADES_ENABLED,
  type PickUpgrade,
  MINE_GEAR,
  MINE_GEAR_ENABLED,
  PICK_RHYTHM_MULT,
  mineGearCost,
  mineGearName,
  type MineGear,
  SEVENFOLD,
  isJewelId,
  HAND_WEAPONS,
  getPiece,
  ownedWeapon,
  weaponProblem,
  type HandWeapon,
} from '@pixel-hotel/shared';
import { rarityNameEl } from './rarityName.ts';
import { el, textButton } from './dom.ts';
import { clothingIconUrl, furnitureIconUrl, gearIconUrl, materialIconUrl, potionIconUrl } from './itemIcon.ts';
import { panelShell, priceTag, tabBar } from './panelShell.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { stylePreviewUrl } from '../render/stylePaint.ts';
import { forgeMade } from './stationPicture.ts';
import { forgeHead } from './stationWork.ts';
import { createWorkshopBench } from './workshopBench.ts';
import { ingredientLabel, workshopSets } from './workshopSets.ts';
import type { BenchSlot, BenchTryResult } from '@pixel-hotel/shared';

export type WorkshopTab = 'bench' | 'crafting' | 'carpentry' | 'dye' | 'blacksmith' | 'forge';

export interface WorkshopHooks {
  /** qty (GP3-2 Max): how many copies in one tap; absent = 1. */
  craft(recipe: Recipe, qty?: number): void;
  buy(gear: GearType): void;
  /** qty (GP3-2 Max): how many bars in one tap; absent = 1. */
  smelt(bar: BarId, qty?: number): void;
  forge(piece: GearPiece): void;
  /** WEAPONS IN THE HAND: makes one (weapons.ts) through GameAPI.forge(id). Absent = none listed (the frozen 2D game). */
  weapon?(w: HandWeapon): void;
  /** F-A: fits a rod fitting (rodUpgrades.ts) through GameAPI.forge(id). Absent = no fittings listed (the frozen 2D game). */
  rodUpgrade?(u: RodUpgrade): void;
  /** M-C: fits a pick fitting (pickUpgrades.ts) through GameAPI.forge(id). Absent = no pick fittings listed (the frozen 2D game). */
  pickUpgrade?(u: PickUpgrade): void;
  /** M-E: makes one mine gear clothing piece (mineGear.ts) through GameAPI.forge(id). Absent = no mine gear listed (the frozen 2D game). */
  mineGear?(g: MineGear): void;
  /** SH7: one bench try (GameAPI.benchTry). Absent = no Bench tab (the frozen 2D game). */
  benchTry?(slots: readonly BenchSlot[]): Promise<BenchTryResult | null>;
}

export interface WorkshopPanel {
  readonly el: HTMLElement;
  /** `furniture`: pieces in the bag per type (not the placed ones). */
  refresh(player: Player, furniture?: Readonly<Record<string, number>>): void;
  /** Turns to a tab (CS3: The Square Anvil opens the Forge tab). */
  setTab(t: WorkshopTab): void;
  /** TESTER 19 DEC R3 M4: a line said under the recipe just made (a jewel's own line); a toast stays hidden while the panel fills the screen. */
  say(recipeId: string, text: string): void;
}

const SLOT_ICON: Record<GearSlot, IconName> = { weapon: 'sword', armor: 'armor', pickaxe: 'pickaxe', axe: 'axe', shovel: 'shovel', hoe: 'shovel', rod: 'rod', bucket: 'glass' };
const SLOT_NAME: Record<GearSlot, string> = { weapon: 'Sword', armor: 'Armour', pickaxe: 'Pickaxe', axe: 'Axe', shovel: 'Shovel', hoe: 'Hoe', rod: 'Fishing rod', bucket: 'Bucket' };
/** What you have before the first tier of each slot. */
const START_PIECE: Record<GearSlot, [string, string]> = {
  weapon: ['Starting sword', 'Hits for 4 to 6.'],
  armor: ['No armour', 'Every hit counts in full.'],
  pickaxe: ['Basic pickaxe', 'Mines copper and iron.'],
  axe: ['Basic axe', 'Each swing counts 1.'],
  shovel: ['No shovel', 'Soil breaks by hand.'],
  hoe: ['No hoe', 'One seed per tap.'],
  rod: ['Basic rod', 'The normal catch box and the base odds for rare fish.'],
  bucket: ['No bucket', 'Water stays where it is.'],
};

/** How to use the crafted item, or the batch size for dyes and stained glass. */
function itemSub(r: Recipe): string {
  if (r.makes === 'lantern_block') return 'Place on your land for a warm glow.';
  // VERIFY 20 DEC: the bench's jewel lines said 'See-through block' / 'Dye for stained glass' (the dye tub's words).
  if (r.makes === 'dowsing_lantern') return 'Keep it in your bag: it glows near rare spots.';
  if (r.makes === 'sunward_setting' || r.makes === 'moonward_setting') return 'One half of the Sevenfold.';
  if (r.makes === SEVENFOLD) return `Legendary jewel, precious (with a ${'moonwell' in r.inputs ? 'Moonwell' : 'Hearthstar'})`;
  if (isJewelId(r.makes)) return 'Jewel block, precious';
  const n = recipeQty(r);
  const block = getMaterialType(r.makes as MaterialId).group === 'block';
  return block ? `See-through block, ${n} per craft` : n > 1 ? `Dye, ${n} per craft` : 'Dye for stained glass';
}

/** The sub line of a furniture recipe: what it is good for, in a few words. */
export function furnitureSub(typeId: string): string {
  const t = getFurnitureType(typeId);
  const bits = ['Furniture'];
  if (t.seats.length > 0) bits.push(t.seats.length === 1 ? '1 seat' : `${t.seats.length} seats`);
  if (t.light) bits.push('light');
  if (t.surface) bits.push('surface');
  if (t.appeal > 0) bits.push(`appeal ${t.appeal}`);
  if (t.placeIn !== 'both') bits.push(`${t.placeIn} only`);
  return bits.join(', ');
}

export function recipeName(r: Recipe): string {
  if (r.makesKind === 'furniture') return getFurnitureType(r.makes).name;
  if (makesItem(r)) return getMaterialType(r.makes as MaterialId).name;
  return makesStyle(r) ? (findStyle(r.makesKind, r.makes)?.name ?? r.makes) : r.makes;
}

export function gearEffect(g: GearType): string {
  return `Heals ${g.heal} hp at once (Q in the crypt). Carry up to ${g.carryMax}.`;
}

/** What a forge piece does, in words. */
export function pieceEffect(g: GearPiece): string {
  if (g.slot === 'weapon') return `Hits for ${g.attackMin} to ${g.attackMax}.`;
  if (g.slot === 'armor') return `Every hit you take does ${g.damageReduction} less (at least ${g.minDamage}).`;
  if (g.slot === 'axe') return axeEffect(g);
  if (g.slot === 'shovel') return shovelEffect(g); // WG10
  if (g.slot === 'hoe') return 'Retired: one seed per tap.';
  if (g.slot === 'bucket') return 'Carries water on your land: fill it at any water, pour it into a closed hole to make a pond.';
  if (g.slot === 'rod') return `The catch box is ${g.boxBonus} wider and falls ${Math.round((1 - g.gravityScale) * 100)}% slower. The line holds a hard pull ${pullHoldS(g.lineHold).toFixed(1)} s. Better odds for rare fish: ${rodOdds(g.rankMultiplier)}.`;
  return pickaxeEffect(g);
}

/** F-A: what a rod fitting does, in words (one effect each). */
export function rodUpgradeEffect(u: RodUpgrade): string {
  const e = u.effect;
  if (e.strikeMs) return `The bobber stays under ${e.strikeMs} ms longer: more time to hook.`;
  if (e.boxBonus) return `The catch box is ${e.boxBonus} wider.`;
  if (e.gravityScale) return `The catch box falls ${Math.round((1 - e.gravityScale) * 100)}% slower.`;
  return '';
}

/** M-C: what a pick fitting does, in words (one effect each). */
export function pickUpgradeEffect(u: PickUpgrade): string {
  const e = u.effect;
  if (e.findHitsLess) return `Buried crates and cracked walls need ${e.findHitsLess} fewer hits.`;
  if (e.geodeTapsLess) return `A geode opens ${e.geodeTapsLess * PICK_RHYTHM_MULT} hits sooner.`;
  if (e.rhythmLateMs) return `The pick beat stays open ${e.rhythmLateMs} ms longer: timed taps come easier.`;
  return '';
}

/** M-E: what a mine gear piece does when worn in the mine, in words (one effect each). */
export function mineGearEffect(g: MineGear): string {
  const e = g.effect;
  if (e.glintPlus) return `Worn in the mine: rare blocks glint ${e.glintPlus} block${e.glintPlus === 1 ? '' : 's'} farther away.`;
  if (e.hazardLess) return `Worn in the mine: cave-ins and gas hurt ${e.hazardLess} less.`;
  if (e.tellMs) return `Worn in the mine: a cracking floor holds ${(e.tellMs / 1000).toFixed(1)} s longer before it falls.`;
  return '';
}

/** The rod's shifted odds in words: how much more often each rank above common comes (x1.5 ...). */
function rodOdds(m: Partial<Record<Rank, number>>): string {
  return (['rare', 'ultra_rare', 'legendary'] as const).map((r) => `${RANK_NAMES[r].toLowerCase()} x${m[r] ?? 1}`).join(', ');
}

const barsText = (bars: GearPiece['bars']): [BarId, number][] => Object.entries(bars) as [BarId, number][];

/** The picture of what a recipe makes. */
export function recipeIconUrl(r: Recipe): string {
  return r.makesKind === 'furniture' ? furnitureIconUrl(r.makes) : makesStyle(r) ? stylePreviewUrl(r.makesKind, r.makes) : materialIconUrl(r.makes as MaterialId);
}

/** Everything a weapon row shows that can change: made or not, may it be made, how much you have of what it uses. */
export function weaponRowKey(w: HandWeapon, p: Pick<Player, 'gear' | 'materials'>): string {
  const problem = weaponProblem({ player: p }, w.id);
  return problem === 'owned' ? problem : [problem ?? 'ready', ...Object.keys(w.cost).map((id) => p.materials[id as MaterialId] ?? 0)].join(' ');
}

export function createWorkshopPanel(parent: HTMLElement, hooks: WorkshopHooks): WorkshopPanel {
  const shell = panelShell(parent, 'workshop-panel', 'Workshop');
  const panel = shell.el;
  const list = el('div', 'catalog-list');
  shell.body.append(list);
  let tab: WorkshopTab = 'crafting';
  let browsingSets = false;
  let lanternFirst = false;
  let said: { recipe: string; text: string } | null = null;
  let player: Player | null = null;
  let furniture: Readonly<Record<string, number>> = {};
  const benchTry = hooks.benchTry;
  const bench = benchTry
    ? createWorkshopBench({ tryBench: benchTry, recipeRow: (r, p) => recipeRow(r, p), recipeIcon: recipeIconUrl, recipeName, redraw: () => draw() })
    : null;
  const setTab = (next: WorkshopTab, fromCopper = false): void => {
    if (next !== tab) forgeMade(null);
    tab = next;
    browsingSets = false;
    lanternFirst = fromCopper;
    said = null;
    draw();
    shell.body.scrollTop = 0;
  };
  const markTab = tabBar(
    shell.tabs,
    [
      ['crafting', 'hammer', 'Crafting', 'smithy_tools'],
      ...(hooks.benchTry ? ([['bench', 'stack', 'Bench', 'prep_table']] as const) : []),
      ['carpentry', 'chair', 'Carpentry', 'parlour_chair'],
      ['dye', 'pot', 'Dye tub', 'blue_dye'],
      ['blacksmith', 'potion', 'Potions', 'health_potion'],
      ['forge', 'workshop', 'Forge', 'anvil'],
    ] as const,
    (t) => setTab(t),
  );

  const iconSlot = (content: HTMLElement | SVGSVGElement): HTMLElement => {
    const box = el('div', 'slot');
    box.appendChild(content);
    return box;
  };
  const img = (src: string, cls = 'slot-icon'): HTMLImageElement => {
    const i = el('img', cls);
    i.src = src;
    i.alt = '';
    return i;
  };

  const recipeRow = (r: Recipe, p: Player, ready: readonly string[] = [], preview?: () => void): HTMLElement => {
    const row = el('div', 'catalog-row');
    const icon = img(recipeIconUrl(r));
    const info = el('div', 'catalog-info');
    const kind = r.makesKind === 'furniture' ? furnitureSub(r.makes) : makesItem(r) ? itemSub(r) : r.makesKind === 'floor' ? 'Floor, yours forever' : 'Wall, yours forever';
    const needs = el('div', 'recipe-needs');
    let ok = true;
    for (const [id, n] of Object.entries(r.inputs) as [MaterialId, number][]) {
      const have = p.materials[id] ?? 0;
      if (have < n) ok = false;
      const name = getMaterialType(id).name;
      const part = el('span', have < n ? 'need short' : 'need', r.station === 'order' && r.makesKind === 'furniture'
        ? ingredientLabel(name, have, n) : `${name} ${have}/${n}`);
      needs.append(part);
    }
    // The amount you have: a made thing counts itself, furniture is counted in the bag.
    const inBag = makesStyle(r) ? 0 : makesItem(r) ? p.materials[r.makes as MaterialId] ?? 0 : furniture[r.makes] ?? 0;
    info.append(makesStyle(r) ? el('div', 'catalog-name', recipeName(r)) : rankName('div', 'catalog-name', inBag > 0 ? `${recipeName(r)} (${inBag})` : recipeName(r), r.makes), el('div', 'catalog-sub', kind), needs);
    if (said?.recipe === r.id) {
      const line = el('div', 'catalog-sub workshop-said', said.text);
      line.setAttribute('role', 'status');
      line.style.color = 'var(--ui-accent)';
      info.append(line);
    }
    // On the Forge tab this is only a link. Even a fully stocked preview never offers Craft or Max.
    if (preview) {
      row.append(iconSlot(icon), info, textButton('View recipe', preview));
      return row;
    }
    const owned = makesStyle(r) && p.unlockedStyles.includes(styleKey(r.makesKind, r.makes));
    const open = orderOpen(r, p.seen);
    if (!open && !owned) info.append(el('div', 'catalog-sub', `Find ${r.needsSet} other pieces first (${setFound(orderSet(r), p.seen, r.makes)} / ${r.needsSet})`));
    if (!open) ok = false;
    const b = textButton(owned ? 'Owned' : 'Craft', () => hooks.craft(r));
    b.disabled = owned || !ok;
    // TESTER 19 DEC R3 M3: a Craft you CAN do is the lit primary button (the Lantern Dark plain button is see-through and read as
    // disabled next to the solid dark disabled one).
    b.classList.toggle('primary', !b.disabled);
    row.classList.toggle('missing', !owned && !ok);
    // GP3-2: Max makes every copy the bag allows in one tap (furniture only; a style is made once).
    const most = maxCrafts(r, p.materials, owned);
    const btns = el('div', 'make-btns');
    btns.append(b);
    if (open && !makesStyle(r) && most > 1) btns.append(textButton(`Max (${most})`, () => hooks.craft(r, most), 'make-max'));
    const slot = iconSlot(icon);
    // RF: a rare-find piece whose star you hold and never made: a small dot in its rank colour on the picture.
    if (ready.includes(r.makes)) {
      const dot = el('span', 'rare-find-dot');
      dot.title = 'You hold its rare find';
      Object.assign(dot.style, { position: 'absolute', top: '2px', right: '2px', width: '9px', height: '9px', borderRadius: '50%', background: `var(--rank-${getFurnitureType(r.makes).rank}, #feae34)`, boxShadow: '0 0 0 1px #1b1020' });
      slot.style.position = 'relative';
      slot.append(dot);
    }
    row.append(slot, info, btns);
    return row;
  };

  const browseButton = (): HTMLButtonElement => {
    const button = textButton('Furniture sets', () => {
      browsingSets = true;
      draw();
      shell.body.scrollTop = 0;
    }, 'primary workshop-browse');
    button.prepend(img(furnitureIconUrl('sea_ship'), 'workshop-preview'));
    return button;
  };

  /** Show the whole collection before opening its recipes. */
  let ordersOpen: ItemSet['id'] | null = null;
  const setOrders = ({ set, recipes }: typeof workshopSets[number], p: Player): HTMLElement => {
    const box = el('details', 'workshop-orders');
    box.name = 'workshop-orders';
    box.open = ordersOpen === set.id;
    const head = el('summary', 'workshop-orders-head');
    const strip = el('span', 'workshop-pieces');
    for (const id of set.pieces) {
      const picture = img(furnitureIconUrl(id), 'workshop-preview');
      picture.title = getFurnitureType(id).name;
      picture.classList.toggle('found', p.seen[id] !== undefined);
      strip.append(picture);
    }
    head.append(el('span', 'workshop-orders-name', set.name), el('span', 'workshop-orders-count', `${setFound(set, p.seen)}/${set.pieces.length}`), strip);
    box.append(head);
    // Build the recipe rows only for the open set, including after a bag change.
    const fill = (): void => {
      if (box.childElementCount > 1) return;
      box.append(el('div', 'panel-info', set.text), ...recipes.map((r) => recipeRow(r, p)));
    };
    if (box.open) fill();
    head.addEventListener('click', () => {
      if (box.open) return;
      fill();
      // Wait until the previous set has folded before positioning the new recipes.
      requestAnimationFrame(() => {
        if (box.open && box.isConnected) head.scrollIntoView({ block: 'start' });
      });
    });
    box.addEventListener('toggle', () => {
      if (box.open) fill();
      if (box.open) ordersOpen = set.id;
      else if (ordersOpen === set.id) ordersOpen = null;
    });
    return box;
  };

  const gearRow = (g: GearType, p: Player): HTMLElement => {
    const row = el('div', 'catalog-row');
    const info = el('div', 'catalog-info');
    const price = priceTag(g.price, p.wallet.gems);
    info.append(el('div', 'catalog-name', g.name), el('div', 'catalog-sub', `${gearEffect(g)} You have ${p.potions}.`), price);
    const full = p.potions >= g.carryMax;
    const b = textButton(full ? 'Full' : 'Buy', () => hooks.buy(g));
    b.disabled = full || p.wallet.gems < g.price;
    row.append(iconSlot(img(potionIconUrl())), info, b);
    return row;
  };

  /** What was pressed at the forge: once it is really there, the smith in the picture makes it (look only, nothing waits for it). */
  let pressed: { url: string; there: (p: Player) => boolean } | null = null;
  const atForge = (url: string, count: (p: Player) => number, go: () => void) => (): void => {
    const before = player ? count(player) : 0;
    pressed = { url, there: (p) => count(p) > before };
    go();
  };
  const smeltRow = (bar: BarId, p: Player): HTMLElement => {
    const r = FORGE.smelting.find((x) => x.bar === bar)!;
    const row = el('div', 'catalog-row smelt-row');
    const have = p.materials[r.ore] ?? 0;
    const needs = el('div', 'recipe-needs');
    needs.append(el('span', have < FORGE.orePerBar ? 'need short' : 'need', `${getMaterialType(r.ore).name} ${have}/${FORGE.orePerBar}`));
    const fee = el('span', p.wallet.gems < r.fee ? 'need short catalog-price' : 'need catalog-price');
    fee.append(pixelIcon('gem-small'), el('span', '', String(r.fee)));
    needs.append(fee);
    const info = el('div', 'catalog-info');
    const bars = p.materials[r.bar] ?? 0;
    info.append(el('div', 'catalog-name', bars > 0 ? `${getMaterialType(r.bar).name} (${bars})` : getMaterialType(r.bar).name), needs);
    const smelt = (qty: number) => async () => {
      if (!await confirmSmelt(parent, r, qty, p.wallet.gems)) return;
      atForge(materialIconUrl(r.bar), (q) => q.materials[r.bar] ?? 0, () => hooks.smelt(r.bar, qty))();
    };
    const b = textButton('Smelt', smelt(1));
    b.disabled = have < FORGE.orePerBar || p.wallet.gems < r.fee;
    const most = maxSmelts(p.materials, p.wallet.gems, bar);
    const btns = el('div', 'make-btns');
    btns.append(b);
    if (most > 1) {
      const all = textButton(`Max (${most}) `, smelt(most), 'make-max');
      all.append(pixelIcon('gem-small'), el('span', '', String(most * r.fee)));
      all.setAttribute('aria-label', `Smelt ${most} for ${moneyText(most * r.fee)}`);
      btns.append(all);
    }
    row.append(iconSlot(img(materialIconUrl(r.ore))), el('i', 'smelt-arrow'), iconSlot(img(materialIconUrl(r.bar))), info, btns);
    return row;
  };

  /** One slot's upgrade path: the start piece, then each tier; the current one highlighted. */
  const tree = (slot: GearSlot, p: Player): HTMLElement => {
    const box = el('div', 'forge-tree');
    const title = el('h3', 'forge-slot');
    title.append(pixelIcon(SLOT_ICON[slot]), el('span', '', SLOT_NAME[slot]));
    box.append(title);
    const current = ownedPiece(p.gear, slot);
    const next = nextPiece(p.gear, slot);
    // The star rod is a surprise: it shows once it is yours.
    const tiers = GEAR_PIECES.filter((g) => g.slot === slot && (g.id !== 'star_rod' || p.gear.includes(g.id)));
    const currentIndex = current ? tiers.findIndex((g) => g.id === current.id) : -1;
    const start = el('div', `forge-tier${current === null ? ' current' : ' done'}`);
    const startInfo = el('div', 'catalog-info');
    startInfo.append(el('div', 'catalog-name', START_PIECE[slot][0]), el('div', 'catalog-sub', START_PIECE[slot][1]));
    // M-3: the start piece lines up with the tiers below (icon column + text), never a two-column banner.
    const startIcon = el('div', 'slot empty forge-start-icon');
    startIcon.append(pixelIcon(SLOT_ICON[slot]));
    start.append(startIcon, startInfo);
    // A slot with a free first tier starts with that piece itself: the same words twice help nobody.
    if (!tiers[0] || !isBasicTool(tiers[0].id)) box.append(start);
    tiers.forEach((g, i) => {
      const state = i === currentIndex ? 'current' : i < currentIndex ? 'done' : g === next ? 'next' : 'locked';
      const t = el('div', `forge-tier ${state}`);
      const info = el('div', 'catalog-info');
      info.append(el('div', 'catalog-name', state === 'current' ? `${g.name} (yours)` : g.name), el('div', 'catalog-sub', pieceEffect(g)));
      if (g.trade && state === 'locked') info.append(el('div', 'catalog-sub', 'The fishmonger in the park has this one, not the forge.'));
      else if (state === 'next' || state === 'locked') {
        const needs = el('div', 'recipe-needs');
        for (const [bar, n] of barsText(g.bars)) {
          const have = p.materials[bar] ?? 0;
          needs.append(el('span', have < n ? 'need short' : 'need', `${getMaterialType(bar).name} ${have}/${n}`));
        }
        info.append(needs);
        // A limit says itself: the tiers come in order.
        if (state === 'locked') info.append(el('div', 'catalog-sub', `${isBasicTool(tiers[i - 1]!.id) ? 'Take' : 'Forge'} the ${tiers[i - 1]!.name.toLowerCase()} first.`));
      }
      t.append(iconSlot(img(gearIconUrl(g.id))), info);
      if (state === 'next') {
        const b = textButton(isBasicTool(g.id) ? 'Take' : 'Forge', atForge(gearIconUrl(g.id), (q) => q.gear.length, () => hooks.forge(g)), 'forge-go');
        b.disabled = !canFor(g, p);
        t.append(b);
      }
      box.append(t);
    });
    if (slot === 'rod' && current && hooks.rodUpgrade && ROD_UPGRADES_ENABLED)
      for (const u of rodUpgradesFor(current.id)) box.append(fittingRow(u, rodUpgradeCost(u), rodUpgradeEffect(u), materialIconUrl(u.thing), p, () => hooks.rodUpgrade?.(u)));
    // M-C: the pick fittings the owned pickaxe can take (its tier and below), under the pickaxe tree.
    if (slot === 'pickaxe' && current && hooks.pickUpgrade && PICK_UPGRADES_ENABLED)
      for (const u of pickUpgradesFor(p.gear)) box.append(fittingRow(u, pickUpgradeCost(u), pickUpgradeEffect(u), materialIconUrl(Object.keys(u.finds).at(-1) as MaterialId), p, () => hooks.pickUpgrade?.(u)));
    return box;
  };
  /** F-A / M-C: one fitting under the rod or pickaxe you own: what it does, what it uses (bars + fish and a thing, or mine finds), Fit. */
  const fittingRow = (u: { id: string; name: string }, costList: Partial<Record<MaterialId, number>>, effect: string, icon: string, p: Player, fit: () => void): HTMLElement => {
    const owned = p.gear.includes(u.id as never);
    const cost = Object.entries(costList) as [MaterialId, number][];
    const ready = cost.every(([id, n]) => (p.materials[id] ?? 0) >= n);
    const t = el('div', `forge-tier ${owned ? 'done' : 'next'}`);
    const info = el('div', 'catalog-info');
    info.append(el('div', 'catalog-name', owned ? `${u.name} (fitted)` : u.name), el('div', 'catalog-sub', effect));
    if (!owned) {
      const needs = el('div', 'recipe-needs');
      for (const [id, n] of cost) {
        const have = p.materials[id] ?? 0;
        needs.append(el('span', have < n ? 'need short' : 'need', `${getMaterialType(id).name} ${have}/${n}`));
      }
      info.append(needs);
    }
    t.append(iconSlot(img(icon)), info);
    if (!owned) {
      const b = textButton('Fit', fit, 'forge-go');
      b.disabled = !ready;
      t.append(b);
    }
    return t;
  };
  /** WEAPONS IN THE HAND: one weapon beside the sword ladder: what it uses, Forge; the sword it asks for says itself. */
  const weaponRows = new Map<string, { key: string; row: HTMLElement }>();
  /** Ten rows, and the Forge draws again on every bag change: a row is made anew only when something on it changed. */
  const weaponRow = (w: HandWeapon, p: Player): HTMLElement => {
    const key = weaponRowKey(w, p);
    const old = weaponRows.get(w.id);
    if (old?.key === key) return old.row;
    const row = makeWeaponRow(w, p);
    weaponRows.set(w.id, { key, row });
    return row;
  };
  const makeWeaponRow = (w: HandWeapon, p: Player): HTMLElement => {
    const problem = weaponProblem({ player: p }, w.id);
    const t = el('div', `forge-tier ${problem === 'owned' ? 'done' : problem === 'no_sword' ? 'locked' : 'next'}`);
    const info = el('div', 'catalog-info');
    const name = el('div', 'catalog-name');
    name.append(rarityNameEl(w.name, w.rank), ...(problem === 'owned' ? [' (yours)'] : []));
    info.append(name, el('div', 'catalog-sub', w.line));
    if (problem !== 'owned') {
      const needs = el('div', 'recipe-needs');
      for (const [id, n] of Object.entries(w.cost) as [MaterialId, number][]) {
        const have = p.materials[id] ?? 0;
        needs.append(el('span', have < n ? 'need short' : 'need', `${getMaterialType(id).name} ${have}/${n}`));
      }
      info.append(needs);
    }
    if (problem === 'no_sword') info.append(el('div', 'catalog-sub', `Forge the ${getPiece(w.needs).name.toLowerCase()} first.`));
    const slot = iconSlot(img(gearIconUrl(w.id)));
    slot.classList.add('weapon-slot', `rank-${w.rank}`); // the rank's frame, as in the bag
    t.append(slot, info);
    if (problem === null || problem === 'missing') {
      const b = textButton('Forge', atForge(gearIconUrl(w.id), (q) => q.gear.length, () => hooks.weapon?.(w)), 'forge-go');
      b.disabled = problem !== null;
      t.append(b);
    }
    return t;
  };
  /** M-E: one mine gear piece: what it does when worn, what it uses (a bar + mine finds), Make (again = a spare). */
  const mineGearRow = (g: MineGear, p: Player): HTMLElement => {
    const have = p.wardrobe[g.id] ?? 0;
    const cost = Object.entries(mineGearCost(g)) as [MaterialId, number][];
    const ready = cost.every(([id, n]) => (p.materials[id] ?? 0) >= n);
    const t = el('div', `forge-tier ${have > 0 ? 'done' : 'next'}`);
    const info = el('div', 'catalog-info');
    info.append(el('div', 'catalog-name', have > 0 ? `${mineGearName(g)} (you have ${have})` : mineGearName(g)), el('div', 'catalog-sub', mineGearEffect(g)));
    const needs = el('div', 'recipe-needs');
    for (const [id, n] of cost) {
      const own = p.materials[id] ?? 0;
      needs.append(el('span', own < n ? 'need short' : 'need', `${getMaterialType(id).name} ${own}/${n}`));
    }
    info.append(needs);
    t.append(iconSlot(img(clothingIconUrl(g.id))), info);
    const b = textButton('Make', atForge(clothingIconUrl(g.id), (q) => q.wardrobe[g.id] ?? 0, () => hooks.mineGear?.(g)), 'forge-go');
    b.disabled = !ready;
    t.append(b);
    return t;
  };
  const canFor = (g: GearPiece, p: Player): boolean =>
    barsText(g.bars).every(([bar, n]) => (p.materials[bar] ?? 0) >= n) && nextPiece(p.gear, g.slot)?.id === g.id;

  const draw = (): void => {
    // The Forge has two columns on a wide screen.
    panel.classList.toggle('wide', tab === 'forge');
    panel.classList.toggle('at-forge', tab === 'forge');
    markTab(tab);
    list.replaceChildren();
    const p = player;
    if (!p) return;
    if (browsingSets) {
      list.append(textButton(tab === 'crafting' ? 'Back to Crafting' : 'Back to Carpentry', () => setTab(tab)),
        el('div', 'panel-info', 'Furniture sets · Tap a set to see recipes. The count shows pieces found.'),
        ...workshopSets.map(group => setOrders(group, p)));
    } else if (tab === 'bench' && bench) {
      bench.draw(list, p);
    } else if (tab === 'crafting') {
      list.append(browseButton());
      list.append(el('div', 'panel-info', 'Make crypt and lake furniture and styles from the materials you bring back.'));
      const all = recipesAt('crafting');
      for (const r of all.filter((x) => !isRareFindPiece(x.id))) list.append(recipeRow(r, p));
      // RF RARE FINDS: the 12 pieces made around one rare find each, under their own header (shared/src/rareFinds.ts).
      const ready = rareFindsReady(p.materials, p.seen);
      list.append(el('h3', 'rare-finds-head', 'Rare finds'), el('div', 'panel-info', 'Each rare find from the crypt, the mine or a golden tree is the heart of one special piece. Decor only: it makes your rooms shine.'));
      for (const r of all.filter((x) => isRareFindPiece(x.id))) list.append(recipeRow(r, p, ready));
    } else if (tab === 'carpentry') {
      list.append(browseButton());
      list.append(el('div', 'panel-info', 'Make room furniture or a lantern block for your land. Crafting here costs materials only. Missing ingredients are marked.'));
      // Come from the copper: keep the lantern block first.
      const first = (r: Recipe): boolean => lanternFirst && r.id === 'lantern_block';
      const recipes = recipesAt('carpentry');
      list.append(...recipes.filter(first).map((r) => recipeRow(r, p)));
      for (const r of recipes) if (!first(r)) list.append(recipeRow(r, p));
    } else if (tab === 'dye') {
      list.append(el('div', 'panel-info', 'Boil crops into dye, then tint clear glass with it: 4 glass and 1 dye make 4 stained glass blocks you can see through.'));
      for (const r of recipesAt('dye')) list.append(recipeRow(r, p));
    } else if (tab === 'blacksmith') {
      list.append(el('div', 'panel-info', 'Health potions go with you into the crypt and the mine. Swords and armour are made at the Forge tab.'));
      for (const g of GEAR_TYPES) list.append(gearRow(g, p));
    } else {
      if (pressed?.there(p)) {
        forgeMade(pressed.url);
        pressed = null;
      }
      const grid = el('div', 'forge-grid');
      const smelting = el('div', 'forge-smelt');
      smelting.append(forgeHead('Smelting', `${FORGE.orePerBar} ore and a small fee make 1 bar.`));
      for (const r of FORGE.smelting) {
        smelting.append(smeltRow(r.bar, p));
        if (bench && r.bar === 'copper_bar' && (p.materials.copper_bar ?? 0) > 0) {
          smelting.append(recipeRow(getRecipe('lantern_block'), p, [], () => setTab('carpentry', true)));
        }
      }
      const upgrades = el('div', 'forge-upgrades');
      upgrades.append(el('h3', '', 'Gear'), el('div', 'panel-info', 'Each piece replaces the one before it. Gear is yours forever.'));
      // GP3-5 (owner 3 Dec): the wide hoe slot shows only while HOE_ENABLED (no multi-cell tools).
      for (const slot of ['weapon', 'armor', 'pickaxe', 'axe', 'shovel', 'hoe', 'rod', 'bucket'] as const) {
        if (!forgeSlotOpen(slot)) continue;
        upgrades.append(tree(slot, p));
        if (slot === 'weapon' && hooks.weapon) {
          const box = el('div', 'forge-tree');
          const title = el('h3', 'forge-slot');
          title.append(pixelIcon(SLOT_ICON.weapon), el('span', '', 'Weapons'));
          const best = ownedWeapon(p.gear);
          box.append(title, el('div', 'panel-info', `Pick the one you like: each hits as hard as your best sword${best ? ` (${best.attackMin} to ${best.attackMax})` : ''}, with its own swing. You keep them all.`));
          for (const w of HAND_WEAPONS) box.append(weaponRow(w, p));
          upgrades.append(box);
        }
        // M-E: mine gear (clothes made from a bar and mine finds) right under the pickaxe tree (TESTER 19 DEC: it sat after the Bucket).
        if (slot === 'pickaxe' && hooks.mineGear && MINE_GEAR_ENABLED) {
          const box = el('div', 'forge-tree');
          const title = el('h3', 'forge-slot');
          title.append(pixelIcon(SLOT_ICON.pickaxe), el('span', '', 'Mine gear'));
          box.append(title, el('div', 'panel-info', 'Clothes for the mine. Wear one on a visit for its effect.'));
          for (const g of MINE_GEAR) box.append(mineGearRow(g, p));
          upgrades.append(box);
        }
      }
      grid.append(smelting, upgrades);
      list.append(grid);
    }
  };

  // PERF 17 DEC: a closed Workshop redraws when it opens, not on every bag change (lazyDraw.ts).
  const redraw = drawWhenShown(panel, draw);

  return {
    el: panel,
    refresh(p, f = {}) {
      player = p;
      furniture = f;
      redraw();
    },
    setTab,
    say(recipeId, text) {
      said = { recipe: recipeId, text };
      redraw();
    },
  };
}
