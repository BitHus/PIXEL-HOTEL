// GUIDE V2 CARD (C2): the pinned Guide button of the 3D game. Folded = one round button (guide icon + a DOT when a step can be done now) and the line of the
// current step (at most 8 words) over step dots (LF6: never a percent; folded in the free phase = the button + a pill with the same sentence, FIRST MINUTES 20 DEC). A tap opens it: the hint button, the next steps (free phase: pick one to highlight it) and Skip (forced
// steps: a short tap skips ONE step, a 700 ms hold skips ALL forced steps). No rules here: shared/src/guideV2.ts decides everything.
import {
  GUIDE_V2_AUTO_FOLD_MS, GUIDE_V2_SKIP_HOLD_MS, guideV2CanDoNow, guideV2CurrentAside, guideV2Forced, guideV2HasDoable, guideV2Hint, guideV2Next, guideV2Phase, guideV2Step, openBonus,
  type BrewWait, type GuideV2State, type SquareTravelLine,
} from '@pixel-hotel/shared';
import { actionKey, el } from '../../ui/dom.ts';
import type { MoveMode } from '../core/moveMode.ts';
import { walkHint, walkLine } from './guideWalkText.ts';
import { guideLaneBottom } from './guideLane3d.ts';
import { autoFoldNow, autoFoldStep } from './guideAutoFold.ts';
import { GO_TAVERN_LINE, guideDots, pillLine } from './guideDots.ts';
import { asideLine, BACK_TO_TAVERN_HINT, GUIDE_CHEER_MS, listRow } from './guideFocus.ts';
import { announceGuideLine, guideSpeaksUntil, guideUnfolded } from './guideVoice.ts';
import { createGuideFace } from './guideFace.ts';
import './guideCard3d.css';
import '../../ui/guideGlow.css';

/** A finger may wobble this far on Skip (CSS px); further is a slide. */
const SKIP_SLOP = 12;

let moveModeOf: () => MoveMode = () => 'both';
/** main.ts hands over the active move mode (core/moveMode.ts) so the walking steps name the right control. */
export function setGuideMoveMode(f: () => MoveMode): void {
  moveModeOf = f;
}
/** TWO THUMBS 'Left-handed': the walking hint names the stick's side (right for the left hand). */
let handOf: () => 'left' | 'right' = () => 'left';
export function setGuideHand(f: () => 'left' | 'right'): void {
  handOf = f;
}
/** TURN STEP (13 Dec): a touch screen names the two-finger twist, a mouse the right-drag and Z / C. */
const touchNow = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export interface GuideCard3dHooks {
  skipOne(): void;
  skipAll(): void;
  /** 2 JAN 'Later': the guide goes quiet and keeps its place. */
  later?(): void;
  /** A step row was tapped in the free phase (null = back to the current one). */
  pick(id: string | null): void;
  /** TESTER 4 DEC DAY 2 #3: the card auto-unfolds only in the tavern room (not the farm or the hotel). Missing = always. */
  inTavern?(): boolean;
  /** WOODLAND 23 DEC: true in the woodland and the park: the travel line is said once there. */
  roaming?(): boolean;
  /** The steps the card already auto-unfolded for on this device (kept over reloads and room changes): each unfolds it ONCE. */
  seen?: { has(id: string): boolean; add(id: string): void };
}

/** STORY 23 DEC: a line of the frog's story on his own card (game/frogTalk3d.ts drives it). */
export interface GuideTalk {
  who: string;
  line: string;
  /** The button's word: 'Next', or what ends the talk. */
  next: string;
  /** More lines follow: the quiet Skip shows. */
  more: boolean;
  skipLabel?: string;
  /** One line in all: with a task under it there is no button (a tap on the card or the clock ends it). */
  only?: boolean;
  onNext(): void;
  onSkip(): void;
  /** FRAWG'S TOUR (2 Jan, frogTour3d.ts): the third button, Later. Next is hidden when its word is ''. */
  onLater?(): void;
  /** What a tap on the card does (absent = it reads on). */
  onTap?(): void;
  /** Only the line, no buttons. */
  folded?: boolean;
}

