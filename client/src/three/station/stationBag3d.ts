// SLOT + BAG (owner 26 Dec: "you see your inventory at the bottom, you tap something and it goes in if it can"): the ONE way to put a finished
// thing into a station. The station's slots float over it, your own bag slides up from the bottom. A tap on an item puts in as much as fits and it
// starts at once; a hold fills every slot that takes it; a tap on a filled slot takes it back. What does not belong here is dimmed, and a tap on it
// says why in one line. Used by the taps (tavernPanels.ts) and the ageing casks (casks3d.ts). No rules here: stationFit.ts plans, the GameAPI does.
// (Choosing a recipe stays its own panel: brewing and cooking take their ingredients from the bag by themselves.)
import type { Inventory } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { bagIcon } from '../game/inventoryDrawer3d.ts';
import { inventoryEntries, type InvEntry } from '../game/inventoryModel3d.ts';
import { reducedMotion } from '../kit.ts';
import { el, textButton } from '../../ui/dom.ts';
import { buildSlot } from '../../ui/slot.ts';
import { fitsFirst, type Fit } from './stationFit.ts';
import './stationBag3d.css';

/** One slot of the station as it shows now. */
export interface StationSlot {
  slot: number;
  /** null = empty. */
  icon: string | null;
  name: string;
  count: number;
  /** One short line under it ('Vintage in 2 h'). */
  note?: string;
  /** 0..1: a bar under the picture. */
  progress?: number;
  /** As good as it gets here: a gold rim. */
  done?: boolean;
}

export interface StationBagHooks {
  /** For the guide and the tests: data-station. */
  id: string;
  title(): string;
  inventory(): Inventory;
  slots(): StationSlot[];
  /** What one tap (or a hold: `all`) would put where. `picked` = the empty slot the player tapped. */
  fit(id: string, have: number, all: boolean, picked: number | null): Fit;
  put(id: string, slot: number, qty: number): Promise<boolean>;
  take(slot: number): Promise<unknown>;
  /** A hold on a filled slot (a sip from a cask). */
  hold?(slot: number): void;
  /** Said when nothing in the bag belongs here, with one step to get something. */
  need?(): { line: string; label?: string; run?(): void } | null;
  /** Small buttons in the head ('All casks'); null = not now. */
  extra?(): { label: string; run(): void } | null;
  /** The station on screen (CSS px): the slots stand over it. */
  anchor(): { x: number; y: number } | null;
}

export interface StationBag {
  readonly el: HTMLElement;
  /** Before showing: `slot` = the slot under the finger. */
  open(slot?: number | null): void;
  /** Anything changed. */
  update(): void;
  /** Every frame while open: the slots follow the station. */
  frame(): void;
}

const HOLD_MS = 380;
const FLY_MS = 240;
const LINE_MS = 2600;

