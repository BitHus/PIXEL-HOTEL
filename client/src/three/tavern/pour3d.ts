// 3D hold-to-pour: the 2D game's pour state machine (game/pourControl.ts, rules in shared/src/pour.ts) driven by the 3D view.
// While the avatar waits at the taps (event 'pour_ready') a press ANYWHERE pours; the release calls GameAPI.pourHeld once.
// SERVING LOOP 4 DEC (docs/PLAN-SERVING-LOOP-4DEC.md): the green perfect band (pourRangeOf: a skill that widens the window widens the band) shows from the
// moment the avatar waits, one line says what to do NOW (Hold to pour / Fill to the green / Let go! / Too full!), one short buzz in the green, and on the
// release a grade word pops over the glass (Perfect! +10% tip / Hold longer / Release sooner). The words and the clamp are pure (pourLook.ts).
// PERFECT STREAK (owner YES 4 Dec, LOOK ONLY): perfect pours in a row show as a small 'x2', 'x3' ... badge by the glass (serveLoop.ts);
// it never changes the tip or any rule, and any other grade resets it.
// THE TAP YOU FEEL (24 Dec, build list 61, look and sound only): the tap's own lever goes over with the finger, the stream runs down to the level,
// the last two mugs sputter, and the moment the finger lifts everything stops with a dull knock.
// OVER YOUR OWN SHOULDER (owner 27 Dec, sheet tapscherm.png B; it follows the small gauge over the mug of 26 Dec): while a pour waits the view glides behind
// your doll to a big cask and a big glass (pourScene3d.ts); the drink rises in the glass itself to the green band. Under it one low panel: one line of
// text, the Hold button, what is left on the tap (a tap on it opens the slots) and a way back. A press anywhere still pours for a guest, as before.
// After a mug the view stays a moment, so the next one is one press away; walking off ends it at once.
import { firstHint } from '../core/hintOnce.ts';
import { canSkipGames, getMaterialType, NO_GUEST, POUR_MAX_FILL, pourFill, pourRangeOf, tapCapOf, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { createPourControl } from '../../game/pourControl.ts';
import type { Toast } from '../../ui/toast.ts';
import { haptic } from '../core/haptics3d.ts';
import { kegLook, pourBand, pourCue, pourGradePop, pourPhase, SKIP_POP, type PourPhase } from './pourLook.ts';
import { lit } from './pourColor.ts';
import type { PourPicture } from './pourScene3d.ts';
import { itemColor } from '../core/itemColor.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { buildSlot } from '../../ui/slot.ts';
import { nextStreak, streakLabel } from './serveLoop.ts';
import type { TavernStore } from './tavernStore.ts';
import { feelBlink } from '../fx/feelBlink3d.ts';
import { createClosePanel } from './closePanel.ts';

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
  /** The rim of the big glass on screen (CSS px), or null while the close look is away. */
  rimScreen(): { x: number; y: number } | null;
  /** The close look is (partly) on screen: the room under the finger is not what you see. */
  closeLook(): boolean;
  /** True when a panel owns the pointer. */
  blocked(): boolean;
  /** This tap still pours for the tray: mugs left, room on the tray, the avatar stands there. */
  more(spot: { standUid: number; slot: number }): boolean;
  /** The avatar on screen walks. */
  walking(): boolean;
  /** Back to the room: the avatar stays where it is, the wait at the tap ends. */
  leave(): void;
  /** CR5: true while the avatar walks to the taps for a pour (a press then waits for the pour instead of walking away). */
  coming?(at?: { x: number; y: number }): boolean;
}

/** LF3 POUR MOMENT: after the release the full glass stays this long (ms) to show the result, foam flecks fly. */
const RESULT_MS = 1100;
/** After the result the view stays this long (ms) with a fresh glass while the tap can pour another. */
const LINGER_MS = 900;
/** LF3: foam flecks thrown from the glass's rim on a release (pooled spans, CSS animation; more on a perfect pour). */
const FLECKS = 8;

