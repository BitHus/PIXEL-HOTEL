// ITEM CARD (IT 7, docs/RESEARCH-ITEMS.md): a compact card for any item: icon, name in rarity style, rank, a one-line description and
// the three sections Made from / Used in / Found in (ui/itemLinks.ts, at most CARD_MAX_LINES each then "+N more"). Read only.
import { type Sized, GEAR_PIECES, getFishTrade, isWeaponId, companionLine, firstFoundText, lineageText, provenanceText, spliceLineage, RANK_NAMES, REALM_ISLAND_W, getClothing, getFurnitureType, getMineGear, goldPieceValue, isCompanionPet, isMaterialId, isRoofBlock, isSeedId, knowsRecipe, seedRipeLine, type GearId, type MaterialId } from '@pixel-hotel/shared';
import { recipeViewer } from '../api/recipeViewer.ts';
import './itemCard.css';
import './gardenBorder.css';
import { cropSupper } from './fishSupper.ts';
import { fishWorth } from './fishWorth.ts';
import { BED_SIZES, PATH_EDGES, gardenBlock, gardenBorder } from './gardenBorder.ts';
import { ROOF_WIDTHS, roofPlan } from './roofPlan.ts';
import { beaconPlan } from './beaconPlan.ts';
import { el, onShadeTap, textButton } from './dom.ts';
import { clothingIconUrl, furnitureIconUrl, gearIconUrl, materialIconUrl, potionIconUrl, starterIconUrl } from './itemIcon.ts';
import { starterTool } from './starterTools.ts';
import { CARD_MAX_LINES, clipLines, fittingsFirst, itemFacts, itemLinks, type LinkLine } from './itemLinks.ts';
import { mineGearEffect } from './workshopPanel.ts';
import { iconBox } from './panelShell.ts';
import { rarityNameEl } from './rarityName.ts';
import { moneyText, moneyWords } from './moneyWord.ts';
import { type makesWith, valueWords } from './recipeBookModel.ts';
import './recipeBook.css';
import { tradeNote } from './itemTradeNote.ts';
import { ticketSpendLine } from './ticketHint.ts';

/** The picture of any item id, or null. */
/** What a piece of the fishmonger's clothes does while fishing, or null. */
export function fishWearLine(id: string): string | null {
  const t = getFishTrade(id);
  return t?.effect ? `Worn while you fish: ${t.gives[0]!.toLowerCase()}${t.gives.slice(1)}` : null;
}
/** The mine effect line of the three mine gear clothes, or null. */
export function mineGearLine(id: string): string | null {
  const g = getMineGear(id);
  return g ? mineGearEffect(g) || null : null;
}

/** The picture of any item id, or null. */
export function anyItemIconUrl(id: string): string | null {
  if (isMaterialId(id)) return materialIconUrl(id as MaterialId);
  if (getClothing(id)) return clothingIconUrl(id);
  if (id === 'health_potion') return potionIconUrl(id);
  const starter = starterTool(id);
  if (starter) return starterIconUrl(id, starter.iconId);
  if (isWeaponId(id) || GEAR_PIECES.some((g) => g.id === id)) return gearIconUrl(id as GearId);
  try {
    getFurnitureType(id);
    return furnitureIconUrl(id);
  } catch {
    return null;
  }
}

function section(title: string, lines: readonly LinkLine[], emptyText: string): HTMLElement {
  const sec = el('div', 'ic-sec');
  sec.append(el('h3', '', title));
  if (lines.length === 0) {
    sec.append(el('div', 'ic-none', emptyText));
    return sec;
  }
  const sorted = fittingsFirst(lines);
  const { shown, more } = clipLines(sorted, CARD_MAX_LINES);
  const list = el('ul', 'ic-list');
  const addRow = (l: LinkLine): void => {
    const row = el('li', 'ic-row');
    const url = l.id ? anyItemIconUrl(l.id) : null;
    if (url) {
      const img = el('img');
      img.src = url;
      img.alt = '';
      row.append(img);
    }
    if (l.id) row.append(rarityNameEl(l.text, itemFacts(l.id).rank));
    else row.append(el('span', '', l.text));
    if (l.note) row.append(el('span', 'ic-note', l.note));
    list.append(row);
  };
  for (const l of shown) addRow(l);
  sec.append(list);
  if (more > 0) {
    // A tap on '+N more' shows the rest of the section (min 44 px target).
    const btn = el('button', 'ic-more', `+${more} more`);
    btn.type = 'button';
    btn.style.cssText = 'min-height:44px;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0';
    btn.addEventListener('click', () => {
      for (const l of sorted.slice(CARD_MAX_LINES)) addRow(l);
      btn.remove();
    });
    sec.append(btn);
  }
  return sec;
}

