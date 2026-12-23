// 3D hold-to-pour: the 2D game's pour state machine (game/pourControl.ts, rules in shared/src/pour.ts) driven by the 3D view.
// While the avatar waits at the taps (event 'pour_ready') a press ANYWHERE pours; the release calls GameAPI.pourHeld once.
// SERVING LOOP 4 DEC (docs/PLAN-SERVING-LOOP-4DEC.md): ONE gauge over the tap stand, a rounded glass in the drink's colour with the
// green perfect band (pourRangeOf: a skill that widens the window widens the band), shown from the moment the avatar waits (so the
// target is seen before the press), a cue pill that says what to do NOW (Hold to pour / Fill to the green / Let go! / Too full!),
// the glass rings green in the window (one short buzz on a phone), and on the release a grade word pops over the tap
// (Perfect! +10% tip / Hold longer / Release sooner). The look is pour3d.css; the words and the clamp are pure (pourLook.ts).
// PERFECT STREAK (owner YES 4 Dec, LOOK ONLY): perfect pours in a row show as a small 'x2', 'x3' ... badge by the glass (serveLoop.ts);
// it never changes the tip or any rule, and any other grade resets it.
// THE TAP YOU FEEL (24 Dec, build list 61, look and sound only): the handle on the pipe goes over with the finger and snaps back, the stream runs
// from the spout to the level, the upright of the pipe is a sight glass with what is left in the tap, and the last two mugs sputter. The
// moment the finger lifts everything stops: stream, glugs, handle; the foam sinks in, one drop falls, the mug lands with a dull knock.
import { getMaterialType, POUR_MAX_FILL, pourFill, pourRangeOf, tapCapOf, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { createPourControl } from '../../game/pourControl.ts';
import type { Toast } from '../../ui/toast.ts';
import { itemColor } from '../core/itemColor.ts';
import { haptic } from '../core/haptics3d.ts';
import { besideStand, cardSaysHold, kegLook, pourBand, pourCue, pourGradePop, pourPhase, type PourPhase } from './pourLook.ts';
import { nextStreak, streakLabel } from './serveLoop.ts';
import type { TavernStore } from './tavernStore.ts';
import { feelBlink } from '../fx/feelBlink3d.ts';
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
  /** Screen point (CSS px) of a stand's top and the height of its foot (on the bar), or null. */
  standScreen(uid: number): { x: number; y: number; foot: number } | null;
  /** True when a panel owns the pointer. */
  blocked(): boolean;
  /** CR5: true while the avatar walks to the taps for a pour (a press then waits for the pour instead of walking away). */
  coming?(): boolean;
}

/** LF3 POUR MOMENT: after the release the gauge stays this long (ms) to show the result: the glass squashes, foam flecks fly. */
const RESULT_MS = 600;
/** LF3: foam flecks thrown from the glass's rim on a release (pooled spans, CSS animation; more on a perfect pour). */
const FLECKS = 8;

