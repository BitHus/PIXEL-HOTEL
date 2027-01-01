// SLOT + BAG (owner 26 Dec: "you see your inventory at the bottom, you tap something and it goes in if it can"): the ONE way to put a finished
// thing into a station. The station's slots float over it, your own bag slides up from the bottom. A tap on an item puts in as much as fits and it
// starts at once; a hold fills every slot that takes it; a tap on a filled slot takes it back. Or you carry it there yourself (27 Dec): drag an item
// onto a slot that lights up, or a filled slot down to the bag; let go anywhere else and it goes back. What does not belong here is dimmed, and a tap on it
// says why in one line. The bag keeps its order while you tap, so quick tapping never hits another item. Used by the taps and the food counter
// (tavernPanels.ts), the ageing casks (casks3d.ts) and the smith's forge (forge3d.ts). No rules here: stationFit.ts plans, the GameAPI does.
// (Choosing what to brew is brewRow3d.ts, in the same look: a drink takes several crops, so there you tap the drink. Cooking keeps its own panel.)
import type { Inventory } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { bagIcon } from '../game/inventoryDrawer3d.ts';
import { groupBagEntries, inventoryEntries, type InvEntry } from '../game/inventoryModel3d.ts';
import { reducedMotion } from '../kit.ts';
import { el, textButton } from '../../ui/dom.ts';
import { gemImg } from '../../ui/panelShell.ts';
import { buildSlot } from '../../ui/slot.ts';
import { slotCountText, slotLabel } from '../../ui/slotModel.ts';
import { dropSlots, fitsFirst, putLine, splitCask, type Fit } from './stationFit.ts';
import './stationBag3d.css';

/** One slot of the station as it shows now. */
export interface StationSlot {
  slot: number;
  /** null = empty. */
  icon: string | null;
  name: string;
  count: number;
  /** One of a kind: no number on it. */
  single?: boolean;
  /** One short line under it ('Vintage in 2 h'). */
  note?: string;
  /** What one of it is worth in gems now, and at the next stage (null = this is the best here). */
  worth?: { now: number; next: number | null };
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
  hint: string | (() => string);
  /** Casks only. Keep some fresh mugs in the bag for the taps. */
  splitMugs?: boolean;
  /** Goes before every other line: something only the player can settle now ('Off your menu' + its button). */
  first?(): StationLine | null;
  /** An empty slot, for a screen reader. */
  empty: string;
  inventory(): Inventory;
  /** What the sheet shows instead of the bag's own stacks (the aquarium: a fish stands there once per size). Their `kind` stays 'material'. */
  entries?(): InvEntry[];
  /** A small word on an item (the size of a fish). */
  tag?(id: string): string;
  slots(): StationSlot[];
  /** What one tap (or a hold: `all`) would put where. `picked` = the slot the player chose (an empty one tapped, or the one under a drag). */
  fit(id: string, have: number, all: boolean, picked: number | null): Fit;
  confirmPut?(id: string, qty: number): Promise<boolean>;
  put(id: string, slot: number, qty: number): Promise<boolean>;
  /** Where it is then ('on tap'): the line says what just went in and what stayed, before it offers the next thing. */
  where?: string;
  take(slot: number): Promise<unknown>;
  /** A tap on a filled slot that is no taking back (the forge); true = done. */
  press?(slot: number): boolean;
  /** A tap on a filled slot that should think first: the line with its button (`run` is set here); null = take it. Carrying it to the bag never asks. */
  ask?(slot: number): { line: string; label: string } | null;
  /** A hold on a filled slot (a sip from a cask). */
  hold?(slot: number): void;
  /** Said when nothing in the bag belongs here, with one step to get something. */
  need?(): StationLine | null;
  /** Small buttons in the head ('All casks'); null = not now. */
  extra?(): { label: string; run(): void } | null;
  /** OVER YOUR OWN SHOULDER (27 Dec, the forge): the low quiet panel of the close looks (tavern/closePanel.ts): the slots stand in it, a way back at their left. */
  low?(): boolean;
  /** What of the bag is shown while it is low (default all). */
  shows?(id: string): boolean;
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
/** A press that moves further is a drag or a scroll, no tap. */
const SLOP = 8;
/** An item held still this long before it moves is lifted, also where a quick swipe would scroll the bag. */
const LIFT_MS = 150;
/** The carried picture, how far it stands above a finger, and how far outside a slot still counts (CSS px). */
const DRAG_PX = 64;
const DRAG_UP = 38;
const DROP_ROOM = 14;
/** A swiped bag runs on: its speed halves in this time (ms). */
const FLING_HALF_MS = 110;

/** A picture flies from one box to the other. */
export function flyPicture(root: HTMLElement, src: string, from: DOMRect, to: DOMRect, dropped = false): Promise<void> {
  if (reducedMotion() || typeof document.body.animate !== 'function') return Promise.resolve();
  const img = el('img', 'sb-fly');
  img.src = src;
  img.alt = '';
  root.append(img);
  const at = (r: DOMRect): [number, number] => [r.left + r.width / 2 - 22, r.top + r.height / 2 - 22];
  const [[ax, ay], [bx, by]] = [at(from), at(to)];
  const lift = dropped ? (ay + by) / 2 : Math.min(ay, by) - 36;
  return img.animate(
    [
      { transform: `translate(${ax}px, ${ay}px) scale(1)` },
      { transform: `translate(${(ax + bx) / 2}px, ${lift}px) scale(${dropped ? 1.1 : 1.25})`, offset: 0.55 },
      { transform: `translate(${bx}px, ${by}px) scale(0.9)` },
    ],
    { duration: dropped ? FLY_MS / 2 : FLY_MS, easing: 'ease-in-out' },
  ).finished.then(() => {}, () => {}).then(() => img.remove());
}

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
  const amount = h.splitMugs ? el('select', 'sb-mugs') : null;
  amount?.setAttribute('aria-label', 'Mugs to age');
  const grid = el('div', 'inv3d-grid sb-grid');
  sheet.append(head, line, grid);
  root.append(slotsEl, sheet);
  ui.append(root);

