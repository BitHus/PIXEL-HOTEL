// SLOT + BAG (owner 26 Dec: "you see your inventory at the bottom, you tap something and it goes in if it can"): the ONE way to put a finished
// thing into a station. The station's slots float over it, your own bag slides up from the bottom. A tap on an item puts in as much as fits and it
// starts at once; a hold fills every slot that takes it; a tap on a filled slot takes it back. What does not belong here is dimmed, and a tap on it
// says why in one line. The bag keeps its order while you tap, so quick tapping never hits another item. Used by the taps and the food counter
// (tavernPanels.ts), the ageing casks (casks3d.ts) and the smith's forge (forge3d.ts). No rules here: stationFit.ts plans, the GameAPI does.
// (Choosing a recipe stays its own panel: brewing and cooking take their ingredients from the bag by themselves.)
import type { Inventory } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { bagIcon } from '../game/inventoryDrawer3d.ts';
import { inventoryEntries, type InvEntry } from '../game/inventoryModel3d.ts';
import { reducedMotion } from '../kit.ts';
import { el, textButton } from '../../ui/dom.ts';
import { buildSlot } from '../../ui/slot.ts';
import { slotCountText, slotLabel } from '../../ui/slotModel.ts';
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
  /** Something comes OUT here: no plus on it while it is empty. */
  out?: boolean;
  /** What a tap on it does, for a screen reader (default: take it back). */
  act?: string;
}

/** One short line with at most one button. */
export interface StationLine { line: string; label?: string; run?(): void }

export interface StationBagHooks {
  /** For the guide and the tests: data-station. */
  id: string;
  title(): string;
  /** The line while something in the bag fits. */
  hint: string;
  /** Goes before every other line: something only the player can settle now ('Off your menu' + its button). */
  first?(): StationLine | null;
  /** An empty slot, for a screen reader. */
  empty: string;
  inventory(): Inventory;
  slots(): StationSlot[];
  /** What one tap (or a hold: `all`) would put where. `picked` = the empty slot the player tapped. */
  fit(id: string, have: number, all: boolean, picked: number | null): Fit;
  put(id: string, slot: number, qty: number): Promise<boolean>;
  take(slot: number): Promise<unknown>;
  /** A tap on a filled slot that is no taking back (the forge); true = done. */
  press?(slot: number): boolean;
  /** A hold on a filled slot (a sip from a cask). */
  hold?(slot: number): void;
  /** Said when nothing in the bag belongs here, with one step to get something. */
  need?(): StationLine | null;
  /** Small buttons in the head ('All casks'); null = not now. */
  extra?(): { label: string; run(): void } | null;
  /** The station on screen (CSS px): the slots stand over it. */
  anchor(): { x: number; y: number } | null;
}

export interface StationBag {
  readonly el: HTMLElement;
  /** Before showing: `slot` = the slot under the finger, `item` = the thing you came with (it stands first). */
  open(slot?: number | null, item?: string | null): void;
  /** The same as a tap on this item in the bag. */
  tap(id: string): void;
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
  /** The ids in the order they stand: set on opening and after a take back, never while the finger taps the bag. */
  let order: string[] | null = null;
  let lead: string | null = null;
  let cells = '';
  let queue: Promise<unknown> = Promise.resolve();

