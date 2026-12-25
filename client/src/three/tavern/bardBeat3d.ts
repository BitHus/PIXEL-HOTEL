// F4 BARD'S BEAT view (ROADMAP 2.16d, PLAN-FUN-MINIGAMES 4): a short, calm rhythm game from a row in the bar Menu's "Tavern fun" fold.
// Notes drift along a lane to a ring; ONE tap on the beat (the big pad, the lane, Space or Enter) plays the note. Every rule (the judge, the
// windows, streak, score, the tunes) is shared/src/bardBeat.ts; this file only draws, listens and plays sound through audio3d.
// SKILL ONLY: no GameAPI call, no gems, gold, tokens or items, no save: the best streak is a device pref (prefs.bardBeatBest).
// SOUND OFF = visual-only mode: the same lane, plus a soft flash of the beat line on every beat. Reduced motion = no bounce, colour only.
import {
  BARD_APPROACH_MS,
  BARD_BEAT_ENABLED,
  BARD_HUM_STREAK,
  PALETTE,
  bardAdvance,
  bardBeatMs,
  bardBeats,
  bardBeatTunes,
  bardBestLine,
  bardCrowd,
  bardCueAt,
  bardEndLine,
  bardLeadIn,
  bardPerfectSong,
  bardSongMs,
  bardTap,
  newBardRun,
  recordBardBest,
  type BardBeat,
  type BardRun,
  type BardTune,
  type SeenMap,
} from '@pixel-hotel/shared';
import { loadPrefs, reduceShakeOn, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { stageOpen } from '../game/stageStore.ts';
import { againButton, mayRestart, PAID_AGAIN_LABEL, reportMinigame, restartOf } from '../carnival/minigameBus.ts';
import './bardBeat3d.css';

export interface BardBeat3dHooks {
  panels: Panels;
  toast: Toast;
  /** The device storage for the best streak and the sound setting. Without it the best lasts for the session. */
  storage?: SaveStorage;
  /** A new best streak was set: guests nearby cheer (look only, no reward). */
  onBest?: () => void;
  /** A good streak: seated guests hum along or clap (look only). */
  onCrowd?: (kind: 'hum' | 'clap') => void;
  /** A9: Player.seen, so the tunes the travelling bard taught show (bardVisit.ts bardBeatTunes). Without it only the house tunes. */
  seen?: () => SeenMap;
}

/** The lane canvas in its own pixels (CSS scales it, nearest-neighbour). */
const W = 280;
const H = 120;
/** The beat line: where a cue is when its beat falls. */
const HIT_X = 46;
const NOTE_R = 7;
const RING_R = 12;
/** How long a tap's colour stays on the pad and the ring (ms). */
const FEEDBACK_MS = 220;
/** A hit note rings at most this long (ms), so a slow tune never blurs. */
const NOTE_MAX_MS = 700;
const col = (i: number): string => PALETTE[i]!;

type Phase = 'ready' | 'play' | 'over';
type Feedback = 'perfect' | 'good' | 'stray';

export function setupBardBeat3d(ui: HTMLElement, h: BardBeat3dHooks) {
  const { panels, toast } = h;
  const prefs = () => (h.storage ? loadPrefs(h.storage) : null);
  const reduced = (): boolean => reduceShakeOn(prefs()?.reduceShake ?? null);
  /** Sound off (or volume 0) = the visual-only mode. */
  const soundOn = (): boolean => {
    const p = prefs();
    return p ? p.sound && p.volume > 0 : true;
  };
  let best = prefs()?.bardBeatBest ?? 0;

  let tunes = bardBeatTunes(h.seen?.() ?? {});
  let tune: BardTune | null = tunes[0] ?? null;
  let beats: BardBeat[] = tune ? bardBeats(tune) : [];
  let run: BardRun = newBardRun(beats);
  let phase: Phase = 'ready';
  let t0 = 0;
  let ticksDone = 0;
  let raf = 0;
  let fb: { kind: Feedback; at: number } | null = null;

  const shell = panelShell(ui, 'bard-panel', "Bard's Beat");
  const chalk = el('div', 'catalog-sub mug-chalk', bardBestLine(best));
  const picker = el('div', 'bard-tunes');
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Tune');
  const canvas = el('canvas', 'bard-lane');
  canvas.width = W;
  canvas.height = H;
  canvas.setAttribute('aria-label', "Bard's Beat lane. Tap when a note reaches the ring.");
  const stats = el('div', 'bard-stats');
  const streakEl = el('span', 'bard-streak', 'Streak 0');
  const scoreEl = el('span', 'bard-score', 'Score 0');
  stats.append(streakEl, scoreEl);
  const pad = el('button', 'bard-pad', 'Tap to start');
  pad.type = 'button';
  pad.setAttribute('aria-label', 'Tap on the beat');
  const note = el('div', 'catalog-sub bard-note');
  note.setAttribute('aria-live', 'polite');
  shell.body.append(chalk, picker, canvas, stats, pad, note);
  const listen = el('button', 'btn', 'Listen');
  listen.type = 'button';
  const again = el('button', 'btn', 'Play');
  again.type = 'button';
  const closeBtn = el('button', 'btn', 'Close');
  closeBtn.type = 'button';
  shell.strip.append(listen, again, closeBtn);
  closeBtn.addEventListener('click', () => panels.close());

  const tuneBtn = (t: BardTune) => {
    const b = el('button', `btn small bard-tune${t.taught ? ' taught' : ''}`, t.name);
    b.type = 'button';
    b.addEventListener('click', () => pick(t));
    picker.append(b);
    return { t, b };
  };
  let tuneBtns = tunes.map(tuneBtn);
  /** A9: a tune the bard taught since the last open joins the picker (data order). */
  function syncTunes(): void {
    const now = bardBeatTunes(h.seen?.() ?? {});
    if (now.length === tunes.length) return;
    tunes = now;
    picker.replaceChildren();
    tuneBtns = tunes.map(tuneBtn);
    tune = tunes.find((t) => t.id === tune?.id) ?? tunes[0] ?? null;
    beats = tune ? bardBeats(tune) : [];
  }

  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  let font = 'sans-serif';

  const readyLine = (): string => (soundOn() ? 'Tap when a note reaches the ring. Each tap plays the note.' : 'Sound is off: watch the ring and the flash of the line. It plays the same.');

  function syncChrome(): void {
    for (const { t, b } of tuneBtns) {
      b.setAttribute('aria-pressed', String(t === tune));
      b.disabled = phase === 'play';
    }
    listen.disabled = phase === 'play' || !soundOn();
    // At a booth one ticket is one song: no 'Restart' while it plays, after it both buttons offer the next ticketed song (minigameBus).
    const ticket = restartOf('bard_beat', phase !== 'ready') === 'ticket';
    againButton(again, 'bard_beat', phase === 'over' ? 'Play again' : phase === 'play' ? 'Restart' : 'Play', phase !== 'ready');
    pad.textContent = phase === 'play' ? 'Tap on the beat' : ticket ? `${PAID_AGAIN_LABEL} (tap)` : phase === 'over' ? 'Tap to play again' : 'Tap to start';
    streakEl.textContent = `Streak ${run.streak}`;
    streakEl.classList.toggle('hot', run.streak >= BARD_HUM_STREAK);
    scoreEl.textContent = `Score ${run.score}`;
    shell.el.classList.toggle('calm', reduced());
  }

  function pick(t: BardTune): void {
    if (phase === 'play') return;
    tune = t;
    beats = bardBeats(t);
    run = newBardRun(beats);
    phase = 'ready';
    note.textContent = readyLine();
    syncChrome();
  }

  /** Saves the best streak of the run so far (also when the panel closes mid-song). */
  function bank(): boolean {
    const rec = recordBardBest(best, run.bestStreak);
    if (!rec.isNewBest) return false;
    best = rec.best;
    if (h.storage) savePrefs(h.storage, { ...loadPrefs(h.storage), bardBeatBest: best });
    chalk.textContent = bardBestLine(best);
    return true;
  }

  function start(now: number): void {
    if (!tune || beats.length === 0) return;
    run = newBardRun(beats);
    phase = 'play';
    t0 = now;
    ticksDone = 0;
    fb = null;
    note.textContent = soundOn() ? 'Count in...' : 'Sound is off: follow the ring.';
    syncChrome();
  }

  function finish(): void {
    phase = 'over';
    const isNew = bank();
    note.textContent = bardEndLine(run, best, isNew);
    reportMinigame('bard_beat', run.bestStreak); // L2c: a carnival booth may be listening (no reward here)
    if (bardPerfectSong(run)) {
      audio3d.tune([[587, 120], [740, 120], [880, 120], [1175, 300]]);
      toast('A perfect song!');
    } else if (isNew) toast(`New best streak: ${best} note${best === 1 ? '' : 's'}!`);
    if (isNew) h.onBest?.();
    syncChrome();
  }

  function flashPad(kind: Feedback, now: number): void {
    fb = { kind, at: now };
    pad.classList.remove('j-perfect', 'j-good', 'j-stray');
    pad.classList.add(`j-${kind}`);
  }

  /** One tap at `now` (performance clock). */
  function tap(now: number): void {
    if (phase !== 'play') {
      if (mayRestart('bard_beat', phase === 'over')) start(now);
      return;
    }
    const before = run.streak;
    const r = bardTap(run, beats, now - t0);
    run = r.run;
    if (r.judge === 'perfect' || r.judge === 'good') {
      const b = beats[r.index]!;
      audio3d.tune([[b.hz, Math.min(NOTE_MAX_MS, Math.max(140, b.lenMs))]]);
      flashPad(r.judge, now);
      const crowd = bardCrowd(run.streak);
      if (crowd !== 'none' && run.streak % BARD_HUM_STREAK === 0) {
        h.onCrowd?.(crowd);
        note.textContent = crowd === 'clap' ? 'The guests clap in time!' : 'The guests hum along.';
      } else if (run.streak < BARD_HUM_STREAK) note.textContent = r.judge === 'perfect' ? 'Perfect!' : 'Good.';
    } else {
      flashPad('stray', now);
      if (before > 0) note.textContent = 'Off the beat. Wait for the ring.';
    }
    syncChrome();
  }

  // ---- drawing ----
  /** A note's height in the lane: higher pitch sits higher, like a line of written music. */
  function yOf(step: number): number {
    let lo = Infinity;
    let hi = -Infinity;
    for (const b of beats) {
      lo = Math.min(lo, b.step);
      hi = Math.max(hi, b.step);
    }
    const span = Math.max(1, hi - lo);
    return Math.round(H - 24 - ((step - lo) / span) * (H - 48));
  }
  const xOf = (p: number): number => Math.round(HIT_X + (1 - p) * (W - HIT_X + NOTE_R));

  function disc(x: number, y: number, r: number, fill: string): void {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  }

  function draw(now: number): void {
    const calm = reduced();
    const t = phase === 'play' ? now - t0 : -1;
    g.fillStyle = col(25);
    g.fillRect(0, 0, W, H);
    g.fillStyle = col(24); // four faint lines, like written music
    for (let i = 0; i < 4; i++) g.fillRect(0, Math.round(24 + (i * (H - 48)) / 3), W, 1);

    // The beat line. Visual-only mode (sound off): it flashes softly on every beat of the tune's pulse.
    let lineCol = col(21);
    if (phase === 'play' && tune && !soundOn()) {
      const b = bardBeatMs(tune);
      const since = ((t % b) + b) % b;
      if (since < 130) lineCol = col(19);
    }
    g.fillStyle = lineCol;
    g.fillRect(HIT_X - 1, 8, 2, H - 16);

    // The ring sits at the height of the next open note.
    const nextIdx = run.marks.findIndex((m) => m === null);
    const next = nextIdx >= 0 ? beats[nextIdx] : undefined;
    const fbOn = fb && now - fb.at < FEEDBACK_MS ? fb.kind : null;
    if (next) {
      const y = yOf(next.step);
      let r = RING_R;
      if (!calm && fbOn && fbOn !== 'stray') r += 3 * (1 - (now - fb!.at) / FEEDBACK_MS); // a small pop on a hit; none under reduced motion
      g.lineWidth = 2;
      g.strokeStyle = fbOn === 'perfect' ? col(11) : fbOn === 'good' ? col(12) : fbOn === 'stray' ? col(22) : col(10);
      g.beginPath();
      g.arc(HIT_X, y, r, 0, Math.PI * 2);
      g.stroke();
    }

    // The notes: open ones drift to the ring, judged ones keep their colour and leave.
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i]!;
      const p = phase === 'play' ? bardCueAt(b.ms, t, BARD_APPROACH_MS) : phase === 'ready' ? -1 : 2;
      if (p < 0 || p > 1.25) continue;
      const m = run.marks[i];
      const x = xOf(p);
      const y = yOf(b.step);
      disc(x, y, NOTE_R + 1, col(6));
      disc(x, y, NOTE_R, m === 'perfect' ? col(11) : m === 'good' ? col(12) : m === 'miss' ? col(22) : col(2));
      if (m === null) disc(x - 2, y - 2, 2, col(19)); // light from the top-left
    }

    // The count-in: 4, 3, 2, 1 in the middle of the lane.
    if (phase === 'play' && tune) {
      const ticks = bardLeadIn(tune);
      const left = ticks.filter((ms) => ms > t - bardBeatMs(tune!)).length;
      if (t < (beats[0]?.ms ?? 0) - bardBeatMs(tune) * 0.25 && left > 0 && t < ticks.length * bardBeatMs(tune)) {
        g.font = `bold 40px ${font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = col(10);
        g.fillText(String(left), W / 2, H / 2);
      }
    } else {
      g.font = `bold 16px ${font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = col(2);
      g.fillText(phase === 'ready' ? (tune?.name ?? 'No tune') : 'Song over', W / 2 + HIT_X / 2, H / 2);
    }
  }

  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    if (phase === 'play' && tune) {
      const t = now - t0;
      const ticks = bardLeadIn(tune);
      while (ticksDone < ticks.length && t >= ticks[ticksDone]!) {
        audio3d.tune([[ticksDone === ticks.length - 1 ? 990 : 660, 55]]);
        ticksDone += 1;
      }
      if (ticksDone === ticks.length && t >= (beats[0]?.ms ?? 0) - BARD_APPROACH_MS / 2 && note.textContent === 'Count in...') note.textContent = 'Tap on the beat.';
      const was = run;
      run = bardAdvance(run, beats, t);
      if (run !== was) syncChrome();
      if (run.over && t >= bardSongMs(beats)) finish();
    }
    if (fb && now - fb.at >= FEEDBACK_MS) {
      fb = null;
      pad.classList.remove('j-perfect', 'j-good', 'j-stray');
    }
    draw(now);
  }

  /** The event's own time when the browser gives it on the performance clock (closer to the finger than the handler's time). */
  const timeOf = (e: Event): number => {
    const now = performance.now();
    return e.timeStamp > 0 && Math.abs(e.timeStamp - now) < 500 ? e.timeStamp : now;
  };
  const onTap = (e: Event): void => {
    e.preventDefault();
    tap(timeOf(e));
  };
  canvas.addEventListener('pointerdown', onTap);
  pad.addEventListener('pointerdown', (e) => {
    pad.classList.add('down');
    onTap(e);
  });
  const up = (): void => pad.classList.remove('down');
  pad.addEventListener('pointerup', up);
  pad.addEventListener('pointercancel', up);
  pad.addEventListener('pointerleave', up);
  // A pointer already tapped on the press and Space / Enter go through the key listener; a click with no pointer behind it (detail 0:
  // a screen reader or switch control) is a tap of its own.
  pad.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail === 0) tap(performance.now());
  });
  const onKey = (e: KeyboardEvent): void => {
    if (panels.open !== 'bardbeat' || e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      tap(timeOf(e));
    }
  };
  window.addEventListener('keydown', onKey, true);
  again.addEventListener('click', () => {
    if (!mayRestart('bard_beat', phase !== 'ready')) return;
    if (phase === 'play') bank();
    start(performance.now());
  });
  listen.addEventListener('click', () => {
    if (phase === 'play' || beats.length === 0) return;
    audio3d.tune(beats.map((b, i) => [b.hz, Math.round((beats[i + 1]?.ms ?? b.ms + b.lenMs) - b.ms)] as const));
    note.textContent = 'Listen once, then tap it yourself.';
  });

  panels.add(
    'bardbeat',
    shell.el,
    () => {
      best = prefs()?.bardBeatBest ?? best;
      syncTunes();
      font = getComputedStyle(canvas).fontFamily || 'sans-serif';
      run = newBardRun(beats);
      phase = 'ready';
      fb = null;
      chalk.textContent = bardBestLine(best);
      note.textContent = tune ? readyLine() : 'No tune to play.';
      syncChrome();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    () => {
      cancelAnimationFrame(raf);
      if (phase === 'play') bank(); // a streak earned before closing still counts
      phase = 'ready';
    },
  );

  /** The Bard's Beat row in the bar's Menu panel (menuGroups3d folds .bard-row into "Tavern fun"). */
  const decorateMenu = (panel: HTMLElement): void => {
    // STAGED DISCOVERY: the row waits until the bard's beat is open (game/stageStore.ts).
    if (!BARD_BEAT_ENABLED || tunes.length === 0 || !stageOpen('bardsBeat')) {
      panel.querySelector('.bard-row')?.remove();
      return;
    }
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let row = panel.querySelector<HTMLElement>('.bard-row');
    if (!row) {
      row = el('div', 'bard-row');
      const b = el('button', 'btn small', "Play Bard's Beat");
      b.type = 'button';
      b.addEventListener('click', () => panels.show('bardbeat'));
      row.append(b, el('span', 'catalog-sub bard-row-line'));
      const after = panel.querySelector('.bowl-row') ?? panel.querySelector('.mug-row');
      if (after && after.parentElement !== list.parentElement) after.after(row);
      else list.parentElement.insertBefore(row, list);
    }
    row.querySelector('.bard-row-line')!.textContent = bardBestLine(best);
  };

  /** A9: opens the game on one tune (the one the bard just taught). */
  const openTune = (id: string): void => {
    panels.show('bardbeat');
    const t = tunes.find((x) => x.id === id);
    if (t) pick(t);
  };

  return { decorateMenu, open: (): void => panels.show('bardbeat'), openTune };
}