/** Away from the tavern rooms: the land (realm), the square, the lake view or a run (body classes set by those modes). */
function awayFromTavern(): boolean {
  const c = document.body.classList;
  return c.contains('in-realm3d') || c.contains('in-square3d') || c.contains('in-lake3d') || c.contains('in-mine3d') || c.contains('in-crypt3d');
}

/** WOODLAND 23 DEC: how long the way back is said on a trip before the card is only the frog's face. */
const GUIDE_AWAY_SAY_MS = 6000;

export function createGuideCard3d(ui: HTMLElement, h: GuideCard3dHooks) {
  const card = el('div', 'g2 ui-panel');
  // Only announce a changed instruction. The visible card and pill keep their live clocks.
  const status = el('span', 'g2-sentence');
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  card.hidden = true;
  const btn = el('button', 'g2-btn');
  btn.type = 'button';
  btn.title = 'Guide: your next steps';
  btn.setAttribute('aria-label', 'Guide: your next steps');
  const dot = el('i', 'g2-dot');
  dot.hidden = true;
  const text = el('span', 'g2-text');
  // ARTIST 18 DEC: the disc is the guide FROG himself (guideFace.ts): he blinks, talks his lines, beams at what you do; big while he speaks.
  const face = createGuideFace(status);
  btn.append(face.el, dot);
  // LF6: step dots (o o o) instead of a percent; folded = a pill of 2 to 3 words beside the round button.
  const dotsRow = el('span', 'g2-dots');
  const short = el('span', 'g2-short');
  const waitLine = el('span', 'g2-wait');
  waitLine.hidden = true;
  const cropLine = el('span', 'g2-wait');
  cropLine.hidden = true;
  const head = el('span', 'g2-head');
  // TURN STEP: a small gesture hint beside the line (two dots that twist on a phone, a turning arrow on a PC); shown only on that step.
  const gesture = el('i', 'g2-gesture');
  gesture.setAttribute('aria-hidden', 'true');
  gesture.append(el('i', 'g2-gesture-a'), el('i', 'g2-gesture-b'));
  gesture.hidden = true;
  head.append(text);
  // 28 DEC: under a line of the frog's story what to do now (the step's own line), so a story never hides the task.
  const todo = el('span', 'g2-todo');
  todo.hidden = true;
  const main = el('span', 'g2-main');
  main.append(head, todo, waitLine, cropLine, dotsRow);
  const more = el('div', 'g2-more');
  const hintLine = el('div', 'g2-hint');
  hintLine.hidden = true;
  const hintBtn = el('button', 'btn small g2-hintbtn', 'Hint');
  hintBtn.type = 'button';
  const skipBtn = el('button', 'btn small g2-skip', 'Skip');
  skipBtn.type = 'button';
  const list = el('div', 'g2-list');
  // LF6: Try next lives in the guide while it shows (its Menu tile steps aside); tryNext3d.ts hears the event.
  const tryBtn = el('button', 'btn small g2-trynext', 'Try next');
  tryBtn.type = 'button';
  const row = el('div', 'g2-row');
  const laterBtn = el('button', 'btn small g2-skip g2-later', 'Later');
  laterBtn.type = 'button';
  laterBtn.title = 'Put the guide aside. Tap Frawg by the hearth, or Menu, Try next, to go on.';
  laterBtn.addEventListener('click', () => {
    open = false;
    h.later?.();
  });
  row.append(hintBtn, tryBtn, laterBtn, skipBtn);
  more.append(row, hintLine, list);
  // STORY 23 DEC: while the frog tells something his card is only that: his name, one line, Next (and a quiet Skip).
  const who = el('span', 'g2-who');
  who.hidden = true;
  head.prepend(who);
  const talkRow = el('div', 'g2-talkrow');
  talkRow.hidden = true;
  const talkSkip = el('button', 'btn small g2-talkskip', 'Skip');
  talkSkip.type = 'button';
  const talkNext = el('button', 'btn small primary g2-next', 'Next');
  talkNext.type = 'button';
  const talkLater = el('button', 'btn small g2-talkskip g2-talklater', 'Later');
  talkLater.type = 'button';
  talkRow.append(talkLater, talkSkip, talkNext);
  card.append(btn, gesture, short, main, talkRow, more, status);
  ui.appendChild(card);

  let open = false;
  let underPanel = false; // a panel is open: the hold-open (I2d) waits until it closes
  let hintOn = false;
  let autoOpened = false; // the hold-open (I2d) unfolded the card, not the player
  let last: { state: GuideV2State; picked: string | null } | null = null;
  let autoShownFor: string | null = null; // the step the hold-open last unfolded the card for
  let foldTimer = 0;
  /** I2b: the first brew's countdown (shared guideBrewWait); shown under the line while a brew runs. */
  let wait: BrewWait | null = null;
  /** FIRST HOUR A2: steps that step aside now (shared barrelStepsAside: the barrel step while the ale still brews). */
  let aside: readonly string[] = [];
  /** ONE STEP AT A TIME 23 DEC: the step progress3d.ts leads with (it may keep a started one before an earlier one). */
  let lead: string | null = null;
  /** FIRST HARVEST 23 DEC: the crop's countdown while another step leads (null = none). */
  let crop: string | null = null;
  /** F7a: on the castle square, the travel line + hint of the current step (shared squareGuide; null = the step's own line). */
  let square: SquareTravelLine | null = null;
  /** LS3 (live smoke 8 Dec): a line that replaces the step's own while it cannot be done yet (the first guest has not ordered). */
  let override: string | null = null;
  /** What Hint says with it (null = the step's own hint). */
  let overrideHint: string | null = null;
  /** TUTORIAL 10 DEC CHEER: the happy word shown for a finished step (null = none). */
  let cheerText: string | null = null;
  let cheerWordNow = '';
  let cheerGems = 0;
  let cheerTimer = 0;
  let enterTimer = 0;
  /** The auto-unfolded card folds (timer ran out or the player acted); a card the player opened stays. */
  const autoFold = (): void => {
    window.clearTimeout(foldTimer);
    if (!autoOpened) return;
    ({ open, autoOpened, shownFor: autoShownFor } = autoFoldNow({ open, autoOpened, shownFor: autoShownFor }));
    hintOn = false;
    draw();
  };
  // The player acts in the world (a press anywhere outside the card): the auto-unfolded card gets out of the way at once.
  // CR4 (cold reader 8 Dec): ANY world press (on the game canvas) folds an open card, also one the player opened.
  window.addEventListener('pointerdown', (e) => {
    if (autoOpened && !card.contains(e.target as Node)) autoFold();
    else if (open && e.target instanceof HTMLCanvasElement) {
      open = false;
      hintOn = false;
      draw();
    }
  }, true);
  talkNext.title = 'Next [N]';

  window.addEventListener('keydown', (e) => {
    if (talk && actionKey(e, 'n', talkNext)) return talkNext.click();
    if (talk && actionKey(e, 'k', talkSkip)) return talkSkip.click();
    if (autoOpened) autoFold();
  });
  // POLISH 7 DEC P2: the place ribbon is gone: the held-back auto-unfold may show now.
  window.addEventListener('place-arrived', () => draw());
  let talk: GuideTalk | null = null;
  talkNext.addEventListener('click', () => talk?.onNext());
  talkSkip.addEventListener('click', () => talk?.onSkip());
  talkLater.addEventListener('click', () => talk?.onLater?.());
  const toggle = (): void => {
    if (talk) return (talk.onTap ?? talk.onNext)(); // a tap anywhere on his card reads on
    open = !open;
    autoOpened = false;
    if (open) face.hello();
    draw();
  };
  // 28 DEC: the whole card is the button (a one-line pill had 24 px of it); of the open card only the frog and the line fold it again.
  card.addEventListener('click', (e) => {
    const path = e.composedPath(); // a tapped row may be drawn away by now
    if (path.includes(more) || path.includes(talkRow) || (e.target === card && open)) return;
    toggle();
  });
  tryBtn.addEventListener('click', () => {
    open = false;
    autoOpened = false;
    hintOn = false;
    draw();
    window.dispatchEvent(new CustomEvent('trynext-open'));
  });
  hintBtn.addEventListener('click', () => {
    hintOn = !hintOn;
    draw();
  });
  // Skip: a short press skips one step, a hold of GUIDE_V2_SKIP_HOLD_MS skips every forced step.
  // A finger that slides off means neither (28 Dec: a touch never gets 'pointerleave', so the hold ran on and skipped everything).
  let holdTimer = 0;
  let from: { x: number; y: number } | null = null;
  skipBtn.addEventListener('pointerdown', (e) => {
    cancel();
    from = { x: e.clientX, y: e.clientY };
    if (!last || !guideV2Forced(last.state)) return;
    holdTimer = window.setTimeout(() => {
      cancel();
      h.skipAll();
    }, GUIDE_V2_SKIP_HOLD_MS);
    skipBtn.classList.add('holding');
  });
  const cancel = (): void => {
    window.clearTimeout(holdTimer);
    from = null;
    skipBtn.classList.remove('holding');
  };
  skipBtn.addEventListener('pointermove', (e) => {
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SKIP_SLOP) cancel();
  });
  skipBtn.addEventListener('pointerleave', cancel);
  skipBtn.addEventListener('pointercancel', cancel);
  skipBtn.addEventListener('pointerup', () => {
    const still = from !== null;
    cancel();
    if (still) h.skipOne();
  });
  skipBtn.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) h.skipOne();
  });

  window.addEventListener('resize', () => draw()); // the auto mode follows the orientation
  // Going to the land, the square, the lake or a run (body classes) folds a held-open card; coming back to the tavern opens it again.
  let lastAway = awayFromTavern();
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      const a = awayFromTavern();
      if (a === lastAway) return;
      lastAway = a;
      // CR4: a new place starts with the card folded (it never opens over the room by itself).
      open = false;
      autoOpened = false;
      hintOn = false;
      draw();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function draw(): void {
    if (!last) return;
    const { state, picked } = last;
    const visible = state.active && !state.legacyDone;
    card.hidden = !visible && talk === null;
    ui.classList.toggle('g2-on', visible);
    // Slice A: an unfolded card is speaking (guideVoice.ts: the first regular's toast waits).
    guideUnfolded(visible && open);
    if (!visible) {
      if (talk) drawTalk(talk);
      else endTalk();
      laneSoon();
      return;
    }
    drawCard(state, picked);
    // OWNER BUG 2 Dec ("opening Quests / First steps shifts everything down and it stays"): the lane was measured BEFORE the card
    // took its new size, so it always held the previous size (fold on a panel open kept the unfolded height; panels, chat and
    // toasts started that far down). Measure after the card is drawn; the ResizeObserver below catches later size changes.
    laneSoon();
  }

  /** Measured once for all the redraws of a frame (each measure makes the browser lay the whole page out: 0.3 s at the start of a slow phone). */
  let laneDue = false;
  function laneSoon(): void {
    if (typeof requestAnimationFrame === 'undefined') return syncLane();
    if (laneDue) return;
    laneDue = true;
    requestAnimationFrame(() => {
      laneDue = false;
      syncLane();
    });
  }

  /** Writes the guide lane (--ft-bottom: where panels, chat and toasts may start) from the card's CURRENT box. */
  function syncLane(): void {
    const v = guideLaneBottom(!card.hidden, card.offsetTop, card.offsetHeight);
    if (ui.style.getPropertyValue('--ft-bottom') !== v) ui.style.setProperty('--ft-bottom', v);
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => syncLane()).observe(card);
  // The hidden 2D first-steps card (ui/firstTenGuide.ts) can write 0px to the same #ui after us: while this card shows, it owns the lane.
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (!card.hidden) laneSoon();
    }).observe(ui, { attributes: true, attributeFilter: ['style'] });
  }

  /** WOODLAND 23 DEC: the way back is said once per trip (GUIDE_AWAY_SAY_MS), then the card is only the frog's face. */
  let awaySaid: 'no' | 'saying' | 'said' = 'no';
  let awayTimer = 0;
  /** ONE VOICE 23 DEC: an order card leads (guideFocus.ts orderLeads): the card is only the frog's face. */
  let quiet = false;
  /** 28 DEC: another card speaks alone (the deed card on your land): only the face, the cheer too. */
  let hush = false;
  function sayAway(travelling: boolean): void {
    if (!travelling) {
      window.clearTimeout(awayTimer);
      awaySaid = 'no';
    } else if (awaySaid === 'no') {
      awaySaid = 'saying';
      awayTimer = window.setTimeout(() => {
        awaySaid = 'said';
        draw();
      }, GUIDE_AWAY_SAY_MS);
    }
    card.classList.toggle('g2-quiet', !open && (hush || ((awaySaid === 'said' || quiet) && cheerText === null)));
  }

  /** The card as the frog's speech bubble, with the step's line (`task`, null = no step) under it; the dots and lists wait. */
  function drawTalk(t: GuideTalk, task: string | null = null): void {
    card.classList.remove('open', 'forced', 'pinned', 'g2-cheer', 'g2-turn', 'g2-quiet');
    card.classList.add('g2-talk');
    who.hidden = false;
    talkRow.hidden = t.folded === true || (t.only === true && task !== null);
    who.textContent = t.who;
    text.textContent = t.line;
    talkNext.textContent = t.next;
    talkNext.hidden = t.next === '';
    talkLater.hidden = !t.onLater;
    talkSkip.hidden = !t.more;
    talkSkip.textContent = t.skipLabel ?? 'Skip';
    talkSkip.title = talkSkip.textContent + ' [K]';
    todo.hidden = task === null;
    todo.textContent = task ?? '';
    waitLine.hidden = cropLine.hidden = gesture.hidden = true;
    face.setBig(true);
    announceGuideLine(status, task === null ? t.line : `${t.line} ${task}`);
  }
  function endTalk(): void {
    card.classList.remove('g2-talk');
    who.hidden = talkRow.hidden = todo.hidden = true;
  }

  function drawCard(state: GuideV2State, picked: string | null): void {
    const phase = guideV2Phase(state);
    const cur = (picked ? guideV2Next(state, 99).find((n) => n.step.id === picked)?.step : null) ?? guideV2Forced(state) ?? (lead !== null && guideV2CanDoNow(state, lead) ? guideV2Step(lead) : null) ?? guideV2CurrentAside(state, aside) ?? guideV2Next(state, 1)[0]?.step ?? null;
    const bonus = openBonus(state);
    // F7a: on the square a step that lives elsewhere says where to travel (never "Hold to pour" with no tap in reach).
    const line = override !== null && !square ? override : square ? square.text : bonus && cur && cur.id === bonus.stepId && phase === 'free' ? bonus.bonus.text : (cur ? walkLine(cur.id, moveModeOf(), cur.text, touchNow()) : 'Nothing to do right now');
    // S-9: a tavern step (Cook a dish) says where to go while you are away from the tavern rooms (land, lake, crypt, mine), not the station name.
    const tavernStep = cur?.target?.kind === 'building' && (cur.target as { building?: string }).building === 'tavern';
    // CALM UI 17 Dec (tester 17: pill "To the tavern", card "Tap the barrel"): away from the tavern the card and the pill say the same.
    const goTavern = override === null && !square && tavernStep && awayFromTavern();
    if (talk && cheerText === null) return drawTalk(talk, cur ? (goTavern ? GO_TAVERN_LINE : line) : null);
    endTalk();
    // I2d (owner 3 Dec): until the first pour the card unfolds itself, only in the tavern (TESTER 3 DEC 2: never on the land, square or
    // lake). TESTER 3 DEC EVENING #4: it held open as a big list through the pour and the serve; now it unfolds once per NEW step and
    // folds itself after GUIDE_V2_AUTO_FOLD_MS or at the player's first world press (guideAutoFold.ts).
    // TESTER 4 DEC DAY 2 #3: it unfolded FULL (about 250 px) again on every room entry and page load; now a step the card already
    // unfolded for on this device stays the one-line card, and only the tavern room unfolds it.
    const curId = cur?.id ?? null;
    if (curId !== null && curId !== autoShownFor && h.seen?.has(curId)) autoShownFor = curId;
    const wasAuto = autoOpened;
    // POLISH 7 DEC P2: not while the place ribbon shows (core/placeBeat3d.ts): the player first SEES the room he arrived in (the
    // unfolded card covered the bar and the guests for 5 s and read as a wall); 'place-arrived' redraws it below.
    const arriving = document.body.classList.contains('place-arriving');
    // CR4 (cold reader 8 Dec): the card NEVER unfolds by itself any more (it covered the guest, the tap stand and the avatar); the
    // player opens it with the signpost and any world press folds it. autoFoldStep with hold off only folds an old auto-unfold.
    const r = autoFoldStep({ open, autoOpened, shownFor: autoShownFor }, false, underPanel || awayFromTavern() || arriving, curId);
    ({ open, autoOpened, shownFor: autoShownFor } = r.next);
    if (wasAuto && !autoOpened) hintOn = false;
    if (r.startTimer && r.next.shownFor !== null) h.seen?.add(r.next.shownFor);
    if (r.startTimer) {
      window.clearTimeout(foldTimer);
      foldTimer = window.setTimeout(autoFold, GUIDE_V2_AUTO_FOLD_MS);
    }
    text.textContent = goTavern ? GO_TAVERN_LINE : line;
    sayAway(goTavern || (square !== null && (h.roaming?.() ?? false)));
    gesture.hidden = !(cur?.id === 'turn' && override === null && square === null && cheerText === null);
    gesture.classList.toggle('g2-gesture-touch', touchNow());
    card.classList.toggle('g2-turn', !gesture.hidden);
    // FIRST MINUTES 20 DEC: a line that already carries the brew clock ('Your ale is still brewing: 5:50') does not repeat it below.
    waitLine.hidden = wait === null || line.includes(wait.clock);
    waitLine.textContent = wait?.line ?? '';
    waitLine.classList.toggle('ready', wait?.ready === true);
    cropLine.hidden = crop === null;
    cropLine.textContent = crop ?? '';
    const d = guideDots(state, cur?.id ?? null);
    dotsRow.replaceChildren(...d.dots.map((k) => el('i', `g2-d g2-d-${k}`)));
    dotsRow.setAttribute('aria-label', `Step ${d.step} of ${d.of}`);
    // FIRST MINUTES 20 DEC (tester clarity 20 Dec #7: 'Open bag', 'To your land', 'To the hatch' were too short to follow): the folded
    // pill says the card's own sentence (what to do + with which control, at most 8 words, up to 2 lines), never a 2-word label.
    short.textContent = pillLine(goTavern, line);
    if (crop !== null) short.append(el('span', 'g2-wait', crop));
    // HI4 BADGE RULE: the guide's mark is the GOLD glow round the button (a red dot means 'something to collect').
    dot.hidden = !guideV2HasDoable(state);
    card.classList.toggle('g2-ready', !dot.hidden);
    card.classList.toggle('open', open);
    card.classList.toggle('forced', phase === 'forced');
    // C3: after the forced steps the guide is only the pinned round button (+ the dot); a tap unfolds the card.
    card.classList.toggle('pinned', phase !== 'forced' && !open);
    btn.title = `Guide: ${line}. Step ${d.step} of ${d.of}${dot.hidden ? '' : ', a step is ready'}`;
    skipBtn.hidden = cur?.skippable !== true;
    laterBtn.hidden = phase === 'forced' || !h.later;
    // CR8 (cold reader 8 Dec: Try next offered the copper pickaxe and Book pages during the brew step): Try next waits until the tavern
    // steps (pour, brew, cook) are behind the player; until then the guide's one step is the only suggestion.
    tryBtn.hidden = !['pour', 'brew', 'cook'].every((id) => state.done.includes(id) || state.skipped.includes(id));
    const skipGarden = cur?.id === 'land_walk';
    skipBtn.textContent = skipGarden ? 'Skip garden' : 'Skip';
    skipBtn.title = skipGarden ? 'Skip garden' : phase === 'forced' ? 'Skip walking only. To skip the guide, go to Settings > Controls > First-hour guide.' : 'Skip this step.';
    skipBtn.setAttribute('aria-label', skipBtn.title);
    // TESTER 3 DEC 2: a blank hint (missing or only spaces) never shows: no Hint button, no empty hint box.
    const hintText = (square ? square.hint : goTavern ? BACK_TO_TAVERN_HINT : override !== null ? overrideHint : bonus && cur && cur.id === bonus.stepId && phase === 'free' ? bonus.bonus.hint : cur ? walkHint(cur.id, moveModeOf(), guideV2Hint(cur.id), handOf(), touchNow()) : '')?.trim() ?? '';
    hintLine.hidden = !(open && hintOn && hintText !== '');
    hintLine.textContent = cur?.id === 'walk' && !square && !override ? hintText + ' ' + skipBtn.title : hintText;
    hintBtn.hidden = hintText === '';
    if (cheerText !== null) {
      text.textContent = cheerText;
      short.textContent = cheerText;
    }
    announceGuideLine(status, text.textContent ?? '', !cheerText && wait?.ready && !waitLine.hidden ? wait.line : undefined);
    card.classList.toggle('g2-cheer', cheerText !== null);
    face.setBig(open || cheerText !== null);
    list.replaceChildren();
    if (open && phase === 'free') {
      for (const n of guideV2Next(state)) {
        const isCur = n.step.id === cur?.id;
        // S-9: only the step on the card is 'now' (gold); another doable step is 'ready', the rest 'later'. T13B-5: a step that steps
        // aside (the barrel while the ale still brews) says so and is 'later', never 'Your ale is ready ... ready'.
        // CALM UI 17 Dec (tester 17: header "Tap the stove, then press Cook" over a row "Stock the serving hatch"): the card's step row
        // reads the header's own line (the phase line), away from the tavern prefixed with where it happens.
        const own = isCur && cheerText === null ? (goTavern ? `In the tavern: ${line}` : line) : walkLine(n.step.id, moveModeOf(), n.step.text, touchNow());
        const row = listRow(own, n.canDoNow, isCur, aside.includes(n.step.id) && !isCur, asideLine(n.step.id));
        const b = el('button', `g2-step${row.status === 'now' ? ' now' : ''}${row.status === 'ready' ? ' ready' : ''}${isCur ? ' sel' : ''}`);
        b.type = 'button';
        b.disabled = row.status === 'later';
        b.append(el('span', 'g2-step-t', row.text), el('span', 'g2-step-s', row.status));
        if (!b.disabled) b.addEventListener('click', () => {
          h.pick(n.step.id);
          open = false; // the picked step's mark is in the world: fold the card out of the way
          hintOn = false;
          draw();
        });
        list.appendChild(b);
      }
    }
  }

  return {
    update(state: GuideV2State, picked: string | null): void {
      last = { state, picked };
      draw();
    },
    el: card,
    /** STORY 23 DEC: the frog says a line (null = the step's own card again); also while the guide itself is over (the frog by the hearth). */
    setTalk(t: GuideTalk | null): void {
      if (t === talk) return;
      talk = t;
      if (t) open = false;
      if (last) draw();
    },
    /** I2b BREW WAIT: the countdown line (null = none); redraws only when the text changes. */
    setWait(w: BrewWait | null): void {
      if ((w?.line ?? null) === (wait?.line ?? null)) return;
      wait = w;
      if (last) draw();
    },
    /** FIRST HOUR A2: the steps that step aside now (called every frame; redraws only when the list changes). */
    setAside(ids: readonly string[]): void {
      if (ids.join(',') === aside.join(',')) return;
      aside = ids;
      if (last) draw();
    },
    /** The step to show (null = the path order). */
    setLead(id: string | null): void {
      if (id === lead) return;
      lead = id;
      if (last) draw();
    },
    /** The crop's countdown under the step's line. */
    setCrop(line: string | null): void {
      if (line === crop) return;
      crop = line;
      if (last) draw();
    },
    /** F7a: the square's travel line for the current step (called every frame; redraws only when it changes). */
    setSquare(line: SquareTravelLine | null): void {
      if (line === square) return;
      square = line;
      if (last) draw();
    },
    /** ONE VOICE: only the face while an order card gives the order; `alone` = also no cheer (the deed card is up). */
    setQuiet(on: boolean, alone = false): void {
      if (on === quiet && alone === hush) return;
      quiet = on;
      hush = alone;
      if (last) draw();
    },
    /** LS3: a line in place of the step's own (null = the step's line); called every frame, redraws only when it changes. */
    setOverride(line: string | null, hint: string | null = null): void {
      if (line === override && hint === overrideHint) return;
      override = line;
      overrideHint = hint;
      if (last) draw();
    },
    /** TUTORIAL 10 DEC CHEER: a step was finished: the happy word shows for GUIDE_CHEER_MS, then the next step slides in. */
    cheer(word: string): void {
      window.clearTimeout(cheerTimer);
      window.clearTimeout(enterTimer);
      card.classList.remove('g2-enter');
      // Restart the one-shot animations when two steps finish close together.
      card.classList.remove('g2-cheer');
      void card.offsetWidth;
      cheerText = word;
      cheerWordNow = word;
      // Slice A: the cheer and the next step sliding in are the card speaking (guideVoice.ts).
      guideSpeaksUntil(performance.now() + GUIDE_CHEER_MS + 450);
      cheerGems = 0;
      face.cheer();
      if (last) draw();
      cheerTimer = window.setTimeout(() => {
        cheerText = null;
        card.classList.add('g2-enter');
        if (last) draw();
        enterTimer = window.setTimeout(() => card.classList.remove('g2-enter'), 450);
      }, GUIDE_CHEER_MS);
    },
    /** The step's gift joins the cheer ('Nice! +10 coins'; gifts that land together add up); false = no cheer showing (the caller toasts it). */
    cheerGift(gems: number, unit: string): boolean {
      if (cheerText === null || card.hidden) return false;
      cheerGems += gems;
      cheerText = `${cheerWordNow} +${cheerGems} ${unit}`;
      if (last) draw();
      return true;
    },
    /** UI PASS 1 Dec: a panel opened: the unfolded card (hint, next steps, Skip) folds so it never covers the panel's title and tabs. */
    fold(): void {
      underPanel = true;
      if (!open) return;
      open = false;
      draw();
    },
    /** The panel closed: the hold-open (I2d) may unfold the card again. */
    unfold(): void {
      if (!underPanel) return;
      underPanel = false;
      draw();
    },
    get isOpen(): boolean {
      return open;
    },
  };
}

export type GuideCard3d = ReturnType<typeof createGuideCard3d>;
