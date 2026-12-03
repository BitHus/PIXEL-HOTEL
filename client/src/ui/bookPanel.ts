// The Book (step 9e): everything the player ever found. Tabs Materials, Furniture, Food and crops,
// Enemies; one card per entry in a grid. Never seen: a grey silhouette and "???". Seen: the icon
// in colour, the name in its rank colour, how many found, where it comes from. Enemies show kills
// and their drops (not found yet: grey "???"). The header shows "n / N found" for the tab, the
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
  bookCounts,
  bookEntries,
  bookFoundFirst,
  bookProgress,
  bookStamp,
  fieldNotes,
  STAMP_NAMES,
  stampsLine,
  tabStamps,
  bookRewards,
  bookTotal,
  fishWeightG,
  formatWeight,
  getFurnitureType,
  getMaterialType,
  isMaterialId,
  newEntries,
  recipeHint,
  type BookEntry,
  type BookTab,
  type MaterialId,
  type Player,
} from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';
import { panelShell, tabBar } from './panelShell.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { rankName, setRank } from './rank.ts';
import { moneyWords } from './moneyWord.ts';

/** "Best: 45 cm, 1.5 kg" from the fish record (an older save falls back to its biggest size). Display only. */
function fishBest(p: Player, id: string): string {
  const rec = p.fishRecords?.[id];
  const cm = rec?.cm ?? p.biggest[id];
  if (!cm) return 'Best: ?';
  const g = rec?.g ?? fishWeightG(id, cm);
  return `Best: ${cm} cm${g ? `, ${formatWeight(g)}` : ''}`;
}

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

  const card = (e: BookEntry, p: Player): HTMLElement => {
    const seen = p.seen[e.kind === 'spliceSeed' ? e.id : e.key]; // SG6: a pool seed card is found when the seed was ever owned
    const c = el('div', `book-card${seen ? '' : ' unseen'}`);
    c.appendChild(icon(iconUrl(e), seen !== undefined));
    if (!seen) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub', 'Not found yet'));
      return c;
    }
    setRank(c, e.id, e.rank);
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-sub', RANK_NAMES[e.rank]));
    // D-TR11 + PW10: Killed / Caught / Found (+ Served for drinks and dishes), a cosmetic stamp and the field notes (bookCounts.ts).
    const counts = bookCounts(p.seen, e);
    for (const k of counts) c.append(el('div', 'book-count', k.label));
    const tier = bookStamp(p.seen, e);
    if (tier > 0) {
      const st = el('span', `book-stamp tier-${tier}`, STAMP_NAMES[tier]);
      st.dataset.tier = String(tier);
      c.append(st);
    }
    for (const line of fieldNotes(p.seen, e).slice(counts.length)) c.append(el('div', 'book-sub book-note', line));
    if (e.kind === 'spliceSeed') c.classList.add('book-recipe');
    // A fish: the biggest one caught so far, and the size range it comes in.
    if (e.cm) c.append(el('div', 'book-count', fishBest(p, e.id)), el('div', 'book-sub', `${e.cm.min} to ${e.cm.max} cm`));
    c.append(el('div', 'book-sub', e.source));
    if (e.drops) {
      const drops = el('div', 'book-drops');
      for (const id of e.drops) {
        const found = p.seen[id] !== undefined;
        const d = el('div', `book-drop${found ? '' : ' unseen'}`);
        d.title = found ? nameOfItem(id) : '???';
        d.appendChild(icon(materialIconUrl(id as MaterialId), found));
        const label = found ? rankName('span', 'book-drop-name', nameOfItem(id), id) : el('span', 'book-drop-name', '???');
        d.appendChild(label);
        drops.appendChild(d);
      }
      c.appendChild(drops);
    }
    if (fresh.has(e.key)) c.appendChild(el('span', 'book-new plate', 'New!'));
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
    const row = el('div', 'book-recipe-row');
    row.append(slot(e.recipe!.a, found || hint === e.recipe!.a), el('span', 'book-recipe-sign', '+'), slot(e.recipe!.b, found || hint === e.recipe!.b), el('span', 'book-recipe-sign', '='), slot(e.id, found));
    c.appendChild(row);
    if (!found) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub', hint ? `Hint: ${nameOfItem(hint)}` : 'Not found yet'));
      return c;
    }
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-sub', RANK_NAMES[e.rank]));
    return c;
  };

  /** G4: a regular's card: their favourite's icon, name, role, visits and what they love (unmet: only their favourite, as a hint). */
  const regularCard = (r: (typeof REGULARS)[number], p: Player): HTMLElement => {
    const visits = regularVisits(p.seen, r.id);
    const c = el('div', `book-card book-regular${visits > 0 ? '' : ' unseen'}`);
    c.appendChild(icon(materialIconUrl(r.favourite as MaterialId), visits > 0));
    const loves = `Loves: ${nameOfItem(r.favourite)}`;
    if (visits === 0) {
      c.append(el('div', 'book-name', '???'), el('div', 'book-sub', 'Not met yet'), el('div', 'book-sub', loves));
      return c;
    }
    c.append(el('div', 'book-name', r.name), el('div', 'book-sub', r.role), el('div', 'book-count', `Visits: ${visits}`), el('div', 'book-sub', loves));
    c.append(el('div', 'book-sub', `Also likes: ${r.tastes.map(nameOfItem).join(', ')}`));
    return c;
  };

  const drawRegulars = (p: Player): void => {
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${regularsMet(p.seen)} / ${REGULARS.length} met`));
    head.replaceChildren(el('div', 'catalog-name', 'Regulars'), line, el('div', 'panel-info', 'Locals who come back for their favourite. Keep it on the menu and they tip a little more.'));
    grid.replaceChildren(...REGULARS.map((r) => regularCard(r, p)));
    mark(tab);
  };

  const draw = (): void => {
    const p = player;
    if (!p) return;
    if (tab === 'regulars') return drawRegulars(p);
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
  };

  const mark = tabBar(
    shell.tabs,
    [...BOOK_TABS.map((t) => [t, TAB_ICONS[t], BOOK_TAB_NAMES[t]] as const), ['regulars', 'heart', 'Regulars'] as const],
    (t) => {
      tab = t;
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
