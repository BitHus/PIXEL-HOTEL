// BARREL BOWLING view (PLAN-FUN-MINIGAMES item 1, owner Q51): a score-only game from a row in the bar's Menu panel, next to Mug Tower.
// Swipe up on the lane (phone) or drag and release (PC): the swipe sets aim and power, a bend in it curves the barrel. Space rolls straight (arrows aim).
// 3 frames of 2 rolls, a chalk scoreboard, the best total is a device pref (prefs.barrelBowlingBest). No rules in shared/, no save. The maths is barrelBowling.ts.
import { PALETTE } from '@pixel-hotel/shared';
import { loadPrefs, reduceShakeOn, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { againLabel, paidAgain, reportMinigame } from '../carnival/minigameBus.ts';
import {
  BALL_R, BALL_START, FRAMES, LANE_L, LANE_W, MAX_AIM, PIN_COUNT, PIN_R, addRoll, bestLine, endLine, frameViews, isDone, newBowl, pathBend, pinSpots, position, recordBest,
  rollKind, simulateRoll, swipeToInput, totalOf, type BowlState, type RollFrame, type RollInput, type Vec,
} from './barrelBowling.ts';

export interface BarrelBowling3dHooks {
  panels: Panels;
  toast: Toast;
  /** The device storage for the best. Without it the best lasts for the session. */
  storage?: SaveStorage;
  /** A new best was set: guests nearby cheer (cosmetic only, no reward). */
  onBest?: () => void;
}

const MARGIN = 6;
const VIEW_W = LANE_W + MARGIN * 2;
const VIEW_H = LANE_L + 8;
const SCALE = 3;
const col = (i: number): string => PALETTE[i]!;
/** Settle time after the last tankard stops, before the next set-up. */
const SETTLE_MS = 850;

type Phase = 'ready' | 'rolling' | 'settle' | 'over';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export function setupBarrelBowling3d(ui: HTMLElement, h: BarrelBowling3dHooks) {
  const { panels, toast } = h;
  const reduced = (): boolean => reduceShakeOn(h.storage ? loadPrefs(h.storage).reduceShake : null);
  let best = h.storage ? loadPrefs(h.storage).barrelBowlingBest : 0;

  const shell = panelShell(ui, 'bowl-panel', 'Barrel Bowling');
  const chalk = el('div', 'catalog-sub mug-chalk', bestLine(best));
  const board = el('div', 'bowl-score');
  const canvas = el('canvas', 'bowl-lane');
  canvas.width = VIEW_W * SCALE;
  canvas.height = VIEW_H * SCALE;
  canvas.setAttribute('aria-label', 'Barrel Bowling lane. Swipe up to roll the barrel. Bend the swipe to curve it.');
  const note = el('div', 'catalog-sub mug-note bowl-note');
  shell.body.append(chalk, board, note, canvas);
  const again = el('button', 'btn', 'New game');
  again.type = 'button';
  const closeBtn = el('button', 'btn', 'Close');
  closeBtn.type = 'button';
  shell.strip.append(again, closeBtn);
  closeBtn.addEventListener('click', () => panels.close());

  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  let bowl: BowlState = newBowl();
  let phase: Phase = 'ready';
  let spots: Vec[] = pinSpots();
  let standing: boolean[] = Array.from({ length: PIN_COUNT }, () => true);
  /** Fallen tankards still lying on the lane (shown until the sweep). */
  let lying: { x: number; y: number }[] = [];
  let frames: RollFrame[] = [];
  let fi = 0;
  let pending: { knocked: number; up: number; first: boolean; ids: number[] } | null = null;
  let settleAt = 0;
  let sparks: Spark[] = [];
  let banner: { text: string; t: number } | null = null;
  let flash = 0;
  let shake = 0;
  let kbAim = 0;
  let raf = 0;
  let last = 0;
  let drag: { pts: Vec[]; id: number } | null = null;
  let firstAtSetup = true;

  const setUp = (all: boolean): void => {
    if (all) {
      spots = pinSpots();
      standing = Array.from({ length: PIN_COUNT }, () => true);
    }
    lying = [];
    firstAtSetup = all;
  };
  /** A restart by the player: L2c after a paid booth round the carnival offers the next ticketed game (minigameBus paidAgain). */
  const restart = (): void => {
    if (phase === 'over' && paidAgain('bowling')) return;
    resetGame();
  };
  const resetGame = (): void => {
    again.textContent = 'New game';
    bowl = newBowl();
    phase = 'ready';
    sparks = [];
    banner = null;
    flash = 0;
    frames = [];
    fi = 0;
    pending = null;
    setUp(true);
    renderBoard();
    note.textContent = 'Swipe up to roll. Aim with the swipe, bend it to curve.';
  };

  function renderBoard(): void {
    const views = frameViews(bowl.rolls);
    board.textContent = '';
    const pos = position(bowl.rolls);
    views.forEach((f, i) => {
      const cell = el('div', `bowl-frame${i === pos.frame && !pos.done ? ' now' : ''}`);
      const marks = el('div', 'bowl-marks');
      for (const m of f.marks) marks.append(el('span', 'bowl-mark', m));
      cell.append(el('div', 'bowl-fn', String(i + 1)), marks, el('div', 'bowl-ft', f.total === null ? '' : String(f.total)));
      board.append(cell);
    });
    const tot = el('div', 'bowl-frame bowl-total');
    tot.append(el('div', 'bowl-fn', 'Total'), el('div', 'bowl-marks'), el('div', 'bowl-ft', String(totalOf(bowl.rolls))));
    board.append(tot);
  }

  function roll(input: RollInput): void {
    if (phase !== 'ready') return;
    const pos = position(bowl.rolls);
    const res = simulateRoll(standing, input, spots);
    pending = { knocked: res.knocked.length, up: pos.up, first: firstAtSetup, ids: res.knocked };
    frames = res.frames;
    fi = 0;
    phase = 'rolling';
    lying = [];
    audio3d.sfx('pourStart');
    note.textContent = res.gutter ? 'Gutter...' : '';
    if (reduced()) fi = frames.length - 1;
  }

  function landed(): void {
    const p = pending!;
    pending = null;
    const fin = frames[frames.length - 1]!;
    // standing tankards keep where they ended; knocked ones lie there until the sweep
    const nextStanding = standing.slice();
    const nextSpots = spots.slice();
    const lie: { x: number; y: number }[] = [];
    fin.pins.forEach((pf, i) => {
      if (standing[i] && pf.fallen) {
        nextStanding[i] = false;
        lie.push({ x: pf.x, y: pf.y });
      } else if (standing[i]) nextSpots[i] = { x: pf.x, y: pf.y };
    });
    standing = nextStanding;
    spots = nextSpots;
    lying = lie.filter((l) => l.y < LANE_L);
    bowl = addRoll(bowl, p.knocked);
    renderBoard();
    const kind = rollKind(p.up, p.knocked, p.first);
    const calm = reduced();
    if (kind === 'strike') {
      audio3d.sfx('perfect');
      audio3d.sfx('break');
      audio3d.tune([[523, 90], [659, 90], [784, 90], [1047, 220]]);
      banner = { text: 'STRIKE!', t: 0 };
      if (!calm) {
        flash = 1;
        shake = 1;
        for (let i = 0; i < 30; i++) sparks.push({ x: LANE_W / 2, y: 90, vx: (Math.random() - 0.5) * 80, vy: 10 + Math.random() * 40, age: 0 });
      }
      note.textContent = 'Strike! All six tankards down.';
    } else if (kind === 'spare') {
      audio3d.sfx('place');
      banner = { text: 'Spare!', t: 0 };
      note.textContent = 'Spare! Cleared the rest.';
    } else if (kind === 'miss') {
      audio3d.sfx('click');
      note.textContent = 'Missed every tankard.';
    } else {
      audio3d.sfx('break');
      note.textContent = `${p.knocked} down, ${p.up - p.knocked} left.`;
    }
    phase = 'settle';
    settleAt = performance.now() + SETTLE_MS;
  }

  function next(): void {
    if (isDone(bowl.rolls)) return finish();
    const pos = position(bowl.rolls);
    setUp(pos.up === PIN_COUNT);
    if (pos.up !== PIN_COUNT) lying = [];
    phase = 'ready';
    if (!note.textContent || /down|Missed|Spare|Strike|Gutter/.test(note.textContent)) note.textContent = `Frame ${pos.frame + 1}${pos.frame === FRAMES - 1 && pos.roll > 0 ? ', bonus roll' : ''}: swipe up to roll.`;
  }

  function finish(): void {
    phase = 'over';
    const total = totalOf(bowl.rolls);
    const rec = recordBest(best, total);
    if (rec.isNewBest) {
      best = rec.best;
      if (h.storage) savePrefs(h.storage, { ...loadPrefs(h.storage), barrelBowlingBest: best });
      chalk.textContent = bestLine(best);
      h.onBest?.();
      audio3d.sfx('findUltra');
      toast(`New best bowling game: ${best} points!`);
    }
    note.textContent = endLine(total, best, rec.isNewBest);
    reportMinigame('bowling', total); // L2c: a carnival booth may be listening (no reward here)
    again.textContent = againLabel('bowling', 'New game'); // after a paid booth round: the next game takes a ticket
    banner = { text: rec.isNewBest ? 'New best!' : 'Game over', t: 0 };
  }

  // ---- drawing ----
  const sx = (x: number): number => Math.round((x + MARGIN) * SCALE);
  const sy = (y: number): number => Math.round((VIEW_H - 4 - y) * SCALE);
  const px = (v: number): number => Math.round(v * SCALE);

  function tankard(x: number, y: number, fallen: boolean): void {
    const w = PIN_R * 2;
    if (fallen) {
      g.fillStyle = col(6);
      g.fillRect(sx(x - PIN_R) - 1, sy(y) - px(PIN_R * 0.55) - 1, px(w * 1.2) + 2, px(PIN_R * 1.1) + 2);
      g.fillStyle = col(1);
      g.fillRect(sx(x - PIN_R), sy(y) - px(PIN_R * 0.55), px(w * 1.2), px(PIN_R * 1.1));
      g.fillStyle = col(2);
      g.fillRect(sx(x - PIN_R + w * 1.2) - px(1), sy(y) - px(PIN_R * 0.4), px(1), px(PIN_R * 0.8));
      return;
    }
    const left = sx(x - PIN_R);
    const top = sy(y) - px(PIN_R * 1.7);
    g.fillStyle = col(6);
    g.fillRect(left - 1, top - 1, px(w) + 2, px(PIN_R * 2.1) + 2);
    g.fillStyle = col(1);
    g.fillRect(left, top, px(w), px(PIN_R * 2.1));
    g.fillStyle = col(3);
    g.fillRect(left, top, Math.max(1, px(w * 0.2)), px(PIN_R * 2.1));
    g.fillStyle = col(2); // foam top
    g.fillRect(left, top, px(w), px(PIN_R * 0.7));
    g.fillStyle = col(6); // handle
    g.fillRect(left + px(w), top + px(PIN_R * 0.7), px(1.2), px(PIN_R * 1));
  }

  function barrel(x: number, y: number): void {
    const r = px(BALL_R);
    g.fillStyle = col(6);
    g.beginPath();
    g.arc(sx(x), sy(y), r + 1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col(1);
    g.beginPath();
    g.arc(sx(x), sy(y), r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col(3);
    g.beginPath();
    g.arc(sx(x) - r * 0.3, sy(y) - r * 0.3, r * 0.45, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col(6); // hoops
    g.fillRect(sx(x) - r, sy(y) - 1, r * 2, 2);
    g.fillRect(sx(x) - 1, sy(y) - r, 2, r * 2);
  }

  function draw(): void {
    const calm = reduced();
    const ox = shake > 0 && !calm ? Math.round((Math.random() - 0.5) * 6 * shake) : 0;
    g.save();
    g.translate(ox, 0);
    g.fillStyle = col(24);
    g.fillRect(-8, 0, canvas.width + 16, canvas.height);
    g.fillStyle = col(6); // gutters
    g.fillRect(0, 0, px(MARGIN), canvas.height);
    g.fillRect(sx(LANE_W), 0, px(MARGIN), canvas.height);
    g.fillStyle = col(4); // the lane
    g.fillRect(sx(0), 0, px(LANE_W), canvas.height);
    g.fillStyle = col(5);
    for (let i = 1; i < 8; i++) g.fillRect(sx((LANE_W / 8) * i), 0, 1, canvas.height);
    g.fillStyle = col(3); // foul line and arrows
    g.fillRect(sx(0), sy(BALL_START.y + 6), px(LANE_W), 2);
    for (let i = -2; i <= 2; i++) g.fillRect(sx(LANE_W / 2 + i * 7) - 1, sy(30 + Math.abs(i) * 5), 3, px(3));
    g.fillStyle = col(24); // the pit behind the tankards
    g.fillRect(sx(0), 0, px(LANE_W), sy(LANE_L - 4));
    g.fillStyle = col(6);
    g.fillRect(sx(0), sy(LANE_L - 4), px(LANE_W), 2);

    // tankards
    const f = frames[Math.min(Math.floor(fi), frames.length - 1)];
    if (phase === 'rolling' && f) {
      f.pins.forEach((p, i) => {
        if (!standing[i]) return;
        if (p.fallen) tankard(p.x, p.y, true);
        else tankard(p.x, p.y, false);
      });
    } else {
      spots.forEach((p, i) => {
        if (standing[i]) tankard(p.x, p.y, false);
      });
      for (const l of lying) tankard(l.x, l.y, true);
    }
    // the barrel
    if (phase === 'rolling' && f) barrel(f.ball.x, f.ball.y);
    else if (phase === 'ready') {
      const kb = drag ? 0 : kbAim;
      barrel(BALL_START.x, BALL_START.y);
      // aim guide: from the swipe, else the keys
      let angle = kb;
      if (drag && drag.pts.length > 1) {
        const a = drag.pts[0]!;
        const b = drag.pts[drag.pts.length - 1]!;
        const inp = swipeToInput(b.x - a.x, b.y - a.y, pathBend(drag.pts), canvas.getBoundingClientRect().height * 0.45);
        if (inp) angle = inp.angle;
        else angle = Number.NaN;
        if (inp) {
          // power gauge beside the barrel
          g.fillStyle = col(6);
          g.fillRect(px(2), sy(BALL_START.y + 30), px(3) + 2, px(30) + 2);
          g.fillStyle = col(11);
          g.fillRect(px(2) + 1, sy(BALL_START.y + 30) + 1 + Math.round((1 - inp.power) * px(30)), px(3), Math.round(inp.power * px(30)));
          const c = inp.curve;
          g.fillStyle = col(19);
          for (let k = 1; k <= 6; k++) {
            const t = k / 6;
            const yy = BALL_START.y + t * 60;
            const xx = BALL_START.x + Math.sin(inp.angle) * t * 60 + 0.5 * c * 13 * (t * 0.5) * (t * 0.5) * 60;
            g.fillRect(sx(xx) - 1, sy(yy) - 1, 3, 3);
          }
        }
      } else if (kb !== 0) {
        angle = kb;
      } else angle = Number.NaN;
      if (!Number.isNaN(angle) && !drag) {
        g.fillStyle = col(11);
        for (let k = 1; k <= 8; k++) g.fillRect(sx(BALL_START.x + Math.sin(angle) * k * 9) - 1, sy(BALL_START.y + Math.cos(angle) * k * 9) - 1, 3, 3);
      }
    }
    for (const s of sparks) {
      g.fillStyle = s.age % 0.2 < 0.1 ? col(11) : col(19);
      g.fillRect(sx(s.x), sy(s.y), 2, 2);
    }
    g.restore();
    if (flash > 0) {
      g.fillStyle = `rgba(254,231,97,${(flash * 0.25).toFixed(2)})`;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (banner) {
      g.textAlign = 'center';
      g.font = `bold ${Math.round(canvas.width * 0.16)}px monospace`;
      g.fillStyle = col(6);
      g.fillText(banner.text, canvas.width / 2 + 2, canvas.height * 0.45 + 2);
      g.fillStyle = col(11);
      g.fillText(banner.text, canvas.width / 2, canvas.height * 0.45);
    }
  }

  function frame(t: number): void {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    const lastRaw = last;
    last = t;
    if (phase === 'rolling') {
      fi += ((t - lastRaw) / 1000) * 60; // real time, so a slow device keeps the roll's length
      if (fi >= frames.length - 1) {
        fi = frames.length - 1;
        landed();
      }
    } else if (phase === 'settle' && t >= settleAt) next();
    for (const s of sparks) {
      s.vy -= 70 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.age += dt;
    }
    sparks = sparks.filter((s) => s.age < 1.5);
    flash = Math.max(0, flash - dt * 3);
    shake = Math.max(0, shake - dt * 4);
    if (banner && phase !== 'over') {
      banner.t += dt;
      if (banner.t > 1.1) banner = null;
    }
    draw();
  }

  // ---- input ----
  const local = (e: PointerEvent): Vec => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'over') return restart();
    if (phase !== 'ready') return;
    drag = { pts: [local(e)], id: e.pointerId };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // not every environment supports capture
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.pts.push(local(e));
  });
  const end = (e: PointerEvent, cancel: boolean): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const pts = drag.pts;
    pts.push(local(e));
    drag = null;
    if (cancel || phase !== 'ready') return;
    const a = pts[0]!;
    const b = pts[pts.length - 1]!;
    const inp = swipeToInput(b.x - a.x, b.y - a.y, pathBend(pts), canvas.getBoundingClientRect().height * 0.45);
    if (inp) roll(inp);
    else note.textContent = 'Swipe UP on the lane, longer for more power.';
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  note.addEventListener('pointerdown', () => {
    if (phase === 'over') restart();
  });

  const onKey = (e: KeyboardEvent): void => {
    if (panels.open !== 'barrelbowling') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      kbAim = Math.max(-MAX_AIM, Math.min(MAX_AIM, kbAim + (e.key === 'ArrowLeft' ? -0.02 : 0.02)));
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      if (phase === 'over') restart();
      else roll({ angle: kbAim, power: 0.75, curve: 0 });
    }
  };
  again.addEventListener('click', () => restart());
  window.addEventListener('keydown', onKey, true);

  panels.add(
    'barrelbowling',
    shell.el,
    () => {
      kbAim = 0;
      resetGame();
      chalk.textContent = bestLine(best);
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    () => cancelAnimationFrame(raf),
  );

  /** The Barrel Bowling row in the bar's Menu panel (tavernPanels decorateMenu), right after the Mug Tower row. */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let row = panel.querySelector<HTMLElement>('.bowl-row');
    if (!row) {
      row = el('div', 'mug-row bowl-row');
      const b = el('button', 'btn small', 'Play Barrel Bowling');
      b.type = 'button';
      b.addEventListener('click', () => panels.show('barrelbowling'));
      row.append(b, el('span', 'catalog-sub mug-row-line'));
      const mugRow = panel.querySelector('.mug-row:not(.bowl-row)');
      if (mugRow) mugRow.after(row);
      else list.parentElement.insertBefore(row, list);
    }
    row.querySelector('.mug-row-line')!.textContent = bestLine(best);
  };

  return { decorateMenu, open: (): void => panels.show('barrelbowling') };
}
