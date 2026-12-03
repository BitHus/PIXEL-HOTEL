// 3D hold-to-pour: the 2D game's pour state machine (game/pourControl.ts, rules in shared/src/pour.ts) driven by the 3D view.
// While the avatar waits at the taps (event 'pour_ready') a press ANYWHERE pours; the release calls GameAPI.pourHeld once.
// SERVING LOOP 4 DEC (docs/PLAN-SERVING-LOOP-4DEC.md): ONE gauge over the tap stand, a rounded glass in the drink's colour with the
// green perfect band (pourRangeOf: a skill that widens the window widens the band), shown from the moment the avatar waits (so the
// target is seen before the press), a cue pill that says what to do NOW (Hold to pour / Fill to the green / Let go! / Too full!),
// the glass rings green in the window (one short buzz on a phone), and on the release a grade word pops over the tap
// (Perfect! +10% tip / A bit short / Spilled a bit). The look is pour3d.css; the words and the clamp are pure (pourLook.ts).
// PERFECT STREAK (owner YES 4 Dec, LOOK ONLY): perfect pours in a row show as a small 'x2', 'x3' ... badge by the glass (serveLoop.ts);
// it never changes the tip or any rule, and any other grade resets it.
import { getMaterialType, POUR_MAX_FILL, pourRangeOf, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { createPourControl } from '../../game/pourControl.ts';
import type { Toast } from '../../ui/toast.ts';
import { itemColor } from '../core/itemColor.ts';
import { clampAnchor, pourBand, pourCue, pourGradePop, pourPhase, type PourPhase } from './pourLook.ts';
import { nextStreak, streakLabel } from './serveLoop.ts';
import type { TavernStore } from './tavernStore.ts';
import './pour3d.css';

/** The gauge stays under the top HUD band (top bar + guide chip, CSS px). */
const POUR_TOP_CLEAR = 104;
/** TESTER 4 DEC EVENING 2: the lowest edge of the (expanded) guide card on screen + room for the cue pill, 0 when no card shows. */
function guideBottom(): number {
  let b = 0;
  for (const c of document.querySelectorAll<HTMLElement>('.g2.ui-panel, .first-ten.ui-panel')) {
    if (c.hidden || c.offsetParent === null) continue;
    b = Math.max(b, c.getBoundingClientRect().bottom + 34);
  }
  return b;
}
/** How long the grade word shows (ms; its CSS animation has the same length). */
const GRADE_SHOW_MS = 1100;

export interface Pour3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
  /** Screen point (CSS px) of a stand's top, or null. */
  standScreen(uid: number): { x: number; y: number } | null;
  /** True when a panel owns the pointer. */
  blocked(): boolean;
}

const buzz = (ms: number): void => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
};

