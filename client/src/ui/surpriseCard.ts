// THE SURPRISE LADDER CARD (V2; vault 03 Ontwerp/Verrassingsladder.md section 1 'De kaart' and rule 4 'Kansenblad'): one Lantern Dark
// panel at the bottom, above the hotbar and the orders: what came out (rank edge, NEW dot, Spare), one set line, and Odds one tap
// further. Words and rows: surpriseCardText.ts (pure); odds: the shared oddsSheet (the same data as the roll). No rules here, nothing is
// granted here. It takes no focus and blocks nothing beside itself; it leaves by itself unless the player touches it or opens the odds.
import './surpriseCard.css';
import { containerSheet, getClothing, oddsSheet, type SurpriseCarrier, type SurpriseLoot, type SurpriseMode, type SurpriseTier, type TierOdds } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { cardFoot, tileRow } from './runCard.ts';
import { rarityNameEl } from './rarityName.ts';
import { cardLane, cardLines, cardStayMs, containerTitle, contentRows, type HadBefore, type LaneBox, mergeLoot, setLine, sheetTiers, TIER_WORD, tierRows } from './surpriseCardText.ts';

/** One opened container as a mode hands it over (the rules already rolled it). */
export interface OpenedSurprise {
  mode: SurpriseMode;
  tier: SurpriseTier;
  carrier: SurpriseCarrier;
  theme: string;
  loot: readonly SurpriseLoot[];
  /** Tier odds of this source in percent; null = the tier was fixed (night crate, splice milestone). */
  odds: TierOdds | null;
  /** What the player had BEFORE this container. */
  had: HadBefore;
  /** Clothing ids owned before (a diamond gives a piece you still miss). */
  owned?: ReadonlySet<string>;
  /** The first container of a mode has fixed contents: the odds sheet says so. */
  first?: boolean;
  /** Crypt: every counted chest opened = one extra floor roll. */
  extraFloorRoll?: boolean;
}

export interface SurpriseCardHooks {
  ui: HTMLElement;
  nameOf(id: string): string;
  /** A picture url, or null (a set piece without a model yet shows its first letter). */
  iconOf(id: string): string | null;
  /** In a run: one title line and a row of icons, so the card never covers the avatar (Odds opens the full card). */
  compact?(): boolean;
}

export interface SurpriseCard {
  /** The first one gives the title, the others ("+2 more") came along closed. */
  show(all: readonly OpenedSurprise[]): void;
  /** Every frame while it shows: `hold` (a pour, a fight, another panel) hides it and stops its clock. */
  update(now: number, hold: boolean): void;
  close(): void;
  readonly shown: boolean;
}

/** Everything the card must not cover (measured, so a new row height never needs a number here). */
const AROUND = '.mine3d-top, .hotbar, .orders-strip, .orders-strip button, .door-offer3d, .undo-chip3d, .toast, .fb3d button, .hud3d-col button, .hud3d-info, .hud3d-top button, .run-bar, .g2, .supply3d';
const MEASURE_MS = 250;
const LATER = 'Kept safe for you. Wearing it comes in a later update.';

