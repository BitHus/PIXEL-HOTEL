// R21-PW-D: A PACK OPENS BOX BY BOX. After Buy every roll is a sealed parcel (paper, twine, a wax seal in the rank's colour: a pack
// is bought, so it is a parcel, never the pouch or chest of the surprise ladder). The player taps them in any order; 'Open all' is
// there from the first moment; under the parcels one closing row grows (rank edge, NEW, Spare xN, equal finds merged) and stays until
// Done. Nothing here invites a second pack. Everything is in the bag from the moment of paying (GameAPI.openPack ran before this), so
// closing the page costs nothing. Clock (wiggles, hop, light slit, sparks) and sound = the shared surprise opening's
// (three/fx/surpriseOpen.ts, audio surpriseCue through `sound`). Reduced motion: all open at once. Words and order: packBoxesPlan.ts.
// R21-PW-E: showMade() is the same parcel-less moment for a rare thing you made (a beam of light, the piece raining in its own shape).
import './packBoxes.css';
import { rarityStyle, type PackFind, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { hopHeight, TIER_LOOK, wiggleAngle } from '../three/fx/surpriseOpen.ts';
import { el, textButton } from './dom.ts';
import { bestTier, boxesHint, boxLabel, boxOpenMs, closingRows, OPEN_ALL_GAP_MS, rankTier } from './packBoxesPlan.ts';
import { rarityNameEl } from './rarityName.ts';

export interface PackBoxesOptions {
  /** The pack's name (the title). */
  title: string;
  finds: readonly PackFind[];
  iconOf(f: PackFind): string;
  /** The shared surprise sound, one per opened parcel ('Open all' = once, the rarest). */
  sound?(tier: SurpriseTier): void;
  /** Device 'reduce effects' on top of prefers-reduced-motion. */
  reduced?(): boolean;
  /** Blocks and seeds never held before this pack (packBoxesPlan newMaterials): NEW in the closing row. */
  newIds?: ReadonlySet<string>;
  /** Has this thing a page in the Book that may open now? A NEW row then gets 'See in Book' once every parcel is open. */
  inBook?(id: string): boolean;
}

const systemReduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function sparks(host: HTMLElement, rank: Rank): void {
  const n = TIER_LOOK[rankTier(rank)].sparks;
  for (let i = 0; i < n; i++) {
    const s = el('span', 'pbx-spark');
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
    const r = 34 + (i % 3) * 10;
    s.style.setProperty('--dx', `${Math.round(Math.cos(a) * r)}px`);
    s.style.setProperty('--dy', `${Math.round(Math.sin(a) * r)}px`);
    host.append(s);
    s.addEventListener('animationend', () => s.remove(), { once: true });
  }
}

function shade(parent: HTMLElement, cls: string, label: string): { shade: HTMLElement; panel: HTMLElement } {
  // 'confirm-shade' = the game's one dialog scrim: the chat, the bag keys and the surprise queue already wait for it.
  const s = el('div', `confirm-shade pbx-shade`);
  const panel = el('section', `ui-panel pbx ${cls}`);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', label);
  s.append(panel);
  parent.append(s);
  return { shade: s, panel };
}

/** Shows the parcels; resolves when the player pressed Done (null) or 'See in Book' on a find (its id); every parcel is open by then. */
export function openPackBoxes(parent: HTMLElement, o: PackBoxesOptions): Promise<string | null> {
  const quick = systemReduced() || (o.reduced?.() ?? false);
  const total = o.finds.length;
  if (total === 0) return Promise.resolve(null);
  const { shade: scrim, panel } = shade(parent, 'pbx-pack', o.title);
  panel.dataset.rolls = String(total);
  const hint = el('div', 'pbx-hint');
  hint.setAttribute('aria-live', 'polite');
  const grid = el('div', 'pbx-grid');
  const list = el('ul', 'pbx-list');
  list.style.setProperty('--rows', String(total));
  const foot = el('div', 'pbx-foot');
  panel.append(el('div', 'pbx-title', o.title), hint, grid, list, foot);

  /** 0 closed, 1 wiggling, 2 open. */
  const state: number[] = o.finds.map(() => 0);
  const started: number[] = o.finds.map(() => 0);
  const order: PackFind[] = [];
  const boxes: HTMLButtonElement[] = [];
  const timers = new Set<number>();
  let raf = 0;
  let done: (book?: string) => void = () => {};

  const drawList = (): void => {
    list.replaceChildren(...closingRows(order, o.newIds).map((r) => {
      const li = el('li', 'pbx-row');
      li.style.setProperty('--rank', rarityStyle(r.rank).color);
      li.dataset.rank = r.rank;
      const pic = el('img', 'pbx-row-icon');
      pic.src = o.iconOf(o.finds.find((f) => f.id === r.id)!);
      pic.alt = '';
      li.append(pic, rarityNameEl(r.name, r.rank));
      if (r.tag) li.append(el('span', r.tag.fresh ? 'pbx-tag pbx-new' : 'pbx-tag', r.tag.text));
      if (r.qty > 1) li.append(el('span', 'pbx-qty', `x${r.qty}`));
      if (order.length === total && r.tag?.fresh && o.inBook?.(r.id)) {
        const b = textButton('See in Book', () => done(r.id), 'pbx-book');
        b.setAttribute('aria-label', `See ${r.name} in the Book`);
        li.append(b);
      }
      return li;
    }));
  };
  const drawFoot = (): void => {
    const all = order.length === total;
    hint.textContent = boxesHint(total, order.length);
    const want = all ? 'done' : 'all';
    if (foot.dataset.kind === want) return;
    foot.dataset.kind = want;
    const b = all ? textButton('Done', () => done(), 'pbx-btn pbx-done') : textButton('Open all', openAll, 'pbx-btn');
    foot.replaceChildren(b);
    if (all) b.focus({ preventScroll: true });
  };

  const reveal = (i: number, loud: boolean): void => {
    if (state[i] === 2) return;
    state[i] = 2;
    const f = o.finds[i]!;
    const b = boxes[i]!;
    b.style.transform = '';
    b.classList.remove('pbx-wiggle', 'pbx-slit');
    b.classList.add('pbx-open');
    b.setAttribute('aria-label', boxLabel(f, i, total));
    const pic = el('img', 'pbx-item');
    pic.src = o.iconOf(f);
    pic.alt = '';
    pic.draggable = false;
    b.append(pic);
    if (!quick) sparks(b, f.rank);
    if (loud) o.sound?.(rankTier(f.rank));
    order.push(f);
    drawList();
    drawFoot();
  };

  const frame = (now: number): void => {
    raf = 0;
    let busy = false;
    for (let i = 0; i < total; i++) {
      if (state[i] !== 1) continue;
      const f = o.finds[i]!;
      const tier = rankTier(f.rank);
      const ms = now - started[i]!;
      if (ms >= TIER_LOOK[tier].wiggleMs) {
        reveal(i, true);
        continue;
      }
      busy = true;
      boxes[i]!.style.transform = `translateY(${(-hopHeight(tier, ms) * 60).toFixed(1)}px) rotate(${wiggleAngle(tier, ms).toFixed(3)}rad)`;
    }
    if (busy) raf = requestAnimationFrame(frame);
  };

  const tap = (i: number): void => {
    if (state[i] === 2) return;
    // The shared rule: a tap skips the wiggle.
    if (state[i] === 1 || boxOpenMs(o.finds[i]!.rank, quick) === 0) return reveal(i, true);
    state[i] = 1;
    started[i] = performance.now();
    const b = boxes[i]!;
    b.classList.add('pbx-wiggle');
    if (TIER_LOOK[rankTier(o.finds[i]!.rank)].lightSlit) b.classList.add('pbx-slit');
    if (!raf) raf = requestAnimationFrame(frame);
  };

  function openAll(): void {
    const rest = o.finds.map((_, i) => i).filter((i) => state[i] !== 2);
    if (rest.length === 0) return;
    o.sound?.(bestTier(rest.map((i) => o.finds[i]!)));
    rest.forEach((i, k) => {
      if (quick || k === 0) return reveal(i, false);
      const t = window.setTimeout(() => {
        timers.delete(t);
        reveal(i, false);
      }, k * OPEN_ALL_GAP_MS);
      timers.add(t);
    });
  }

  o.finds.forEach((f, i) => {
    const b = el('button', 'pbx-box');
    b.type = 'button';
    b.style.setProperty('--rank', rarityStyle(f.rank).color);
    b.dataset.rank = f.rank;
    b.setAttribute('aria-label', boxLabel(null, i, total));
    b.append(el('span', 'pbx-paper'), el('span', 'pbx-seal'));
    b.addEventListener('click', () => tap(i));
    boxes.push(b);
    grid.append(b);
  });

  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // Nothing is lost by leaving: the first Escape shows what you got, the second closes.
    if (order.length < total) {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
      o.finds.forEach((_, i) => reveal(i, false));
    } else done();
  };
  window.addEventListener('keydown', onKey, true);

  drawFoot();
  if (quick) o.finds.forEach((_, i) => reveal(i, false));
  else boxes[0]!.focus({ preventScroll: true });

  return new Promise((resolve) => {
    done = (book) => {
      if (order.length < total) return;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey, true);
      scrim.remove();
      resolve(book ?? null);
    };
  });
}

