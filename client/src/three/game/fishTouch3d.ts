// THE FISHING PANEL (owner 25 Dec, sheets haspel-ab and vissen-spel-a3): a walnut and brass reel in a small wooden panel at the thumb. No words and
// no button: while the line waits there is NOTHING on the screen (the bobber has the eye); at the bite the panel slides in with the reel alight; at
// the hook the lane and its two bars unfold above it. Hold (the panel, the water, Space) = the green box goes right and the reel turns; let go = it
// sinks back left. After the catch the panel slides away. Shows only; the rules are shared/src/fishing.ts. Everything moves by transform and
// opacity, once a frame, from numbers that are already smooth (fishReel.ts). Styles: fishTouch3d.css. The reel's layers: art-src/blender/build_reel.py.
import './fishTouch3d.css';
import { FISH_BAR, FISH_REEL_FULL, readingMs, type FishPhase, type SurpriseTier } from '@pixel-hotel/shared';
import BASE from '../../assets/ui/painted/reel_base.webp';
import CAP from '../../assets/ui/painted/reel_cap.webp';
import EDGE from '../../assets/ui/painted/reel_edge.webp';
import FRONT from '../../assets/ui/painted/reel_front.webp';
import FRAME from '../../assets/ui/painted/frame_fish.webp';
import KNOB from '../../assets/ui/painted/reel_knob.webp';
import PLANKS from '../../assets/ui/painted/planks.webp';
import SHADE from '../../assets/ui/painted/reel_shade.webp';
import { el, textButton, typing } from '../../ui/dom.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import { reducedMotion } from '../kit.ts';
import type { RodTier } from '../fx/toolTiers3d.ts';
import type { ReelLook } from './fishReel.ts';

/** The reel's radius unit in css px (its brass ring is 2.02 wide: about 110 px), and how far the knobs ride from the middle. */
const UNIT = 54;
const KNOB_R = 0.73 * UNIT;
/** The panel's slide (fishTouch3d.css --fish-slide) with a hair to spare. */
export const SLIDE_MS = 280;
/** After a landed catch the HUD stays aside until the catch card has it (CATCH_LEAP_MS at most). */
const CARD_WAIT_MS = 1100;

/** How fast the reel turns (radians/s): wound by the thumb (a tight line slower), run out by the fish at the bite and when the thumb lets go. */
export function reelTurn(phase: FishPhase, holding: boolean, tension: number): number {
  if (phase === 'bite') return -4.5;
  if (phase !== 'reel') return 0;
  return holding ? 8.5 * (1 - 0.6 * Math.min(1, tension)) : -1.6;
}

/** The colour of the line's tension: water blue, then amber, then red; one soft run, no steps. */
export function tensionColor(t: number): string {
  const stops: [number, number[]][] = [[0.3, [79, 164, 214]], [0.65, [240, 168, 62]], [0.92, [217, 64, 60]]];
  const k = Math.max(0, Math.min(1, t));
  let i = 0;
  while (i < stops.length - 2 && k > stops[i + 1]![0]) i++;
  const [a, b] = [stops[i]!, stops[i + 1]!];
  const u = Math.max(0, Math.min(1, (k - a[0]) / (b[0] - a[0])));
  return `rgb(${a[1].map((x, n) => Math.round(x + (b[1][n]! - x) * u)).join(',')})`;
}

/** 1 JAN LET GO: the thumb still pulls while the line strains more and more (`before` = the tension a picture ago): on from STRAIN_ON, off when the
 *  thumb lets go or the fish does (a line that eases by itself asks for nothing). */
export const STRAIN_ON = 0.5;
export function strainNow(was: boolean, tension: number, before: number, holding: boolean): boolean {
  return holding && tension >= STRAIN_ON && (was ? tension >= before : tension > before);
}
/** The words stay this much longer than the strain: a short dash is still read. */
const GO_LINGER_MS = 450;

const FISH_SVG = '<svg viewBox="0 0 44 24" width="44" height="24"><g class="fish-tail"><path d="M14 12C9 9 6 4 2 3c1 4 1.500 6 1.500 9S3 17 2 21c4-1 7-6 12-9Z"/></g><path d="M9 12C15 3.500 23 2 30 3.500c6 1.300 10 5 12.500 8.500C40 15.500 36 19.200 30 20.500 23 22 15 20.500 9 12Z"/><path d="M22 3.500c2-3 6-3.500 9-2.500l-2 3.500Z"/><circle cx="36" cy="10" r="1.500" class="fish-eye"/></svg>';

