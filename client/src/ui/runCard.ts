// THE CRYPT'S CARDS IN ONE LAYOUT (R22-FIGHT-7): the chest, the stairs and the end of a run all read the same way from top to bottom:
// title, one row of pictures with their counts, a few short lines, then the small choices and ONE wide main button at the bottom.
// Anything above common keeps its name in its rank colour; a common thing is its picture (the name is its label). No rule here.
import { getFurnitureType, getMaterialType, getRecipe, rankOf, rarityStyle, type GearId, type Rank, type MaterialId, type Recipe, type RunBag, type TripGoal, type TripProgress } from '@pixel-hotel/shared';
import { stylePreviewUrl } from '../render/stylePaint.ts';
import { el } from './dom.ts';
import { furnitureIconUrl, gearIconUrl, gemIconUrl, materialIconUrl } from './itemIcon.ts';
import { moneyText } from './moneyWord.ts';
import { rarityNameEl } from './rarityName.ts';
import './runCard.css';

export interface LootTile {
  id: string;
  name: string;
  qty: number;
  rank: Rank;
  /** Null = no picture yet: the first letter stands in. */
  url: string | null;
  tag?: 'NEW' | 'Spare';
}

const ORDER: readonly Rank[] = ['legendary', 'ultra_rare', 'rare', 'common'];

/** A run bag as tiles: gems first, then the rarest; equal things count as one tile. Pure but for the picture urls. */
export function bagTiles(bag: RunBag): LootTile[] {
  const by = new Map<string, LootTile>();
  for (const s of bag.slots) {
    const id = s.kind === 'material' ? s.id : s.typeId;
    const qty = s.kind === 'material' ? s.qty : 1;
    const had = by.get(id);
    if (had) had.qty += qty;
    else if (s.kind === 'material') by.set(id, { id, name: getMaterialType(s.id).name, qty, rank: rankOf(id), url: materialIconUrl(s.id) });
    else by.set(id, { id, name: getFurnitureType(s.typeId).name, qty, rank: rankOf(id), url: furnitureIconUrl(s.typeId) });
  }
  const tiles = [...by.values()].sort((a, b) => ORDER.indexOf(a.rank) - ORDER.indexOf(b.rank));
  const paid = bag.gold + bag.gems; // one credit, as finishRun pays it
  if (paid > 0) tiles.unshift({ id: 'gem', name: moneyText(paid), qty: paid, rank: 'common', url: gemIconUrl() });
  return tiles;
}

export function tileRow(tiles: readonly LootTile[]): HTMLElement {
  const row = el('ul', 'rc-tiles');
  for (const t of tiles) {
    const li = el('li', 'rc-tile');
    li.dataset.rank = t.rank;
    li.style.setProperty('--rank', rarityStyle(t.rank).color);
    li.title = t.name;
    li.setAttribute('aria-label', t.id === 'gem' ? t.name : `${t.qty} ${t.name}`);
    const pic = el('span', 'rc-pic');
    if (t.url) {
      const img = el('img');
      img.src = t.url;
      img.alt = '';
      img.draggable = false;
      pic.append(img);
    } else pic.textContent = t.name.charAt(0);
    li.append(pic);
    if (t.rank !== 'common') li.append(rarityNameEl(t.name, t.rank));
    if (t.qty > 1 || t.rank === 'common') li.append(el('span', 'rc-qty', String(t.qty)));
    if (t.tag) li.append(el('span', `rc-tag${t.tag === 'NEW' ? ' rc-new' : ''}`, t.tag));
    row.append(li);
  }
  return row;
}

/** Pure: what a goal's picture shows. A crypt goal is a RECIPE id, and a recipe may make a wall or a floor, not only furniture. */
export function goalMakes(g: TripGoal): { kind: 'gear' | Recipe['makesKind']; id: string } {
  if (g.kind === 'forge') return { kind: 'gear', id: g.id };
  const r = getRecipe(g.id);
  return { kind: r.makesKind, id: r.makes };
}

function goalUrl(g: TripGoal): string {
  const m = goalMakes(g);
  if (m.kind === 'gear') return gearIconUrl(m.id as GearId);
  if (m.kind === 'furniture') return furnitureIconUrl(m.id);
  if (m.kind === 'material') return materialIconUrl(m.id as MaterialId);
  return stylePreviewUrl(m.kind, m.id);
}

/** What the trip is for: the thing's picture, its name and a bar ("Wall torch  3 / 4"). */
export function goalBar(p: TripProgress): HTMLElement {
  const row = el('div', `rc-goal${p.done ? ' done' : ''}`);
  row.setAttribute('aria-label', p.text);
  const img = el('img');
  img.src = goalUrl(p.goal);
  img.alt = '';
  img.draggable = false;
  const bar = el('span', 'rc-bar');
  const fill = el('span', 'rc-fill');
  fill.style.width = `${Math.round((100 * Math.min(p.have, p.need)) / Math.max(1, p.need))}%`;
  bar.append(fill);
  const count = p.done ? 'Craft it at home' : `${p.have} / ${p.need}${p.gained > 0 ? ` (+${p.gained})` : ''}`;
  row.append(img, el('span', 'rc-goal-name', p.goal.name), el('span', 'rc-goal-count', count), bar);
  return row;
}

/** Puts a finished run card together: everything under the title in a part that scrolls when a small screen is too low, then the foot. */
export function closeCard(box: HTMLElement, foot: HTMLElement): void {
  const body = el('div', 'rc-body');
  body.append(...[...box.children].slice(1));
  box.append(body, foot);
}

/** The foot: the small choices side by side, the main button full width under them. */
export function cardFoot(cls: string, small: readonly HTMLElement[], main: HTMLElement): HTMLElement {
  const foot = el('div', `rc-foot ${cls}`.trim());
  if (small.length > 0) {
    const row = el('div', 'rc-small');
    row.append(...small);
    foot.append(row);
  }
  main.classList.add('rc-main');
  foot.append(main);
  return foot;
}
