// The Packs tab of the Catalog (step BG8): one card per pack with its picture, its gem price, how many things it gives,
// ALL the possible contents with the rank odds in percent (the fairness rule: the odds are shown before buying), and for
// clothes packs how many pieces are still missing (duplicates are possible). Below the cards: the player's spare pieces,
// kept in the bag. Rendering only: every number comes from shared/ (packOdds, piecesMissing, spareValue).

import { PACK_TYPES, RANK_NAMES, getClothing, packItemOdds, packOdds, piecesMissing, samePriceLine, type PackItem, type PackType } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { clothingIconUrl, materialIconUrl } from './itemIcon.ts';
import { gemImg, iconBox, priceTag } from './panelShell.ts';
import { pixelIconUrl } from './pixelIcons.ts';
import { rankClassOf, rankName } from './rank.ts';
import type { MaterialId } from '@pixel-hotel/shared';
import { moneyText } from './moneyWord.ts';
import { packCoverUrl } from './shopArt.ts';

/** What the cards need to know about the player. */
export interface PacksData {
  gems: number;
  unlocked: readonly string[];
  spares: Readonly<Record<string, number>>;
  /** How many of each thing the player holds in the bag (the catalog's "Own N" badge). */
  owned?: Readonly<Record<string, number>>;
  /** R21-GT-3: how many of each thing stand in the player's rooms. */
  placed?: Readonly<Record<string, number>>;
}

export interface PacksHooks {
  /** Asks first (confirmBuy), then opens. */
  open(pack: PackType): void;
}