export function createFishTouch(ui: HTMLElement, h: { onHold(on: boolean): void; onStop(): void; /** The line starts to strain under the thumb ('Let go!' comes up). */ onStrain?(): void }) {
  // .fish-bar: the name the toasts and the close button know a line by.
  const root = el('div', 'fish-bar fish-reel');
  root.hidden = true;
  const say = el('div', 'fish-say off');
  say.setAttribute('role', 'status');
  const rows = el('div', 'fish-rows');
  const inner = el('div', 'fish-rows-in');
  const lane = el('div', 'fish-lane');
  const box = el('div', 'fish-lane-box');
  const fish = el('div', 'fish-lane-fish');
  fish.innerHTML = FISH_SVG;
  const tail = fish.querySelector<SVGGElement>('.fish-tail')!;
  const waves = el('div', 'fish-lane-waves');
  lane.append(waves, box, fish);
  const bar = (name: string): HTMLElement => {
    const track = el('div', `fish-line ${name}`);
    const fill = el('div', 'fish-line-fill');
    track.append(fill);
    inner.append(track);
    return fill;
  };
  inner.append(lane);
  const caught = bar('in');
  const taut = bar('taut');
  rows.append(inner);
  const go = el('button', 'fish-go');
  go.type = 'button';
  go.setAttribute('aria-label', 'Reel: hold to pull right, let go to drift left');
  const part = (src: string, name: string): HTMLImageElement => {
    const i = el('img', `reel-${name}`);
    i.src = src;
    i.alt = '';
    i.draggable = false;
    go.append(i);
    return i;
  };
  const lit = el('span', 'reel-lit');
  go.append(lit);
  part(BASE, 'base');
  const spool = [part(SHADE, 'shade'), part(EDGE, 'edge'), part(FRONT, 'front')];
  const knobs = [part(KNOB, 'knob'), part(KNOB, 'knob')];
  part(CAP, 'cap');
  const stop = textButton('', () => h.onStop(), 'panel-close fish-quit');
  stop.title = 'Stop fishing';
  stop.setAttribute('aria-label', 'Stop fishing');
  root.append(say, rows, go, stop);
  ui.appendChild(root);

  // Everything is there before the first bite: a hidden panel loads and decodes nothing by itself, and the slide would catch on it.
  const ready = [FRAME, PLANKS, BASE, CAP, EDGE, FRONT, KNOB, SHADE].map((src) => Object.assign(new Image(), { src }));
  const prepare = (): void => ready.forEach((i) => void i.decode?.().catch(() => undefined));

  let phase: FishPhase = 'done';
  let up = false;
  let note = '';
  let sayTimer = 0;
  let hideTimer = 0;
  let calmTimer = 0;
  let grip: number | null = null;
  let spaceHeld = false;
  let waterHeld = false;
  /** Pressed anywhere (the panel, the water, Space): what the reel shows. */
  let pressed = false;
  let angle = 0;
  let speed = 0;
  let tension = 0;
  let strained = false;
  let chestIcon: Element | null = null;
  let laneW = 0;
  /** The fish on the lane: where it was, which way it looks (-1..1, eased), its tail's beat. */
  let fishX = -1;
  let face = 1;
  let beat = 0;
  let color = '';
  let boxW = '';
  const measure = (): void => void (laneW = lane.clientWidth);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measure).observe(lane);

  const speak = (text: string): void => {
    window.clearTimeout(sayTimer);
    say.classList.toggle('off', !text);
    if (!text) return;
    say.classList.remove('urgent');
    say.textContent = text;
    sayTimer = window.setTimeout(() => speak(''), readingMs(text));
  };
  /** One text at a time: 'Let go!' takes the place of the fight's note and leaves with the strain. */
  const strain = (on: boolean): void => {
    if (on === strained) return;
    strained = on;
    root.classList.toggle('strain', on);
    window.clearTimeout(sayTimer);
    if (!on) return void (sayTimer = window.setTimeout(() => speak(''), GO_LINGER_MS));
    say.textContent = 'Let go!';
    say.classList.add('urgent');
    say.classList.remove('off');
    h.onStrain?.();
  };
  const drawSpool = (): void => {
    for (const s of spool) s.style.transform = `rotate(${angle.toFixed(4)}rad)`;
    knobs.forEach((k, i) => {
      const a = angle + i * Math.PI;
      k.style.transform = `translate(${(Math.cos(a) * KNOB_R).toFixed(2)}px, ${(Math.sin(a) * KNOB_R).toFixed(2)}px)`;
    });
  };
  const slide = (on: boolean): void => {
    if (on === up) return;
    up = on;
    window.clearTimeout(hideTimer);
    if (on) {
      root.hidden = false;
      measure();
      void root.offsetWidth; // the first picture is the panel below the edge, then it slides
    } else hideTimer = window.setTimeout(() => (root.hidden = true), SLIDE_MS);
    root.classList.toggle('up', on);
  };
  const syncHold = (): void => {
    const on = grip !== null || spaceHeld || waterHeld;
    if (pressed === on) return;
    pressed = on;
    root.classList.toggle('held', on);
    h.onHold(on);
  };
  const reset = (): void => {
    grip = null;
    spaceHeld = waterHeld = false;
    syncHold();
  };
  // The whole panel is the reel's: a thumb beside the drum counts too.
  root.addEventListener('pointerdown', (e) => {
    if (grip !== null || (phase !== 'bite' && phase !== 'reel') || stop.contains(e.target as Node)) return;
    e.preventDefault();
    root.setPointerCapture?.(e.pointerId);
    grip = e.pointerId;
    syncHold();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) root.addEventListener(type, (e) => {
    if (e.pointerId !== grip) return;
    grip = null;
    syncHold();
  });
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  const key = (e: KeyboardEvent, on: boolean): void => {
    if (e.key !== ' ' || (on ? !up || e.ctrlKey || e.metaKey || e.altKey || typing(e) : !spaceHeld)) return;
    e.preventDefault();
    if (e.repeat) return;
    spaceHeld = on;
    syncHold();
  };
  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  window.addEventListener('blur', reset);
  drawSpool();

  return {
    el: root,
    /** A line is out (the HUD steps aside, no panel yet) or in; `landed` = the catch card comes next, the HUD waits for it. */
    show(on: boolean, landed = false): void {
      window.clearTimeout(calmTimer);
      reset();
      strain(false);
      if (on) {
        ui.classList.add('fishing');
        prepare();
        note = '';
        phase = 'wait';
        slide(false);
        root.classList.remove('landed');
        return;
      }
      speak('');
      phase = 'done';
      root.classList.toggle('landed', landed);
      slide(false);
      if (landed) calmTimer = window.setTimeout(() => ui.classList.remove('fishing'), CARD_WAIT_MS);
      else ui.classList.remove('fishing');
    },
    /** FISHING LADDER: the reel in the metal of the rod in the hand (fishTouch3d.css). */
    rod(tier: RodTier): void {
      root.dataset.rod = tier;
    },
    /** Asked every step: only a change is written. */
    set(p: FishPhase): void {
      if (p === phase) return;
      phase = p;
      root.dataset.phase = p;
      if (p === 'bite') {
        fishX = -1;
        tension = 0;
      }
      if (p === 'bite' || p === 'reel') slide(true);
      if (p === 'reel') speak(note);
    },
    /** What is on the line, told in the reel, one line, a moment (the kind of fight, a chest). */
    note(t: string): void {
      if (t === note) return;
      note = t;
      if (phase === 'reel') speak(t);
    },
    /** A chest swims on the lane instead of a fish. */
    chest(tier: SurpriseTier | null): void {
      chestIcon?.remove();
      chestIcon = tier ? pixelIcon(`surprise_chest_${tier}` as IconName) : null;
      if (chestIcon) fish.append(chestIcon);
      fish.classList.toggle('chest', tier !== null);
    },
    /** A press on the water turns the reel too. */
    water(on: boolean): void {
      waterHeld = on;
      syncHold();
    },
    get pressed(): boolean {
      return pressed;
    },
    /** One frame of the lane and the bars (positions in bar units). */
    reel(r: ReelLook): void {
      if (laneW <= 0) measure();
      const px = laneW / FISH_BAR;
      strain(strainNow(strained, r.tension, tension, pressed));
      tension = r.tension;
      const wide = `${(r.boxSize * px).toFixed(1)}px`;
      if (wide !== boxW) box.style.width = boxW = wide; // a width is a new layout: only when it changes
      box.style.transform = `translateX(${((r.boxPos - r.boxSize / 2) * px).toFixed(2)}px)`;
      box.style.opacity = Math.abs(r.fishPos - r.boxPos) <= r.boxSize / 2 ? '1' : '0.62';
      const v = fishX < 0 ? 0 : r.fishPos - fishX;
      fishX = r.fishPos;
      if (Math.abs(v) > 0.05) face += (Math.sign(v) - face) * 0.16;
      beat += 0.12 + Math.min(0.35, Math.abs(v) * 0.5);
      fish.style.transform = `translateX(${(r.fishPos * px).toFixed(2)}px) scaleX(${chestIcon ? 1 : (Math.abs(face) < 0.35 ? 0.35 * Math.sign(face || 1) : face).toFixed(3)})`;
      if (!chestIcon && !reducedMotion()) tail.style.transform = `scaleX(${(0.8 + 0.2 * Math.sin(beat)).toFixed(3)})`;
      caught.style.transform = `scaleX(${Math.max(0, Math.min(1, r.fill / FISH_REEL_FULL)).toFixed(4)})`;
      taut.style.transform = `scaleX(${Math.max(0.02, Math.min(1, r.tension)).toFixed(4)})`;
      const c = tensionColor(r.tension);
      if (c !== color) taut.style.backgroundColor = color = c;
    },
    /** One frame of the reel itself: it speeds up and runs out softly round its axle. */
    turn(dtMs: number): void {
      if (!up || reducedMotion()) return;
      speed += (reelTurn(phase, pressed, tension) - speed) * (1 - Math.exp(-dtMs / 110));
      angle = (angle + (speed * dtMs) / 1000) % (Math.PI * 2);
      drawSpool();
    },
  };
}