export function createPour3d(ui: HTMLElement, h: Pour3dHooks) {
  let waitFor: { standUid: number; slot: number; item: MaterialId; guestId: number } | null = null;
  let fill = 0;
  let lastStand: number | null = null;
  let phase: PourPhase = 'idle';
  /** The view shows this tap; it stays for the result moment. */
  let shown: { standUid: number; slot: number } | null = null;
  /** What the glass shows: the level, its green, the drink, and which mug it is. */
  let level = 0;
  let band = { bottom: 0.6, height: 0.2 };
  let color = '#e0932b';
  let mug = 0;
  /** The full mug still shows its result; the next empty glass comes after it, or under the finger. */
  let full = false;
  let lingerUntil = 0;
  /** COLD READER round 2: the room tap a quick tap may go through to (set by the input router: setPassTap). */
  let passTap: ((at: { x: number; y: number }, waitedGuest: number | null) => boolean) | null = null;
  const close = createClosePanel(ui, {
    word: 'Hold', label: 'Hold to pour',
    press: () => control.holdStart(), release: () => control.holdEnd(), lost: () => control.holdEnd(),
    leave: () => {
      lingerUntil = resultUntil = 0;
      h.leave();
    },
    skip: () => {
      if (!waitFor || control.pressing) return;
      const { standUid, slot } = waitFor;
      void h.api.skipPour({ standUid, slot }).then((ok) => { if (!ok) h.toast('Nothing to pour.'); });
    },
  });
  const { box, cue, panel, hold, back, slot: chip } = close;
  // Escape is the way back, like the pan's close view (stir3d.ts).
  addEventListener('keydown', (e) => {
    // Hidden, under the Menu, or you type: not ours.
    if (e.key !== 'Escape' || panel.offsetWidth === 0 || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // While the finger is down there is no way back, as with the button.
    if (!control.pressing) back.click();
  }, true);
  const kegNow = () => (waitFor ? kegLook(h.store.view.taps, waitFor.standUid, waitFor.item, tapCapOf(h.store.skills), waitFor.slot) : null);
  const setLevel = (frac: number): void => void (level = frac);
  /** An empty glass under the tap. */
  const nextMug = (): void => {
    if (full) mug++;
    full = false;
    level = 0;
    delete box.dataset.result;
  };
  /** The tap's own slot beside the Hold button: what is on it and how much is left. */
  chip.addEventListener('click', () => waitFor && !control.pressing && h.slots(waitFor.standUid));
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
  /** What hangs at the glass. */
  const at = document.createElement('div');
  at.className = 'pour3d-at';
  at.append(flecks, streakEl);
  box.prepend(at);
  let running = false;
  let streak = 0;
  const grade = document.createElement('div');
  grade.className = 'pour3d-grade';
  grade.hidden = true;
  grade.setAttribute('role', 'status');
  const gradeWord = document.createElement('b');
  const gradeSub = document.createElement('span');
  grade.append(gradeWord, gradeSub);
  ui.append(grade);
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
      return s ? [{ standUid: waitFor.standUid, screen: { x: s.x, y: (s.y + s.foot) / 2 }, zoom: Math.max(2.6, Math.min(8, (s.foot - s.y) / 45)) }] : [];
    },
    taps: () => h.store.view.taps,
    drinkName: (id) => getMaterialType(id as MaterialId).name,
    blocked: h.blocked,
    onStart: () => {
      fill = 0;
      nextMug();
      grade.hidden = true;
      resultUntil = 0;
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
    onTapAway: () => {
      // The close look has its own line ('Hold to pour', nudged below); a message waits there and came up after the pour was done.
      if (!h.closeLook() && firstHint('tavern.pour')) h.toast('Hold to pour, let go in the green.');
      cue.classList.remove('nudge');
      void cue.offsetWidth;
      cue.classList.add('nudge');
    },
    // COLD READER round 2: a quick tap on a clear target (a station, another guest, floor away from the tap) acts as a normal tap.
    // 1 JAN (played at 360x780): never from the close look. The room is out of sight there, so a quick tap on the glass opened the Bar panel or a
    // station BEHIND it. Now it says 'Hold to pour'; the way out is the back button (Escape), and a tap on the walk to the tap still goes through.
    passTap: (s) => !h.closeLook() && (passTap?.(s, waitFor?.guestId ?? null) ?? false),
    // CR5 (cold reader 8 Dec): a press while the avatar still walks to the tap is kept for the pour; the fill starts at the tap.
    coming: (at) => waitFor === null && (h.coming?.(at) ?? false),
    atTap: (at) => (waitFor === null ? h.atTap(at) : null),
    again: () => (lingers(performance.now()) ? shown : null),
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

  /** Between two mugs of your own: the view waits a moment for the next press. */
  const lingers = (now: number): boolean => waitFor === null && shown !== null && now < lingerUntil && h.more(shown);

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
      return !box.hidden;
    },
    /** What the close look draws now (pourScene3d.ts). */
    get picture(): PourPicture {
      return { open: !box.hidden, level, band, color, running, phase, result: (box.dataset.result as PourPicture['result'] | undefined) ?? null, mug };
    },
    /** The stand of the picture. */
    get stand(): number | null {
      return shown?.standUid ?? null;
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
      release = null;
      waitFor = { standUid, slot, item, guestId };
      shown = { standUid, slot };
      lastStand = standUid;
      fill = 0;
      color = lit(itemColor(item));
      const b = pourBand(pourRangeOf(h.store.skills));
      band = { bottom: b.bottom / 100, height: b.height / 100 };
      // The mug before it still shows how it went: the empty glass comes after that, or under the finger (onStart).
      if (performance.now() >= resultUntil) nextMug();
      drawChip();
      // The first glass of a new tavern always succeeds (nobody served yet, nothing on the tray).
      control.wait(standUid, item, h.store.view.renown.renown === 0 && h.store.view.tray.length === 0, slot, guestId === NO_GUEST);
      setPhase('idle');
    },
    /** Event 'poured': the grade word pops over the tap (the mug goes on the tray in every case). */
    graded(g: 'under' | 'perfect' | 'over', skipped = false): void {
      if (release !== null) setLevel(release);
      if (skipped) setLevel(band.bottom + band.height / 2);
      else streak = nextStreak(streak, g);
      streakEl.textContent = streakLabel(streak);
      streakEl.hidden = streakEl.textContent === '';
      full = true;
      const spot = h.rimScreen() ?? (shown && h.standScreen(shown.standUid, shown.slot));
      if (!spot) return;
      const pop = skipped ? SKIP_POP : pourGradePop(g);
      gradeWord.textContent = pop.word;
      gradeSub.textContent = pop.sub;
      grade.dataset.tone = pop.tone;
      grade.style.top = `${Math.max(spot.y - 62, 120)}px`;
      // Restart the pop animation even when two pours follow closely.
      grade.hidden = true;
      void grade.offsetWidth;
      grade.hidden = false;
      const margin = grade.offsetWidth * 0.575 + 8; // the grade pops to 115%
      grade.style.left = `${Math.max(margin, Math.min(spot.x, innerWidth - margin))}px`;
      if (g === 'perfect') {
        haptic('perfect');
        feelBlink('perfect'); // D18 T10: a warm flash and a blink of slow motion
      }
      // LF3 POUR MOMENT: the full glass holds RESULT_MS: foam flecks fly from the rim.
      resultUntil = performance.now() + RESULT_MS;
      lingerUntil = resultUntil + LINGER_MS;
      box.dataset.result = g;
      close.show(true);
      void box.offsetWidth; // restart the CSS animations on a quick second pour
      window.clearTimeout(resultTimer);
      resultTimer = window.setTimeout(nextMug, RESULT_MS);
      window.clearTimeout(gradeTimer);
      gradeTimer = window.setTimeout(() => (grade.hidden = true), GRADE_SHOW_MS);
    },
    /** TAVERN 19 DEC C: what of the pour is on screen now (viewport CSS px), so name tags keep clear (tagDodge.ts). */
    screenRects(): DOMRect[] {
      const out = box.hidden ? [] : [panel.getBoundingClientRect()];
      if (!grade.hidden) out.push(grade.getBoundingClientRect());
      return out;
    },
    /** PERFECT STREAK (look only): perfect pours in a row this session. */
    get streak(): number {
      return streak;
    },
    /** The wait is over. A completed mug can still show its grade. */
    stop,
    /** Travel can suspend tavern updates. Close the panel immediately, including any previous mug. */
    hide(): void {
      stop();
      shown = null;
      lingerUntil = resultUntil = 0;
      window.clearTimeout(resultTimer);
      window.clearTimeout(gradeTimer);
      grade.hidden = true;
      close.show(false);
    },
    /** Every frame: the drawing follows the finger. */
    update(): void {
      const now = performance.now();
      // The stream is exactly as long as the press; a press that ended without a pour (a quick tap, a panel) shuts it too.
      if (control.pressing && !running) {
        running = true;
      } else if (!control.pressing) shut(false);
      const result = now < resultUntil;
      if (waitFor) {
        setPhase(result && !control.pressing ? 'idle' : pourPhase(fill, control.pressing, pourRangeOf(h.store.skills)));
        // From the release to the grade the glass keeps the level the finger left.
        if (release === null && !full) setLevel(Math.min(1, fill / POUR_MAX_FILL));
        drawChip();
      } else if (!result) {
        if (lingers(now)) setPhase('idle');
        else shown = null;
      }
      const show = shown !== null && !h.blocked() && !h.walking();
      if (!show && waitFor === null) shown = null;
      close.show(show);
      if (!show) return;
      hold.classList.toggle('down', control.pressing);
      chip.classList.toggle('off', !waitFor || control.pressing);
      back.classList.toggle('off', control.pressing);
      close.canSkip(canSkipGames(h.store.player) && waitFor !== null && !control.pressing);
      // One text at a time: the grade word speaks while the result shows.
      cue.classList.toggle('off', result && !control.pressing);
      const rim = h.rimScreen();
      if (rim) at.style.transform = `translate(${Math.round(rim.x)}px, ${Math.round(rim.y)}px)`;
    },
  };
}

export type Pour3d = ReturnType<typeof createPour3d>;
