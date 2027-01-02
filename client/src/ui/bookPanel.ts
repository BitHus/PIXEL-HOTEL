// The Book (step 9e): everything the player ever found. Tabs Materials, Furniture, Food and crops,
// Enemies; one card per entry in a grid. Never seen: the icon's own silhouette and no name, a tap says where to get it (D8 P2; "???" only where no icon of the
// thing itself exists: regulars, the land, the legendary road). Seen: the icon
// in colour, the name in its rank colour and ONE status line ("Found 4", "Killed 12"); a tap opens the
// detail sheet (rank, counts, dates, stamps, drops, where to find it; bookCardText.ts). The header shows "n / N found" for the tab, the
// whole book in percent, and the rewards for filling the tab (25 / 50 / 75 / 100%: gold, a hat
// later). "New!" marks what was first seen since the Book was last opened.

import {
  ITEM_SETS,
  itemSetOf,
  setFound,
  bookFinds,
  bugPage,
  jewelBook,
  legendaryRoad,
  workRuleCards,
  workRuleLine,
  worksGrids,
  worksProgress,
  cellParents,
  getBlockType,
  WORK_LABELS,
  FAMILY_LABELS,
  BOOK_TABS,
  BOOK_TAB_NAMES,
  PALETTE,
  REGULARS,
  HEARTS_MAX,
  friendView,
  showMeFacts,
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
  dateLabel,
  bookTotal,
  getFurnitureType,
  getMaterialType,
  isMaterialId,
  newEntries,
  recipeHint,
  bookRecipeSilhouette,
  isSeedId,
  pairKey,
  seedProduct,
  LAND_GROUPS,
  LAND_GROUP_NAMES,
  LAND_TAB_INFO,
  LAND_TAB_OLD_LAND,
  LAND_TAB_NAME,
  landEntriesOf,
  landEntryFound,
  landFoundFirst,
  getTrophySet,
  trophyMissing,
  chaseParts,
  chasePartLine,
  chaseStatus,
  isChaseable,
  isTreasureId,
  type ChasePart,
  weighInBookLine,
  weighInNextLine,
  elderBookLines,
  otherFoesLine,
  type GameState,
  type TrophyRow,
  type BookEntry,
  type BookTab,
  type LandEntry,
  type LandFacts,
  type LandGroup,
  type MaterialId,
  type Player,
  WHERE_UNKNOWN,
  whereToFind,
  whereToMeet,
  type NextMix,
  type SeedId,
} from '@pixel-hotel/shared';
import { type BookFact, bookCardFacts, bookCardStatus } from './bookCardText.ts';
import {
  TROPHY_MISSING_SHOWN,
  barrelStepLabel,
  trophyCount,
  trophyHeadLine,
  trophyMemberKind,
  trophyMemberLabel,
  trophyMetalWord,
  trophyPercent,
  trophyStatus,
} from './bookTrophiesText.ts';
import './bookTrophies.css';
import './bookSilhouette.css';
import { discoverySheet, keptMix, knownMixes, mixChecklist, nextMixOf, relatedMixes } from './bookMixes.ts';
import { FINDS_INFO, findsSets } from './bookFindsView.ts';
import { createFishBook, type FishViewer } from './bookFish.ts';
import './bookChase.css';
import './bookMixes.css';
import { bookPageOf } from './bookPage.ts';
import { landCardFacts, landCardStatus } from './bookLandText.ts';
import { el, textButton } from './dom.ts';
import { friendFacts, friendStatus, storyLines } from './bookRegularsText.ts';
import { heartRow } from './regularHearts.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';
import { panelShell, tabBar } from './panelShell.ts';
import { pixelIcon, pixelIconUrl, type IconName } from './pixelIcons.ts';
import { rankName, setRank } from './rank.ts';
import { moneyWords } from './moneyWord.ts';

export interface BookPanel {
  readonly el: HTMLElement;
  /** Draws the book for this player. `fresh` = just opened: remember what is new now. */
  refresh(player: Player, fresh?: boolean): void;
  showDiscovery(key: string, idea?: NextMix | null): void;
  /** R21-PW-D: opens the page with this thing's card and unfolds it (nothing when it has none, bookPage.ts). */
  showItem(id: string): void;
  /** LW13: the facts of the Land tab (the save's land facts + this device's sightings); set before refresh. Only with opts.land. */
  setLand(facts: LandFacts | null): void;
  /** TP2: the Trophies rows (GameAPI getTrophies) + the facts their missing members are read from; redraws when that tab is open. Only with opts.trophies. */
  setTrophies(rows: readonly TrophyRow[], facts: Pick<GameState, 'player' | 'realm'> | null): void;
}

export interface BookPanelOptions {
  /** W4: may blocks go in rooms (the API's roomBlocks; false = one-world mode)? Only words where a seed comes from. */
  roomBlocks?: () => boolean | undefined;
  /** LW13 BOOK OF THE LAND: show the Land tab (the realm life flag; shared bookLandOn). */
  land?: boolean;
  /** TP2 TROPHIES: show the Trophies tab (trophiesOn()); take = the row's Take button (set id or barrel trophy id). */
  trophies?: { take(id: string): void };
  /** THE FISH BOOK: the turnable fish (three/game/fishViewer3d.ts; none = its flat picture) and the sound of a full page. */
  fish?: { viewer(): Promise<FishViewer>; pageFull(): void };
  /**
   * RB10 CHASE + RB11 TREASURE (3D): a sheet of a thing a recipe makes gets 'Chase this' (have / need per part while chased; the chase is
   * device data: three/game/chase3d.ts); a treasure ever found gets 'Show on my card' (GameAPI setTreasure; false = refused).
   */
  collect?: { chase(): string | null; setChase(id: string | null): void; setTreasure(id: string | null): Promise<boolean> };
}

/** RB11: the sheet line when the card refuses a treasure (it left the bag, the plinth and every room). */
const TREASURE_REFUSED = 'Only a treasure you still have (in the bag, on a plinth or in a room) can go on your card.';

/** G4 REGULARS: an extra Book view (no rewards, not in the Book percent): the six locals, met or not. */
type BookView = BookTab | 'regulars' | 'land' | 'trophies' | 'works' | 'jewels' | 'finds' | 'insects';