  const lineText = (): StationLine => {
    if (said) return { line: said };
    const first = h.first?.();
    if (first) return first;
    if (entries.some((e) => fits(e))) return { line: h.hint };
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

  /** The bag in its standing order; what ran out keeps its (dimmed) place, new things join at the end. */
  const inOrder = (all: readonly InvEntry[]): InvEntry[] => {
    if (!order) {
      const sorted = fitsFirst(all, fits);
      const top = sorted.findIndex((e) => e.id === lead);
      if (top > 0) sorted.unshift(...sorted.splice(top, 1));
      order = sorted.map((e) => e.id);
      return sorted;
    }
    const now = new Map(all.map((e) => [e.id, e]));
    const old = new Map(entries.map((e) => [e.id, e]));
    order.push(...all.filter((e) => !order!.includes(e.id)).map((e) => e.id));
    return order.flatMap((id) => {
      const e = now.get(id) ?? old.get(id);
      return e ? [now.has(id) ? e : { ...e, count: 0 }] : [];
    });
  };

  function update(landed = false): void {
    if (flying > 0 && !landed) return; // the picture lands first, then the numbers change
    const slots = h.slots();
    if (picked !== null && !slots.some((s) => s.slot === picked && s.icon === null)) picked = null;
    const all = inventoryEntries(h.inventory());
    entries = inOrder(all);
    const lit = entries.map(fits);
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
        const b = buildSlot({ cls: `sb-slot${s.done ? ' done' : ''}${s.slot === picked ? ' on' : ''}`, icon: s.icon, count: s.count, alwaysCount: true, label: s.icon ? `${s.count} ${s.name}. ${s.note ?? ''} ${s.act ?? 'Tap to take it back'}` : h.empty });
        b.dataset.slot = String(s.slot);
        if (!s.icon && !s.out) b.append(el('span', 'sb-plus', '+'));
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
    // The buttons stay the same ones while the order stands: a press that is on its way still finds its item.
    const ids = order!.join();
    if (ids !== cells) {
      cells = ids;
      const top = grid.scrollTop;
      grid.replaceChildren(...entries.map((e) => {
        const b = buildSlot({ cls: 'inv3d-cell sb-item', icon: bagIcon(e), rank: e.rank, count: Math.max(1, e.count), alwaysCount: true, name: e.name });
        b.dataset.id = e.id;
        return b;
      }));
      grid.scrollTop = top;
    }
    entries.forEach((e, i) => {
      const b = grid.children[i] as HTMLElement;
      b.classList.toggle('fits', lit[i]!);
      b.classList.toggle('dim', !lit[i]);
      b.setAttribute('aria-disabled', String(!lit[i]));
      b.setAttribute('aria-label', slotLabel(e.name, e.count, e.rank));
      const n = b.querySelector('.slot-n');
      if (n) n.textContent = slotCountText(e.count, true) || '0';
    });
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

  const cellOf = (id: string): HTMLElement | null => [...grid.children].find((c): c is HTMLElement => (c as HTMLElement).dataset.id === id) ?? null;
  /** One after the other: every quick tap plans with what the one before it left. */
  const putIn = (id: string, all: boolean): void => void (queue = queue.then(() => putNow(id, all)).catch(() => {}));

  /** Resolves when the goods are in; the flight lands by itself. */
  async function putNow(id: string, all: boolean): Promise<void> {
    const cell = cellOf(id);
    if (root.hidden || !cell) return;
    const have = inventoryEntries(h.inventory()).find((e) => e.id === id && e.kind === 'material')?.count ?? 0;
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
    void Promise.all(flights).then(() => {
      update(true);
      ok.forEach(pop);
      if (ok.length < plan.puts.length) say('That did not fit.');
    });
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
    if (h.press?.(slot)) return;
    const g = grid.getBoundingClientRect();
    const flight = fly(src, b.getBoundingClientRect(), new DOMRect(g.left + 4, g.top + 4, 48, 48));
    await h.take(slot);
    order = null; // back in the bag, and at the front where it can be seen
    await flight;
    update(true);
  }

  // A tap and a hold on the items: the press is judged here, so a scroll of the grid is neither.
  // It counts on letting go, not on 'click': a click is lost when two quick taps come close together.
  let press: { id: string; x: number; y: number; timer: number } | null = null;
  const itemAt = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-item');
  const drop = (): void => {
    if (press) window.clearTimeout(press.timer);
    press = null;
  };
  grid.addEventListener('pointerdown', (e) => {
    const cell = itemAt(e);
    drop();
    if (!cell || e.button !== 0) return;
    const id = cell.dataset.id!;
    press = { id, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => {
      drop();
      putIn(id, true);
    }, HOLD_MS) };
  });
  grid.addEventListener('pointermove', (e) => press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && drop());
  grid.addEventListener('pointerup', () => {
    const id = press?.id;
    drop();
    if (id) putIn(id, false);
  });
  for (const t of ['pointercancel', 'pointerleave']) grid.addEventListener(t, drop);
  grid.addEventListener('scroll', drop, { passive: true });
  // The keyboard (Enter, Space) has no pointer: its click has no count.
  grid.addEventListener('click', (e) => {
    const cell = itemAt(e);
    if (cell && e.detail === 0) putIn(cell.dataset.id!, false);
  });
  let slotPress: { slot: number; timer: number } | null = null;
  const slotUnder = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-slot');
  const slotDrop = (): void => {
    window.clearTimeout(slotPress?.timer);
    slotPress = null;
  };
  slotsEl.addEventListener('pointerdown', (e) => {
    slotDrop();
    const b = slotUnder(e);
    if (!b || e.button !== 0) return;
    const slot = Number(b.dataset.slot);
    const held = (): void => {
      slotDrop();
      h.hold?.(slot);
    };
    slotPress = { slot, timer: h.hold && !b.classList.contains('empty') ? window.setTimeout(held, HOLD_MS) : 0 };
  });
  slotsEl.addEventListener('pointerup', (e) => {
    const slot = slotPress?.slot;
    slotDrop();
    if (slot !== undefined && Number(slotUnder(e)?.dataset.slot) === slot) void takeOut(slot);
  });
  for (const t of ['pointercancel', 'pointerleave']) slotsEl.addEventListener(t, slotDrop);
  slotsEl.addEventListener('click', (e) => {
    const b = slotUnder(e);
    if (b && e.detail === 0) void takeOut(Number(b.dataset.slot));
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
    open(slot = null, item = null) {
      picked = slot;
      lead = item;
      order = null;
      cells = '';
      said = '';
      drawn = '';
      grid.scrollTop = 0;
      update();
    },
    tap: (id) => putIn(id, false),
    update: () => update(),
    frame,
  };
}
