// The Book (step 9e): everything the player ever found. Tabs Materials, Furniture, Food and crops,
// Enemies; one card per entry in a grid. Never seen: a grey silhouette and "???". Seen: the icon
// in colour, the name in its rank colour and ONE status line ("Found 4", "Killed 12"); a tap opens the
// detail sheet (rank, counts, dates, stamps, drops, where to find it; bookCardText.ts). The header shows "n / N found" for the tab, the
// whole book in percent, and the rewards for filling the tab (25 / 50 / 75 / 100%: gold, a hat
// later). "New!" marks what was first seen since the Book was last opened.

import {
  BOOK_TABS,
  BOOK_TAB_NAMES,
  PALETTE,
  REGULARS,
  regularsMet,
  regularVisits,
  RANK_NAMES,
  SPLICE_BOOK_HINT,
  bestOfLines,
  bookEntries,
  bookFoundFirst,
  bookProgress,
  bookStamp,
  STAMP_NAMES,
  stampsLine,
  tabStamps,
  bookRewards,
  bookTotal,
  getFurnitureType,
  getMaterialType,
  isMaterialId,
  newEntries,
  recipeHint,
  bookRecipeSilhouette,
  type BookEntry,
  type BookTab,
  type MaterialId,
  type Player,
} from '@pixel-hotel/shared';
import { type BookFact, bookCardFacts, bookCardStatus } from './bookCardText.ts';
import { el, textButton } from './dom.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';
import { panelShell, tabBar } from './panelShell.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { rankName, setRank } from './rank.ts';
import { moneyWords } from './moneyWord.ts';

export interface BookPanel {
  readonly el: HTMLElement;
  /** Draws the book for this player. `fresh` = just opened: remember what is new now. */
  refresh(player: Player, fresh?: boolean): void;
}

/** G4 REGULARS: an extra Book view (no rewards, not in the Book percent): the six locals, met or not. */
type BookView = BookTab | 'regulars';

const TAB_ICONS: Record<BookTab, IconName> = { materials: 'wood', blocks: 'bricks', furniture: 'chair', food: 'food', fish: 'fish', enemies: 'sword', splice: 'hammer' };

/** Enemy pictures, drawn in code (placeholders): rows of palette letters, '.' = empty. */
const ENEMY_ART: Record<string, { rows: string[]; colors: Record<string, number> }> = {
  slime: { rows: ['........', '..aaaa..', '.abbbba.', 'abobboba', 'abbbbbba', 'abbbbbba', '.aaaaaa.', '........'], colors: { a: 13, b: 12, o: 6 } },
  bat: { rows: ['a......a', 'aa.aa.aa', 'aaaaaaaa', 'abaooaba', '.aaaaaa.', '..abba..', '...aa...', '........'], colors: { a: 27, b: 28, o: 19 } },
  skeleton: { rows: ['..aaaa..', '.aoaaoa.', '.aaaaaa.', '..abba..', '.aaaaaa.', 'a.abba.a', '..a..a..', '.aa..aa.'], colors: { a: 2, b: 20, o: 6 } },
  mimic: { rows: ['........', '.aaaaaa.', 'abbbbbba', 'awowwowa', 'arrrrrra', 'awwwwwwa', 'abbbbbba', '.aaaaaa.'], colors: { a: 5, b: 4, w: 19, o: 6, r: 7 } },
  bone_king: { rows: ['.y.yy.y.', '.yyyyyy.', '.aaaaaa.', '.aoaaoa.', '.aaaaaa.', 'ppabbapp', 'pppaappp', '.pp..pp.'], colors: { a: 2, b: 20, o: 7, y: 10, p: 27 } },
};

const artCache = new Map<string, string>();

function enemyIconUrl(type: string): string {
  const hit = artCache.get(type);
  if (hit) return hit;
  const art = ENEMY_ART[type];
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext('2d');
  if (ctx && art) {
    art.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const color = art.colors[ch];
        if (color === undefined) return;
        ctx.fillStyle = PALETTE[color] ?? '#000000';
        ctx.fillRect(x, y, 1, 1);
      });
    });
  }
  const url = c.toDataURL();
  artCache.set(type, url);
  return url;
}

