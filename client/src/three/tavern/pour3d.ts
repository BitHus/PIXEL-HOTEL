// 3D hold-to-pour: the 2D game's pour state machine (game/pourControl.ts, rules in shared/src/pour.ts) driven by the 3D view.
// While the avatar waits at the taps (event 'pour_ready') a press ANYWHERE pours; the release calls GameAPI.pourHeld once.
// SERVING LOOP 4 DEC (docs/PLAN-SERVING-LOOP-4DEC.md): ONE gauge on the tap stand, a glass in the drink's colour with the
// green perfect band (pourRangeOf: a skill that widens the window widens the band), shown from the moment the avatar waits (so the
// target is seen before the press), a cue pill that says what to do NOW (Hold to pour / Fill to the green / Let go! / Too full!),
// the glass rings green in the window (one short buzz on a phone), and on the release a grade word pops over the tap
// (Perfect! +10% tip / Hold longer / Release sooner). The look is pour3d.css; the words and the clamp are pure (pourLook.ts).
// PERFECT STREAK (owner YES 4 Dec, LOOK ONLY): perfect pours in a row show as a small 'x2', 'x3' ... badge by the glass (serveLoop.ts);
// it never changes the tip or any rule, and any other grade resets it.
// THE TAP YOU FEEL (24 Dec, build list 61, look and sound only): the tap's own lever goes over with the finger, the stream runs down to the level,
// the last two mugs sputter, and the moment the finger lifts everything stops with a dull knock.
// IN THE WORLD (owner 26 Dec: "tapping happens so often it must be as quick as possible"): no drawn screen any more. Your own doll stands at the tap with
// the mug under it, and one small gauge floats over that mug: a little mug that fills (pourGauge.ts, sheet tapmeter.png A). Hold, let go in the
// green, walk on; hold the tap again for another mug. Beside the gauge the tap's own slot shows what is left; a tap on it opens the slots.
import { getMaterialType, NO_GUEST, POUR_MAX_FILL, pourFill, pourRangeOf, tapCapOf, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { createPourControl } from '../../game/pourControl.ts';
import type { Toast } from '../../ui/toast.ts';
import { haptic } from '../core/haptics3d.ts';
import { cardSaysHold, kegLook, pourBand, pourCue, pourGradePop, pourPhase, type PourPhase } from './pourLook.ts';
import { createPourGauge, GAUGE } from './pourGauge.ts';
import { itemColor } from '../core/itemColor.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { buildSlot } from '../../ui/slot.ts';
import { nextStreak, streakLabel } from './serveLoop.ts';
import type { TavernStore } from './tavernStore.ts';
import { feelBlink } from '../fx/feelBlink3d.ts';
import './pour3d.css';

/** How long the grade word shows (ms; its CSS animation has the same length). */
const GRADE_SHOW_MS = 1100;

export interface Pour3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
  /** Screen point (CSS px) of a stand's top (over the mug of tap `slot`) and the height of its foot (on the bar), or null. */
  standScreen(uid: number, slot?: number): { x: number; y: number; foot: number } | null;
  /** The filled tap under this press when the avatar stands at it and has a hand free, or null. */
  atTap(at: { x: number; y: number }): { standUid: number; slot: number } | null;
  /** Ask for the pour at this tap (GameAPI.pourAt). */
  reach(spot: { standUid: number; slot: number }): void;
  /** Open the slots of this stand (what is on it, your bag under it). */
  slots(standUid: number): void;
  /** True when a panel owns the pointer. */
  blocked(): boolean;
  /** CR5: true while the avatar walks to the taps for a pour (a press then waits for the pour instead of walking away). */
  coming?(at?: { x: number; y: number }): boolean;
}

/** LF3 POUR MOMENT: after the release the gauge stays this long (ms) to show the result, foam flecks fly. */
const RESULT_MS = 600;
/** LF3: foam flecks thrown from the glass's rim on a release (pooled spans, CSS animation; more on a perfect pour). */
const FLECKS = 8;