export function createStationBag(ui: HTMLElement, h: StationBagHooks): StationBag {
  const root = el('div', 'station-bag');
  root.dataset.station = h.id;
  root.setAttribute('role', 'dialog');
  const slotsEl = el('div', 'sb-slots');
  const sheet = el('div', 'ui-panel panel-frame sb-sheet');
  const head = el('div', 'sb-head');
  const title = el('h2', 'sb-title');
  const more = el('span', 'sb-more');
  head.append(title, more);
  const line = el('div', 'sb-line');
  line.setAttribute('role', 'status');
  const grid = el('div', 'inv3d-grid sb-grid');
  sheet.append(head, line, grid);
  root.append(slotsEl, sheet);
  ui.append(root);

  let picked: number | null = null;
  let drawn = '';
  let flying = 0;
  let said = '';
  let saidTimer = 0;
  let entries: InvEntry[] = [];

  const lineText = (): { line: string; label?: string; run?(): void } => {
    if (said) return { line: said };
    if (entries.some((e) => fits(e))) return { line: 'Tap a drink to fill up. Tap a slot to take it back.' };
    return h.need?.() ?? { line: 'Nothing in your bag goes in here.' };
  };
  const say = (text: string): void => {
    said = text;
    window.clearTimeout(saidTimer);
    saidTimer = window.setTimeout(() => {
      said = '';
      update();
    }, LINE_MS);
    update();
  };
  const fits = (e: InvEntry): boolean => e.kind === 'material' && h.fit(e.id, e.count, false, picked).puts.length > 0;

  function update(): void {
    if (flying > 0) return; // the picture lands first, then the numbers change
    const slots = h.slots();
    if (picked !== null && !slots.some((s) => s.slot === picked && s.icon === null)) picked = null;
    const all = inventoryEntries(h.inventory());
    entries = fitsFirst(all, fits);
    const lit = entries.filter(fits).length;
    const l = lineText();
    const extra = h.extra?.() ?? null;
    const key = JSON.stringify([h.title(), slots, picked, lit, entries.map((e) => [e.id, e.count]), l.line, l.label, extra?.label]);
    if (key === drawn) return;
    drawn = key;
    title.textContent = h.title();
    root.setAttribute('aria-label', h.title());
    more.replaceChildren(...(extra ? [textButton(extra.label, () => h.extra?.()?.run())] : []));
    line.replaceChildren(el('span', '', l.line), ...(l.label && l.run ? [textButton(l.label, () => lineText().run?.(), 'primary sb-need')] : []));
    slotsEl.replaceChildren(
      ...slots.map((s) => {
        const b = buildSlot({ cls: `sb-slot${s.done ? ' done' : ''}${s.slot === picked ? ' on' : ''}`, icon: s.icon, count: s.count, alwaysCount: true, label: s.icon ? `${s.count} ${s.name}. ${s.note ?? ''} Tap to take it back` : 'Empty: tap a drink in your bag' });
        b.dataset.slot = String(s.slot);
        if (!s.icon) b.append(el('span', 'sb-plus', '+'));
        if (s.progress !== undefined && s.icon) {
          const bar = el('span', 'sb-bar');
          bar.style.setProperty('--p', `${Math.round(s.progress * 100)}%`);
          b.append(bar);
        }
        const cell = el('div', 'sb-cell');
        cell.append(b, ...(s.note ? [el('span', 'sb-note', s.note)] : []));
        return cell;
      }),
    );
    const top = grid.scrollTop;
    grid.replaceChildren(
      ...entries.map((e, i) => {
        const b = buildSlot({ cls: `inv3d-cell sb-item ${i < lit ? 'fits' : 'dim'}`, icon: bagIcon(e), rank: e.rank, count: e.count, alwaysCount: true, name: e.name });
        b.dataset.id = e.id;
        b.setAttribute('aria-disabled', String(i >= lit));
        return b;
      }),
    );
    grid.scrollTop = top;
  }

  /** The picture flies from one box to the other; the numbers wait for it. */
  const fly = (src: string, from: DOMRect, to: DOMRect): Promise<void> => {
    if (reducedMotion() || typeof document.body.animate !== 'function') return Promise.resolve();
    const img = el('img', 'sb-fly');
    img.src = src;
    img.alt = '';
    root.append(img);
    const at = (r: DOMRect): [number, number] => [r.left + r.width / 2 - 22, r.top + r.height / 2 - 22];
    const [[ax, ay], [bx, by]] = [at(from), at(to)];
    const lift = Math.min(ay, by) - 36;
    flying++;
    const done = img.animate(
      [
        { transform: `translate(${ax}px, ${ay}px) scale(1)` },
        { transform: `translate(${(ax + bx) / 2}px, ${lift}px) scale(1.25)`, offset: 0.55 },
        { transform: `translate(${bx}px, ${by}px) scale(0.9)` },
      ],
      { duration: FLY_MS, easing: 'ease-in-out' },
    ).finished;
    return done.then(() => {}, () => {}).then(() => {
      img.remove();
      flying--;
    });
  };
  const slotEl = (slot: number): HTMLElement | null => slotsEl.querySelector(`[data-slot="${slot}"]`);
  const pop = (slot: number): void => {
    const b = slotEl(slot);
    b?.classList.remove('pop');
    void b?.offsetWidth;
    b?.classList.add('pop');
  };

  async function putIn(id: string, all: boolean, cell: HTMLElement): Promise<void> {
    const have = entries.find((e) => e.id === id && e.kind === 'material')?.count ?? 0;
    const plan = h.fit(id, have, all, picked);
    if (plan.why !== undefined) {
      cell.classList.remove('no');
      void cell.offsetWidth;
      cell.classList.add('no');
      return say(plan.why);
    }
    const src = cell.querySelector('img')?.src ?? '';
    const from = cell.getBoundingClientRect();
    haptic('tap');
    audio3d.sfx('click');
    said = '';
    picked = null;
    const flights = plan.puts.map((p) => {
      const to = slotEl(p.slot)?.getBoundingClientRect();
      return to ? fly(src, from, to) : Promise.resolve();
    });
    const ok: number[] = [];
    for (const p of plan.puts) if (await h.put(id, p.slot, p.qty)) ok.push(p.slot);
    await Promise.all(flights);
    update();
    ok.forEach(pop);
    if (ok.length < plan.puts.length) say('That did not fit.');
  }

  async function takeOut(slot: number): Promise<void> {
    const b = slotEl(slot);
    const src = b?.querySelector('img')?.src;
    if (!b || !src) {
      picked = picked === slot ? null : slot;
      return update();
    }
    haptic('tap');
    audio3d.sfx('click');
    const g = grid.getBoundingClientRect();
    const flight = fly(src, b.getBoundingClientRect(), new DOMRect(g.left + 4, g.top + 4, 48, 48));
    await h.take(slot);
    await flight;
    update();
  }

  // A tap and a hold on the items: the press is judged here, so a scroll of the grid is neither.
  let press: { id: string; x: number; y: number; timer: number; held: boolean } | null = null;
  const itemAt = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-item');
  const drop = (): void => {
    if (press) window.clearTimeout(press.timer);
    press = null;
  };
  let heldAt = 0;
  grid.addEventListener('pointerdown', (e) => {
    const cell = itemAt(e);
    drop();
    if (!cell || e.button !== 0) return;
    const p = { id: cell.dataset.id!, x: e.clientX, y: e.clientY, held: false, timer: 0 };
    p.timer = window.setTimeout(() => {
      p.held = true;
      heldAt = performance.now();
      void putIn(p.id, true, cell);
    }, HOLD_MS);
    press = p;
  });
  grid.addEventListener('pointermove', (e) => press && !press.held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && drop());
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) grid.addEventListener(t, () => {
    if (press?.held) heldAt = performance.now();
    drop();
  });
  grid.addEventListener('scroll', drop, { passive: true });
  grid.addEventListener('click', (e) => {
    const cell = itemAt(e);
    if (cell && performance.now() - heldAt > 60) void putIn(cell.dataset.id!, false, cell);
  });
  let slotTimer = 0;
  let slotHeld = false;
  const slotUnder = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-slot');
  slotsEl.addEventListener('pointerdown', (e) => {
    slotHeld = false;
    const b = slotUnder(e);
    if (!b || !h.hold || b.classList.contains('empty')) return;
    slotTimer = window.setTimeout(() => {
      slotHeld = true;
      h.hold?.(Number(b.dataset.slot));
    }, HOLD_MS);
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) slotsEl.addEventListener(t, () => window.clearTimeout(slotTimer));
  slotsEl.addEventListener('click', (e) => {
    const b = slotUnder(e);
    if (b && !slotHeld) void takeOut(Number(b.dataset.slot));
  });

  const frame = (): void => {
    if (root.hidden) return;
    const at = h.anchor() ?? { x: innerWidth / 2, y: innerHeight * 0.35 };
    const [w, hh] = [slotsEl.offsetWidth, slotsEl.offsetHeight];
    const low = sheet.getBoundingClientRect().top - hh - 14;
    const x = Math.max(8, Math.min(innerWidth - w - 8, at.x - w / 2));
    const y = Math.max(64, Math.min(low, at.y - hh - 14));
    slotsEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    slotsEl.style.setProperty('--tail', `${Math.round(Math.max(18, Math.min(w - 18, at.x - x)))}px`);
  };

  return {
    el: root,
    open(slot = null) {
      picked = slot;
      said = '';
      drawn = '';
      grid.scrollTop = 0;
      update();
    },
    update,
    frame,
  };
}