export interface MadeOptions {
  name: string;
  rank: Rank;
  icon: string;
  /** Where it went, one short line ('It is in your bag.'). */
  line: string;
  sound?(tier: SurpriseTier): void;
  reduced?(): boolean;
}

const RAIN = 12;

/** R21-PW-E: a rare thing you made, on a beam of light with small copies of itself falling beside it; resolves on 'Take it'. */
export function showMade(parent: HTMLElement, o: MadeOptions): Promise<void> {
  const quick = systemReduced() || (o.reduced?.() ?? false);
  const { shade: scrim, panel } = shade(parent, 'pbx-made', `${o.name} made`);
  panel.style.setProperty('--rank', rarityStyle(o.rank).color);
  panel.dataset.rank = o.rank;
  const stage = el('div', 'pbx-stage');
  stage.append(el('span', 'pbx-beam'));
  if (!quick) {
    for (let i = 0; i < RAIN; i++) {
      const p = el('img', 'pbx-rain');
      p.src = o.icon;
      p.alt = '';
      const side = i % 2 === 0 ? -1 : 1;
      p.style.setProperty('--x', `${side * (58 + ((i * 37) % 60))}px`);
      p.style.setProperty('--d', `${(i * 173) % 1400}ms`);
      p.style.setProperty('--s', `${14 + ((i * 5) % 10)}px`);
      stage.append(p);
    }
  }
  const pic = el('img', 'pbx-made-item');
  pic.src = o.icon;
  pic.alt = '';
  pic.draggable = false;
  stage.append(pic);
  const title = el('div', 'pbx-title');
  title.append(rarityNameEl(o.name, o.rank), document.createTextNode(' made'));
  const foot = el('div', 'pbx-foot');
  panel.append(title, stage, el('div', 'pbx-hint', o.line), foot);
  o.sound?.(rankTier(o.rank));
  return new Promise((resolve) => {
    const close = (): void => {
      window.removeEventListener('keydown', onKey, true);
      scrim.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    const b = textButton('Take it', close, 'pbx-btn pbx-done');
    foot.append(b);
    b.focus({ preventScroll: true });
  });
}
