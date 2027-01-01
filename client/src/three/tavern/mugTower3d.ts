// MUG TOWER view (PLAN-FUN-MINIGAMES 2.2, owner Q51): a score-only timing game from a row in the bar's Menu panel.
// A mug slides over the stack; ONE tap anywhere on the board (or Space / Enter) drops it; only the overlap stays. The maths is mugTower.ts.
// No rules in shared/, no save: the best height is a device pref (prefs.mugTowerBest). The board is a small 2D canvas in a panelShell panel.
import { PALETTE } from '@pixel-hotel/shared';
import { loadPrefs, reduceShakeOn, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { boardFont } from './boardFont.ts';
import { audio3d } from '../audio/audio3d.ts';
import { againButton, mayRestart, reportMinigame } from '../carnival/minigameBus.ts';
import { FIELD, bestLine, dropMug, endLine, heightOf, newTower, recordBest, slideSpeed, sliderX, swayAt, type DropKind, type TowerState } from './mugTower.ts';

export interface MugTower3dHooks {
  panels: Panels;
  toast: Toast;
  /** The device storage for the best. Without it the best lasts for the session. */
  storage?: SaveStorage;
  /** A new best was set: guests nearby cheer (cosmetic only, no reward). */
  onBest?: () => void;
}

/** Board size in field units (width FIELD). */
const VIEW_H = 125;
const MUG_H = 12;
const BAR_Y = 106;
const GAP = 12;
/** Board px (fine enough for crisp words) and the outline's px. */
const BOARD_W = 400;
const LINE = 2;
const FALL_MS = 130;
const col = (i: number): string => PALETTE[i]!;

interface Piece {
  x: number;
  y: number;
  w: number;
  vy: number;
  vx: number;
}

type Phase = 'ready' | 'play' | 'over';

const sfxFor = (k: DropKind): 'perfect' | 'place' | 'break' => (k === 'perfect' ? 'perfect' : k === 'good' ? 'place' : 'break');

export function setupMugTower3d(ui: HTMLElement, h: MugTower3dHooks) {
  const { panels, toast } = h;
  const reduced = (): boolean => reduceShakeOn(h.storage ? loadPrefs(h.storage).reduceShake : null);
  let best = h.storage ? loadPrefs(h.storage).mugTowerBest : 0;

  const shell = panelShell(ui, 'mug-tower-panel', 'Mug Tower');
  const chalk = el('div', 'catalog-sub mug-chalk', bestLine(best));
  const canvas = el('canvas', 'mug-board');
  canvas.width = BOARD_W;
  canvas.height = Math.round((BOARD_W * VIEW_H) / FIELD);
  canvas.setAttribute('aria-label', 'Mug Tower board. Tap to drop the mug.');
  const note = el('div', 'catalog-sub mug-note');
  shell.body.append(chalk, canvas, note);
  const again = el('button', 'btn', 'Play again');
  again.type = 'button';
  const closeBtn = el('button', 'btn', 'Close');
  closeBtn.type = 'button';
  shell.strip.append(again, closeBtn);
  closeBtn.addEventListener('click', () => panels.close());

  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  let tower: TowerState = newTower();
  let phase: Phase = 'ready';
  let slideT0 = 0;
  let landT0 = -1e9;
  let landIdx = -1;
  let pieces: Piece[] = [];
  let flash = 0; // perfect flash 0..1
  let raf = 0;
  let last = 0;
  let sparkles: { x: number; y: number; vx: number; vy: number; age: number }[] = [];

  const reset = (): void => {
    tower = newTower();
    pieces = [];
    sparkles = [];
    landIdx = -1;
    flash = 0;
  };
  const start = (now: number): void => {
    reset();
    phase = 'play';
    againButton(again, 'mug_tower', 'Play again', true);
    slideT0 = now;
    note.textContent = 'Tap to drop. A perfect landing keeps the mug whole.';
  };
  const topW = (): number => tower.mugs[tower.mugs.length - 1]!.w;
  const level = (): number => tower.mugs.length - 1;
  /** How far the view scrolls down once the tower is taller than the board. */
  const scrollOf = (): number => Math.max(0, (level() + 1) * MUG_H - 58);
  const mugY = (lv: number): number => BAR_Y - (lv + 1) * MUG_H + scrollOf();

  function finish(): void {
    phase = 'over';
    const height = heightOf(tower);
    const rec = recordBest(best, height);
    audio3d.sfx('break');
    if (rec.isNewBest) {
      best = rec.best;
      if (h.storage) savePrefs(h.storage, { ...loadPrefs(h.storage), mugTowerBest: best });
      chalk.textContent = bestLine(best);
      h.onBest?.();
      audio3d.sfx('findUltra');
      audio3d.tune([[523, 110], [659, 110], [784, 110], [1047, 260]]);
      if (!reduced()) for (let i = 0; i < 28; i++) sparkles.push({ x: FIELD / 2, y: 40, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 40, age: 0 });
      toast(`New best tower: ${best} mug${best === 1 ? '' : 's'}!`);
    }
    note.textContent = endLine(height, best, rec.isNewBest);
    reportMinigame('mug_tower', height); // L2c: a carnival booth may be listening (no reward here)
    againButton(again, 'mug_tower', 'Play again', true); // after a paid booth round: the next round takes a ticket
  }

  function drop(now: number): void {
    if (phase === 'ready') return start(now);
    if (phase !== 'play') return;
    const calm = reduced();
    const w = topW();
    const cx = sliderX(now - slideT0, w, slideSpeed(level() + 1));
    const r = dropMug(tower, cx, now, calm);
    const y = mugY(level() + 1);
    if (r.kind === 'miss') {
      tower = r.state;
      pieces.push({ x: cx, y, w, vy: 0, vx: cx > FIELD / 2 ? 14 : -14 });
      finish();
      return;
    }
    tower = r.state;
    landIdx = level();
    landT0 = now;
    slideT0 = now;
    if (r.cut) pieces.push({ x: r.cut.side > 0 ? cx + w / 2 - r.cut.w / 2 : cx - w / 2 + r.cut.w / 2, y, w: r.cut.w, vy: 0, vx: r.cut.side * 16 });
    audio3d.sfx(sfxFor(r.kind), r.kind === 'perfect' ? Math.min(1, 0.2 + tower.streak * 0.12) : undefined);
    if (r.kind === 'perfect' && !calm) flash = 1;
    note.textContent = r.kind === 'perfect' ? `Perfect!${tower.streak > 1 ? ` ${tower.streak} in a row.` : ''}` : 'Tap to drop the next mug.';
  }

  // ---- drawing ----
  function mug(x: number, y: number, w: number, foam: boolean): void {
    const s = canvas.width / FIELD;
    const px = (v: number): number => Math.round(v * s);
    const left = x - w / 2;
    g.fillStyle = col(6);
    g.fillRect(px(left) - LINE, px(y) - LINE, px(w) + 2 * LINE, px(MUG_H) + 2 * LINE); // outline
    g.fillStyle = col(1);
    g.fillRect(px(left), px(y), px(w), px(MUG_H));
    g.fillStyle = col(3); // light from the top-left
    g.fillRect(px(left), px(y), Math.max(1, px(w * 0.18)), px(MUG_H));
    g.fillStyle = col(4);
    g.fillRect(px(left), px(y + MUG_H * 0.7), px(w), px(MUG_H * 0.3));
    if (foam) {
      g.fillStyle = col(2);
      g.fillRect(px(left), px(y), px(w), px(2.2));
      g.fillRect(px(left + w * 0.15), px(y - 1.2), px(w * 0.3), px(1.6));
      g.fillRect(px(left + w * 0.55), px(y - 0.8), px(w * 0.25), px(1.4));
    }
    // handle on the right
    g.fillStyle = col(6);
    g.fillRect(px(left + w) - LINE, px(y + 1.6), px(2.4) + 2 * LINE, px(MUG_H - 3.2));
    g.fillStyle = col(1);
    g.fillRect(px(left + w), px(y + 2.4), px(1.4), px(MUG_H - 4.8));
  }

  function draw(now: number): void {
    const s = canvas.width / FIELD;
    const calm = reduced();
    g.fillStyle = col(24);
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = col(6); // wall planks
    for (let i = 0; i < 8; i++) g.fillRect(0, Math.round(((i * 17 + scrollOf()) % 140) * s), canvas.width, LINE);
    const barTop = (BAR_Y + MUG_H + scrollOf()) * s; // the bar top
    g.fillStyle = col(5);
    g.fillRect(0, barTop, canvas.width, canvas.height - barTop);
    g.fillStyle = col(4);
    g.fillRect(0, barTop, canvas.width, 3 * s);
    g.fillStyle = col(3);
    g.fillRect(0, barTop, canvas.width, Math.max(1, s * 0.6));
    for (let i = 0; i < tower.mugs.length; i++) {
      const m = tower.mugs[i]!;
      let y = mugY(i);
      if (i === landIdx && now - landT0 < FALL_MS) y -= (1 - (now - landT0) / FALL_MS) * GAP;
      mug(m.x + swayAt(i, now, calm), y, m.w, i === level());
    }
    if (phase !== 'over') {
      const w = topW();
      const x = phase === 'play' ? sliderX(now - slideT0, w, slideSpeed(level() + 1)) : FIELD / 2;
      const y = mugY(level() + 1) - GAP;
      if (phase === 'play') {
        g.fillStyle = 'rgba(254,231,97,0.18)'; // a faint drop guide
        const gh = mugY(level()) - y - MUG_H;
        if (gh > 0) g.fillRect(Math.round((x - w / 2) * s), Math.round((y + MUG_H) * s), Math.round(w * s), Math.round(gh * s));
      }
      mug(x, y, w, true);
    }
    for (const p of pieces) mug(p.x, p.y, p.w, false);
    for (const sp of sparkles) {
      g.fillStyle = sp.age % 0.2 < 0.1 ? col(11) : col(19);
      g.fillRect(Math.round(sp.x * s), Math.round(sp.y * s), 4, 4);
    }
    if (flash > 0) {
      g.fillStyle = `rgba(254,231,97,${(flash * 0.25).toFixed(2)})`;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    g.textAlign = 'center';
    g.font = `bold ${Math.round(canvas.width * 0.09)}px ${boardFont()}`;
    g.fillStyle = col(11);
    g.fillText(String(heightOf(tower)), canvas.width / 2, canvas.width * 0.13);
    if (phase !== 'play') {
      g.font = `bold ${Math.round(canvas.width * 0.055)}px ${boardFont()}`;
      g.fillStyle = col(19);
      g.fillText(phase === 'ready' ? 'Tap to start' : 'Tower down!', canvas.width / 2, canvas.width * 0.26);
    }
  }

  function frame(t: number): void {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    for (const p of pieces) {
      p.vy += 160 * dt;
      p.y += p.vy * dt;
      p.x += p.vx * dt;
    }
    pieces = pieces.filter((p) => p.y < VIEW_H + 20);
    for (const sp of sparkles) {
      sp.vy += 90 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.age += dt;
    }
    sparkles = sparkles.filter((sp) => sp.age < 1.6);
    flash = Math.max(0, flash - dt * 4);
    draw(t);
  }

  const onKey = (e: KeyboardEvent): void => {
    if (panels.open !== 'mugtower' || e.repeat) return;
    if (e.target instanceof HTMLButtonElement && shell.el.contains(e.target)) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      drop(performance.now());
    }
  };
  const tap = (e: Event): void => {
    e.preventDefault();
    drop(performance.now());
  };
  canvas.addEventListener('pointerdown', tap);
  // The note line under the board is a 44 px tap area too (one thumb on a phone).
  note.addEventListener('pointerdown', tap);
  again.addEventListener('click', () => {
    if (mayRestart('mug_tower', phase !== 'ready')) {
      again.blur(); // Return Space / Enter to the board after Start or Play again.
      start(performance.now());
    }
  });
  window.addEventListener('keydown', onKey, true);

  panels.add(
    'mugtower',
    shell.el,
    () => {
      reset();
      phase = 'ready';
      againButton(again, 'mug_tower', 'Start', false);
      note.textContent = 'Tap to drop. Only what lands on the stack stays.';
      chalk.textContent = bestLine(best);
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    () => cancelAnimationFrame(raf),
  );

  /** The Mug Tower row in the bar's Menu panel (tavernPanels decorateMenu). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let row = panel.querySelector<HTMLElement>('.mug-row');
    if (!row) {
      row = el('div', 'mug-row');
      const b = el('button', 'btn small', 'Play Mug Tower');
      b.type = 'button';
      b.addEventListener('click', () => panels.show('mugtower'));
      row.append(b, el('span', 'catalog-sub mug-row-line'));
      list.parentElement.insertBefore(row, list);
    }
    row.querySelector('.mug-row-line')!.textContent = bestLine(best);
  };

  return { decorateMenu, open: (): void => panels.show('mugtower') };
}