/** 88.2 -> "88.2", 80 -> "80", 0.5 -> "0.5". */
export function percentText(p: number): string {
  const r = Math.round(p * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1)}%`;
}

function itemImg(i: PackItem): string {
  return i.kind === 'clothing' ? clothingIconUrl(i.id) : materialIconUrl(i.id as MaterialId, i.rank);
}

function chip(i: PackItem, owned: boolean): HTMLElement {
  const c = el('span', `pack-chip ${rankClassOf(i.rank)}${owned ? ' owned' : ''}`);
  c.dataset.itemId = i.id;
  const img = el('img', 'pack-chip-icon');
  img.src = itemImg(i);
  img.alt = '';
  img.draggable = false;
  c.append(img, el('span', 'pack-chip-name', owned ? `${i.name} ✓` : i.name));
  return c;
}

/** 'Common to Legendary': the ranks a pack can give. */
export function rankBand(pack: PackType): string {
  const rows = packOdds(pack).filter((r) => r.percent > 0);
  const [first, last] = [rows[0], rows[rows.length - 1]];
  if (!first || !last) return '';
  return first === last ? RANK_NAMES[first.rank] : `${RANK_NAMES[first.rank]} to ${RANK_NAMES[last.rank].toLowerCase()}`;
}

/** R21-GT-3: a pack's facts of the one card order (rank band, where it goes, what you have), the same on its card and its confirm card. */
export function packFacts(pack: PackType, unlocked: readonly string[]): { kind: string; where: string; have: string } {
  const have = piecesMissing(unlocked, pack);
  return {
    kind: rankBand(pack),
    where: pack.pool === 'seeds' || pack.pool === 'blocks' ? 'For your bag' : 'For your wardrobe',
    have: have.total > 0 ? `You have ${have.total - have.missing} of ${have.total} pieces` : 'Repeats stack',
  };
}

/** One pack's full card: cover, price, Buy, everything inside with the rank odds (the tile hub shows it as the pack's own page). */
export function packCard(pack: PackType, d: PacksData, hooks: PacksHooks): HTMLElement {
  const card = el('div', `pack-card inset ${pack.id === 'common_clothes' || pack.id === 'rare_clothes' ? 'pack-leather' : 'pack-crate'}`);
  const head = el('div', 'pack-head');
  const info = el('div', 'pack-info');
  // R21-GT-3 ONE CARD ORDER: picture, name, ranks, what it is, where it goes, price, what you have, button; then the odds.
  const facts = packFacts(pack, d.unlocked);
  info.append(
    el('div', 'catalog-name', pack.name),
    el('div', 'buy-rank', facts.kind),
    el('div', 'catalog-sub', pack.pool === 'seeds' ? `${pack.rolls} random block seeds` : pack.pool === 'blocks' ? `${pack.rolls} random blocks` : `${pack.rolls} things per pack`),
    el('div', 'buy-where', facts.where),
    priceTag(pack.gemPrice, d.gems, 'gems'),
    el('div', 'buy-have', facts.have),
  );
  const priceLine = samePriceLine(pack, moneyText);
  if (priceLine) info.append(el('div', 'catalog-sub pack-price-line', priceLine));
  // SHOP ART: the illustrated cover on its own backdrop (pack-cover-<id>), else the old sack icon.
  const cover = packCoverUrl(pack.id);
  if (cover) card.classList.add('has-cover', `pack-cover-${pack.id}`);
  head.append(iconBox(cover ?? pixelIconUrl('packs'), cover ? 'pack-icon pack-cover' : 'pack-icon'), info);
  card.appendChild(head);
  if (pack.pool === 'seeds') {
    card.appendChild(el('div', 'catalog-sub pack-note', 'Plant a seed on Your land. Harvest the grown plant to get a building block.'));
  }

  const short = pack.gemPrice - d.gems;
  const btn = textButton(short > 0 ? `Need ${moneyText(short)} more` : 'Buy and open for', () => hooks.open(pack), 'pack-open primary');
  if (short <= 0) {
    const cost = el('span', 'pack-cost');
    cost.append(gemImg(), el('span', '', String(pack.gemPrice)));
    btn.append(cost);
  }
  btn.disabled = short > 0;
  card.appendChild(btn);
  card.appendChild(el('div', 'pack-inside', `What is inside: ${pack.rolls} rolls, the chance of each rank in percent`));
  const odds = el('div', 'pack-odds');
  for (const row of packOdds(pack)) {
    const line = el('div', 'pack-odds-row');
    line.style.setProperty('--pct', `${Math.max(2, Math.min(100, Math.round(row.percent)))}%`);
    const label = el('div', 'pack-odds-label');
    label.append(rankName('span', 'pack-rank', RANK_NAMES[row.rank], row.items[0]!.id), el('span', 'pack-percent', percentText(row.percent)));
    // The rank colour of the name comes from the first item of the rank (a piece of clothing or a material: same rank).
    line.append(label, el('div', 'pack-odds-bar'));
    if (pack.pool === 'seeds' || pack.pool === 'blocks') {
      const item = pack.pool === 'blocks' ? 'block' : 'seed';
      const odds = packItemOdds(row, pack.rolls);
      line.append(el('div', 'catalog-sub pack-note', `Each ${item} below has a ${percentText(odds.perRoll)} chance per roll and a ${percentText(odds.perPack)} chance per pack.`));
    }
    const chips = el('div', 'pack-chips');
    if (row.rank === 'legendary' && row.items.some(i => i.id === 'hearthstar' || i.id === 'moonwell')) chips.classList.add('pack-relics');
    for (const i of row.items) chips.appendChild(chip(i, i.kind === 'clothing' && d.unlocked.includes(i.id)));
    line.appendChild(chips);
    odds.appendChild(line);
  }
  card.appendChild(odds);
  // LR1 FAIRNESS (odds shown): a rare legendary roll also in plain words, per PACK (all its rolls).
  const leg = packOdds(pack).find((r) => r.rank === 'legendary');
  if (leg && leg.percent > 0) {
    const perPack = 1 - (1 - leg.percent / 100) ** pack.rolls;
    card.appendChild(el('div', 'catalog-sub pack-note pack-legendary', `Legendary: about 1 in ${Math.max(1, Math.round(1 / perPack))} packs.`));
  }

  const miss = piecesMissing(d.unlocked, pack);
  if (miss.total > 0) {
    card.appendChild(el('div', 'catalog-sub pack-note', `You still miss ${miss.missing} of ${miss.total} pieces. Duplicates are possible: extra copies are kept as spares.`));
  }

  return card;
}

function spareRow(id: string, n: number): HTMLElement {
  const c = getClothing(id)!;
  const row = el('div', 'pack-spare');
  const img = el('img', 'pack-chip-icon');
  img.src = clothingIconUrl(id);
  img.alt = '';
  img.draggable = false;
  row.append(img, rankName('span', 'pack-spare-name', `${c.name} ×${n}`, id));
  return row;
}

/** The player's spare clothes (kept in the bag), as a card. */
export function spareCard(d: PacksData): HTMLElement {
  const spares = Object.entries(d.spares).filter(([id, n]) => n > 0 && getClothing(id));
  const box = el('div', 'pack-card inset pack-spares');
  box.appendChild(el('div', 'catalog-name', 'Your spares'));
  if (spares.length === 0) {
    box.appendChild(el('div', 'catalog-sub', 'A piece of clothing a pack gives you twice is kept here as a spare. Spares stay in your bag.'));
  } else {
    for (const [id, n] of spares) box.appendChild(spareRow(id, n));
  }
  return box;
}

/** Fills the Packs tab. */
export function drawPacks(list: HTMLElement, d: PacksData, hooks: PacksHooks, packs: readonly PackType[] = PACK_TYPES): void {
  for (const pack of packs) list.appendChild(packCard(pack, d, hooks));
  list.appendChild(spareCard(d));
}