/** LW13: one picture per land group (placeholders from the house icon set until the artist draws each entry). */
const LAND_ICONS: Record<LandGroup, IconName> = { landmark: 'map', wild: 'sprout', find: 'shovel', critter: 'sprout', weather: 'look' };

const TAB_ICONS: Record<BookTab, IconName> = { materials: 'wood', blocks: 'bricks', furniture: 'chair', food: 'food', fish: 'fish', enemies: 'sword', splice: 'hammer' };

/** 29 DEC (owner: the tab pictures were out of date): each tab wears the bag picture of a thing on its page, each in its own colour. It is read
 *  from the item itself, so a new picture of the item is a new picture of the tab; the icon names above stay for the 2D game. */
export const TAB_ITEMS: Record<BookView, string> = {
  materials: 'wood', blocks: 'moss_block', jewels: 'crystal', finds: 'sea_chest', furniture: 'parlour_chair', food: 'turnip', fish: 'pebble_perch',
  insects: 'glow_beetle', enemies: 'lodge_skull', splice: 'quartz_seed', land: 'oak_sapling', trophies: 'trophy_barrel_gold', works: 'purple_porcelain', regulars: 'tankard',
};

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

/**
 * LR1 THE LEGENDARY ROAD (shared legendaryRoad.ts): the goal page of the Splice tab. The two legendary blocks show from day one as '???';
 * a step is 'not found yet' until one of its two seeds was seen, then its clue too; once made, its name and pair. Plain rows (art hook: book-road classes).
 */
function roadBox(p: { seen: Readonly<Record<string, unknown>>; splicesFound: readonly string[] }): HTMLElement {
  const box = el('div', 'panel-info book-road');
  box.appendChild(el('div', 'book-road-title', 'Legendary road: two seeds a step, four steps up'));
  for (const n of legendaryRoad(p)) {
    const row = el('div', `book-road-step book-road-${n.state}`);
    // TESTER 10 DEC L1: plain words (the pixel font turned '*' into dots and a glowing '???' into '999'); no rarity glow until found.
    const text = `Step ${n.depth}: ${n.name ?? (n.goal ? 'a legendary block' : 'not found yet')}`;
    row.appendChild(n.name ? rankName('span', 'book-road-name', text, n.seed) : el('span', 'book-road-name', text));
    if (n.pair) row.appendChild(el('span', 'book-road-pair', ` = ${nameOfItem(n.pair[0])} + ${nameOfItem(n.pair[1])}`));
    else if (n.clue) row.appendChild(el('span', 'book-road-clue', ` "${n.clue}"`));
    box.appendChild(row);
  }
  return box;
}

/**
 * SPLICE TREE S1 (docs/PLAN-SPLICE-TREE.md 2.7 LEARN THE VERB): one RULE CARD line per work whose first block was ever found, e.g.
 * "Mortar makes bricks: Stone block (Stone bricks), Rose granite ?, ...". Null until a card opens. Plain rows (art hook: book-works classes).
 * S2: shown on the "Block works" tab (above its grids), no longer on the Splice tab.
 */
function worksBox(p: { seen: Readonly<Record<string, unknown>> }): HTMLElement | null {
  const cards = workRuleCards(p.seen, nameOfItem);
  if (cards.length === 0) return null;
  const box = el('div', 'panel-info book-works');
  box.appendChild(el('div', 'book-works-title', 'What each work seed does'));
  for (const c of cards) box.appendChild(el('div', 'book-works-rule', workRuleLine(c, nameOfItem)));
  return box;
}

