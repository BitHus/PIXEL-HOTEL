// 3D crypt HUD (HTML over the canvas, no frames on the permanent HUD): hp and floor in the top bar, the 2D run bar (ui/runBar.ts: bag,
// one gem counter: run coins are gems) at the bottom, the way out top right (core/runCorner3d.ts), and floating damage text that follows its world point. Buttons only call hooks.
import './crypt3d.css';
import { cacheLabel, readingMs, runeLabel, type DungeonRun } from '@pixel-hotel/shared';
import { moodHudWord } from './cryptDepthText.ts';
import { cryptLootLines, stairHint } from './cryptLoot.ts';
import { actionKey, el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { createRunBar } from '../../ui/runBar.ts';
import { dockRunButtons, edgeArrow, lootClear, oneRunMoney, runBarKey } from '../core/runCorner3d.ts';
import { runTopLane } from '../core/runTopLane3d.ts';
import { runTopFold } from '../core/runTopFold3d.ts';

export type FloatKind = 'dmg' | 'hurt' | 'heal' | 'miss' | 'xp' | 'hit' | 'fin' | 'clear' | 'sleep'; // 'clear' = a room is clear / an enemy stands open (gold word); C1 FIGHT 2: 'hit' = your hit (white), 'fin' = the finisher (gold, bigger)

interface Float {
  node: HTMLElement;
  at: () => { x: number; y: number } | null;
  age: number;
  /** VISUAL 18 DEC: px this float sits higher, so two words born together at one spot ('dart!' + '-2') never print over each other. */
  lift: number;
  /** C3: px to the side of its point. */
  side: number;
}

export interface CryptHud3d {
  show(on: boolean): void;
  wisps(text: string): void;
  wing: { root: HTMLElement; line: HTMLElement; select: HTMLButtonElement; retreat: HTMLButtonElement };
  refresh(run: DungeonRun): void;
  /** Opens or closes the run bag (the Bag button of the bar). */
  bag(): void;
  /** Floating text over a world point (`at` gives its screen point each frame; null = it is gone). */
  float(text: string, kind: FloatKind, at: () => { x: number; y: number } | null): void;
  update(dtS: number): void;
  /** RUN 3D-3 #7: the exit arrow at the screen edge (like the mine's portal arrow) once the stairs were seen and while they are off screen. */
  arrow(seen: boolean, from: { x: number; y: number }, to: { x: number; y: number }, t: number, run: DungeonRun, seenStairs: boolean): void;
  /** 3.1 TRIP LINE: "This trip: Skull lamp: 3 of 6 parts" under the floor (null = hidden). */
  trip(text: string | null): void;
  /** RT2 TODAY'S CRYPT: the chip under the floor naming today's twist (null = a random run: hidden). */
  twist(text: string | null): void;
  /** TESTER 4 DEC DAY 3 #6: the screen points of the unopened chests in view; a corner disc over one goes see-through. */
  loot(pts: readonly { x: number; y: number }[]): void;
  /** C3: you were hit: the hp bar shakes once. */
  hurt(): void;
  /** C3: xp from a kill: a short '+5 xp' beside the hp bar (kills in quick succession add up), never in the stack over the enemy. */
  xp(n: number): void;
  /** C3: one short line under the boss's bar for its reading time, at least BOSS_HINT_MS (what to watch for in his new phase). */
  bossHint(text: string): void;
  /** CRYPT 10 DEC: the boss bar (name + hp share) under the hp while the boss was seen and lives; null = hidden. */
  boss(b: { name: string; frac: number } | null): void;
  /** CRYPT 10 DEC STAIRS VEIL: the screen goes dark (`title` + `line` in the middle) or clears again (null). */
  veil(v: { title: string; line: string } | null): void;
}

/** CRYPT 10 DEC: the hp bar's pale "lost" chunk waits this long, then shrinks to the new hp. */
const HP_LAG_MS = 260;

const FLOAT_S = 0.9;
/** C3: the xp tick stays this long after the last kill; the boss's hint line. */
const XP_TICK_MS = 1600;
const BOSS_HINT_MS = 5000;
/** VISUAL 18 DEC / C3: floats this close never print over each other, whatever their age: a new one takes the lowest free line. */
const FLOAT_STACK_PX = 44;
const FLOAT_LINE_PX = 26;
/** How far a float rises in its life (px). */
const FLOAT_RISE_PX = 34;
/** C3: damage to YOU stands left of the doll, your own blows over the enemy. */
const HURT_SIDE_PX = -38;

/** Pure: the lowest free height (px) for a new float among those already there (their heights now). */
export function floatLift(taken: readonly number[]): number {
  let lift = 0;
  for (const h of [...taken].sort((a, b) => a - b)) if (Math.abs(h - lift) < FLOAT_LINE_PX) lift = h + FLOAT_LINE_PX;
  return lift;
}

export function createCryptHud3d(ui: HTMLElement, h: { potion(): void; eat(): void; abandon(): void; stuck(): void }): CryptHud3d {
  const top = el('div', 'crypt3d-top');
  const floor = el('div', 'crypt3d-floor');
  // CALM PLACES 20 DEC: the floor title stays; its counts (runes, caches), today's twist and the trip goal fold after a while.
  const floorHead = el('span', 'crypt3d-floor-head');
  const floorCounts = el('span', 'crypt3d-floor-counts run3d-extra');
  floor.append(floorHead, floorCounts);
  const hpBar = el('div', 'crypt3d-hp');
  const hpFill = el('div', 'crypt3d-hp-fill');
  const hpText = el('span', 'crypt3d-hp-text');
  // CRYPT 10 DEC: a hit leaves a pale chunk that drains after HP_LAG_MS (you SEE how much that blow took).
  const hpLag = el('div', 'crypt3d-hp-lag');
  // C3: the bar is the loudest thing of the HUD: a heart on its left end, the xp tick at its right.
  const hpRow = el('div', 'crypt3d-hp-row');
  const heart = pixelIcon('heart');
  heart.classList.add('crypt3d-hp-heart');
  const xpTick = el('span', 'crypt3d-xp');
  xpTick.hidden = true;
  let xpSum = 0;
  let xpTimer = 0;
  hpBar.append(hpLag, hpFill, hpText);
  hpRow.append(hpBar, heart, xpTick);
  let hpShare = -1;
  let bossWidth = '';
  let lagTimer = 0;
  const bossBox = el('div', 'crypt3d-boss');
  const bossName = el('div', 'crypt3d-boss-name');
  const bossBar = el('div', 'crypt3d-boss-bar');
  const bossFill = el('div', 'crypt3d-boss-fill');
  bossBar.append(bossFill);
  const bossLine = el('div', 'crypt3d-boss-hint');
  bossLine.hidden = true;
  let bossTimer = 0;
  bossBox.append(bossName, bossBar, bossLine);
  bossBox.hidden = true;
  const veilEl = el('div', 'crypt3d-veil');
  const veilTitle = el('div', 'crypt3d-veil-title');
  const veilLine = el('div', 'crypt3d-veil-line');
  veilEl.append(veilTitle, veilLine);
  const tripLine = el('div', 'crypt3d-floor run3d-trip run3d-extra');
  tripLine.hidden = true;
  const lootLine = el('div', 'crypt3d-haul');
  lootLine.hidden = true;
  const twistChip = el('div', 'crypt3d-twist run3d-extra');
  const twistText = el('span', 'crypt3d-twist-text');
  twistChip.append(el('span', 'crypt3d-twist-mark'), twistText);
  twistChip.hidden = true;
  const wisps = el('div', 'crypt3d-wisps');
  wisps.hidden = true;
  const wing = {
    root: el('div', 'crypt3d-wing'), line: el('div'), select: el('button'), retreat: el('button'),
  };
  wing.root.hidden = true;
  wing.retreat.textContent = 'Leave wing';
  wing.select.title = 'Choose wing or change target [G]';
  wing.retreat.title = 'Leave wing [L]';
  wing.root.append(wing.line, wing.select, wing.retreat);
  top.append(floor, twistChip, tripLine, lootLine, hpRow, bossBox, wisps, wing.root);
  top.hidden = true;
  const layer = el('div', 'crypt3d-floats');
  ui.append(top, layer, veilEl);
  const fold = runTopFold(top, floorHead, undefined, true); // C3: one line on arrival, the rest behind a tap on it
  let lastFloor = -1;
  const noteFold = (): void => fold.note([floorCounts.textContent, twistChip.hidden ? '' : twistText.textContent, tripLine.hidden ? '' : tripLine.textContent].filter(Boolean).join('|'));
  runTopLane(ui, top); // FIXLIST CX-8: a run toast sits under this column, never over the Goal line or the twist chip
  const bar = createRunBar(ui, h.potion, h.eat, () => {}, h.abandon, h.stuck);
  // The way out stands top right; Potion and Food are slots of the bar (core/runCorner3d.ts).
  const corner = dockRunButtons(ui, bar.el, 'crypt');
  const abandon = corner.querySelector<HTMLButtonElement>('.run-abandon');
  if (abandon) abandon.title += ' [X]';
  window.addEventListener('keydown', (e) => {
    if (top.hidden || veilEl.classList.contains('on')) return;
    if (abandon && actionKey(e, 'x', abandon)) abandon.click();
    if (actionKey(e, 'g', wing.select)) wing.select.click();
    if (actionKey(e, 'l', wing.retreat)) wing.retreat.click();
  });
  const money = oneRunMoney(bar.el);
  const clearLoot = lootClear(corner);
  let barKey = '';
  let hpKey = '';
  const arrowEl = el('div', 'mine3d-arrow crypt3d-arrow');
  arrowEl.hidden = true;
  arrowEl.title = 'The stairs are this way';
  const stairs = el('div', 'crypt3d-stair-hint');
  stairs.hidden = true;
  layer.append(stairs);
  ui.append(arrowEl);
  const floats: Float[] = [];

  return {
    wing,
    bag: () => bar.el.querySelector<HTMLButtonElement>('.run-bag-pill')?.click(),
    wisps(text) {
      if (wisps.textContent === text) return;
      wisps.textContent = text;
      wisps.hidden = !text;
    },
    show(on) {
      top.hidden = !on;
      layer.hidden = !on;
      if (on) fold.wake();
      bar.setHidden(!on);
      if (!on) arrowEl.hidden = true;
      document.body.classList.toggle('in-crypt3d', on);
      if (!on) {
        bossBox.hidden = true;
        veilEl.classList.remove('on');
        hpShare = -1;
        for (const f of floats) f.node.remove();
        floats.length = 0;
      }
    },
    refresh(run) {
      const p = run.player;
      // COUNTED CACHES: the floor's count rides on the floor line ('caches 1/4'; none counted = the line as before).
      // C5 RUNE GATE: the floor's rune keys ride on it too ('runes 1/3'; a floor without a gate shows nothing).
      const caches = cacheLabel(run.caches);
      const runes = runeLabel(run);
      const where = run.maxFloors > 1 ? `Crypt floor ${run.floor} / ${run.maxFloors}` : 'The crypt';
      // BIG-CRYPT-1: the floor mood's rule word rides on the first line ('Crypt floor 2 / 3 · Damp'; no mood rules = as before).
      const mood = moodHudWord(run);
      // With runes the counts take their own line (.crypt3d-floor is pre-line): a wrap never leaves a stray dot at a line end.
      // Tester 18 Dec (412 wide): 'caches' wrapped away from its '0/5'. Every count now takes the second line, and no piece breaks inside
      // (no-break spaces), so a narrow screen wraps only between pieces.
      const keep = (s: string): string => s.replace(/ /g, '\u00a0');
      const counts = [runes, caches].filter(Boolean).map((s) => keep(s as string)).join(' · ');
      const head = mood ? `${keep(where)} · ${keep(mood)}` : keep(where);
      if (floorHead.textContent !== head) floorHead.textContent = head;
      const countsLine = counts ? `\n${counts}` : '';
      if (floorCounts.textContent !== countsLine) floorCounts.textContent = countsLine;
      if (run.floor !== lastFloor) {
        lastFloor = run.floor;
        fold.wake();
      }
      noteFold();
      const share = Math.max(0, Math.min(1, p.hp / p.maxHp));
      const hpNow = `${Math.max(0, p.hp)} / ${p.maxHp}`;
      if (hpNow !== hpKey) {
        hpKey = hpNow;
        hpFill.style.width = `${share * 100}%`;
        hpBar.classList.toggle('low', p.hp <= p.maxHp * 0.3);
        hpText.textContent = hpNow;
      }
      if (share < hpShare) {
        window.clearTimeout(lagTimer);
        lagTimer = window.setTimeout(() => (hpLag.style.width = `${share * 100}%`), HP_LAG_MS);
      } else if (share !== hpShare) {
        window.clearTimeout(lagTimer);
        hpLag.style.width = `${share * 100}%`;
      }
      hpShare = share;
      const key = runBarKey(run); // P24-4: only what changed is written
      bar.refresh(run, key !== barKey);
      if (key !== barKey) {
        barKey = key;
        money(run);
      }
      const loot = cryptLootLines(run)?.join('\n') ?? '';
      if (lootLine.textContent !== loot) {
        lootLine.textContent = loot;
        lootLine.hidden = !loot;
      }
    },
    arrow(seen, from, to, t, run, seenStairs) {
      edgeArrow(arrowEl, seen, from, to, seen ? 0.6 : 0, t);
      const text = stairHint(run, seenStairs && arrowEl.hidden && to.y > 150 && to.y < innerHeight - 108);
      stairs.hidden = !text;
      if (!text) return;
      if (stairs.textContent !== text) stairs.textContent = text;
      const x = Math.max(86, Math.min(innerWidth - 86, to.x));
      stairs.style.transform = `translate(${x}px, ${to.y - 35}px) translate(-50%, -100%)`;
    },
    loot(pts) {
      clearLoot(pts);
    },
    hurt() {
      hpRow.classList.remove('hit');
      void hpRow.offsetWidth; // restart the shake
      hpRow.classList.add('hit');
    },
    xp(n) {
      xpSum += n;
      xpTick.textContent = `+${xpSum} xp`;
      xpTick.hidden = false;
      window.clearTimeout(xpTimer);
      xpTimer = window.setTimeout(() => {
        xpTick.hidden = true;
        xpSum = 0;
      }, XP_TICK_MS);
    },
    bossHint(text) {
      bossLine.textContent = text;
      bossLine.hidden = false;
      window.clearTimeout(bossTimer);
      bossTimer = window.setTimeout(() => (bossLine.hidden = true), readingMs(text, BOSS_HINT_MS));
    },
    boss(b) {
      if (bossBox.hidden !== !b) bossBox.hidden = !b;
      if (!b) return;
      if (bossName.textContent !== b.name) bossName.textContent = b.name;
      const width = `${Math.max(0, Math.min(1, b.frac)) * 100}%`;
      if (width === bossWidth) return; // asked every frame, written only on a change
      bossWidth = width;
      bossFill.style.width = width;
    },
    veil(v) {
      if (v) {
        veilTitle.textContent = v.title;
        veilLine.textContent = v.line;
      }
      veilEl.classList.toggle('on', !!v);
      veilEl.setAttribute('aria-hidden', v ? 'false' : 'true');
    },
    twist(text) {
      twistChip.hidden = !text;
      twistText.textContent = text ?? '';
      noteFold();
    },
    trip(text) {
      tripLine.hidden = !text;
      tripLine.textContent = text ?? '';
      noteFold();
    },
    float(text, kind, at) {
      const node = el('div', `crypt3d-float ${kind}`, text);
      layer.append(node);
      // VISUAL 18 DEC: a word born next to a still-young float at the same spot stacks one line above it.
      const p = at();
      const side = kind === 'hurt' && /^-/.test(text) ? HURT_SIDE_PX : 0;
      const taken: number[] = [];
      if (p) for (const f of floats) {
        const q = f.at();
        if (q && Math.abs(q.x + f.side - p.x - side) < FLOAT_STACK_PX) taken.push(p.y - q.y + f.lift + (f.age / FLOAT_S) * FLOAT_RISE_PX);
      }
      floats.push({ node, at, age: 0, lift: floatLift(taken), side });
    },
    update(dtS) {
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i]!;
        f.age += dtS;
        const p = f.at();
        if (!p || f.age > FLOAT_S) {
          f.node.remove();
          floats.splice(i, 1);
          continue;
        }
        const k = f.age / FLOAT_S;
        f.node.style.transform = `translate(${Math.round(p.x + f.side)}px, ${Math.round(p.y - 10 - f.lift - k * FLOAT_RISE_PX)}px) translate(-50%, -100%) scale(${k < 0.15 ? 0.7 + k * 3 : 1})`;
        f.node.style.opacity = String(k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1);
      }
    },
  };
}