/** GOLD AS FURNITURE: one extra button per item card (the Exchange button on a gold piece), set by the game; null = none. */
let extra: ((id: string, close: () => void) => HTMLElement | null) | null = null;
export function setItemCardExtra(f: typeof extra): void {
  extra = f;
}

/** SPLICE LINEAGE (GP3-11): the player's splice data for the card ({ found: Player.splicesFound, seen: Player.seen }), set by the game; null = none. */
let lineageData: (() => { found: readonly string[]; seen: Record<string, { count: number; firstSeenAt: number }>; bag?: Sized } | null) | null = null;
export function setItemCardLineage(f: typeof lineageData): void {
  lineageData = f;
}

/** BV1. Supplied by the 3D bag so a card opened by a hold uses the same stock as the drawer. */
let cardStock: ((id: MaterialId) => number) | null = null;
export function setItemCardStock(stock: typeof cardStock): void {
  cardStock = stock;
}

/** TOOLS 21 DEC: a tool's tiers, its lines and its buttons, supplied by the 3D bag (three/game/inventory3d.ts); null = not a tool. */
export interface ToolCardAction {
  label: string;
  run(): void;
}
export interface ToolCardPart {
  tiers: readonly { name: string; owned: boolean }[];
  lines: readonly string[];
  actions: readonly ToolCardAction[];
}
let toolPart: ((id: string) => ToolCardPart | null) | null = null;
export function setItemCardTool(f: typeof toolPart): void {
  toolPart = f;
}

/** LEARNING RECIPES: the known recipes that use an item, set by the game while recipes are learned (three/tavern/recipes3d.ts); null = not a kitchen thing. */
export interface ItemCardRecipes {
  makes(id: string): ReturnType<typeof makesWith>;
  /** Opens a page of the recipe book; null = not here. */
  open(): ((page: string) => void) | null;
}
let recipes: ItemCardRecipes | null = null;
export function setItemCardRecipes(r: ItemCardRecipes | null): void {
  recipes = r;
}

function makeSection(id: string, close: () => void): HTMLElement | null {
  const m = recipes?.makes(id);
  if (!m) return null;
  const sec = el('div', 'ic-sec');
  sec.append(el('h3', '', 'What can I make with this?'));
  if (m.hint) sec.append(el('div', 'ic-line', `Nothing you know yet. ${m.hint}`));
  const go = recipes!.open();
  const add = (p: (typeof m.pages)[number]): void => {
    const row = el(go ? 'button' : 'div', 'ic-make');
    if (go) row.addEventListener('click', () => { close(); go(p.id); });
    const img = el('img');
    img.src = materialIconUrl(p.icon);
    img.alt = '';
    const note = el('span', `ic-note${p.ready ? ' rb-ready' : ''}`, p.ready ? 'Ready to make' : `${valueWords(p.value)} ${moneyWords()}`);
    row.append(img, el('span', '', p.name), note);
    sec.append(row);
  };
  const { shown, more } = clipLines(m.pages, 4);
  shown.forEach(add);
  if (more > 0) {
    const b = el('button', 'ic-make', `+${more} more`);
    b.addEventListener('click', () => {
      b.remove();
      m.pages.slice(4).forEach(add);
    });
    sec.append(b);
  }
  return sec;
}

function tierRow(tiers: ToolCardPart['tiers']): HTMLElement {
  const row = el('div', 'ic-tiers');
  const best = tiers.filter((t) => t.owned).length - 1;
  row.setAttribute('aria-label', `Tier ${best + 1} of ${tiers.length}`);
  tiers.forEach((t, i) => row.append(el('span', `ic-tier${t.owned ? ' owned' : ''}${i === best ? ' now' : ''}`, t.name)));
  return row;
}