export function createPour3d(ui: HTMLElement, h: Pour3dHooks) {
  let waitFor: { standUid: number; item: MaterialId; guestId: number } | null = null;
  let fill = 0;
  let lastStand: number | null = null;
  let lastAnchor: { x: number; y: number } | null = null;
  let phase: PourPhase = 'idle';
  let size = { half: 0, height: 0 };
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  const box = document.createElement('div');
  box.className = 'pour3d';
  box.hidden = true;
  box.setAttribute('aria-hidden', 'true');
  const cue = document.createElement('div');
  cue.className = 'pour3d-cue';
  const glass = document.createElement('div');
  glass.className = 'pour3d-glass';
  const band = document.createElement('div');
  band.className = 'pour3d-band';
  const level = document.createElement('div');
  level.className = 'pour3d-level';
  glass.append(band, level);
  const streakEl = document.createElement('div');
  streakEl.className = 'pour3d-streak';
  streakEl.hidden = true;
  box.append(cue, glass, streakEl);
  let streak = 0;
  const grade = document.createElement('div');
  grade.className = 'pour3d-grade';
  grade.hidden = true;
  grade.setAttribute('role', 'status');
  const gradeWord = document.createElement('b');
  const gradeSub = document.createElement('span');
  grade.append(gradeWord, gradeSub);
  ui.append(box, grade);
  let gradeTimer = 0;

  const setPhase = (p: PourPhase): void => {
    if (p === phase && cue.textContent) return;
    if (p === 'window' && phase !== 'window') buzz(12);
    phase = p;
    box.dataset.phase = p;
    cue.textContent = pourCue(p, touch);
    size = { half: 0, height: 0 }; // the cue's width changed: measure again
  };

  const control = createPourControl({
    skills: () => h.store.skills,
    stands: () => {
      if (!waitFor) return [];
      const s = h.standScreen(waitFor.standUid);
      return s ? [{ standUid: waitFor.standUid, screen: s, zoom: 2 }] : [];
    },
    taps: () => h.store.view.taps,
    drinkName: (id) => getMaterialType(id as MaterialId).name,
    blocked: h.blocked,
    onStart: () => {
      fill = 0;
      audio3d.sfx('pourStart');
    },
    onFill: (f) => {
      fill = f;
    },
    glug: (pitch) => audio3d.sfx('pourTick', pitch),
    toast: h.toast,
    onTapAway: () => h.toast('Hold to pour.'),
    onEnd: (ms, pick) => {
      control.done();
      void h.api.pourHeld(ms, pick).then((ok) => {
        if (!ok) {
          stop();
          h.toast('Nothing to pour.');
        }
      });
    },
  });

  const stop = (): void => {
    control.cancel();
    waitFor = null;
    fill = 0;
  };

  return {
    control,
    get waiting(): boolean {
      return waitFor !== null;
    },
    /** AF4: what the pour looks like now (for the tap drips and foam): the stand, the drink, the fill 0..1 and whether the press is down. Null = no pour waits. */
    get state(): { standUid: number; item: MaterialId; fill: number; pressing: boolean } | null {
      return waitFor ? { standUid: waitFor.standUid, item: waitFor.item, fill: Math.min(1, fill / POUR_MAX_FILL), pressing: control.pressing } : null;
    },
    get guestId(): number | null {
      return waitFor?.guestId ?? null;
    },
    /** The stand of the last pour (for the perfect sparkle; it stays after the wait ended). */
    get lastStand(): number | null {
      return lastStand;
    },
    /** Event 'pour_ready': the avatar stands at the taps. */
    wait(standUid: number, item: MaterialId, guestId: number): void {
      waitFor = { standUid, item, guestId };
      lastStand = standUid;
      fill = 0;
      control.wait(standUid, item);
      level.style.setProperty('--drink', itemColor(item));
      const b = pourBand(pourRangeOf(h.store.skills));
      band.style.bottom = `${b.bottom}%`;
      band.style.height = `${b.height}%`;
      setPhase('idle');
    },
    /** Event 'poured': the grade word pops over the tap (the mug goes on the tray in every case). */
    graded(g: 'under' | 'perfect' | 'over'): void {
      streak = nextStreak(streak, g);
      streakEl.textContent = streakLabel(streak);
      streakEl.hidden = streakEl.textContent === '';
      const at = lastAnchor;
      if (!at) return;
      const pop = pourGradePop(g);
      gradeWord.textContent = pop.word;
      gradeSub.textContent = pop.sub;
      grade.dataset.tone = pop.tone;
      grade.style.left = `${at.x}px`;
      grade.style.top = `${at.y}px`;
      // Restart the pop animation even when two pours follow closely.
      grade.hidden = true;
      void grade.offsetWidth;
      grade.hidden = false;
      if (g === 'perfect') buzz(30);
      window.clearTimeout(gradeTimer);
      gradeTimer = window.setTimeout(() => (grade.hidden = true), GRADE_SHOW_MS);
    },
    /** PERFECT STREAK (look only): perfect pours in a row this session. */
    get streak(): number {
      return streak;
    },
    /** Event 'poured', 'tray' (the mug is lifted) or 'pour_cancel' / 'tap_empty': the wait is over. */
    stop,
    /** Every frame: the gauge follows the stand on screen. */
    update(): void {
      const s = waitFor ? h.standScreen(waitFor.standUid) : null;
      box.hidden = !s;
      if (!s || !waitFor) return;
      setPhase(pourPhase(fill, control.pressing, pourRangeOf(h.store.skills)));
      level.style.height = `${Math.min(1, fill / POUR_MAX_FILL) * 100}%`;
      if (size.half === 0) size = { half: box.offsetWidth / 2, height: box.offsetHeight };
      const a = clampAnchor(s.x, s.y - 12, innerWidth, innerHeight, size.half, size.height, Math.max(POUR_TOP_CLEAR, guideBottom()));
      lastAnchor = { x: a.x, y: a.y - size.height };
      box.style.left = `${a.x}px`;
      box.style.top = `${a.y}px`;
    },
  };
}

export type Pour3d = ReturnType<typeof createPour3d>;