  let picked: number | null = null;
  let drawn = '';
  let flying = 0;
  /** The slot a tap asked about. */
  let asked: number | null = null;
  let shownQuestion: number | null = null;
  const message = el('span');
  let said = '';
  let saidTimer = 0;
  /** What just went in; a waiting guest's line (`first`) still goes before it. */
  let did = '';
  let didTimer = 0;
  let entries: InvEntry[] = [];
  /** The ids in the order they stand: set on opening and after a take back, never while the finger taps the bag. */
  let order: string[] | null = null;
  let lead: string | null = null;
  let cells = '';
  let queue: Promise<unknown> = Promise.resolve();

  const bagNow = (): InvEntry[] => h.entries?.() ?? inventoryEntries(h.inventory());
  const lineText = (): StationLine => {
    if (said) return { line: said };
    const first = h.first?.();
    if (first) return first;
    if (did) return { line: did };
    if (entries.some((e) => fits(e))) return { line: typeof h.hint === 'string' ? h.hint : h.hint() };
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
  const sayDid = (text: string): void => {
    did = text;
    window.clearTimeout(didTimer);
    didTimer = window.setTimeout(() => {
      did = '';
      update();
    }, LINE_MS);
  };
  const fits = (e: InvEntry): boolean => e.kind === 'material' && h.fit(e.id, e.count, false, picked).puts.length > 0;

  /** The bag in its standing order; what ran out keeps its (dimmed) place, new things join the end of their group. */
  const inOrder = (all: readonly InvEntry[]): InvEntry[] => {
    if (!order) {
      const sorted = fitsFirst(all, fits);
      const top = sorted.findIndex((e) => e.id === lead);
      if (top > 0) sorted.unshift(...sorted.splice(top, 1));
      return sorted;
    }
    const now = new Map(all.map((e) => [e.id, e]));
    const old = new Map(entries.map((e) => [e.id, e]));
    order.push(...all.filter((e) => !old.has(e.id)).map((e) => e.id));
    return order.flatMap((id) => {
      const e = now.get(id) ?? old.get(id);
      return e ? [now.has(id) ? e : { ...e, count: 0 }] : [];
    });
  };

  function update(landed = false): void {
    if (flying > 0 && !landed) return; // the picture lands first, then the numbers change
    const slots = h.slots();
    const question = asked === null ? null : h.ask?.(asked);
    if (!question) asked = null;
    if (picked !== null && !slots.some((s) => s.slot === picked && s.icon === null)) picked = null;
    const all = bagNow().filter((e) => !root.classList.contains('low') || (h.shows?.(e.id) ?? true));
    entries = h.entries ? inOrder(all) : groupBagEntries(inOrder(all)); // its own list has its own order
    order = entries.map(e => e.id);
    const lit = entries.map(fits);
    const l: StationLine = question ?? lineText();
    const extra = h.extra?.() ?? null;
    const key = JSON.stringify([h.title(), slots, picked, asked, lit, entries.map((e) => [e.id, e.count]), l.line, l.label, extra?.label]);
    if (key === drawn) return light();
    drawn = key;
    title.textContent = h.title();
    root.setAttribute('aria-label', h.title());
    more.replaceChildren(...(extra ? [textButton(extra.label, () => h.extra?.()?.run())] : []));
    if (message.textContent !== l.line) message.textContent = l.line;
    // Keep the button under the finger across countdown ticks. During a flight the visible question can lag behind asked.
    if (asked === null || asked !== shownQuestion) {
      const slot = asked;
      shownQuestion = slot;
      line.replaceChildren(message);
      if (l.label && (question || l.run)) line.append(textButton(l.label, () => {
        if (slot !== asked) return;
        if (slot === null) lineText().run?.();
        else void takeOut(slot, undefined, true);
      }, 'primary sb-need'));
    }
    // The question temporarily replaces the selector. Keep its value for the next bag tap.
    if (amount && asked === null) {
      const max = entries.reduce((n, e, i) => lit[i] ? Math.max(n, h.fit(e.id, e.count, false, picked).puts[0]?.qty ?? 0) : n, 0);
      if (max > 1) {
        const previous = Number(amount.value);
        amount.replaceChildren(new Option('Fill cask', '0'));
        for (let n = 1; n <= max; n++) amount.append(new Option(`Age ${n} mug${n === 1 ? '' : 's'}`, String(n)));
        if (previous <= max) amount.value = String(previous);
        line.append(amount);
      } else amount.value = '0';
    }
    slotsEl.replaceChildren(
      ...slots.map((s) => {
        const b = buildSlot({ cls: `sb-slot${s.done ? ' done' : ''}${s.slot === picked || s.slot === asked ? ' on' : ''}`, icon: s.icon, count: s.count, alwaysCount: !s.single, label: s.icon ? `${s.single ? '' : `${s.count} `}${s.name}. ${s.note ?? ''}${s.worth ? ` Worth ${s.worth.now} gems each${s.worth.next === null ? '' : `, then ${s.worth.next}`}.` : ''} ${s.act ?? 'Tap to take it back'}` : h.empty });
        b.dataset.slot = String(s.slot);
        if (!s.icon && !s.out) b.append(el('span', 'sb-plus', '+'));
        if (s.progress !== undefined && s.icon) {
          const bar = el('span', 'sb-bar');
          bar.style.setProperty('--p', `${Math.round(s.progress * 100)}%`);
          b.append(bar);
        }
        const cell = el('div', 'sb-cell');
        const worth = s.worth && el('span', 'sb-worth');
        if (worth && s.worth) worth.append(gemImg(), String(s.worth.now), ...(s.worth.next === null ? [] : [el('span', 'sb-then', `› ${s.worth.next}`)]));
        cell.append(b, ...(worth ? [worth] : []), ...(s.note ? [el('span', 'sb-note', s.note)] : []));
        return cell;
      }),
    );
    // The buttons stay the same ones while the order stands: a press that is on its way still finds its item.
    const ids = order.join();
    if (ids !== cells) {
      cells = ids;
      const top = grid.scrollTop;
      grid.replaceChildren(...entries.map((e) => {
        const b = buildSlot({ cls: 'inv3d-cell sb-item', icon: e.icon ?? bagIcon(e), rank: e.rank, count: Math.max(1, e.count), alwaysCount: true, name: e.name });
        b.dataset.id = e.id;
        const tag = h.tag?.(e.id);
        if (tag) b.append(el('span', 'sb-tag', tag));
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
    light();
  }

  /** The picture flies; the numbers wait for it. */
  const fly = (src: string, from: DOMRect, to: DOMRect, dropped = false): Promise<void> => {
    flying++;
    return flyPicture(root, src, from, to, dropped).then(() => void flying--);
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
  const putIn = (id: string, all: boolean, slot: number | null = null, at?: DOMRect): void => {
    const mugs = Number(amount?.value ?? 0);
    queue = queue.then(() => putNow(id, all, slot, mugs, at)).catch(() => {});
  };

  /** Resolves when the goods are in; the flight lands by itself. */
  async function putNow(id: string, all: boolean, slot: number | null, mugs: number, at?: DOMRect): Promise<void> {
    const cell = cellOf(id);
    if (root.hidden || !cell) return;
    const have = bagNow().find((e) => e.id === id && e.kind === 'material')?.count ?? 0;
    const fit = h.fit(id, have, all, slot ?? picked);
    const plan = mugs ? splitCask(fit, mugs) : fit;
    if (plan.why !== undefined) {
      cell.classList.remove('no');
      void cell.offsetWidth;
      cell.classList.add('no');
      return say(plan.why);
    }
    if (h.confirmPut) {
      const qty = plan.puts.reduce((sum, p) => sum + p.qty, 0);
      if (!(await h.confirmPut(id, qty)) || root.hidden) return;
    }
    const src = cell.querySelector('img')?.src ?? '';
    const from = at ?? cell.getBoundingClientRect();
    haptic('tap');
    audio3d.sfx('click');
    said = did = '';
    picked = asked = null;
    const flights = plan.puts.map((p) => {
      const to = slotEl(p.slot)?.getBoundingClientRect();
      return to ? fly(src, from, to, at !== undefined) : Promise.resolve();
    });
    const ok: number[] = [];
    let went = 0;
    for (const p of plan.puts) {
      if (!(await h.put(id, p.slot, p.qty))) continue;
      ok.push(p.slot);
      went += p.qty;
    }
    void Promise.all(flights).then(() => {
      if (went > 0 && h.where && !root.hidden) sayDid(putLine(entries.find((e) => e.id === id)?.name ?? '', went, have - went, h.where));
      update(true);
      ok.forEach(pop);
      if (ok.length < plan.puts.length) say('That did not fit.');
    });
  }

  async function takeOut(slot: number, at?: DOMRect, sure = at !== undefined): Promise<void> {
    const b = slotEl(slot);
    const src = b?.querySelector('img')?.src;
    if (!b || !src) {
      asked = null;
      picked = picked === slot ? null : slot;
      return update();
    }
    haptic('tap');
    audio3d.sfx('click');
    said = did = '';
    if (!sure && h.ask?.(slot)) {
      asked = slot;
      return update();
    }
    asked = null;
    if (h.press?.(slot)) return;
    const g = grid.getBoundingClientRect();
    const flight = fly(src, at ?? b.getBoundingClientRect(), new DOMRect(g.left + 4, g.top + 4, 48, 48));
    await h.take(slot);
    order = null; // back at the front of its group
    await flight;
    update(true);
  }

  // ---- CARRY IT YOURSELF: the picture hangs on the finger; what takes it lights up.
  interface Drag { pointer: number; img: HTMLImageElement; up: number; x: number; y: number; home: () => DOMRect | undefined; id: string | null; from: number | null; can: number[]; over: number | 'bag' | null }
  let drag: Drag | null = null;
  const pictureAt = (d: Drag): DOMRect => new DOMRect(d.x - DRAG_PX / 2, d.y - d.up - DRAG_PX / 2, DRAG_PX, DRAG_PX);
  /** The nearest slot that takes it, under the finger or under the picture above it. */
  const slotNear = (d: Drag): number | null => {
    let best: number | null = null;
    let near = Infinity;
    for (const slot of d.can) {
      const r = slotEl(slot)?.getBoundingClientRect();
      if (!r) continue;
      for (const y of [d.y, d.y - d.up]) {
        const off = Math.max(r.left - d.x, d.x - r.right, r.top - y, y - r.bottom);
        const mid = Math.hypot(d.x - r.left - r.width / 2, y - r.top - r.height / 2);
        if (off <= DROP_ROOM && mid < near) [best, near] = [slot, mid];
      }
    }
    return best;
  };
  function light(): void {
    root.classList.toggle('dragging', drag !== null);
    sheet.classList.toggle('over', drag?.over === 'bag');
    for (const b of slotsEl.querySelectorAll<HTMLElement>('.sb-slot')) {
      const slot = Number(b.dataset.slot);
      b.classList.toggle('can', drag?.can.includes(slot) ?? false);
      b.classList.toggle('over', drag?.over === slot);
      b.classList.toggle('lifted', drag !== null && drag.from === slot);
    }
    for (const c of grid.children) c.classList.toggle('lifted', drag?.id != null && (c as HTMLElement).dataset.id === drag.id);
  }
  function lift(e: PointerEvent, src: string, what: Pick<Drag, 'id' | 'from' | 'can' | 'home'>): void {
    const img = el('img', 'sb-drag');
    img.src = src;
    img.alt = '';
    root.append(img);
    drag = { ...what, pointer: e.pointerId, img, up: e.pointerType === 'mouse' ? 0 : DRAG_UP, x: e.clientX, y: e.clientY, over: null };
    haptic('tap');
    light();
    carry(e);
  }
  function carry(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointer) return;
    [drag.x, drag.y] = [e.clientX, e.clientY];
    const p = pictureAt(drag);
    drag.img.style.transform = `translate(${p.left}px, ${p.top}px)`;
    const over = drag.from === null ? slotNear(drag) : drag.y > sheet.getBoundingClientRect().top ? 'bag' : null;
    if (over === drag.over) return;
    drag.over = over;
    if (over !== null) haptic('tap');
    light();
  }
  /** Let go: into the slot, into the bag, or (`e` null: the press was lost) back where it came from. */
  function letGo(e: PointerEvent | null): void {
    const d = drag;
    if (!d || (e && e.pointerId !== d.pointer)) return;
    drag = null;
    d.img.remove();
    light();
    if (root.hidden) return;
    const at = pictureAt(d);
    if (e && d.id !== null && typeof d.over === 'number') return putIn(d.id, false, d.over, at);
    if (e && d.from !== null && d.over === 'bag') return void takeOut(d.from, at);
    const home = d.home();
    if (home) void fly(d.img.src, at, home, true).then(() => update(true));
  }

  // A tap and a hold on the items: the press is judged here, so a scroll of the grid is neither.
  // It counts on letting go, not on 'click': a click is lost when two quick taps come close together.
  // What fits can be carried off, so there the bag scrolls by hand (CSS touch-action): a quick swipe scrolls until the finger lifts, also when it
  // runs out of the bag (28 Dec: it picked the item up there and dropped it in a slot). Held still a moment first (LIFT_MS), moved sideways, or
  // where there is nothing to scroll, the finger has the item.
  let press: { id: string; x: number; y: number; at: number; timer: number; pointer: number } | null = null;
  let swipe: { y: number; top: number; pointer: number; last: number; t: number; speed: number } | null = null;
  let fling = 0;
  const itemAt = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-item');
  const drop = (): void => {
    if (press) window.clearTimeout(press.timer);
    press = null;
  };
  /** The moves keep coming when the pointer leaves the bag (a made-up event has no pointer to catch). */
  const hold = (on: HTMLElement, e: PointerEvent): void => {
    try {
      on.setPointerCapture(e.pointerId);
    } catch { /* no such pointer */ }
  };
  const liftItem = (id: string, e: PointerEvent): void => {
    const have = entries.find((x) => x.id === id)?.count ?? 0;
    const src = cellOf(id)?.querySelector('img')?.src;
    if (src) lift(e, src, { id, from: null, can: dropSlots(h.slots().map((s) => s.slot), (slot) => h.fit(id, have, false, slot)), home: () => cellOf(id)?.getBoundingClientRect() });
  };
  grid.addEventListener('pointerdown', (e) => {
    const cell = itemAt(e);
    drop();
    cancelAnimationFrame(fling);
    if (!cell || e.button !== 0 || drag || swipe) return;
    const id = cell.dataset.id!;
    if (e.pointerType === 'mouse' || cell.classList.contains('fits')) hold(grid, e);
    press = { id, x: e.clientX, y: e.clientY, at: e.timeStamp, pointer: e.pointerId, timer: window.setTimeout(() => {
      drop();
      putIn(id, true);
    }, HOLD_MS) };
  });
  grid.addEventListener('pointermove', (e) => {
    if (drag) return carry(e);
    if (swipe) {
      if (e.pointerId !== swipe.pointer) return;
      grid.scrollTop = swipe.top + swipe.y - e.clientY;
      const dt = Math.max(1, e.timeStamp - swipe.t);
      swipe.speed += ((swipe.last - e.clientY) / dt - swipe.speed) * Math.min(1, dt / 40);
      [swipe.last, swipe.t] = [e.clientY, e.timeStamp];
      return;
    }
    if (!press || e.pointerId !== press.pointer) return;
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
    if (Math.hypot(dx, dy) <= SLOP) return;
    const { id, y, at } = press;
    drop();
    if (!cellOf(id)?.classList.contains('fits')) return void (e.pointerType === 'mouse' && putIn(id, false)); // it stays, and says why
    const room = dy < 0 ? grid.scrollTop + grid.clientHeight < grid.scrollHeight - 1 : grid.scrollTop > 0;
    if (e.pointerType !== 'mouse' && room && Math.abs(dy) > Math.abs(dx) && e.timeStamp - at < LIFT_MS) swipe = { y, top: grid.scrollTop, pointer: e.pointerId, last: e.clientY, t: e.timeStamp, speed: 0 };
    else liftItem(id, e);
  });
  grid.addEventListener('pointerup', (e) => {
    if (drag) return letGo(e);
    if (swipe) {
      if (e.pointerId !== swipe.pointer) return;
      let speed = e.timeStamp - swipe.t < 60 && !reducedMotion() ? swipe.speed : 0;
      let [last, top] = [performance.now(), grid.scrollTop];
      swipe = null;
      const run = (now: number): void => {
        const dt = Math.max(0, now - last);
        last = now;
        grid.scrollTop = top += speed * dt;
        speed *= 0.5 ** (dt / FLING_HALF_MS);
        if (Math.abs(speed) > 0.02) fling = requestAnimationFrame(run);
      };
      if (speed) fling = requestAnimationFrame(run);
      return;
    }
    const id = press?.pointer === e.pointerId ? press.id : null;
    if (id === null) return;
    drop();
    putIn(id, false);
  });
  const lost = (e: PointerEvent): void => {
    if (drag?.pointer === e.pointerId) letGo(null);
    if (swipe?.pointer === e.pointerId) swipe = null;
    drop();
  };
  for (const t of ['pointercancel', 'pointerleave'] as const) grid.addEventListener(t, lost);
  grid.addEventListener('scroll', drop, { passive: true });
  // The keyboard (Enter, Space) has no pointer: its click has no count.
  grid.addEventListener('click', (e) => {
    const cell = itemAt(e);
    if (cell && e.detail === 0) putIn(cell.dataset.id!, false);
  });
  let slotPress: { slot: number; timer: number; x: number; y: number; pointer: number; filled: boolean } | null = null;
  const slotUnder = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.sb-slot');
  const slotDrop = (): void => {
    window.clearTimeout(slotPress?.timer);
    slotPress = null;
  };
  slotsEl.addEventListener('pointerdown', (e) => {
    slotDrop();
    const b = slotUnder(e);
    if (!b || e.button !== 0 || drag) return;
    const slot = Number(b.dataset.slot);
    const filled = !b.classList.contains('empty');
    hold(slotsEl, e);
    const held = (): void => {
      slotDrop();
      h.hold?.(slot);
    };
    slotPress = { slot, x: e.clientX, y: e.clientY, pointer: e.pointerId, filled, timer: h.hold && filled ? window.setTimeout(held, HOLD_MS) : 0 };
  });
  slotsEl.addEventListener('pointermove', (e) => {
    if (drag) return carry(e);
    if (!slotPress || e.pointerId !== slotPress.pointer || Math.hypot(e.clientX - slotPress.x, e.clientY - slotPress.y) <= SLOP) return;
    const { slot, filled } = slotPress;
    slotDrop();
    const src = slotEl(slot)?.querySelector('img')?.src;
    // What the forge shows is no store: there is nothing to take back.
    if (filled && src && !h.press) lift(e, src, { id: null, from: slot, can: [], home: () => slotEl(slot)?.getBoundingClientRect() });
  });
  slotsEl.addEventListener('pointerup', (e) => {
    if (drag) return letGo(e);
    const slot = slotPress?.pointer === e.pointerId ? slotPress.slot : undefined;
    slotDrop();
    if (slot !== undefined) void takeOut(slot);
  });
  for (const t of ['pointercancel', 'pointerleave'] as const) slotsEl.addEventListener(t, (e) => {
    if (drag?.pointer === e.pointerId) letGo(null);
    slotDrop();
  });
  slotsEl.addEventListener('click', (e) => {
    const b = slotUnder(e);
    if (b && e.detail === 0) void takeOut(Number(b.dataset.slot));
  });

  const frame = (): void => {
    if (root.hidden || root.classList.contains('low')) return;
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
      letGo(null);
      swipe = null;
      picked = slot;
      asked = null;
      if (amount) amount.value = '0';
      lead = item;
      order = null;
      cells = '';
      said = did = '';
      drawn = '';
      grid.scrollTop = 0;
      const low = h.low?.() ?? false;
      root.classList.toggle('low', low);
      if (low) line.after(slotsEl);
      else sheet.before(slotsEl);
      slotsEl.style.transform = '';
      update();
    },
    tap: (id) => putIn(id, false),
    update: () => update(),
    frame,
  };
}
