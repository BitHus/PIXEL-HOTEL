// THE CARD OF A CLOSED POUCH OR CHEST (SAVE 95, owner 1 Jan 2027: the player opens it out of the bag whenever they like). Closed: its picture and
// every chance, read from the same tables as the roll (shared containerSheet). Open: a short shake, then what came out; the main button stays on one
// spot, so a row of finds opens with the same thumb. It asks the GameAPI to open and grants nothing itself. A run stands still behind it.
import './surpriseCard.css';
import './findCard.css';
import { containerSheet, firstSurprise, type FindStack, type OpenedFind, plainSheet, type SurpriseTier } from '@pixel-hotel/shared';
import { holdWorld } from './confirmBuy.ts';
import { el, onShadeTap, textButton } from './dom.ts';
import { type IconName, pixelIconUrl } from './pixelIcons.ts';
import { rarityNameEl } from './rarityName.ts';
import { cardLines, contentRows, mergeLoot, setLine } from './surpriseCardText.ts';

export const findIconUrl = (s: Pick<FindStack, 'carrier' | 'tier'>): string => pixelIconUrl(`surprise_${s.carrier}_${s.tier}` as IconName);

export interface FindCardHooks {
  ui: HTMLElement;
  /** What is closed in the bag now, best first. */
  stacks(): readonly FindStack[];
  /** Opens these through the GameAPI and brings the bag up to date; empty = refused (they are still in the bag). */
  open(ids: number[]): Promise<readonly OpenedFind[]>;
  /** Finds the crypt run going on still holds: they open when it is over. */
  held(): ReadonlySet<number>;
  /** Clothing ids the player owns (a diamond gives a piece you still miss). */
  owned(): ReadonlySet<string>;
  nameOf(id: string): string;
  iconOf(id: string): string | null;
  reduced(): boolean;
  sound(tier: SurpriseTier): void;
}

/** The chances on the closed card; the first ever holds fixed things. Pure. */
export function findOdds(s: FindStack, owned: ReadonlySet<string>, nameOf: (id: string) => string) {
  const lines = s.plain
    ? plainSheet(s.plain, { extra: s.extra, spore: s.spore === true })
    : s.first
    ? firstSurprise(s.source!.mode).loot.map((l) => ({ item: l.item, p: 1, mean: l.qty, min: l.qty, max: l.qty }))
    : containerSheet(s.source!.mode, s.tier, { owned, ...(s.extra ? { extraFloorRoll: true } : {}) });
  return contentRows(lines, nameOf);
}

/** What was NEW or a spare in a row of openings: judged against the bag from before the first one that held it. Pure. */
export function hadBefore(opened: readonly OpenedFind[]) {
  const first = (id: string): OpenedFind | undefined => opened.find((o) => o.loot.some((l) => l.item === id));
  return { seen: (id: string): boolean => first(id)?.seenBefore.includes(id) ?? true, owned: (id: string): boolean => first(id)?.ownedBefore.includes(id) ?? false };
}

/** The ids of a stack that can be opened now. Pure. */
export const openable = (s: FindStack, held: ReadonlySet<number>): number[] => s.ids.filter((id) => !held.has(id));

const SHAKE_MS = 420;
let closeOpen: (() => void) | null = null;