function beaconPlanner(stock: (id: MaterialId) => number): HTMLElement {
  const fold = el('details', 'garden-border ic-beacon-plan');
  const summary = el('summary');
  const preview = el('div', 'border-preview');
  const grid = el('div', 'border-grid');
  grid.setAttribute('aria-hidden', 'true');
  const counts = el('div', 'border-counts');
  preview.append(grid, counts);
  fold.append(summary, preview);
  const draw = () => {
    const plan = beaconPlan(stock);
    summary.textContent = `Lighthouse · ${plan.filter(p => p.held).length}/${plan.length} in bag`;
    grid.replaceChildren();
    counts.replaceChildren();
    plan.forEach(({ id, held }, i) => {
      const tile = el('span', 'border-tile' + (held ? '' : ' missing'));
      tile.style.gridArea = `${3 - Math.floor(i / 2)} / ${1 + i % 2}`;
      tile.style.backgroundImage = `url("${materialIconUrl(id)}")`;
      grid.append(tile);
      counts.append(el('span', held ? 'border-ready' : 'border-short', (held ? '✓ ' : 'Need ') + itemFacts(id).name));
    });
  };
  draw();
  fold.addEventListener('toggle', () => {
    if (!fold.open) return;
    draw();
    fold.scrollIntoView({ block: 'start' });
  });
  return fold;
}

function borderPlanner(id: MaterialId, stock: (id: MaterialId) => number): HTMLElement {
  const fold = el('details', 'garden-border');
  const sizes = el('div', 'border-sizes');
  sizes.setAttribute('role', 'group');
  sizes.setAttribute('aria-label', 'Outside dimensions in blocks');
  const path = el('label', 'border-path', 'Path opening');
  const edge = el('select');
  for (const side of PATH_EDGES) {
    const option = el('option', '', side === 'none' ? 'None' : `${side[0]!.toUpperCase()}${side.slice(1)} edge`);
    option.value = side;
    edge.append(option);
  }
  path.append(edge);
  const grid = el('div', 'border-grid');
  grid.setAttribute('aria-hidden', 'true');
  const counts = el('div', 'border-counts');
  counts.setAttribute('aria-live', 'polite');
  const preview = el('div', 'border-preview');
  preview.append(grid, counts);
  fold.append(el('summary', '', 'Plan a garden border'), sizes, path, preview, el('div', 'border-note', 'Preview only. One layer on level ground.'));
  let choice: typeof BED_SIZES[number] = BED_SIZES[0];
  const draw = (): void => {
    const have = stock(id);
    const plan = gardenBorder(choice, have, PATH_EDGES[edge.selectedIndex]);
    grid.dataset.path = edge.value;
    const icon = materialIconUrl(id);
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(BED_SIZES[i] === choice)));
    grid.style.gridTemplateColumns = `repeat(${plan.width}, 1fr)`;
    grid.replaceChildren(...plan.cells.map((kind) => {
      const tile = el('span', `border-tile ${kind}`);
      if (kind === 'owned' || kind === 'missing') tile.style.backgroundImage = `url("${icon}")`;
      return tile;
    }));
    counts.replaceChildren(
      el('strong', '', `${plan.needed} blocks`),
      el('span', '', `${have} in bag`),
      el('span', plan.short ? 'border-short' : 'border-ready', plan.short ? `${plan.short} short` : 'Enough blocks'),
      el('span', '', `${plan.inside} spaces inside`),
    );
  };
  const buttons = BED_SIZES.map((size) => textButton(size.join(' × '), () => { choice = size; draw(); }, 'small'));
  sizes.append(...buttons);
  edge.addEventListener('change', draw);
  fold.addEventListener('toggle', () => { if (fold.open) draw(); });
  return fold;
}