export function createBookPanel(parent: HTMLElement, claim: (tab: BookTab, percent: number) => void, opts: BookPanelOptions = {}): BookPanel {
  const shell = panelShell(parent, 'book-panel', 'Book');
  const head = el('div', 'book-head inset');
  const grid = el('div', 'book-grid');
  shell.body.append(head, grid);
  let tab: BookView = 'materials';
  let player: Player | null = null;
  let land: LandFacts | null = null;
  let trophyRows: readonly TrophyRow[] = [];
  let trophyFacts: Pick<GameState, 'player' | 'realm'> | null = null;
  /** TP2: the set rows unfolded to their missing entries (kept across redraws while the Book stays open). */
  const unfolded = new Set<string>();
  /** The keys that were new when the Book was opened (they keep their mark while it stays open). */
  let fresh = new Set<string>();

  const icon = (url: string, seen: boolean): HTMLElement => {
    const box = el('div', `book-icon${seen ? '' : ' unseen'}`);
    const img = el('img', '');
    img.src = url;
    img.alt = '';
    img.draggable = false;
    // S-10: one icon source look: a picture bigger than the 32 px pixel icons is a baked render and is scaled smooth; 32 px art stays crisp (2x).
    img.addEventListener('load', () => img.classList.toggle('smooth', img.naturalWidth > 40));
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
  /** Makes a card a tap target (keyboard too). */
  const opens = (c: HTMLElement, run: () => void): void => {
    c.classList.add('tappable');
    c.tabIndex = 0;
    c.setAttribute('role', 'button');
    c.addEventListener('click', run);
    c.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      run();
    });
  };
  /** ... for its detail sheet. */
  const tappable = (c: HTMLElement, key: string, build: () => HTMLElement[]): void => {
    details.set(key, build);
    cards.set(key, c);
    c.setAttribute('aria-expanded', 'false');
    opens(c, () => (openKey === key ? closeSheet() : showSheet(key)));
  };
  /** A thing not found yet: its silhouette, no name, and the ONE line that says where to get it (shared whereToFind.ts). */
  const unfoundSheet = (url: string, kind: BookEntry['kind'], id: string, p: Player): HTMLElement[] => [
    sheetHead(url, 'Not found yet', id, null, false),
    el('div', 'book-where', kind === 'enemy' ? whereToMeet(id) : (whereToFind(id, { ...p, roomBlocks: opts.roomBlocks?.() }) ?? WHERE_UNKNOWN)),
  ];
  /** The sheet's head: the icon, the name in its rank colour. */
  const sheetHead = (url: string, name: string, id: string, rank: BookEntry['rank'] | null, seen = true): HTMLElement => {
    const h = el('div', 'book-sheet-head');
    const n = rank ? rankName('div', 'book-name', name, id) : el('div', 'book-name', name);
    if (rank) setRank(n, id, rank);
    h.append(icon(url, seen), n);
    return h;
  };
  const factList = (facts: readonly BookFact[]): HTMLElement => {
    const dl = el('dl', 'book-facts');
    for (const f of facts) dl.append(el('dt', '', f.label), el('dd', '', f.value));
    return dl;
  };
  // ---------- RB10 CHASE ONE THING + RB11 SHOW THE TREASURE (shared chase.ts, treasure.ts) ----------
  /** The chased thing's parts (null = not chased or nothing makes it). */
  const chasedParts = (id: string, p: Player): ChasePart[] | null => (opts.collect?.chase() === id ? chaseParts(id, p.materials) : null);
  /** The card's status line: 'Chasing: 2 of 5 parts in' while chased, else `plain`. */
  const chaseOr = (id: string, p: Player, plain: string): string => {
    const parts = chasedParts(id, p);
    return parts ? chaseStatus(parts) : plain;
  };
  /** The sheet's part: have / need rows while chased, then 'Chase this' / 'Stop chasing' and 'Show on my card' / 'Take off my card'. */
  const collectBox = (id: string, p: Player): HTMLElement[] => {
    const c = opts.collect;
    if (!c) return [];
    const out: HTMLElement[] = [];
    const parts = chasedParts(id, p);
    if (parts) {
      const box = el('div', 'panel-info book-chase');
      box.append(el('div', 'book-chase-title', chaseStatus(parts)));
      for (const part of parts) {
        // the name and the count apart, so the counts line up on the right (bookChase.css)
        const text = chasePartLine(part), count = `${part.have} / ${part.need}`;
        const row = el('div', `book-chase-part${part.have >= part.need ? ' done' : ''}`);
        row.append(el('span', 'book-chase-name', text.slice(0, -count.length).trim()), ' ', el('span', 'book-chase-count', count));
        box.append(row);
      }
      out.push(box);
    }
    const acts = el('div', 'book-collect-acts');
    // The redraw waits a tick: a click on a node that was replaced mid-click reads as a tap outside the panel (see the trophy rows).
    const later = (f: () => void): void => void setTimeout(f, 0);
    if (isChaseable(id)) {
      const chased = parts !== null;
      acts.append(textButton(chased ? 'Stop chasing' : 'Chase this', () => later(() => {
        c.setChase(chased ? null : id);
        draw();
      }), 'book-chase-btn'));
    }
    if (isTreasureId(id) && p.seen[id] !== undefined) {
      const on = p.treasure === id;
      acts.append(textButton(on ? 'Take off my card' : 'Show on my card', () => {
        void c.setTreasure(on ? null : id).then((ok) => {
          if (!ok && openKey && !sheet.querySelector('.book-treasure-note')) sheet.append(el('div', 'panel-info book-treasure-note', TREASURE_REFUSED));
        });
      }, 'book-treasure-btn'));
    }
    if (acts.childElementCount > 0) out.push(acts);
    return out;
  };

  const dropsList = (ids: readonly string[], p: Player): HTMLElement => {
    const drops = el('div', 'book-drops');
    for (const id of ids) {
      const found = p.seen[id] !== undefined;
      const d = el('div', `book-drop${found ? '' : ' unseen'}`);
      d.title = found ? nameOfItem(id) : '???';
      d.appendChild(icon(materialIconUrl(id as MaterialId), found));
      if (found) d.appendChild(rankName('span', 'book-drop-name', nameOfItem(id), id));
      drops.appendChild(d);
    }
    return drops;
  };

  /** The pair the last discovery card named: its sheet keeps that one until it is found. */
  let told: { seed: SeedId; idea: NextMix } | null = null;
  /** Follow an ingredient back to its parents, or follow a result into the next discovered pair. */
  const mixPath = (e: BookEntry, p: Player): HTMLElement[] => {
    if (!isSeedId(e.id)) return [];
    const known = knownMixes(p.splicesFound);
    const { parents, next, drinks } = relatedMixes(e.id, known);
    const path = el('div', 'mix-path');
    if (drinks.length) path.append(el('div', 'mix-harvest', 'Brew with the harvest: ' + drinks.map(d => d.name).join(', ')));
    const links = new Set<string>();
    const row = (key: string, seed: string, text: string) => {
      if (links.has(key) || key === e.key) return;
      links.add(key);
      const target = details.has(key) ? key : details.has('splice:' + seed) && seed !== e.id ? 'splice:' + seed : null;
      const line = target ? el('button', 'btn mix-step') : el('div', 'mix-step');
      const img = el('img');
      img.alt = '';
      img.src = materialIconUrl(seed as MaterialId);
      line.append(img, el('span', '', text));
      if (target) {
        line.setAttribute('type', 'button');
        line.addEventListener('click', () => {
          showSheet(target);
          sheet.scrollTop = 0;
          cards.get(target)?.scrollIntoView({ block: 'nearest' });
          sheet.querySelector<HTMLButtonElement>('.book-sheet-close')?.focus({ preventScroll: true });
        });
      }
      path.append(line);
    };
    const madeFrom = (r: typeof known[number]) =>
      row(pairKey(r.a, r.b), r.result, nameOfItem(r.result) + ' = ' + nameOfItem(r.a) + ' + ' + nameOfItem(r.b));
    if (e.recipe) {
      for (const r of known) if (r.result === e.recipe.a || r.result === e.recipe.b) madeFrom(r);
    }
    for (const r of parents) madeFrom(r);
    for (const r of next) {
      const other = r.a === e.id ? r.b : r.a;
      row(pairKey(r.a, r.b), r.result, '+ ' + nameOfItem(other) + ' = ' + nameOfItem(r.result));
    }
    if (links.size) path.prepend(el('div', 'catalog-sub', 'Discovered mixes'));
    // NEXT MIX (28 Dec): one pair to try from here, its result only as a dark shape.
    const idea = keptMix(told?.seed === e.id ? told.idea : null, p) ?? nextMixOf(e.id, p);
    if (idea) {
      const line = el('div', 'mix-step mix-idea');
      const shape = icon(materialIconUrl(seedProduct(idea.result)), false);
      shape.classList.add('book-silhouette');
      shape.title = '???';
      line.append(shape, el('span', '', nameOfItem(idea.a) + ' + ' + nameOfItem(idea.b) + ' = ?' + (idea.missing.length ? '. You still need: ' + idea.missing.map(nameOfItem).join(' and ') : '')));
      path.append(el('div', 'catalog-sub', 'Try next'), line);
    }
    if (!path.childElementCount) return [];
    return [path];
  };

  /** `over` (the Fish Book): another status line, and a tap that opens something else than the sheet. */
  const card = (e: BookEntry, p: Player, over?: { status: string; open: () => void }): HTMLElement => {
    const seen = p.seen[e.kind === 'spliceSeed' ? e.id : e.key]; // SG6: a pool seed card is found when the seed was ever owned
    const c = el('div', `book-card${seen ? '' : ' unseen'}`);
    c.appendChild(icon(iconUrl(e), seen !== undefined));
    if (!seen) {
      c.append(el('div', 'book-sub book-status', over ? 'Not caught yet' : 'Not found yet'));
      if (over) opens(c, over.open);
      else tappable(c, e.key, () => unfoundSheet(iconUrl(e), e.kind, e.id, p));
      return c;
    }
    setRank(c, e.id, e.rank);
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-count book-status', over?.status ?? chaseOr(e.id, p, bookCardStatus(p.seen, e))));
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
    if (over) opens(c, over.open);
    else tappable(c, e.key, () => {
      const out = [sheetHead(iconUrl(e), e.name, e.id, e.rank), factList(bookCardFacts(p, e))];
      if (e.drops && e.drops.length > 0) out.push(dropsList(e.drops, p));
      if (e.kind === 'spliceSeed') out.push(...mixPath(e, p));
      if (e.kind === 'material' || e.kind === 'furniture') out.push(...collectBox(e.id, p));
      return out;
    });
    return c;
  };

  // ---------- THE FISH BOOK (bookFish.ts, shared fishBook.ts): the Fish tab in pages ----------
  const fishBook = createFishBook({
    frame: shell.frame,
    card,
    pictureUrl: iconUrl,
    factList,
    extras: (id, p) => collectBox(id, p),
    redraw: () => draw(),
    ...(opts.fish ? { viewer: opts.fish.viewer, pageFull: opts.fish.pageFull } : {}),
  });

  // Keep the checklist in this Book only. A refresh may change stock or replace the player.
  let planned: string[] = [];
  const mixPlan = (key: string, p: Player): HTMLElement => {
    // Read the live disclosure before replaceChildren, even if its toggle event is still queued.
    const previous = sheet.querySelector<HTMLDetailsElement>('.mix-check');
    const check = el('details', 'mix-check');
    check.dataset.recipe = key;
    check.open = previous?.dataset.recipe === key && previous.open;
    const panel = el('div', 'mix-path');
    check.append(el('summary', '', 'Check seeds'), panel);
    const chosen = planned.includes(key);
    const toggle = el('button', 'btn mix-step', chosen ? 'Remove this mix' : 'Plan this mix (' + planned.length + '/2)');
    toggle.type = 'button';
    toggle.disabled = !chosen && planned.length >= 2;
    toggle.onclick = () => {
      planned = chosen ? planned.filter(k => k !== key) : [...planned, key];
      showSheet(key);
      sheet.querySelector<HTMLButtonElement>('.mix-step')?.focus({ preventScroll: true });
    };
    panel.append(toggle);
    if (!planned.length) return check;
    const recipes = knownMixes(planned);
    const counts = mixChecklist(recipes, p.materials);
    const list = el('div', 'mix-list');
    list.setAttribute('aria-live', 'polite');
    list.append(el('div', 'mix-harvest', 'Plan: ' + recipes.map(r => nameOfItem(r.result)).join(' + ')));
    for (const { seed, have, need, missing } of counts) {
      list.append(el('div', '', nameOfItem(seed) + ' ' + have + '/' + need + (missing ? ' (need ' + missing + ' more)' : '')));
    }
    if (counts.every(c => !c.missing)) list.append(el('div', 'mix-harvest', 'All seeds in your bag'));
    panel.append(list);
    const clear = el('button', 'btn mix-step', 'Clear plan');
    clear.type = 'button';
    clear.onclick = () => { planned = []; showSheet(key); };
    panel.append(clear);
    return check;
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
      // D8 P2: an unknown ingredient or result is a plain '?' box: another thing's silhouette would now read as a (wrong) answer.
      const q = el('div', 'book-icon unseen book-unknown', '?');
      q.title = 'Not found yet';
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
      c.append(el('div', 'book-sub', hint ? `Hint: ${nameOfItem(hint)}` : 'Not found yet'));
      return c;
    }
    const name = rankName('div', 'book-name', e.name, e.id);
    setRank(name, e.id, e.rank);
    c.append(name, el('div', 'book-count book-status', 'Found'));
    tappable(c, e.key, () => [sheetHead(materialIconUrl(e.id as MaterialId), e.name, e.id, e.rank), factList([{ label: 'Rank', value: RANK_NAMES[e.rank] }, { label: 'Mix', value: `${nameOfItem(e.recipe!.a)} + ${nameOfItem(e.recipe!.b)}` }]), mixPlan(e.key, p), ...mixPath(e, p)]);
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
    // RG2: hearts on the card; the sheet adds the friendship facts and the story steps told so far.
    const f = friendView(p.seen, r);
    const status = el('div', 'book-count book-status', friendStatus(f));
    status.append(heartRow(f.hearts, HEARTS_MAX));
    c.append(el('div', 'book-name', r.name), status);
    tappable(c, `regular:${r.id}`, () => [
      sheetHead(url, r.name, r.id, null),
      factList([{ label: 'Who', value: r.role }, { label: 'Visits', value: String(visits) }, loves, { label: 'Also likes', value: r.tastes.map(nameOfItem).join(', ') }, ...friendFacts(f), ...showMeFacts(p.seen, r.id)]),
      ...storyLines(f).map((line) => el('div', 'panel-info regular-story', line)),
    ]);
    return c;
  };

  // ---------- SPLICE TREE S2: the "Block works" tab (plan 2.7): one grid per family, rows = materials, columns = works ----------
  /** One grid cell: the block's icon (silhouette until found) and its name or '???'; a tap opens the sheet with its two seeds. */
  const worksCell = (id: string, found: boolean, work: string, p: Player): HTMLElement => {
    const url = materialIconUrl(id as MaterialId);
    const c = el('div', `book-works-cell${found ? '' : ' unseen'}`);
    // The work's name on the cell itself: shown when the panel is too narrow for the column heads (bookLand.css).
    c.append(el('div', 'book-works-work', work), icon(url, found));
    const name = found ? nameOfItem(id) : '???';
    c.appendChild(found ? rankName('div', 'book-works-name', name, id) : el('div', 'book-works-name', name));
    const parents = cellParents(id);
    tappable(c, `works:${id}`, () => {
      const facts: BookFact[] = [{ label: 'Rank', value: found ? RANK_NAMES[getBlockType(id).rank] : '?' }];
      if (parents) facts.push({ label: found ? 'Made from' : 'Try', value: `${seedName(parents.material, p)} + ${seedName(parents.agent, p)}` });
      else facts.push({ label: 'Made from', value: 'its own old splice' });
      return [sheetHead(url, name, id, found ? getBlockType(id).rank : null), factList(facts)];
    });
    return c;
  };
  /** The seed's own name ("Stone seed"), '???' for the seed of a worked material not found yet. */
  const seedName = (block: string, p: Player): string => (materialName(block, p) === '???' ? '??? seed' : isMaterialId(`${block}_seed`) ? nameOfItem(`${block}_seed`) : `${nameOfItem(block)} seed`);
  /** A material row's name: a worked material stays '???' until found (its name would give the next step away). */
  const materialName = (id: string, p: Player): string => (cellParents(id) && p.seen[id] === undefined ? '???' : nameOfItem(id));
  const drawWorks = (p: Player): void => {
    const prog = worksProgress(p.seen);
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${prog.found} / ${prog.total} found`), el('span', 'book-total', 'One seed works many blocks'));
    const rules = worksBox(p);
    head.replaceChildren(el('div', 'catalog-name', 'Block works'), line, el('div', 'panel-info', 'Splice a material seed with a work seed: mortar makes bricks, grit polishes, lichen grows moss, glaze glazes, whetstone carves, rock salt weathers. Madder, weld and woad dye plaster, planks, rugs, roof tiles and porcelain; two dye seeds mix a new colour.'), ...(rules ? [rules] : []));
    const out: HTMLElement[] = [];
    for (const g of worksGrids(p.seen)) {
      const box = el('div', 'book-works-family');
      box.appendChild(el('div', 'book-works-family-name', FAMILY_LABELS[g.family] ?? g.family));
      const table = el('div', 'book-works-grid');
      table.style.setProperty('--works', String(g.works.length));
      table.appendChild(el('div', 'book-works-corner', ''));
      for (const w of g.works) table.appendChild(el('div', 'book-works-col', WORK_LABELS[w] ?? w));
      for (const r of g.rows) {
        table.appendChild(el('div', 'book-works-row', materialName(r.material, p)));
        r.cells.forEach((c, i) => table.appendChild(c ? worksCell(c.id, c.found, WORK_LABELS[g.works[i]!] ?? g.works[i]!, p) : el('div', 'book-works-none', '')));
      }
      box.appendChild(table);
      out.push(box);
    }
    grid.replaceChildren(...out);
    mark(tab);
  };

  // ---------- RB3 THE JEWELS PAGE (shared jewels.ts jewelBook) ----------
  /** One card per jewel from day one: the silhouette until it was ever held, the recipe ALWAYS (the bench shows the same: nothing hidden). */
  const drawJewels = (p: Player): void => {
    const page = jewelBook(p.seen);
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${page.filter((e) => e.found).length} / ${page.length} set`), el('span', 'book-total', 'Set at the carpentry bench'));
    head.replaceChildren(el('div', 'catalog-name', 'Jewels'), line, el('div', 'panel-info', 'Tap a jewel to see which materials you need to craft it.'));
    grid.replaceChildren(
      ...page.map((e) => {
        const c = el('div', `book-card book-jewel${e.found ? '' : ' unseen'}`);
        c.appendChild(icon(materialIconUrl(e.id as MaterialId), e.found));
        const name = e.found ? rankName('div', 'book-name', e.name, e.id) : el('div', 'book-name', e.name);
        if (e.found) setRank(name, e.id, e.rank);
        // RB7: the Sevenfold's Hearthstar may be a Moonwell (`or`); its two settings are set first, each named with what it takes
        const recipe = e.inputs.map((x) => `${x.qty} ${nameOfItem(x.id)}${x.or ? ` or ${nameOfItem(x.or)}` : ''}`).join(', ');
        const settings = (e.settings ?? []).map((st) => ({ label: nameOfItem(st.id), value: st.inputs.map((x) => `${x.qty} ${nameOfItem(x.id)}`).join(', ') }));
        // RB10: a chased jewel's card says how many parts are in (also before it was ever set: the chase is the way there).
        c.append(name, el('div', `${e.found ? 'book-count' : 'book-sub'} book-status`, chaseOr(e.id, p, e.found ? 'Set' : 'Not set yet')));
        if (opts.collect?.chase() === e.id) c.classList.add('book-chased');
        tappable(c, `jewel:${e.id}`, () => [sheetHead(materialIconUrl(e.id as MaterialId), e.name, e.id, e.found ? e.rank : null), factList([{ label: 'Look', value: e.look }, { label: 'Set from', value: recipe }, ...settings, { label: 'Where', value: 'Carpentry bench' }]), ...collectBox(e.id, p)]);
        return c;
      }),
    );
    mark(tab);
  };

  // ---------- SURPRISE LADDER V7: the Finds page (shared bookFinds.ts, drawn by bookFindsView.ts); no percent, no reward ----------
  const drawFinds = (p: Player): void => {
    head.replaceChildren(el('div', 'catalog-name', 'Finds'), el('div', 'panel-info', FINDS_INFO));
    grid.replaceChildren(...findsSets(bookFinds(p), {
      icon,
      nameOf: nameOfItem,
      sheetHead: (url, name, seen) => sheetHead(url, name, name, null, seen),
      factList,
      // The sheet takes the lower half of the panel: the tapped cell scrolls clear of it.
      tappable(c, key, build) {
        tappable(c, key, build);
        c.addEventListener('click', () => c.scrollIntoView({ block: 'nearest' }));
      },
    }));
    mark(tab);
  };

  // ---------- THE CALM MINE: the Insects page (shared bugTypes.ts bugPage); its own page, no reward, not in the Book's percent ----------
  const drawInsects = (p: Player): void => {
    const page = bugPage(p.seen);
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${page.found} / ${page.total} netted`));
    head.replaceChildren(el('div', 'catalog-name', 'Insects'), line, el('div', 'panel-info', 'They live in the mine, never many at once. Tap one to net it. A Bug Jar shows it in your tavern.'));
    grid.replaceChildren(...page.rows.map(({ bug, count, firstSeenAt }) => {
      const found = firstSeenAt !== null;
      const url = materialIconUrl(bug.id);
      const c = el('div', `book-card${found ? '' : ' unseen'}`);
      const name = found ? rankName('div', 'book-name', bug.name, bug.id) : el('div', 'book-name', '???');
      if (found) setRank(name, bug.id, bug.rank);
      c.append(icon(url, found), name, el('div', `${found ? 'book-count' : 'book-sub'} book-status`, found ? `Netted ${count}` : bug.from === 1 ? 'From depth 1' : `From depth ${bug.from}`));
      tappable(c, `bug:${bug.id}`, () => [
        sheetHead(url, found ? bug.name : 'Not netted yet', bug.id, found ? bug.rank : null, found),
        factList([
          ...(found ? [{ label: 'Rank', value: RANK_NAMES[bug.rank] }, { label: 'Netted', value: String(count) }, { label: 'First', value: dateLabel(firstSeenAt) }, { label: 'In your bag', value: String(p.materials[bug.id] ?? 0) }] : []),
          { label: 'Lives', value: bug.home },
          { label: 'Netting it', value: bug.tip },
        ]),
      ]);
      return c;
    }));
    mark(tab);
  };

  const drawRegulars = (p: Player): void => {
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', `${regularsMet(p.seen)} / ${REGULARS.length} met`));
    head.replaceChildren(el('div', 'catalog-name', 'Regulars'), line, el('div', 'panel-info', 'Serve regulars their favourites to earn friendship, stories and keepsakes.'));
    grid.replaceChildren(...REGULARS.map((r) => regularCard(r, p)));
    mark(tab);
  };

  // ---------- LW13 BOOK OF THE LAND ----------
  /** A Land card: the house card (icon, name, ONE status line); grey "???" until found or seen. A grey card opens a sheet too (how to find it). */
  const landCard = (e: LandEntry, f: LandFacts): HTMLElement => {
    const found = landEntryFound(e, f).found;
    // BIG-LAND-4: a wild find shows its own block icon (it is a block in the bag); the other groups their group icon.
    const url = e.group === 'wild' ? iconUrl({ kind: 'material', id: e.id }) : pixelIconUrl(LAND_ICONS[e.group]);
    const c = el('div', `book-card book-land${found ? '' : ' unseen'}${e.counted ? '' : ' book-sighting'}${e.rare ? ' book-land-rare' : ''}`);
    c.appendChild(icon(url, found));
    c.append(el('div', 'book-name', found ? e.name : '???'), el('div', `${found ? 'book-count' : 'book-sub'} book-status`, landCardStatus(e, f)));
    tappable(c, e.key, () => [sheetHead(url, found ? e.name : '???', e.id, null), factList(landCardFacts(e, f))]);
    return c;
  };

  const drawLand = (): void => {
    const f = land;
    if (!f) {
      head.replaceChildren(el('div', 'catalog-name', LAND_TAB_NAME), el('div', 'panel-info', LAND_TAB_INFO));
      grid.replaceChildren();
      return mark(tab);
    }
    // BIG-LAND-4 (owner 18 Dec: no counters, no chores on the land): no 'n / N found' line, no ribbon, no milestone steps and no group
    // counts here. The tab is a found-first list (grey ??? until found or seen); the rules still compute the share (bookLand.ts).
    head.replaceChildren(el('div', 'catalog-name', LAND_TAB_NAME), el('div', 'panel-info', LAND_TAB_INFO));
    if (f.island === false) head.appendChild(el('div', 'panel-info', LAND_TAB_OLD_LAND));
    const order = landFoundFirst(landEntriesOf(f), f);
    const rows: HTMLElement[] = [];
    for (const g of LAND_GROUPS) {
      const cards = order.filter((e) => e.group === g).map((e) => landCard(e, f));
      if (cards.length === 0) continue;
      const title = el('div', 'book-group');
      title.append(el('span', 'book-group-name', LAND_GROUP_NAMES[g]));
      rows.push(title, ...cards);
    }
    grid.replaceChildren(...rows);
    mark(tab);
  };

  // ---------- TP2 TROPHIES ----------
  /** The Take button (44 px): never unfolds the row it sits in. */
  const takeButton = (r: TrophyRow): HTMLButtonElement => {
    const b = textButton('Take', () => opts.trophies?.take(r.id), 'trophy-take');
    b.title = `Take ${r.trophyName}`;
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', (ev) => ev.stopPropagation());
    return b;
  };
  /** The metal: a small square in its colour + the word (never colour alone). */
  const metalTag = (r: TrophyRow): HTMLElement => {
    const m = el('span', `trophy-metal metal-${r.metal}`);
    m.append(el('i'), el('span', '', trophyMetalWord(r.metal)));
    return m;
  };
  /** The unfolded part: the prize, the how-to line and the missing entries (??? until the Book knows them; a tap on a silhouette says where). */
  const trophyUnfold = (r: TrophyRow): HTMLElement => {
    const box = el('div', 'trophy-unfold');
    const prize = el('div', 'trophy-prize');
    prize.append(el('span', '', 'Prize: '), rankName('span', 'trophy-prize-name', r.trophyName, r.trophy));
    box.append(prize, el('div', 'trophy-hint', r.hint));
    if (r.feats) {
      const list = el('div', 'trophy-feats');
      for (const f of r.feats) {
        const line = el('div', `trophy-feat${f.have >= f.need ? ' done' : ''}`);
        line.append(el('span', '', f.label), el('span', 'trophy-count', f.have >= f.need ? 'Done' : `${f.have} / ${f.need}`));
        list.appendChild(line);
      }
      box.appendChild(list);
    }
    const set = getTrophySet(r.id);
    if (r.state !== 'locked' || !set || !trophyFacts) return box;
    const missing = trophyMissing(trophyFacts, set);
    const list = el('div', 'trophy-missing');
    for (const id of missing.slice(0, TROPHY_MISSING_SHOWN)) {
      const kind = trophyMemberKind(id);
      const label = trophyMemberLabel(id, trophyFacts.player.seen);
      const chip = el('div', `trophy-miss${label === '???' ? ' unknown' : ''}`);
      if (kind !== 'other') chip.append(icon(kind === 'enemy' ? enemyIconUrl(id) : iconUrl({ kind: kind === 'material' ? 'material' : 'furniture', id }), false));
      // D8 P2: the silhouette says it; the '???' stays only where there is no picture.
      if (kind === 'other' || label !== '???') chip.append(el('span', 'trophy-miss-name', label));
      if (kind !== 'other' && label === '???') {
        // The chip sits in an unfolded row, not in the grid: the sheet may cover it, so it scrolls clear.
        tappable(chip, `miss:${r.id}:${id}`, () => unfoundSheet(iconUrl({ kind, id }), kind, id, trophyFacts!.player));
        chip.addEventListener('click', () => chip.scrollIntoView({ block: 'nearest' }));
      }
      list.appendChild(chip);
    }
    if (missing.length > TROPHY_MISSING_SHOWN) list.appendChild(el('div', 'trophy-miss more', `+${missing.length - TROPHY_MISSING_SHOWN} more`));
    box.append(el('div', 'trophy-missing-title', `Still missing: ${missing.length}`), list);
    return box;
  };
  const trophyRow = (r: TrophyRow): HTMLElement[] => {
    const row = el('div', `trophy-row ${r.state} metal-${r.metal}`);
    const main = el('div', 'trophy-main');
    const sub = el('div', 'trophy-sub');
    sub.append(metalTag(r));
    const status = trophyStatus(r);
    if (status) sub.append(el('span', 'trophy-status', status));
    main.append(el('div', 'trophy-name', r.name), sub);
    if (r.state === 'locked' || r.state === 'ready') {
      const bar = el('div', 'skin-bar trophy-bar');
      const fill = el('i');
      fill.style.width = `${trophyPercent(r)}%`;
      bar.appendChild(fill);
      main.appendChild(bar);
    }
    const side = el('div', 'trophy-side');
    side.append(r.state === 'ready' ? takeButton(r) : el('span', 'trophy-count', r.state === 'later' ? '' : trophyCount(r)));
    row.append(icon(isMaterialId(r.trophy) ? iconUrl({ kind: 'material', id: r.trophy }) : furnitureIconUrl(r.trophy), r.state === 'taken'), main, side);
    const open = unfolded.has(r.id);
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.setAttribute('aria-expanded', String(open));
    // Unfold IN PLACE (no redraw): a redraw would detach the tapped row mid-click, and a click on a detached node reads as a tap
    // outside the panel (it closed the Book in the headless check).
    const toggle = (): void => {
      const next = row.nextElementSibling;
      if (unfolded.delete(r.id)) {
        if (next?.classList.contains('trophy-unfold')) next.remove();
      } else {
        unfolded.add(r.id);
        row.after(trophyUnfold(r));
      }
      row.setAttribute('aria-expanded', String(unfolded.has(r.id)));
    };
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', (ev) => {
      if (ev.target !== row || (ev.key !== 'Enter' && ev.key !== ' ')) return;
      ev.preventDefault();
      toggle();
    });
    return open ? [row, trophyUnfold(r)] : [row];
  };
  const drawTrophies = (): void => {
    const sets = trophyRows.filter((r) => r.kind === 'set');
    const barrels = trophyRows.filter((r) => r.kind === 'barrel');
    const line = el('div', 'book-progress');
    line.append(el('span', 'book-found', trophyHeadLine(trophyRows)), el('span', 'book-total', 'Pocket Barrels'));
    // The Pocket Barrel steps (5 / 10 / all): the house reward boxes; a ready one carries its own Take.
    const steps = el('div', 'book-rewards trophy-barrels');
    for (const b of barrels) {
      const box = el('div', `book-reward ${b.state}`);
      box.title = b.name;
      box.append(el('span', 'book-reward-step', barrelStepLabel(b)));
      if (b.state === 'ready') box.appendChild(takeButton(b));
      else box.appendChild(el('span', 'book-reward-gold', b.state === 'taken' ? 'Taken' : trophyCount(b)));
      steps.appendChild(box);
    }
    head.replaceChildren(el('div', 'catalog-name', 'Trophies'), line, steps, el('div', 'panel-info', 'Complete a set to earn its trophy. Tap a row to see what is missing.'));
    const showpieces = trophyRows.filter((r) => r.kind === 'showpiece');
    const title = (name: string): HTMLElement => {
      const t = el('div', 'book-group');
      t.append(el('span', 'book-group-name', name));
      return t;
    };
    grid.replaceChildren(title('Showpieces'), ...showpieces.flatMap(trophyRow), title('Sets'), ...sets.flatMap(trophyRow));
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
    grid.classList.toggle('trophy-list', tab === 'trophies');
    grid.classList.toggle('works-list', tab === 'works');
    grid.classList.toggle('finds-list', tab === 'finds');
    grid.classList.toggle('fish-list', tab === 'fish');
    if (tab === 'trophies') {
      drawTrophies();
      return keepSheet();
    }
    if (tab === 'works') {
      drawWorks(p);
      return keepSheet();
    }
    if (tab === 'jewels') {
      drawJewels(p);
      return keepSheet();
    }
    if (tab === 'finds') {
      drawFinds(p);
      return keepSheet();
    }
    if (tab === 'insects') {
      drawInsects(p);
      return keepSheet();
    }
    if (tab === 'regulars') {
      drawRegulars(p);
      return keepSheet();
    }
    if (tab === 'land') {
      drawLand();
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
    // THE FISH BOOK: its lines stand under the page, so the six fish fit a phone; the rewards come up only when one can be taken.
    const notes = tab === 'fish' ? el('div', 'fish-foot') : head;
    head.replaceChildren(el('div', 'catalog-name', BOOK_TAB_NAMES[tab]), line);
    (rewards.querySelector('.ready') ? head : notes).append(ribbon, rewards);
    // D-TR11: the best-of line(s) and the tab's stamps.
    const stamps = stampsLine(tabStamps(p.seen, tab));
    // BOOK WEIGH-IN (19 Dec): the Fish tab remembers the weekly weigh-ins in one calm line (none before the first).
    const weigh = tab === 'fish' ? weighInBookLine(p.seen) : null;
    // BOOK 19 DEC B: next week's weigh-in fish (Fish tab) and one calm line per elder met (Enemies tab; nothing before the first).
    const nextWeigh = tab === 'fish' ? weighInNextLine(p.seen, Date.now()) : null;
    const foes = tab === 'enemies' ? otherFoesLine(p.seen) : null; // foes without a card of their own
    const elders = tab === 'enemies' ? [...(foes ? [foes] : []), ...elderBookLines(p.seen)] : [];
    for (const t of [...bestOfLines(p, tab), ...(weigh ? [weigh] : []), ...(nextWeigh ? [nextWeigh] : []), ...elders, ...(stamps ? [stamps] : [])]) notes.appendChild(el('div', 'panel-info book-best', t));
    if (tab === 'splice' && prog.found === 0) head.appendChild(el('div', 'panel-info book-splice-hint', SPLICE_BOOK_HINT));
    if (tab === 'splice') head.appendChild(roadBox(p));
    const entries = bookFoundFirst(bookEntries(tab), p.seen, p.splicesFound);
    if (tab === 'fish') {
      const others = el('div', 'fish-others');
      others.append(...entries.filter((e) => !e.cm).map((e) => card(e, p)));
      grid.replaceChildren(...fishBook.page(entries, p), notes, el('div', 'book-group', 'Other catches'), others);
    } else if (tab === 'furniture') {
      // ITEM SETS: each in its own order with its own count (they never move the tab's percent), then everything else.
      const group = (name: string, count: string): HTMLElement => {
        const t = el('div', 'book-group');
        t.append(el('span', 'book-group-name', name), el('span', 'book-group-count', count));
        return t;
      };
      const sets = ITEM_SETS.flatMap((s) => [group(s.name, `${setFound(s, p.seen)} / ${s.pieces.length}`), ...s.pieces.map((id) => card(entries.find((e) => e.id === id)!, p))]);
      grid.replaceChildren(...sets, group('All furniture', `${prog.found} / ${prog.total}`), ...entries.filter((e) => !itemSetOf(e.id)).map((e) => card(e, p)));
    } else grid.replaceChildren(...entries.map((e) => (e.kind === 'recipe' ? recipeCard(e, p) : card(e, p))));
    // S-10: the round medal on a card was unexplained; a legend line says what it is (only when a card has one).
    if (grid.querySelector('.book-seal')) notes.appendChild(el('div', 'panel-info book-legend', 'Collect more of an item to earn bronze, silver or gold medals.'));
    mark(tab);
    keepSheet();
  };

  const mark = tabBar(
    shell.tabs,
    // TESTER 19 DEC R3 L2: Jewels right after Blocks (at the end of the row it sat far off a phone screen).
    ([...BOOK_TABS.flatMap((t): (readonly [BookView, IconName, string])[] => (t === 'blocks' ? [[t, TAB_ICONS[t], BOOK_TAB_NAMES[t]], ['jewels', 'gem-small', 'Jewels'], ...(bookFinds({ seen: {}, wardrobe: {} }).length > 0 ? [['finds', 'surprise_chest_gold', 'Finds'] as const] : []), ['insects', 'insect', 'Insects']] : [[t, TAB_ICONS[t], BOOK_TAB_NAMES[t]]])), ...(opts.land ? [['land', 'map', LAND_TAB_NAME] as const] : []), ...(opts.trophies ? [['trophies', 'level', 'Trophies'] as const] : []), ['works', 'board', 'Block works'] as const, ['regulars', 'heart', 'Regulars'] as const] as (readonly [BookView, IconName, string])[]).map(([id, icon, label]) => [id, icon, label, TAB_ITEMS[id]] as const),
    (t) => {
      tab = t;
      closeSheet();
      fishBook.close();
      unfolded.clear();
      shell.body.scrollTop = 0;
      draw();
    },
  );

  return {
    el: shell.el,
    refresh(p, justOpened = false) {
      if (justOpened) {
        fresh = new Set(newEntries(p.seen, p.bookOpenedAt));
        fishBook.opened(p);
      }
      if (justOpened || player?.id !== p.id) sheet.querySelector('.mix-check')?.removeAttribute('open');
      planned = player && player.id === p.id ? planned.filter(k => p.splicesFound.includes(k)) : [];
      player = p;
      draw();
    },
    showDiscovery(key, idea = null) {
      const target = player && discoverySheet(key, player);
      if (!target) return;
      const made = knownMixes([key])[0]?.result;
      told = idea && made ? { seed: made, idea } : null;
      closeSheet();
      tab = 'splice';
      unfolded.clear();
      draw();
      showSheet(target);
      sheet.scrollTop = 0;
      cards.get(target)?.scrollIntoView({ block: 'start' });
      sheet.querySelector<HTMLButtonElement>('.book-sheet-close')?.focus({ preventScroll: true });
    },
    showItem(id) {
      const page = player && bookPageOf(id);
      if (!page) return;
      closeSheet();
      tab = page.tab;
      unfolded.clear();
      draw();
      if (page.tab === 'fish') fishBook.open(page.key);
      showSheet(page.key);
      sheet.scrollTop = 0;
      cards.get(page.key)?.scrollIntoView({ block: 'start' });
      sheet.querySelector<HTMLButtonElement>('.book-sheet-close')?.focus({ preventScroll: true });
    },
    setLand(facts) {
      land = facts;
    },
    setTrophies(rows, facts) {
      trophyRows = rows;
      trophyFacts = facts;
      if (tab === 'trophies' && player) draw();
    },
  };
}
