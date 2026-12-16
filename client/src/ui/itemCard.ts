// ITEM CARD (IT 7, docs/RESEARCH-ITEMS.md): a compact card for any item: icon, name in rarity style, rank, a one-line description and
// the three sections Made from / Used in / Found in (ui/itemLinks.ts, at most CARD_MAX_LINES each then "+N more"). Read only.
import { GEAR_PIECES, companionLine, firstFoundText, lineageText, spliceLineage, RANK_NAMES, getFurnitureType, goldPieceValue, isMaterialId, type GearId, type MaterialId } from '@pixel-hotel/shared';
import './itemCard.css';
import './gardenBorder.css';
import { BED_SIZES, PATH_EDGES, gardenBlock, gardenBorder } from './gardenBorder.ts';
import { el, textButton } from './dom.ts';
import { furnitureIconUrl, gearIconUrl, materialIconUrl } from './itemIcon.ts';
import { CARD_MAX_LINES, clipLines, itemFacts, itemLinks, type LinkLine } from './itemLinks.ts';
import { iconBox } from './panelShell.ts';
import { rarityNameEl } from './rarityName.ts';
import { moneyWords } from './moneyWord.ts';
import { tradeNote } from './itemTradeNote.ts';

/** The picture of any item id (material, furniture or gear piece), or null. */
export function anyItemIconUrl(id: string): string | null {
  if (isMaterialId(id)) return materialIconUrl(id as MaterialId);
  if (GEAR_PIECES.some((g) => g.id === id)) return gearIconUrl(id as GearId);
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
  const { shown, more } = clipLines(lines, CARD_MAX_LINES);
  const list = el('ul', 'ic-list');
  for (const l of shown) {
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
  }
  sec.append(list);
  if (more > 0) sec.append(el('div', 'ic-more', `+${more} more`));
  return sec;
}

/** GOLD AS FURNITURE: one extra button per item card (the Exchange button on a gold piece), set by the game; null = none. */
let extra: ((id: string, close: () => void) => HTMLElement | null) | null = null;
export function setItemCardExtra(f: typeof extra): void {
  extra = f;
}

/** SPLICE LINEAGE (GP3-11): the player's splice data for the card ({ found: Player.splicesFound, seen: Player.seen }), set by the game; null = none. */
let lineageData: (() => { found: readonly string[]; seen: Record<string, { count: number; firstSeenAt: number }> } | null) | null = null;
export function setItemCardLineage(f: typeof lineageData): void {
  lineageData = f;
}

/** BV1. Supplied by the 3D bag so a card opened by a hold uses the same stock as the drawer. */
let cardStock: ((id: MaterialId) => number) | null = null;
export function setItemCardStock(stock: typeof cardStock): void {
  cardStock = stock;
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

/** The card element for an item (no shade). */
export function buildItemCard(id: string, close: () => void): HTMLElement {
  const f = itemFacts(id);
  const links = itemLinks(id);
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
  const meta = `${RANK_NAMES[f.rank]}${goldWorth > 0 ? `, worth ${goldWorth} gold` : f.value !== null ? `, worth ${f.value} ${moneyWords()}` : ''}`;
  const name = rarityNameEl(f.name, f.rank, 'div');
  name.classList.add('ic-name');
  who.append(name, el('div', 'ic-meta', meta));
  head.append(who);

  const body = el('div', 'ic-body');
  const pd = lineageData?.();
  const lin = spliceLineage(id, pd?.found ?? [], pd?.seen ?? {});
  const linText = lin ? lineageText(lin, (x) => itemFacts(x).name) : null;
  const firstText = lin ? firstFoundText(lin) : null;
  const companion = companionLine(id, (x) => itemFacts(x).name.replace(/ seeds?$/i, ''));
  body.append(
    el('p', 'ic-line', f.line),
    ...(cardStock && gardenBlock(id) ? [borderPlanner(id, cardStock)] : []),
    ...(linText ? [el('p', 'ic-line ic-lineage', linText)] : []),
    ...(firstText ? [el('p', 'ic-line ic-first', firstText)] : []),
    ...(companion ? [el('p', 'ic-line ic-companion', companion)] : []),
    ...(tradeNote(id) ? [el('p', 'ic-line ic-bound', tradeNote(id)!)] : []),
    section('Made from', links.madeFrom, 'Not made: you find it.'),
    section('Used in', links.usedIn, 'Not used in anything yet.'),
    section('Found in', links.foundIn, 'No fixed source.'),
  );
  const actions = el('div', 'ic-actions');
  const more = extra?.(id, close);
  if (more) actions.append(more);
  actions.append(textButton('Close', close, 'quiet'));
  box.append(x, el('h2', 'panel-title plate', 'Item'), head, body, actions);
  return box;
}

let current: (() => void) | null = null;

/** Opens the card over the screen; a tap outside, the close button or Escape closes it. */
export function openItemCard(parent: HTMLElement, id: string): void {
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
  shade.addEventListener('pointerdown', (e) => {
    if (e.target === shade) close();
  });
  shade.append(buildItemCard(id, close));
  parent.append(shade);
  current = close;
  window.addEventListener('keydown', onKey, true);
}