function iconUrl(e: Pick<BookEntry, 'kind' | 'id'>): string {
  return e.kind === 'enemy' ? enemyIconUrl(e.id) : e.kind === 'material' || e.kind === 'spliceSeed' ? materialIconUrl(e.id as MaterialId) : furnitureIconUrl(e.id);
}

function nameOfItem(id: string): string {
  return isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name;
}

export function createBookPanel(parent: HTMLElement, claim: (tab: BookTab, percent: number) => void): BookPanel {
  const shell = panelShell(parent, 'book-panel', 'Book');
  const head = el('div', 'book-head inset');
  const grid = el('div', 'book-grid');
  shell.body.append(head, grid);
  let tab: BookView = 'materials';
  let player: Player | null = null;
  /** The keys that were new when the Book was opened (they keep their mark while it stays open). */
  let fresh = new Set<string>();

  const icon = (url: string, seen: boolean): HTMLElement => {
    const box = el('div', `book-icon${seen ? '' : ' unseen'}`);
    const img = el('img', '');
    img.src = url;
    img.alt = '';
    img.draggable = false;
    box.appendChild(img);
    return box;
  };

  // ---------- BOOK CARD + DETAIL SHEET (owner 4 Dec, shot hoi.png) ----------
  // A card = icon, name in its rank colour, ONE short status line (bookCardText.ts). A tap on a found card opens ONE detail sheet at the
  // foot of the frame (between the list and the strip) with the rest: rank, counts, first found, stamp, next stamp, drops, where.
  // Tap the same card or the close disc to fold it; a new tab folds it; a refresh redraws it in place.
  const sheet = el('div', 'book-sheet');
  sheet.hidden = true;
  shell.frame.insertBefore(sheet, shell.strip);
  /** key -> builds the sheet's content; rebuilt on every draw so an open sheet shows fresh numbers. */
  let details = new Map<string, () => HTMLElement[]>();
  let openKey: string | null = null;
  const cards = new Map<string, HTMLElement>();

  const closeSheet = (): void => {
    if (openKey) cards.get(openKey)?.setAttribute('aria-expanded', 'false');
    cards.get(openKey ?? '')?.classList.remove('picked');
    openKey = null;
    sheet.hidden = true;
    sheet.replaceChildren();
  };
  const showSheet = (key: string): void => {
    const build = details.get(key);
    if (!build) return closeSheet();
    for (const [k, c] of cards) {
      c.classList.toggle('picked', k === key);
      c.setAttribute('aria-expanded', String(k === key));
    }
    openKey = key;
    const close = el('button', 'btn book-sheet-close', '×');
    close.type = 'button';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close details');
    close.addEventListener('click', closeSheet);
    sheet.replaceChildren(close, ...build());
    sheet.hidden = false;
  };
  /** Makes a card a tap target for its detail sheet (keyboard too). */
  const tappable = (c: HTMLElement, key: string, build: () => HTMLElement[]): void => {
    details.set(key, build);
    cards.set(key, c);
    c.classList.add('tappable');
    c.tabIndex = 0;
    c.setAttribute('role', 'button');
    c.setAttribute('aria-expanded', 'false');
    const toggle = (): void => (openKey === key ? closeSheet() : showSheet(key));
    c.addEventListener('click', toggle);
    c.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      toggle();
    });
  };
  /** The sheet's head: the icon, the name in its rank colour. */
  const sheetHead = (url: string, name: string, id: string, rank: BookEntry['rank'] | null): HTMLElement => {
    const h = el('div', 'book-sheet-head');
    const n = rank ? rankName('div', 'book-name', name, id) : el('div', 'book-name', name);
    if (rank) setRank(n, id, rank);
    h.append(icon(url, true), n);
    return h;
  };
  const factList = (facts: readonly BookFact[]): HTMLElement => {
    const dl = el('dl', 'book-facts');
    for (const f of facts) dl.append(el('dt', '', f.label), el('dd', '', f.value));
    return dl;
  };
  const dropsList = (ids: readonly string[], p: Player): HTMLElement => {
    const drops = el('div', 'book-drops');
    for (const id of ids) {
      const found = p.seen[id] !== undefined;
      const d = el('div', `book-drop${found ? '' : ' unseen'}`);
      d.title = found ? nameOfItem(id) : '???';
      d.appendChild(icon(materialIconUrl(id as MaterialId), found));
      d.appendChild(found ? rankName('span', 'book-drop-name', nameOfItem(id), id) : el('span', 'book-drop-name', '???'));
      drops.appendChild(d);
    }
    return drops;
  };

  const card = (e: BookEntry, p: Player): HTMLElement => {
    const seen = p.seen[e.kind === 'spliceSeed' ? e.id : e.key]; // SG6: a pool seed card is found when the seed was ever owned
    const c = el('div', `book-card${seen ? '' : ' unseen'}`);
    c.appendChild(icon(iconUrl(e), seen !== undefined));
    if (!seen) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub book-status', 'Not found yet'));
      return c;
    }
    setRank(c, e.id, e.rank);
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-count book-status', bookCardStatus(p.seen, e)));
    if (e.kind === 'spliceSeed') c.classList.add('book-recipe');
    // D-TR11: the cosmetic stamp stays on the card as a small seal in the corner (no text); its name is in the sheet.
    const tier = bookStamp(p.seen, e);
    if (tier > 0) {
      const st = el('span', `book-seal tier-${tier}`);
      st.dataset.tier = String(tier);
      st.title = STAMP_NAMES[tier];
      st.setAttribute('aria-label', STAMP_NAMES[tier]);
      c.append(st);
    }
    if (fresh.has(e.key)) c.appendChild(el('span', 'book-new plate', 'New!'));
    tappable(c, e.key, () => {
      const out = [sheetHead(iconUrl(e), e.name, e.id, e.rank), factList(bookCardFacts(p, e))];
      if (e.drops && e.drops.length > 0) out.push(dropsList(e.drops, p));
      return out;
    });
    return c;
  };

  /** A splice recipe card (step BG7): "[a] + [b] = [result]" once found; else "???" with one ingredient shown as a hint. */
  const recipeCard = (e: BookEntry, p: Player): HTMLElement => {
    const found = p.splicesFound.includes(e.key);
    const c = el('div', `book-card book-recipe${found ? '' : ' unseen'}`);
    const hint = e.recipe && !found ? recipeHint({ a: e.recipe.a as never, b: e.recipe.b as never, result: e.id as never }, p.seen) : null;
    const slot = (id: string | null, show: boolean): HTMLElement => {
      if (show && id) {
        const box = icon(materialIconUrl(id as MaterialId), true);
        box.title = nameOfItem(id);
        return box;
      }
      const q = icon(materialIconUrl(e.recipe!.a as MaterialId), false);
      q.title = '???';
      return q;
    };
    // GP3-4 rung 2: an ingredient spliced in enough found pairs shows the RESULT's own silhouette (still grey, still no name).
    const shadow = !found && bookRecipeSilhouette(e.recipe!, p.splicesFound);
    const result = shadow ? icon(materialIconUrl(e.id as MaterialId), false) : slot(e.id, found);
    if (shadow) {
      result.classList.add('book-silhouette');
      result.title = '???';
    }
    const row = el('div', 'book-recipe-row');
    row.append(slot(e.recipe!.a, found || hint === e.recipe!.a), el('span', 'book-recipe-sign', '+'), slot(e.recipe!.b, found || hint === e.recipe!.b), el('span', 'book-recipe-sign', '='), result);
    c.appendChild(row);
    if (!found) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub', hint ? `Hint: ${nameOfItem(hint)}` : 'Not found yet'));
      return c;
    }
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-count book-status', 'Found'));
    tappable(c, e.key, () => [sheetHead(materialIconUrl(e.id as MaterialId), e.name, e.id, e.rank), factList([{ label: 'Rank', value: RANK_NAMES[e.rank] }, { label: 'Mix', value: `${nameOfItem(e.recipe!.a)} + ${nameOfItem(e.recipe!.b)}` }])]);
    return c;
  };

  /** G4: a regular's card: their favourite's icon, name and ONE line (visits; unmet: "Not met yet"); role and tastes in the sheet. */
  const regularCard = (r: (typeof REGULARS)[number], p: Player): HTMLElement => {
    const visits = regularVisits(p.seen, r.id);
    const c = el('div', `book-card book-regular${visits > 0 ? '' : ' unseen'}`);
    const url = materialIconUrl(r.favourite as MaterialId);
    c.appendChild(icon(url, visits > 0));
    const loves = { label: 'Loves', value: nameOfItem(r.favourite) };
    if (visits === 0) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub book-status', 'Not met yet'));
      tappable(c, `regular:${r.id}`, () => [sheetHead(url, '???', r.id, null), factList([{ label: 'Met', value: 'Not yet' }, loves])]);
      return c;
    }
    c.append(el('div', 'book-name', r.name), el('div', 'book-count book-status', `Visits ${visits}`));
    tappable(c, `regular:${r.id}`, () => [
      sheetHead(url, r.name, r.id, null),
      factList([{ label: 'Who', value: r.role }, { label: 'Visits', value: String(visits) }, loves, { label: 'Also likes', value: r.tastes.map(nameOfItem).join(', ') }]),
    ]);
    return c;
  };

  const drawRegulars = (p: Player): void => {
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${regularsMet(p.seen)} / ${REGULARS.length} met`));
    head.replaceChildren(el('div', 'catalog-name', 'Regulars'), line, el('div', 'panel-info', 'Locals who come back for their favourite. Keep it on the menu and they tip a little more.'));
    grid.replaceChildren(...REGULARS.map((r) => regularCard(r, p)));
    mark(tab);
  };

  /** After a redraw: the open sheet shows the fresh numbers (or folds when its card is gone). */
  const keepSheet = (): void => {
    if (openKey && details.has(openKey)) showSheet(openKey);
    else if (openKey) closeSheet();
  };

  const draw = (): void => {
    const p = player;
    if (!p) return;
    details = new Map();
    cards.clear();
    if (tab === 'regulars') {
      drawRegulars(p);
      return keepSheet();
    }
    const shown: BookTab = tab;
    const prog = bookProgress(p.seen, tab, p.splicesFound);
    const total = bookTotal(p.seen, p.splicesFound);
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${prog.found} / ${prog.total} found`), el('span', 'book-total', `Whole book: ${total.percent}%`));
    // The ribbon: a skin bar with a tick at every reward step (25, 50, 75, 100) so the seals below line up with it.
    const ribbon = el('div', 'skin-bar book-ribbon');
    const fill = el('i');
    fill.style.width = `${prog.total > 0 ? Math.min(100, Math.round((prog.found / prog.total) * 100)) : 0}%`;
    ribbon.appendChild(fill);
    const rewards = el('div', 'book-rewards');
    for (const r of bookRewards(p, tab)) {
      const box = el('div', `book-reward ${r.state}`);
      box.append(el('span', 'book-reward-step', `${r.percent}%`));
      if (r.state === 'ready') {
        const b = textButton(String(r.gems), () => claim(shown, r.percent));
        b.title = `Take ${r.gems} ${moneyWords()}`;
        b.setAttribute('aria-label', b.title);
        b.prepend(pixelIcon('gem-small'));
        box.appendChild(b);
      } else {
        const g = el('span', 'book-reward-gold');
        g.append(pixelIcon('gem-small'), el('span', '', r.state === 'taken' ? 'Taken' : String(r.gems)));
        box.appendChild(g);
      }
      rewards.appendChild(box);
    }
    head.replaceChildren(el('div', 'catalog-name', BOOK_TAB_NAMES[tab]), line, ribbon, rewards);
    // D-TR11: the best-of line(s) and the tab's stamps.
    const stamps = stampsLine(tabStamps(p.seen, tab));
    for (const t of [...bestOfLines(p, tab), ...(stamps ? [stamps] : [])]) head.appendChild(el('div', 'panel-info book-best', t));
    if (tab === 'splice' && prog.found === 0) head.appendChild(el('div', 'panel-info book-splice-hint', SPLICE_BOOK_HINT));
    grid.replaceChildren(...bookFoundFirst(bookEntries(tab), p.seen, p.splicesFound).map((e) => (e.kind === 'recipe' ? recipeCard(e, p) : card(e, p))));
    mark(tab);
    keepSheet();
  };

  const mark = tabBar(
    shell.tabs,
    [...BOOK_TABS.map((t) => [t, TAB_ICONS[t], BOOK_TAB_NAMES[t]] as const), ['regulars', 'heart', 'Regulars'] as const],
    (t) => {
      tab = t;
      closeSheet();
      shell.body.scrollTop = 0;
      draw();
    },
  );

  return {
    el: shell.el,
    refresh(p, justOpened = false) {
      if (justOpened) fresh = new Set(newEntries(p.seen, p.bookOpenedAt));
      player = p;
      draw();
    },
  };
}