function roofPlanner(id: MaterialId, stock: (id: MaterialId) => number): HTMLElement {
  const fold = el('details', 'garden-border roof-plan');
  const sizes = el('div', 'border-sizes');
  sizes.setAttribute('role', 'group');
  sizes.setAttribute('aria-label', 'Roof width in blocks');
  const label = el('label', 'border-path', 'Length');
  const length = el('select');
  for (let n = 1; n <= REALM_ISLAND_W; n++) length.append(el('option', '', String(n)));
  length.value = '6';
  label.append(length);
  const preview = el('div', 'border-preview');
  const profile = el('div', 'border-grid');
  profile.setAttribute('aria-hidden', 'true');
  const counts = el('div', 'border-counts');
  counts.setAttribute('aria-live', 'polite');
  preview.append(profile, counts);
  let width: typeof ROOF_WIDTHS[number] = 4;
  const draw = (): void => {
    const plan = roofPlan(width, Number(length.value), stock(id));
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(ROOF_WIDTHS[i] === width)));
    profile.style.gridTemplateColumns = `repeat(${width}, 1fr)`;
    profile.replaceChildren(...plan.profile.map((height, x) => {
      const tile = el('span', 'border-tile');
      tile.style.gridArea = `${width / 2 - height} / ${x + 1}`;
      tile.style.backgroundImage = `url("${materialIconUrl(id)}")`;
      if (x >= width / 2) tile.style.transform = 'scaleX(-1)';
      return tile;
    }));
    counts.replaceChildren(
      el('strong', '', `${plan.needed} needed`),
      el('span', '', `${plan.held} in bag`),
      el('span', plan.missing ? 'border-short' : 'border-ready', `${plan.missing} missing`),
    );
  };
  const buttons = ROOF_WIDTHS.map(w => textButton(String(w), () => { width = w; draw(); }, 'small'));
  sizes.append(...buttons);
  length.addEventListener('change', draw);
  fold.addEventListener('toggle', () => {
    if (!fold.open) return;
    draw();
    fold.scrollIntoView({ block: 'start' });
  });
  fold.append(el('summary', '', 'Plan a gable roof · Your land'), el('div', 'roof-width', 'Width · Include overhang in both sizes'),
    sizes, label, preview, el('div', 'border-note', 'Rise one block per row toward the peak.'));
  return fold;
}

export interface PairAction {
  experiment?: boolean;
  a: string;
  b: string;
  missing: string[];
  pinned: boolean;
  run(): void;
}