export function createSurpriseCard(h: SurpriseCardHooks): SurpriseCard {
  let box: HTMLElement | null = null;
  let left = 0;
  let last = 0;
  let measured = -Infinity;
  let pinned = false;

  const icon = (id: string, name: string): HTMLElement => {
    const cell = el('span', 'sc-icon');
    const url = h.iconOf(id);
    if (url) {
      const img = el('img');
      img.src = url;
      img.alt = '';
      cell.append(img);
    } else cell.textContent = name.charAt(0);
    return cell;
  };

  const small = (): boolean => h.compact?.() ?? false;

  const lootView = (all: readonly OpenedSurprise[], odds: () => void): HTMLElement[] => {
    const main = all[0]!;
    const loot = mergeLoot(all.map((o) => o.loot));
    // R22-FIGHT-7: the crypt's chest reads like its stairs and end cards: pictures in a row, one line, one wide button.
    if (main.mode === 'crypt' && !small()) {
      const lines = cardLines(loot, main.had, h.nameOf);
      const tiles = tileRow(lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty, rank: l.rank, url: h.iconOf(l.id), ...(l.isNew ? { tag: 'NEW' as const } : l.spare ? { tag: 'Spare' as const } : {}) })));
      const set = el('span', 'sc-set', setLine(main.theme, (id) => main.had.owned(id), loot) ?? '');
      const later = loot.some((l) => l.kind === 'set' && !getClothing(l.item)) ? [el('div', 'sc-note', LATER)] : [];
      return [tiles, ...later, cardFoot('', [set, textButton('Odds', odds, 'sc-btn')], textButton('Done', close, 'primary'))];
    }
    const list = el('ul', 'sc-list');
    for (const l of cardLines(loot, main.had, h.nameOf)) {
      const row = el('li', 'sc-row');
      row.style.setProperty('--rank', l.color);
      row.dataset.rank = l.rank;
      row.dataset.kind = l.kind;
      row.title = l.name;
      row.append(icon(l.id, l.name), rarityNameEl(l.name, l.rank));
      if (l.isNew) row.append(el('span', 'sc-tag sc-new', 'NEW'));
      else if (l.spare) row.append(el('span', 'sc-tag', 'Spare'));
      row.append(el('span', 'sc-qty', `x${l.qty}`));
      list.append(row);
    }
    // V6 adds the set pieces to clothing.json; until then a found one waits in the wardrobe and says so.
    if (loot.some((l) => l.kind === 'set' && !getClothing(l.item))) list.append(el('li', 'sc-note', LATER));
    const foot = el('div', 'sc-foot');
    foot.append(el('span', 'sc-set', setLine(main.theme, (id) => main.had.owned(id), loot) ?? ''), textButton('Odds', odds, 'sc-btn'));
    return [list, foot];
  };

  const oddsView = (all: readonly OpenedSurprise[], back: () => void): HTMLElement[] => {
    const scroll = el('div', 'sc-list');
    const kinds = all.filter((o, i) => all.findIndex((p) => p.mode === o.mode && p.carrier === o.carrier && (p.odds ?? p.tier) === (o.odds ?? o.tier)) === i);
    for (const o of kinds) {
      const opts = { ...(o.owned ? { owned: o.owned } : {}), ...(o.extraFloorRoll ? { extraFloorRoll: true } : {}) };
      const sheet = o.odds ? oddsSheet(o.mode, o.odds, opts) : null;
      if (kinds.length > 1) scroll.append(el('div', 'sc-note', containerTitle(o.tier, o.carrier)));
      if (o.first) scroll.append(el('div', 'sc-note', 'Your first one always holds the same things.'));
      const tabs = el('div', 'sc-tiers');
      const rows = el('ul', 'sc-odds');
      const tiers = tierRows(sheet, o.tier);
      const buttons = new Map<SurpriseTier, HTMLButtonElement>();
      const pick = (t: SurpriseTier): void => {
        for (const [k, b] of buttons) b.setAttribute('aria-pressed', String(k === t));
        rows.replaceChildren(...contentRows(sheet ? sheet.contents[t] : containerSheet(o.mode, t, opts), h.nameOf).map((r) => {
          const li = el('li', 'sc-row');
          li.style.setProperty('--rank', r.color);
          li.dataset.rank = r.rank;
          li.append(icon(r.id, r.name), rarityNameEl(r.name, r.rank), el('span', 'sc-many', r.qty === '1' ? '' : r.qty), el('span', 'sc-qty', r.chance));
          return li;
        }));
      };
      for (const t of sheetTiers(sheet, o.tier)) {
        const b = textButton('', () => pick(t), 'sc-tier');
        b.style.setProperty('--rank', tiers.find((r) => r.tier === t)!.color);
        b.append(el('span', '', TIER_WORD[t]), el('span', 'sc-chance', tiers.find((r) => r.tier === t)!.chance));
        buttons.set(t, b);
        tabs.append(b);
      }
      pick(buttons.has(o.tier) ? o.tier : [...buttons.keys()][0]!);
      scroll.append(tabs, rows);
    }
    const foot = el('div', 'sc-foot');
    foot.append(el('span', 'sc-set', 'Chance to be inside'), textButton('Back', back, 'sc-btn'));
    return [scroll, foot];
  };

  const place = (): void => {
    if (!box) return;
    const w = box.offsetWidth;
    const mid = window.innerWidth / 2;
    const boxes: LaneBox[] = [];
    for (const n of h.ui.querySelectorAll<HTMLElement>(AROUND)) if (!box.contains(n)) boxes.push(n.getBoundingClientRect());
    const lane = cardLane(window.innerHeight, { left: mid - w / 2, right: mid + w / 2 }, boxes);
    box.style.setProperty('--sc-bottom', `${Math.round(lane.bottom)}px`);
    box.style.setProperty('--sc-max', `${Math.round(lane.maxH)}px`);
  };

  const close = (): void => {
    box?.remove();
    box = null;
    window.removeEventListener('keydown', onKey, true);
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !box || box.hidden) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }

  return {
    show(all): void {
      close();
      const main = all[0];
      if (!main) return;
      const b = el('section', 'ui-panel surprise-card');
      const title = containerTitle(main.tier, main.carrier);
      b.setAttribute('role', 'status');
      b.setAttribute('aria-label', title);
      b.dataset.tier = main.tier;
      const head = el('div', 'sc-title', title);
      if (all.length > 1) head.append(el('span', 'sc-more', ` +${all.length - 1} more`));
      const x = textButton('✗', close, 'panel-close');
      x.setAttribute('aria-label', 'Close');
      const body = el('div', 'sc-body');
      const view = (parts: HTMLElement[], compact: boolean): void => {
        b.classList.toggle('sc-compact', compact);
        body.replaceChildren(...parts);
        measured = -Infinity;
      };
      const loot = (): void => view(lootView(all, odds), small());
      const odds = (): void => view(oddsView(all, loot), false);
      loot();
      b.append(head, x, body);
      b.addEventListener('pointerdown', () => (pinned = true));
      b.addEventListener('focusin', () => (pinned = true));
      h.ui.append(b);
      box = b;
      pinned = false;
      left = cardStayMs(mergeLoot(all.map((o) => o.loot)).length);
      last = 0;
      measured = -Infinity;
      place();
      window.addEventListener('keydown', onKey, true);
    },
    update(now, hold): void {
      if (!box) return;
      const dt = last > 0 ? Math.min(100, now - last) : 0;
      last = now;
      if (box.hidden !== hold) {
        box.hidden = hold;
        measured = -Infinity;
      }
      if (hold) return;
      if (now - measured > MEASURE_MS) {
        measured = now;
        place();
      }
      if (!pinned) left -= dt;
      if (left <= 0) close();
    },
    close,
    get shown(): boolean {
      return box !== null;
    },
  };
}