export function openFindCard(h: FindCardHooks, key: string): void {
  closeOpen?.();
  if (!h.stacks().some((s) => s.key === key)) return;
  const back = document.activeElement as HTMLElement | null;
  const release = holdWorld();
  const shade = el('div', 'confirm-shade');
  const box = el('section', 'ui-panel surprise-card find-card');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const head = el('div', 'sc-title');
  const pic = el('img', 'fc-pic');
  pic.alt = '';
  const body = el('div', 'sc-body');
  const close = (): void => {
    if (closeOpen !== close) return;
    closeOpen = null;
    window.removeEventListener('keydown', onKey, true);
    shade.remove();
    release();
    back?.focus({ preventScroll: true });
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Tab' || ((e.key === 'Enter' || e.key === ' ') && box.contains(e.target as Node))) return e.stopPropagation();
    // No game key works behind the card.
    e.stopImmediatePropagation();
    if (e.key !== 'Escape') return;
    e.preventDefault();
    close();
  }
  const x = textButton('✗', close, 'panel-close');
  x.setAttribute('aria-label', 'Close');
  box.append(head, x, pic, body);
  shade.append(box);
  onShadeTap(shade, () => close());

  let busy = false;
  const row = (id: string, name: string, rank: Parameters<typeof rarityNameEl>[1], color: string, ...rest: HTMLElement[]): HTMLElement => {
    const li = el('li', 'sc-row');
    li.style.setProperty('--rank', color);
    li.dataset.rank = rank;
    const cell = el('span', 'sc-icon');
    const url = h.iconOf(id);
    if (url) {
      const img = el('img');
      img.src = url;
      img.alt = '';
      cell.append(img);
    } else cell.textContent = name.charAt(0);
    li.append(cell, rarityNameEl(name, rank), ...rest);
    return li;
  };
  const show = (title: string, tier: SurpriseTier, parts: HTMLElement[], foot: HTMLElement[]): void => {
    head.textContent = title;
    box.setAttribute('aria-label', title);
    box.dataset.tier = tier;
    const bar = el('div', 'fc-foot');
    bar.append(...foot);
    body.replaceChildren(...parts, bar);
    foot.at(-1)?.focus({ preventScroll: true });
  };

  const closed = (s: FindStack): void => {
    box.classList.remove('fc-opened');
    pic.src = findIconUrl(s);
    const n = s.ids.length;
    const can = openable(s, h.held());
    const list = el('ul', 'sc-list');
    for (const r of findOdds(s, h.owned(), h.nameOf)) list.append(row(r.id, r.name, r.rank, r.color, el('span', 'sc-many', r.qty === '1' ? '' : r.qty), el('span', 'sc-qty', r.chance)));
    const note = s.first ? 'Your first one always holds the same things.' : 'Chance to be inside';
    const shut = el('div', 'sc-note fc-note', 'Opens when this run is over. Abandon, and it stays behind.');
    show(s.name, s.tier, [...(can.length === 0 ? [shut] : []), el('div', 'sc-note fc-note', n > 1 ? `${n} in your bag. ${note}` : note), list], can.length === 0 ? [textButton('Close', close, 'primary fc-main')] : [
      ...(can.length > 1 ? [textButton(`Open all ${can.length}`, () => void openNow(s, can), 'sc-btn')] : []),
      textButton('Open', () => void openNow(s, can.slice(0, 1)), 'primary fc-main'),
    ]);
  };

  async function openNow(s: FindStack, ids: number[]): Promise<void> {
    if (busy) return;
    busy = true;
    box.classList.remove('fc-opened');
    pic.src = findIconUrl(s);
    box.classList.add('fc-shake');
    for (const b of body.querySelectorAll('button')) b.disabled = true;
    const wait = h.reduced() ? 0 : SHAKE_MS;
    const [opened] = await Promise.all([h.open(ids).catch(() => []), new Promise((ok) => window.setTimeout(ok, wait))]);
    busy = false;
    box.classList.remove('fc-shake');
    if (closeOpen !== close) return; // closed meanwhile: it is in the bag
    if (opened.length === 0) {
      const still = h.stacks().find((o) => o.key === s.key);
      return still ? closed(still) : close();
    }
    h.sound(s.tier);
    box.classList.add('fc-opened');
    const had = hadBefore(opened);
    const loot = mergeLoot(opened.map((o) => o.loot));
    const list = el('ul', 'sc-list');
    cardLines(loot, had, h.nameOf).forEach((l, i) => {
      const tag = l.isNew ? [el('span', 'sc-tag sc-new', 'NEW')] : l.spare ? [el('span', 'sc-tag', 'Spare')] : [];
      const li = row(l.id, l.name, l.rank, l.color, ...tag, el('span', 'sc-qty', `x${l.qty}`));
      li.style.setProperty('--i', String(Math.min(i, 8)));
      list.append(li);
    });
    const before = opened[0]!.ownedBefore;
    const set = s.source && setLine(s.source.theme, (id) => before.includes(id), loot);
    const rest = h.stacks().map((o) => ({ ...o, ids: openable(o, h.held()) })).filter((o) => o.ids.length > 0);
    const same = rest.find((o) => o.key === s.key);
    const next = same ?? rest[0];
    show(opened.length > 1 ? `${opened.length} opened` : s.name, s.tier, [el('div', 'sc-note fc-note', set ? `In your bag now. ${set}` : 'In your bag now.'), list], [
      textButton(next ? 'Done' : 'Close', close, next ? 'sc-btn' : 'primary fc-main'),
      // The same kind again: its chances were just on screen. Another kind shows its own chances first.
      ...(same ? [textButton(`Open next (${same.ids.length})`, () => void openNow(same, same.ids.slice(0, 1)), 'primary fc-main')] : next ? [textButton('Next one', () => closed(next), 'primary fc-main')] : []),
    ]);
  }

  closeOpen = close;
  h.ui.append(shade);
  window.addEventListener('keydown', onKey, true);
  closed(h.stacks().find((s) => s.key === key)!);
}