/** The card element for an item (no shade). */
export function buildItemCard(id: string, close: () => void, pair?: PairAction): HTMLElement {
  const f = itemFacts(id);
  const pd = lineageData?.();
  const links = itemLinks(id);
  if (pd) {
    const known = (line: LinkLine) => !line.discovery || pd.found.includes(line.discovery);
    links.madeFrom = links.madeFrom.filter(known);
    links.usedIn = links.usedIn.filter(known);
  }
  // The stove and the barrel have their own answer: only what this player knows, open slots too.
  const makes = makeSection(id, close);
  if (makes) links.usedIn = links.usedIn.filter((l) => !l.kitchen);
  if (recipes && links.madeFrom.some((l) => l.kitchen) && !knowsRecipe(recipeViewer(), id)) links.madeFrom = [{ text: 'You do not know this recipe yet.' }];
  const personal = !!starterTool(id) || id === 'health_potion' || !!getClothing(id) || isCompanionPet(id) || isWeaponId(id) || GEAR_PIECES.some(g => g.id === id);
  const box = el('div', 'ui-panel confirm-panel item-card');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const x = el('button', 'btn panel-close', '✗');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', close);

  const head = el('div', 'ic-head inset');
  const url = anyItemIconUrl(id);
  if (url) head.append(iconBox(url, 'confirm-icon'));
  const who = el('div', 'ic-who');
  const goldWorth = goldPieceValue(id);
  const fish = fishWorth(id, pd?.bag);
  const sold = links.foundIn.find(line => line.catalogFurniture || line.catalogBlock);
  const meta = sold?.note
    ? `${RANK_NAMES[f.rank]} · Catalog ${sold.note}`
    : `${RANK_NAMES[f.rank]}${goldWorth > 0 ? `, worth ${goldWorth} gold` : fish ? `, ${fish}` : f.value !== null ? `, worth ${moneyText(f.value)}` : ''}`;
  // Keep the catalog category and every alternative source without editing cached links.
  if (sold?.note) links.foundIn = links.foundIn.map(line => line === sold ? { text: line.text } : line);
  const name = rarityNameEl(f.name, f.rank, 'div');
  name.classList.add('ic-name');
  who.append(name, el('div', 'ic-meta', meta));
  head.append(who);

  const body = el('div', 'ic-body');
  const lin = spliceLineage(id, pd?.found ?? [], pd?.seen ?? {});
  const names = (seed: string) => itemFacts(seed).name;
  if (pd && lin) lin.lines = lin.lines.filter(line => line.found);
  const linText = pair && !pair.experiment ? `Grown from ${names(pair.a)} + ${names(pair.b)}` : lin ? lineageText(lin, names) : null;
  const firstText = (lin ? firstFoundText(lin) : null) ?? (pd ? provenanceText(pd.seen, id) : null); // R21-ITEM-2: every item says since when it is yours
  const supper = cardStock && cropSupper(id, cardStock);
  const companion = companionLine(id, (x) => itemFacts(x).name.replace(/ seeds?$/i, ''));
  const tool = toolPart?.(id) ?? null;
  body.append(
    el('p', 'ic-line', isSeedId(id) ? seedRipeLine(id, new Date().getHours()) : f.line),
    ...(tool?.tiers.length ? [tierRow(tool.tiers)] : []),
    ...(tool?.lines ?? []).map((line) => el('p', 'ic-line', line)),
    ...(fishWearLine(id) ? [el('p', 'ic-line ic-minegear', fishWearLine(id)!)] : []),
    ...(mineGearLine(id) ? [el('p', 'ic-line ic-minegear', mineGearLine(id)!)] : []),
    ...(id === 'lantern_block' || id === 'sea_brick' || id === 'shell_tile' ? [el('p', 'ic-line ic-beacon',
      'Build a lighthouse on Your Land. Stack Sea brick, Lantern block and Terracotta edge from bottom to top. Place Shell tile against the Sea brick and a Glass block on the tile, beside the lantern.',
    ), ...(cardStock ? [beaconPlanner(cardStock)] : [])] : []),
    ...(supper ? [el('p', 'ic-line ic-supper', supper)] : []),
    ...(cardStock && gardenBlock(id) ? [borderPlanner(id, cardStock)] : []),
    ...(cardStock && isMaterialId(id) && isRoofBlock(id) ? [roofPlanner(id, cardStock)] : []),
    ...(linText ? [el('p', 'ic-line ic-lineage', linText)] : []),
    ...(pair?.missing.length ? [el('p', 'ic-line', 'Need ' + pair.missing.map(names).join(' + '))] : []),
    ...(firstText ? [el('p', 'ic-line ic-first', firstText)] : []),
    ...(companion ? [el('p', 'ic-line ic-companion', companion)] : []),
    ...(tradeNote(id) ? [el('p', 'ic-line ic-bound', tradeNote(id)!)] : []),
  );
  // Personal items already explain how to use them. Only show applicable links.
  if (links.madeFrom.length || (!personal && !sold)) body.append(section('Made from', links.madeFrom, lin ? 'Discover this mix by crossing seeds.' : 'Not made: you find it.'));
  // 18E-6: an event ticket with its stall open says where it is spent (ticketHint.ts), not 'Not used in anything yet'.
  if (makes) body.append(makes);
  if (links.usedIn.length || (!personal && !makes)) body.append(section('Used in', links.usedIn, ticketSpendLine(id, Date.now()) ?? 'Not used in anything yet.'));
  if (!personal || links.foundIn.length) body.append(section('Found in', links.foundIn, 'No fixed source.'));
  const actions = el('div', 'ic-actions');
  if (pair && !pair.missing.length) {
    const label = pair.pinned ? 'Unpin pair' : 'Pin pair';
    const button = textButton(label, () => { close(); pair.run(); }, 'primary');
    button.setAttribute('aria-label', label + ' ' + names(pair.a) + ' and ' + names(pair.b));
    actions.append(button);
  }
  tool?.actions.forEach((a, i) => actions.append(textButton(a.label, () => { close(); a.run(); }, i === 0 ? 'primary' : '')));
  const more = extra?.(id, close);
  if (more) actions.append(more);
  actions.append(textButton('Close', close, 'quiet'));
  box.append(x, el('h2', 'panel-title plate', 'Item'), head, body, actions);
  return box;
}

let current: (() => void) | null = null;

/** Opens the card over the screen; a tap outside, the close button or Escape closes it. */
export function openItemCard(parent: HTMLElement, id: string, pair?: PairAction): void {
  current?.();
  const shade = el('div', 'confirm-shade');
  const close = (): void => {
    if (current !== close) return;
    current = null;
    window.removeEventListener('keydown', onKey, true);
    shade.remove();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  };
  onShadeTap(shade, close);
  shade.append(buildItemCard(id, close, pair));
  parent.append(shade);
  current = close;
  window.addEventListener('keydown', onKey, true);
}