export function createPour3d(ui: HTMLElement, h: Pour3dHooks) {
  let waitFor: { standUid: number; item: MaterialId; guestId: number } | null = null;
  let fill = 0;
  let lastStand: number | null = null;
  let lastAnchor: { x: number; y: number } | null = null;
  let phase: PourPhase = 'idle';
  let size = { half: 0, height: 0 };
  /** COLD READER round 2: the room tap a quick tap may go through to (set by the input router: setPassTap). */
  let passTap: ((at: { x: number; y: number }, waitedGuest: number | null) => boolean) | null = null;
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
  const previous = document.createElement('div');
  previous.className = 'pour3d-previous';
  previous.hidden = true;
  const stream = document.createElement('div');
  stream.className = 'pour3d-stream';
  glass.append(band, stream, level, previous);
  // On the pipe: the sight glass in its upright, the handle on top, the drop at the spout.
  const keg = document.createElement('div');
  keg.className = 'pour3d-keg';
  const kegLevel = document.createElement('i');
  keg.append(kegLevel);
  const lever = document.createElement('div');
  lever.className = 'pour3d-lever';
  const drop = document.createElement('div');
  drop.className = 'pour3d-drop';
  const setLevel = (frac: number): void => {
    level.style.height = `${frac * 100}%`;
    stream.style.bottom = `${frac * 100}%`;
  };
  const kegNow = () => (waitFor ? kegLook(h.store.view.taps, waitFor.standUid, waitFor.item, tapCapOf(h.store.skills)) : null);
  const setKeg = (mugs: number, frac: number, low: boolean): void => {
    kegLevel.style.height = `${Math.round(frac * 100)}%`;
    box.dataset.keg = mugs <= 0 ? 'dry' : low ? 'low' : 'full';
  };
  let release: number | null = null;
  // LF3: the foam flecks sit over the glass's rim (outside the glass: it clips its overflow); each has its own throw (--dx, --dy).
  const flecks = document.createElement('div');
  flecks.className = 'pour3d-flecks';
  for (let i = 0; i < FLECKS; i++) {
    const s = document.createElement('i');
    const a = Math.PI * (0.12 + (0.76 * i) / (FLECKS - 1));
    const r = 22 + (i % 3) * 7;
    s.style.setProperty('--dx', `${Math.round(-Math.cos(a) * r)}px`);
    s.style.setProperty('--dy', `${Math.round(-Math.sin(a) * r)}px`);
    s.style.animationDelay = `${(i % 4) * 18}ms`;
    flecks.append(s);
  }
  let resultUntil = 0;
  let resultTimer = 0;
  const streakEl = document.createElement('div');
  streakEl.className = 'pour3d-streak';
  streakEl.hidden = true;
  box.append(lever, keg, cue, glass, drop, flecks, streakEl);
  let running = false;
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
    if (p === 'window' && phase !== 'window') haptic('window');
    phase = p;
    box.dataset.phase = p;
    cue.textContent = pourCue(p);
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
      audio3d.tap('open');
      haptic('tap');
    },
    onFill: (f) => {
      fill = f;
    },
    glug: (pitch) => {
      if (kegNow()?.low && Math.random() < 0.55) audio3d.tap('sputter');
      else audio3d.sfx('pourTick', pitch);
    },
    toast: h.toast,
    // COLD READER round 2: say plainly why a quick tap near the tap did nothing.
    onTapAway: () => h.toast('Hold to pour, let go in the green.'),
    // COLD READER round 2: a quick tap on a clear target (a station, another guest, floor away from the tap) acts as a normal tap.
    passTap: (s) => passTap?.(s, waitFor?.guestId ?? null) ?? false,
    // CR5 (cold reader 8 Dec): a press while the avatar still walks to the tap is kept for the pour; the fill starts at the tap.
    coming: () => waitFor === null && (h.coming?.() ?? false),
    onEarly: () => h.toast('Walking to the tap... keep holding to pour.'),
    onEnd: (ms, pick) => {
      // Capture the release between animation frames, even if the tray event clears fill.
      release = pourFill(ms, h.store.skills) / POUR_MAX_FILL;
      setLevel(release);
      shut(true);
      const k = kegNow();
      if (k) setKeg(k.mugs - 1, k.frac * (1 - 1 / Math.max(1, k.mugs)), k.low); // the mug is out of the tap at once; the server's view follows
      control.done();
      void h.api.pourHeld(ms, pick).then((ok) => {
        if (!ok) {
          stop();
          h.toast('Nothing to pour.');
        }
      });
    },
  });

  /** The tap closes under the finger: handle home, stream gone. `poured` false = a quick tap that filled nothing. */
  const shut = (poured: boolean): void => {
    if (!running) return;
    running = false;
    delete box.dataset.run;
    audio3d.tap(poured ? 'shut' : 'away');
    if (poured) {
      haptic('tap');
      delete box.dataset.drop;
      void drop.offsetWidth; // restart the falling drop
      box.dataset.drop = '1';
    }
  };

  const stop = (): void => {
    shut(false);
    control.cancel();
    waitFor = null;
    fill = 0;
  };

  return {
    control,
    /** COLD READER round 2: the input router's pass-through for quick taps on a clear target (pourPass.ts). */
    setPassTap(fn: (at: { x: number; y: number }, waitedGuest: number | null) => boolean): void {
      passTap = fn;
    },
    get waiting(): boolean {
      return waitFor !== null;
    },
    /** AF4: what the pour looks like now (for the tap drips and foam): the stand, the drink, the fill 0..1 and whether the press is down. Null = no pour waits. */
    get state(): { standUid: number; slot: number; item: MaterialId; fill: number; pressing: boolean } | null {
      return waitFor ? { standUid: waitFor.standUid, slot: kegNow()?.slot ?? 0, item: waitFor.item, fill: Math.min(1, fill / POUR_MAX_FILL), pressing: control.pressing } : null;
    },
    /** The camera's close view: a pour waits or its result still shows. */
    get closeUp(): boolean {
      return waitFor !== null || performance.now() < resultUntil;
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
      window.clearTimeout(resultTimer);
      delete box.dataset.result;
      grade.hidden = true;
      resultUntil = 0;
      release = null;
      waitFor = { standUid, item, guestId };
      lastStand = standUid;
      fill = 0;
      delete box.dataset.drop;
      const k = kegNow();
      if (k) setKeg(k.mugs, k.frac, k.low);
      // The first glass of a new tavern always succeeds (nobody served yet, nothing on the tray).
      control.wait(standUid, item, h.store.view.renown.renown === 0 && h.store.view.tray.length === 0);
      box.style.setProperty('--drink', itemColor(item));
      const b = pourBand(pourRangeOf(h.store.skills));
      band.style.bottom = `${b.bottom}%`;
      band.style.height = `${b.height}%`;
      setPhase('idle');
    },
    /** Event 'poured': the grade word pops over the tap (the mug goes on the tray in every case). */
    graded(g: 'under' | 'perfect' | 'over'): void {
      previous.hidden = g === 'perfect' || release === null;
      if (release !== null) {
        previous.style.bottom = `clamp(4px, ${release * 100}%, 100% - 4px)`;
        setLevel(release);
      }
      streak = nextStreak(streak, g);
      streakEl.textContent = streakLabel(streak);
      streakEl.hidden = streakEl.textContent === '';
      const at = lastAnchor;
      if (!at) return;
      const pop = pourGradePop(g);
      gradeWord.textContent = pop.word;
      gradeSub.textContent = pop.sub;
      grade.dataset.tone = pop.tone;
      grade.style.top = `${at.y - 30}px`; // over the handle
      // Restart the pop animation even when two pours follow closely.
      grade.hidden = true;
      void grade.offsetWidth;
      grade.hidden = false;
      const margin = grade.offsetWidth * 0.575 + 8; // the grade pops to 115%
      grade.style.left = `${Math.max(margin, Math.min(at.x, innerWidth - margin))}px`;
      if (g === 'perfect') {
        haptic('perfect');
        feelBlink('perfect'); // D18 T10: a warm flash and a blink of slow motion
      }
      // LF3 POUR MOMENT: the gauge holds RESULT_MS on its last spot: the glass squashes and settles, foam flecks fly from the rim.
      resultUntil = performance.now() + RESULT_MS;
      box.dataset.result = g;
      box.hidden = false;
      void box.offsetWidth; // restart the CSS animations on a quick second pour
      window.clearTimeout(resultTimer);
      resultTimer = window.setTimeout(() => {
        delete box.dataset.result;
        if (!waitFor) box.hidden = true;
      }, RESULT_MS);
      window.clearTimeout(gradeTimer);
      gradeTimer = window.setTimeout(() => (grade.hidden = true), GRADE_SHOW_MS);
    },
    /** TAVERN 19 DEC C: what of the gauge is on screen now (cue pill, glass, grade word; viewport CSS px), so name tags keep clear (tagDodge.ts). */
    screenRects(): DOMRect[] {
      if (box.hidden) return grade.hidden ? [] : [grade.getBoundingClientRect()];
      const out = [glass.getBoundingClientRect()];
      if (cue.textContent) out.push(cue.getBoundingClientRect());
      if (!grade.hidden) out.push(grade.getBoundingClientRect());
      return out;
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
      // The stream is exactly as long as the press; a press that ended without a pour (a quick tap, a panel) shuts it too.
      if (control.pressing && !running) {
        running = true;
        box.dataset.run = '1';
      } else if (!control.pressing) shut(false);
      // LF3: during the result moment the gauge stays where it was (the wait already ended)
      if (!s && performance.now() < resultUntil) return;
      box.hidden = !s;
      if (!s || !waitFor) return;
      setPhase(pourPhase(fill, control.pressing, pourRangeOf(h.store.skills)));
      // MANAGER 23 DEC: one text only. The order card says to hold in every form it has; the pill speaks only when no card does.
      const strip = document.querySelector<HTMLElement>('.orders-strip');
      const card = strip && strip.offsetParent !== null ? strip.innerText : '';
      // LOOK 21 DEC: ONE pill, never two, and it goes the moment the hand holds (the glass is the signal then).
      cue.hidden = phase !== 'idle' || cardSaysHold(card);
      setLevel(Math.min(1, fill / POUR_MAX_FILL));
      if (size.half === 0) size = { half: box.offsetWidth / 2, height: box.offsetHeight };
      const top = Math.max(POUR_TOP_CLEAR, guideBottom());
      const a = besideStand(s, innerWidth, innerHeight, size.half, size.height, top);
      box.dataset.side = a.side === 1 ? 'right' : 'left';
      box.style.setProperty('--rise', `${Math.max(8, Math.round(s.y - (a.y - size.height)))}px`);
      if (!cue.hidden) {
        const half = cue.offsetWidth / 2 + 8;
        cue.style.translate = `calc(-50% + ${Math.round(Math.min(Math.max(a.x, half), innerWidth - half) - a.x)}px) 0`;
      }
      lastAnchor = { x: a.x, y: a.y - size.height };
      box.style.left = `${a.x}px`;
      box.style.top = `${a.y}px`;
    },
  };
}

export type Pour3d = ReturnType<typeof createPour3d>;