export function createPour3d(ui: HTMLElement, h: Pour3dHooks) {
  let waitFor: { standUid: number; slot: number; item: MaterialId; guestId: number } | null = null;
  let fill = 0;
  let lastStand: number | null = null;
  let phase: PourPhase = 'idle';
  /** The gauge shows this tap; it stays for the result moment. */
  let shown: { standUid: number; slot: number } | null = null;
  const gauge = createPourGauge();
  /** COLD READER round 2: the room tap a quick tap may go through to (set by the input router: setPassTap). */
  let passTap: ((at: { x: number; y: number }, waitedGuest: number | null) => boolean) | null = null;
  const box = document.createElement('div');
  box.className = 'pour3d';
  box.hidden = true;
  box.setAttribute('aria-hidden', 'true');
  const cue = document.createElement('div');
  cue.className = 'pour3d-cue';
  const kegNow = () => (waitFor ? kegLook(h.store.view.taps, waitFor.standUid, waitFor.item, tapCapOf(h.store.skills), waitFor.slot) : null);
  const setLevel = (frac: number): void => gauge.level(frac);
  /** The tap's own slot beside the gauge: what is on it and how much is left. */
  const chip = document.createElement('div');
  chip.className = 'pour3d-slot';
  chip.addEventListener('click', () => waitFor && h.slots(waitFor.standUid));
  let chipKey = '';
  const drawChip = (): void => {
    const mugs = kegNow()?.mugs ?? 0;
    const key = waitFor ? `${waitFor.item}:${mugs}` : '';
    if (key === chipKey || !waitFor) return;
    chipKey = key;
    const name = getMaterialType(waitFor.item).name;
    chip.replaceChildren(buildSlot({ icon: materialIconUrl(waitFor.item), count: mugs, alwaysCount: true, label: `${mugs} ${name} on this tap: see the slots` }));
  };
  let release: number | null = null;
  // LF3: the foam flecks sit over the glass's rim ; each has its own throw (--dx, --dy).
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
  box.append(gauge.el, cue, flecks, streakEl, chip);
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
  /** The gauge's foot: over the tap, inside the screen and under the top bar. */
  const placeOf = (s: { x: number; y: number }): { x: number; y: number } => ({
    x: Math.round(Math.max(GAUGE.w / 2 + 8, Math.min(innerWidth - GAUGE.w / 2 - 60, s.x))),
    y: Math.round(Math.max(GAUGE.h + 72, Math.min(innerHeight - 180, s.y - 4))),
  });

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
      return s ? [{ standUid: waitFor.standUid, screen: { x: s.x, y: (s.y + s.foot) / 2 }, zoom: 2.6 }] : [];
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
    coming: (at) => waitFor === null && (h.coming?.(at) ?? false),
    atTap: (at) => (waitFor === null ? h.atTap(at) : null),
    reach: h.reach,
    holdOnly: true,
    onEarly: () => h.toast('Walking to the tap... keep holding to pour.'),
    onEnd: (ms, pick) => {
      // Capture the release between animation frames, even if the tray event clears fill.
      release = pourFill(ms, h.store.skills) / POUR_MAX_FILL;
      setLevel(release);
      shut(true);
      control.done();
      void h.api.pourHeld(ms, pick).then((ok) => {
        if (!ok) {
          stop();
          h.toast('Nothing to pour.');
        }
      });
    },
  });

  /** The tap closes under the finger: the stream is gone. `poured` false = a quick tap that filled nothing. */
  const shut = (poured: boolean): void => {
    if (!running) return;
    running = false;
    audio3d.tap(poured ? 'shut' : 'away');
    if (poured) haptic('tap');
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
    get state(): { standUid: number; slot: number; item: MaterialId; fill: number; over: boolean; pressing: boolean } | null {
      return waitFor ? { standUid: waitFor.standUid, slot: kegNow()?.slot ?? 0, item: waitFor.item, fill: Math.min(1, fill / POUR_MAX_FILL), over: phase === 'over', pressing: control.pressing } : null;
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
    wait(standUid: number, item: MaterialId, guestId: number, slot: number): void {
      window.clearTimeout(resultTimer);
      delete box.dataset.result;
      grade.hidden = true;
      resultUntil = 0;
      release = null;
      waitFor = { standUid, slot, item, guestId };
      shown = { standUid, slot };
      lastStand = standUid;
      fill = 0;
      gauge.drink(itemColor(item));
      gauge.band(pourBand(pourRangeOf(h.store.skills)));
      setLevel(0);
      drawChip();
      // The first glass of a new tavern always succeeds (nobody served yet, nothing on the tray).
      control.wait(standUid, item, h.store.view.renown.renown === 0 && h.store.view.tray.length === 0, slot, guestId === NO_GUEST);
      setPhase('idle');
    },
    /** Event 'poured': the grade word pops over the tap (the mug goes on the tray in every case). */
    graded(g: 'under' | 'perfect' | 'over'): void {
      if (release !== null) setLevel(release);
      streak = nextStreak(streak, g);
      streakEl.textContent = streakLabel(streak);
      streakEl.hidden = streakEl.textContent === '';
      const spot = shown && h.standScreen(shown.standUid, shown.slot);
      if (!spot) return;
      const at = placeOf(spot);
      const pop = pourGradePop(g);
      gradeWord.textContent = pop.word;
      gradeSub.textContent = pop.sub;
      grade.dataset.tone = pop.tone;
      grade.style.top = `${Math.max(at.y - GAUGE.h - 6, 96)}px`;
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
      // LF3 POUR MOMENT: the gauge holds RESULT_MS: foam flecks fly from the rim.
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
    /** TAVERN 19 DEC C: what of the gauge is on screen now (viewport CSS px), so name tags keep clear (tagDodge.ts). */
    screenRects(): DOMRect[] {
      const out = box.hidden ? [] : [gauge.el.getBoundingClientRect()];
      if (!grade.hidden) out.push(grade.getBoundingClientRect());
      return out;
    },
    /** PERFECT STREAK (look only): perfect pours in a row this session. */
    get streak(): number {
      return streak;
    },
    /** Event 'poured', 'tray' (the mug is lifted) or 'pour_cancel' / 'tap_empty': the wait is over. */
    stop,
    /** Every frame: the drawing follows the finger. */
    update(): void {
      const now = performance.now();
      // The stream is exactly as long as the press; a press that ended without a pour (a quick tap, a panel) shuts it too.
      if (control.pressing && !running) {
        running = true;
      } else if (!control.pressing) shut(false);
      const result = now < resultUntil;
      if (waitFor) {
        setPhase(pourPhase(fill, control.pressing, pourRangeOf(h.store.skills)));
        // From the release to the grade the glass keeps the level the finger left.
        if (release === null) setLevel(Math.min(1, fill / POUR_MAX_FILL));
        drawChip();
      } else if (!result) shown = null;
      const spot = shown && !h.blocked() ? h.standScreen(shown.standUid, shown.slot) : null;
      const show = spot !== null;
      box.hidden = !show;
      if (spot) {
        const at = placeOf(spot);
        box.style.transform = `translate(${at.x}px, ${at.y}px)`;
      }
      chip.hidden = !waitFor || control.pressing;
      if (!show) return;
      // MANAGER 23 DEC: one text only. The order card says to hold in every form it has; the pill speaks only when no card does.
      const strip = document.querySelector<HTMLElement>('.orders-strip');
      const card = strip && strip.offsetParent !== null ? strip.innerText : '';
      // LOOK 21 DEC: ONE pill, never two, and it goes the moment the hand holds (the glass is the signal then).
      cue.hidden = !waitFor || phase !== 'idle' || cardSaysHold(card);
    },
  };
}

export type Pour3d = ReturnType<typeof createPour3d>;
