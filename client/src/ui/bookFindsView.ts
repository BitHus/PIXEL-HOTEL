// SURPRISE LADDER V7: the Finds page of the Book, drawn from the shared page (shared bookFinds.ts; no rules here). A tier cell opens the
// Book's one detail sheet with where it comes from, how often it is that tier and what can be inside; a set piece not found yet stays
// '???' there too. A piece row says which container holds it.
import {
  containerSheet,
  dateLabel,
  findsTierChances,
  type FindsPiece,
  type FindsSet,
  type FindsSource,
  type FindsTier,
  RANK_NAMES,
  setPieceOf,
  sourceExtraRoll,
  SURPRISE_TIER_RANK,
} from '@pixel-hotel/shared';
import type { BookFact } from './bookCardText.ts';
import { el } from './dom.ts';
import { clothingIconUrl } from './itemIcon.ts';
import { type IconName, pixelIconUrl } from './pixelIcons.ts';
import { rarityNameEl } from './rarityName.ts';
import { contentRows, pct, TIER_WORD } from './surpriseCardText.ts';
import './bookFinds.css';

const TIERS = Object.keys(TIER_WORD);

export interface FindsHooks {
  icon(url: string, seen: boolean): HTMLElement;
  nameOf(id: string): string;
  /** `seen` false = the silhouette, like its card. */
  sheetHead(url: string, name: string, seen: boolean): HTMLElement;
  factList(facts: readonly BookFact[]): HTMLElement;
  tappable(c: HTMLElement, key: string, build: () => HTMLElement[]): void;
}

export const FINDS_INFO = 'Pouches and chests, and the set pieces inside. Tap a chest for its odds.';

/** 'Gold fishing chest'. */
export const findsTitle = (s: Pick<FindsSource, 'name'>, t: Pick<FindsTier, 'tier'>): string => `${TIER_WORD[t.tier]} ${s.name.toLowerCase()}`;

/** What can be inside, highest rank first; a set piece not found yet = '???'. */
export function findsInside(s: FindsSource, t: FindsTier, pieces: readonly FindsPiece[], nameOf: (id: string) => string): { name: string; chance: string }[] {
  const found = new Set(pieces.filter((p) => p.found).map((p) => p.id));
  const lines = containerSheet(s.source.mode, t.tier, { owned: found, ...(sourceExtraRoll(s.id) ? { extraFloorRoll: true } : {}) });
  return contentRows(lines, nameOf).map((r) => ({ name: setPieceOf(r.id) && !found.has(r.id) ? '???' : `${r.name}${r.qty === '1' ? '' : ` x${r.qty}`}`, chance: r.chance }));
}

export function findsSets(page: readonly FindsSet[], h: FindsHooks): HTMLElement[] {
  const tierCell = (s: FindsSource, t: FindsTier, pieces: readonly FindsPiece[]): HTMLElement => {
    const url = pixelIconUrl(`surprise_${s.source.carrier}_${t.tier}` as IconName);
    const c = el('div', `finds-tier${t.opened > 0 ? '' : ' unseen'}`);
    c.append(h.icon(url, t.opened > 0), el('div', '', TIER_WORD[t.tier]));
    const title = findsTitle(s, t);
    c.setAttribute('aria-label', `${title}, ${t.opened > 0 ? `opened ${t.opened}` : 'not found yet'}`);
    h.tappable(c, `finds:${s.id}:${t.tier}`, () => {
      const inside = el('div', 'finds-inside');
      const steps = s.source.trigger.servedFor as number[] | undefined;
      for (const r of findsInside(s, t, pieces, h.nameOf)) inside.append(el('span', '', r.name), el('span', '', r.chance));
      return [
        h.sheetHead(url, title, t.opened > 0),
        h.factList([{ label: 'Opened', value: t.opened > 0 ? String(t.opened) : 'Not yet' }, ...(t.at > 0 ? [{ label: 'First', value: dateLabel(t.at) }] : []), { label: 'Where', value: s.where }]),
        // The evening chest has no luck in its tier: the guests who paid that night decide.
        ...(steps
          ? [el('div', 'finds-sub', `When it is ${TIER_WORD[t.tier]}`), h.factList([{ label: 'Guests who paid', value: `${steps[TIERS.indexOf(t.tier)]} or more` }])]
          : [el('div', 'finds-sub', `How often it is ${TIER_WORD[t.tier]}`), h.factList(findsTierChances(s.source, t.tier).filter((l) => l.p > 0).map((l) => ({ label: l.label, value: pct(l.p) })))]),
        el('div', 'finds-sub', 'Chance to be inside'),
        inside,
      ];
    });
    return c;
  };
  const pieceRow = (set: FindsSet, p: FindsPiece): HTMLElement => {
    const url = clothingIconUrl(p.id);
    const rank = SURPRISE_TIER_RANK[p.tier];
    const c = el('div', `finds-piece${p.found ? '' : ' unseen'}`);
    const text = el('div', 'finds-text');
    text.append(p.found ? rarityNameEl(p.name, rank) : el('span', '', '???'), el('span', 'finds-where', p.found ? 'Found' : p.where));
    c.append(h.icon(url, p.found), text);
    h.tappable(c, `finds:${p.id}`, () => [
      h.sheetHead(url, p.found ? p.name : '???', p.found),
      h.factList([{ label: 'Set', value: set.name }, { label: 'Rank', value: RANK_NAMES[rank] }, { label: 'Found', value: p.found ? (p.at > 0 ? dateLabel(p.at) : 'Yes') : 'Not yet' }, { label: 'Where', value: p.where }]),
    ]);
    return c;
  };
  return page.map((set) => {
    const box = el('section', 'finds-set');
    const title = el('div', 'finds-title');
    title.append(el('span', '', set.name), el('span', '', set.pieces.length > 0 ? `${set.pieces.filter((p) => p.found).length} / ${set.pieces.length}` : ''));
    box.append(title);
    for (const s of set.sources) {
      const src = el('div', 'finds-source');
      const tiers = el('div', 'finds-tiers');
      tiers.append(...s.tiers.map((t) => tierCell(s, t, set.pieces)));
      src.append(el('div', 'finds-name', s.name), el('div', 'finds-where', s.where), tiers);
      box.append(src);
    }
    const pieces = el('div', 'finds-pieces');
    pieces.append(...set.pieces.map((p) => pieceRow(set, p)));
    box.append(pieces);
    return box;
  });
}
