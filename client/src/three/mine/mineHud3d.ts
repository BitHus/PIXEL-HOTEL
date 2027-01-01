// 3D dig mine HUD (HTML over the canvas, no frames on the permanent HUD): depth and hp top-left, the J6 PORTAL ARROW at the screen
// edge (runPortalHint: shows within the hint radius or after the pity time, stronger and pulsing the nearer the portal is), a rope-up
// progress line, the 2D run bar (ui/runBar.ts: bag, gems) and the potion + ROPE UP (its Leave) as corner discs. Buttons only call hooks.
import './mine3d.css';
import { blockAt, cartBanksHere, getMaterialType, getMineBlock, mineDepthLook, shaftName, type DungeonRun, type MineShaft, type PortalHint } from '@pixel-hotel/shared';
import { entryTrail, litTrail } from './entryTrail.ts';
import { Vector3 } from 'three';
import { actionKey, el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { NODE_MARK_H, WALL_H } from './mineLayout.ts';
import { carriedOre, oreTraces, type OreTrace } from './oreTrace.ts';
import { nextProspect, orePair, prospectBlocked } from './prospect.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { createRunBar } from '../../ui/runBar.ts';
import { dockRunButtons, oneRunMoney, runBarKey } from '../core/runCorner3d.ts';
import { runTopLane } from '../core/runTopLane3d.ts';
import { depthTitle, floorLines, showHp } from './mineHudLines.ts';

export interface MineHud3d {
  show(on: boolean): void;
  refresh(run: DungeonRun): void;
  /** Opens or closes the run bag (the Bag button of the bar). */
  bag(): void;
  prospect(enabled: boolean): void;
  prospectHint(run: DungeonRun, lit: ReadonlySet<number>, seen: ReadonlySet<number>, rig: CameraRig, from: { x: number; y: number }, t: number): void;
  /** MINE LIFT: the deepest depth ever reached (Player.mineDeepest), shown next to the depth. */
  deepest(n: number): void;
  /** The portal arrow: hint (null = none), the screen point of the avatar and of the portal (CSS px). */
  arrow(hint: PortalHint | null, from: { x: number; y: number }, to: { x: number; y: number }, t: number): void;
  /** Rope progress 0..1 (null = not roping). */
  rope(frac: number | null): void;
  /** 3.1 TRIP LINE: "This trip: Iron sword: 3 of 5 bars" under the depth (null = hidden). */
  trip(text: string | null): void;
  /** MINE 10 Dec: down the ladder: the screen comes up out of black with "Depth N" (a new deepest says so). */
  descend(depth: number, shaft?: MineShaft): void;
}

export function createMineHud3d(ui: HTMLElement, h: { potion(): void; ropeUp(): void; stuck(): void; say?(text: string): void }): MineHud3d {
  const top = el('div', 'mine3d-top');
  // M2 22 DEC: ONE line on the screen (the depth and its name); a tap opens the card with the goal, the ore pair and the floor's counts.
  // It never opens by itself, and a new floor closes it.
  const depth = el('button', 'mine3d-depth');
  depth.type = 'button';
  const depthName = el('span', 'mine3d-depth-name');
  depth.append(depthName, el('span', 'mine3d-chevron'));
  const more = el('div', 'ui-panel mine3d-more');
  const counts = el('div', 'mine3d-counts');
  const unfold = (on: boolean): void => {
    more.hidden = !on;
    top.classList.toggle('open', on);
    depth.setAttribute('aria-expanded', String(on));
    depth.title = on ? 'Close' : 'Goal and what is on this floor. Trace [G], way back [U]';
  };
  // The card and the bag open over the same spot: opening one closes the other.
  depth.addEventListener('click', () => {
    if (more.hidden && !drawer?.hidden) bagButton?.click();
    unfold(!!more.hidden);
  });
  const hpBar = el('div', 'mine3d-hp');
  const hpFill = el('div', 'mine3d-hp-fill');
  const hpText = el('span', 'mine3d-hp-text');
  hpBar.append(hpFill, hpText);
  const ropeBar = el('div', 'mine3d-rope');
  const ropeFill = el('div', 'mine3d-rope-fill');
  ropeBar.append(ropeFill, el('span', 'mine3d-rope-text', 'Climbing out... stand still'));
  ropeBar.hidden = true;
  const tripLine = el('div', 'mine3d-trip');
  tripLine.hidden = true;
  const pairLine = el('div', 'mine3d-pair');
  pairLine.hidden = true;
  pairLine.setAttribute('role', 'status');
  const pairText = el('span');
  const bearing = el('span', 'mine3d-bearing');
  bearing.setAttribute('role', 'img');
  const oreAt = new Vector3();
  const directions = ['right', 'lower right', 'down', 'lower left', 'left', 'upper left', 'up', 'upper right'];
  let checkAfter = 0;
  let count = 0;
  let fallback = '';
  let lastPair: string | null = null;
  const trace = el('button', 'mine3d-trace', 'Trace');
  trace.type = 'button';
  trace.hidden = true;
  const marks = Array.from({ length: 6 }, () => {
    const dot = el('span', 'mine3d-route-mark');
    dot.hidden = true;
    dot.setAttribute('aria-hidden', 'true');
    ui.append(dot);
    return dot;
  });
  let choices: OreTrace[] = [];
  let active: OreTrace | undefined;
  let load: OreTrace | undefined;
  let bagSize = 0;
  function resetTrace() {
    active = undefined;
    choices = [];
    load = undefined;
    trace.hidden = true;
    for (const mark of marks) mark.hidden = true;
    checkAfter = 0;
  }
  trace.onclick = () => {
    active = choices[active ? choices.indexOf(active) + 1 : 0];
    load = active?.haul ? active : undefined;
    checkAfter = 0;
  };
  function updateTrace(run: DungeonRun, lit: ReadonlySet<number>) {
    choices = oreTraces(run, lit, count === 2 ? 'haul' : 'pair');
    if (load?.haul) {
      const { item, cell, haul } = load;
      if (!run.dig?.kinds[cell] && carriedOre(run, item) > haul.carried) {
        fallback = getMaterialType(item).name + ' packed. Climb out';
        pairText.textContent = fallback;
        active = undefined;
        load = undefined;
      } else if (!run.dig?.kinds[cell] && run.drops?.some(d => d.item === item && !d.full)) {
        // Follow through the magnet delay, without reporting the haul before it is in the bag.
        active = undefined;
        choices = [];
        const pickup = 'Pick up ' + getMaterialType(item).name;
        if (pairText.textContent !== pickup) pairText.textContent = pickup;
      } else if (!choices.some(route => route.cell === cell)) {
        load = undefined;
        pairText.textContent = fallback;
      }
    }
    active = choices.find(route => route.cell === active?.cell);
    const next = choices[active ? choices.indexOf(active) + 1 : 0];
    trace.hidden = !choices.length;
    const label = !active ? (count === 2 ? 'Haul' : 'Trace') : next ? 'Next' : 'Clear';
    if (trace.textContent !== label) trace.textContent = label;
    trace.title = (next ? label + ' ' + getMaterialType(next.item).name : 'Clear ore trail') + ' [G]';
    trace.setAttribute('aria-label', trace.title);
  }
  function drawTrace(run: DungeonRun, rig: CameraRig, steps = active?.steps, target = active?.cell) {
    for (const [index, mark] of marks.entries()) {
      const cell = steps?.[index];
      mark.hidden = cell === undefined;
      if (cell === undefined) continue;
      const solid = !!run.dig?.kinds[cell];
      const y = solid ? (run.dig?.cave ? NODE_MARK_H : WALL_H) : 0.12;
      const p = rig.toScreen(oreAt.set(cell % run.map.cols + 0.5, y, Math.floor(cell / run.map.cols) + 0.5));
      mark.classList.toggle('cut', solid);
      mark.classList.toggle('target', target === cell);
      mark.classList.toggle('entry', returning);
      mark.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) rotate(45deg)';
    }
  }
  function refreshPair(run: DungeonRun): void {
    if (pairLine.hidden || run.status === 'dead' || run.status === 'left') return;
    const pair = orePair(run.bag);
    const blocked = prospectBlocked(run, pair);
    const key = pair.join(',') + ':' + (blocked ?? '');
    if (lastPair === key) return;
    lastPair = key;
    resetTrace();
    count = pair.length;
    checkAfter = 0;
    pairLine.classList.toggle('done', count === 2);
    fallback = blocked ?? (count === 2 ? 'Pair packed. Climb out' : count ? 'Find a different ore' : 'Find 2 ores');
    pairText.textContent = fallback;
    bearing.hidden = true;
    pairLine.replaceChildren(pairText, bearing);
    for (let i = 0; i < 2; i++) {
      const slot = el('span', 'mine3d-sample');
      const id = pair[i];
      if (id) {
        slot.classList.add('filled');
        const icon = el('img');
        icon.src = materialIconUrl(id);
        icon.alt = getMaterialType(id).name;
        slot.append(icon);
      } else slot.textContent = '?';
      pairLine.append(slot);
    }
    pairLine.append(trace);
  }
  const entry = el('button', 'mine3d-entry', 'Way back');
  entry.type = 'button';
  entry.hidden = true;
  entry.title = 'Trace the floor entrance [U]. Climb out works anywhere.';
  let returning = false;
  let trail: number[] | null = null;
  let trailKey = '';

  function stopTrail() {
    returning = false;
    trailKey = '';
    entry.hidden = true;
    entry.setAttribute('aria-pressed', 'false');
    more.append(entry);
    resetTrace();
  }
  entry.onclick = () => {
    if (returning) return stopTrail();
    returning = true;
    entry.setAttribute('aria-pressed', 'true');
    // On the way back the button stands under the line (its steps count down, a tap stops it), the card is closed.
    top.append(entry);
    unfold(false);
    resetTrace();
    pairText.textContent = fallback;
    bearing.hidden = true;
    arrow.hidden = true;
  };

  function showTrail(run: DungeonRun, seen: ReadonlySet<number>, lit: ReadonlySet<number>, rig: CameraRig) {
    const here = blockAt(run.player);
    if (!returning) {
      const spawn = blockAt(run.map.spawn);
      const hidden = !seen.has(spawn.r * run.map.cols + spawn.c) || Math.abs(here.c - spawn.c) + Math.abs(here.r - spawn.r) < 3;
      if (entry.hidden !== hidden) entry.hidden = hidden;
      if (entry.textContent !== 'Way back') entry.textContent = 'Way back';
      return false;
    }
    // Floor changes reset the HUD. Replan on a step, fresh light, digging or a hazard change.
    const key = [here.c, here.r, seen.size, run.dig?.rev].join('/');
    if (trailKey !== key) {
      trailKey = key;
      trail = entryTrail(run, seen);
    }
    if (!trail?.length) {
      h.say?.(trail ? 'Back at the entrance. Climb out works anywhere.' : 'Trail blocked. You can climb out here.');
      stopTrail();
      return false;
    }
    const label = 'Way back (' + trail.length + ') \u00d7';
    if (entry.textContent !== label) entry.textContent = label;
    drawTrace(run, rig, litTrail(trail, lit, marks.length), trail.at(-1));
    return true;
  }
  more.append(tripLine, pairLine, counts, entry);
  top.append(depth, hpBar, ropeBar, more);
  unfold(false);
  const arrow = el('div', 'mine3d-arrow');
  arrow.hidden = true;
  arrow.title = 'The portal is this way';
  const bar = createRunBar(ui, h.potion, () => {}, h.ropeUp, undefined, h.stuck);
  const leave = bar.el.querySelector<HTMLButtonElement>('.run-leave:not(.run-abandon)');
  if (leave) {
    leave.textContent = 'Climb out';
    leave.title = 'Climb out from here with everything (3 s, damage breaks it) [R]';
  }
  window.addEventListener('keydown', (e) => {
    if (top.hidden || !veil.hidden) return;
    if (leave && actionKey(e, 'r', leave)) return leave.click();
    // The routes live in the folding depth card. Show it before using the same button.
    const key = e.key.toLowerCase();
    if (key !== 'g' && key !== 'u') return;
    const route = key === 'g' ? trace : entry;
    if (route.hidden || (route === trace && pairLine.hidden)) return;
    if (!actionKey(e, key, depth)) return;
    if (more.hidden && !returning) depth.click();
    route.click();
  });
  const drawer = bar.el.querySelector<HTMLElement>('.run-drawer');
  const bagButton = bar.el.querySelector<HTMLButtonElement>('.run-bag-pill');
  bagButton?.addEventListener('click', () => unfold(false));
  // 24 Dec (sheet activity-ui): on a cart depth the open bag stands on the ore cart's wheels and says what the ladder does with it.
  drawer?.append(el('div', 'mine3d-cart-note', 'The ore cart is here: take the ladder and this rides up safe.'));
  // The way out stands top right; the potion is a slot of the bar (core/runCorner3d.ts).
  dockRunButtons(ui, bar.el, 'mine');
  const money = oneRunMoney(bar.el);
  let barKey = '';
  // MINE 10 Dec: the descend veil (black, fades out over the new depth) with its caption.
  const veil = el('div', 'mine3d-descend');
  const veilText = el('div', 'mine3d-descend-text');
  const veilSub = el('div', 'mine3d-descend-sub');
  veil.append(veilText, veilSub);
  veil.hidden = true;
  ui.append(top, arrow, veil);
  // FIXLIST CX-8: a run toast sits under the top column (Goal line), never over it.
  runTopLane(ui, top);
  top.hidden = true;
  let deepestEver = 1;
  let shownFloor = 1;
  let veilTimer = 0;
  let last: DungeonRun | null = null;
  let countsKey = '';
  let depthLine = '';
  const depthText = (): void => {
    const line = depthTitle(shownFloor, last?.floor === shownFloor ? last.dig?.shaft : undefined);
    if (line !== depthLine) {
      // Two short lines, the number and the name: on one line a phone cut the name off (playtest 24 Dec).
      depthLine = line;
      depthName.replaceChildren(...line.split(' \u00b7 ').map((t) => el('span', '', t)));
    }
    const lines = last ? floorLines(last, deepestEver) : [];
    const cart = !!last && cartBanksHere(last);
    if (bar.el.classList.contains('cart-here') !== cart) bar.el.classList.toggle('cart-here', cart);
    const key = lines.join('|');
    if (key === countsKey) return;
    countsKey = key;
    counts.replaceChildren(...lines.map((t) => el('div', '', t)));
  };

  return {
    show(on) {
      top.hidden = !on;
      bar.setHidden(!on);
      if (on) unfold(false);
      if (!on) { arrow.hidden = true; stopTrail(); }
      document.body.classList.toggle('in-mine3d', on);
    },
    prospect(enabled) {
      stopTrail();
      pairLine.hidden = !enabled;
      lastPair = null;
    },
    prospectHint(run, lit, seen, rig, from, t) {
      if (run.status !== 'active' || run.player.ropeUpAt != null) {
        if (returning || !entry.hidden || !trace.hidden) stopTrail();
        return;
      }
      if (showTrail(run, seen, lit, rig)) return;
      // Route search is independent of the frame rate. Recheck immediately after a bag change.
      if (pairLine.hidden) return;
      // Invalidate immediately when a step goes dark or the amount in the bag changes.
      const size = run.bag.slots.reduce((sum, slot) => sum + (slot.kind === 'material' ? slot.qty : 1), 0);
      if (size !== bagSize || active?.steps.some(cell => !lit.has(cell))) checkAfter = 0;
      bagSize = size;
      if (load?.haul && run.dig?.kinds[load.cell]) load.haul.carried = carriedOre(run, load.item);
      if (t >= checkAfter) updateTrace(run, lit);
      drawTrace(run, rig);
      if (t < checkAfter) return;
      checkAfter = t + 0.3;
      if (count === 2 && !active) {
        bearing.hidden = true;
        if (!load && pairText.textContent !== fallback) pairText.textContent = fallback;
        return;
      }
      const cell = active?.cell ?? nextProspect(run, lit);
      const kind = cell === null ? null : run.dig?.kinds[cell];
      if (cell === null || !kind) {
        if (!bearing.hidden) {
          pairText.textContent = fallback;
          bearing.hidden = true;
        }
        return;
      }
      const text = active?.haul
        ? (active.haul.space === 'stack' ? 'Stack ' : 'Slot ') + getMaterialType(active.item).name + ' (' + active.steps.length + ')'
        : active ? 'Trace ' + getMineBlock(kind).name + ' (' + active.steps.length + ')' : `Dig ${getMineBlock(kind).name}`;
      if (pairText.textContent !== text) pairText.textContent = text;
      // Project at the same height as the player so the arrow follows camera rotation.
      const cols = run.map.cols;
      const aim = active?.steps[0] ?? cell;
      const to = rig.toScreen(oreAt.set(aim % cols + 0.5, 0.8, Math.floor(aim / cols) + 0.5));
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      bearing.style.transform = `rotate(${angle}rad)`;
      const direction = directions[(Math.round(angle * 4 / Math.PI) + 8) % 8]!;
      if (bearing.getAttribute('aria-label') !== direction) bearing.setAttribute('aria-label', direction);
      if (bearing.hidden) bearing.hidden = false;
    },
    bag: () => bagButton?.click(),
    refresh(run) {
      refreshPair(run);
      const p = run.player;
      shownFloor = run.floor;
      last = run;
      if (hpBar.hidden === showHp(run)) hpBar.hidden = !showHp(run);
      depthText();
      const way = run.dig?.cave ? 'The ladder down is this way' : 'The portal is this way';
      if (arrow.title !== way) arrow.title = way;
      const hpNow = `${Math.max(0, p.hp)} / ${p.maxHp}`;
      if (hpText.textContent !== hpNow) {
        hpText.textContent = hpNow;
        hpFill.style.width = `${Math.max(0, Math.min(1, p.hp / p.maxHp)) * 100}%`;
        hpBar.classList.toggle('low', p.hp <= p.maxHp * 0.3);
      }
      const key = runBarKey(run); // P24-4: only what changed is written
      if (key === barKey) return;
      barKey = key;
      bar.el.classList.toggle('no-money', run.bag.gold + run.bag.gems <= 0);
      bar.refresh(run);
      money(run);
    },
    deepest(n) {
      deepestEver = n;
      depthText();
    },
    arrow(hint, from, to, t) {
      const onScreen = to.x > 24 && to.y > 60 && to.x < innerWidth - 24 && to.y < innerHeight - 90;
      if (returning || !hint || !hint.showArrow || onScreen) {
        arrow.hidden = true;
        return;
      }
      arrow.hidden = false;
      const a = Math.atan2(to.y - from.y, to.x - from.x);
      // On an ellipse inside the screen edge, toward the portal.
      const rx = innerWidth / 2 - 34;
      const ry = innerHeight / 2 - 90;
      const x = innerWidth / 2 + Math.cos(a) * rx;
      const y = innerHeight / 2 + Math.sin(a) * ry;
      const pulse = 0.5 + 0.5 * Math.sin(t * (3 + hint.near * 6));
      arrow.style.transform = `translate(${x - 18}px, ${y - 18}px) rotate(${a}rad) scale(${1 + pulse * 0.12 * (0.5 + hint.near)})`;
      arrow.style.opacity = String(Math.min(1, 0.45 + hint.near * 0.55 + (hint.pity ? 0.2 : 0)));
    },
    rope(frac) {
      ropeBar.hidden = frac === null;
      if (frac !== null) ropeFill.style.width = `${Math.round(frac * 100)}%`;
    },
    trip(text) {
      tripLine.hidden = !text;
      tripLine.textContent = text ?? '';
    },
    descend(n, shaft) {
      const record = n > deepestEver;
      if (record) deepestEver = n;
      depthText();
      unfold(false);
      // D4 L1: the depth's name under its number (and the record line after it).
      veilText.textContent = `Depth ${n}`;
      const name = shaft ? shaftName(shaft) : mineDepthLook(n).name;
      veilSub.textContent = record ? `${name} · Deeper than ever before` : name;
      veilSub.hidden = false;
      veil.hidden = false;
      // Restart the fade (a quick second ladder replays it).
      veil.classList.remove('go');
      void veil.offsetWidth;
      veil.classList.add('go');
      window.clearTimeout(veilTimer);
      veilTimer = window.setTimeout(() => {
        veil.hidden = true;
        veil.classList.remove('go');
      }, 1900);
    },
  };
}
