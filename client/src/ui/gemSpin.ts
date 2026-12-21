// G4 THE PILL CATCHES THE STONE (vault Art direction 'Gem-uiterlijk en vlucht' phase 7, owner 21 Dec 'GEM FLIGHT CLARIFIED'): when a gem
// reaches the character, the gem icon in the pill turns once (the baked 12-frame turn strip of THAT stone, played with steps(12)), swells
// by the stone's size and the number flashes (lime, butter for a 50 or 100). The stone itself shows for PILL_SHOW_MS (ui/gemCrystal.ts
// gemLanding). A running turn is never cut: a new one starts at most once per PILL_SPIN.gapMs. No WebGL in the HUD. Display only.
import { gemDenomOf, PALETTE, PALETTE_NAMES, type GemDenom } from '@pixel-hotel/shared';
import spin1 from '../assets/ui/gems/gem-spin-1.png?url';
import spin5 from '../assets/ui/gems/gem-spin-5.png?url';
import spin10 from '../assets/ui/gems/gem-spin-10.png?url';
import spin50 from '../assets/ui/gems/gem-spin-50.png?url';
import spin100 from '../assets/ui/gems/gem-spin-100.png?url';

const STRIPS: Record<GemDenom, string> = { 1: spin1, 5: spin5, 10: spin10, 50: spin50, 100: spin100 };

/** The pill icon's swell on an arriving stone: bigger stone = bigger pop, longer swell (vault spec: 1.10 / 1.13 / 1.16 / 1.20 / 1.26). */
export const PILL_POP: Readonly<Record<GemDenom, { scale: number; ms: number }>> = {
  1: { scale: 1.1, ms: 260 },
  5: { scale: 1.13, ms: 315 },
  10: { scale: 1.16, ms: 370 },
  50: { scale: 1.2, ms: 425 },
  100: { scale: 1.26, ms: 480 },
};
/** The turn strip: 12 frames of 64 px (768 x 64), played in `ms`; a new turn at most once per `gapMs`. */
export const PILL_SPIN = { frames: 12, framePx: 64, ms: 240, gapMs: 240 } as const;
/** The number's flash on a landing (ms) and its colour: lime for small stones, butter for a 50 or 100. */
export const PILL_NUMBER_FLASH_MS = 160;
const hex = (n: (typeof PALETTE_NAMES)[number]): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
export const pillNumberColor = (piece: number): string => (gemDenomOf(piece) >= 50 ? hex('butter') : hex('lime'));

/** True if a turn may start now (none started within PILL_SPIN.gapMs). Pure; `last` = the start time of the last turn (ms). */
export const spinAllowed = (now: number, last: number): boolean => now - last >= PILL_SPIN.gapMs;

/**
 * Wires the pill's gem icon (an svg with the chip <image>): returns catch(piece). The strip sits in a nested svg (viewBox one frame),
 * hidden until a turn plays over the chip; then the chip image shows the stone again (gemLanding swaps it back to blue).
 */
export function pillGemSpin(icon: Element | null | undefined, chip: SVGImageElement | null | undefined, number?: HTMLElement | null): (piece: number) => void {
  if (!icon || typeof (icon as Element & { animate?: unknown }).animate !== 'function') return () => {};
  const ns = 'http://www.w3.org/2000/svg';
  const box = document.createElementNS(ns, 'svg');
  const size = chip?.getAttribute('width') ?? '32';
  box.setAttribute('x', chip?.getAttribute('x') ?? '0');
  box.setAttribute('y', chip?.getAttribute('y') ?? '0');
  box.setAttribute('width', size);
  box.setAttribute('height', chip?.getAttribute('height') ?? size);
  box.setAttribute('viewBox', `0 0 ${PILL_SPIN.framePx} ${PILL_SPIN.framePx}`);
  box.setAttribute('overflow', 'hidden');
  box.classList.add('gem-spin');
  box.style.display = 'none';
  const strip = document.createElementNS(ns, 'image');
  strip.setAttribute('width', String(PILL_SPIN.framePx * PILL_SPIN.frames));
  strip.setAttribute('height', String(PILL_SPIN.framePx));
  strip.setAttribute('preserveAspectRatio', 'none');
  strip.setAttribute('style', 'image-rendering:auto');
  box.append(strip);
  icon.append(box);
  let lastSpin = -Infinity;
  const done = (): void => {
    box.style.display = 'none';
    if (chip) chip.style.visibility = '';
  };
  return (piece: number) => {
    const d = gemDenomOf(piece);
    const pop = PILL_POP[d];
    (icon as HTMLElement).animate(
      [
        { transform: 'none', filter: 'brightness(1)' },
        { transform: `scale(${pop.scale})`, filter: 'brightness(1.2)', offset: 0.35 },
        { transform: 'none', filter: 'brightness(1)' },
      ],
      { duration: pop.ms, easing: 'ease-out' },
    );
    if (number && typeof number.animate === 'function') {
      number.animate([{ color: pillNumberColor(piece) }, { color: pillNumberColor(piece), offset: 0.5 }, {}], { duration: PILL_NUMBER_FLASH_MS });
    }
    const now = performance.now();
    if (!spinAllowed(now, lastSpin)) return;
    lastSpin = now;
    strip.setAttribute('href', STRIPS[d]);
    box.style.display = '';
    if (chip) chip.style.visibility = 'hidden';
    const turn = strip.animate([{ transform: 'translateX(0px)' }, { transform: `translateX(-${PILL_SPIN.framePx * PILL_SPIN.frames}px)` }], {
      duration: PILL_SPIN.ms,
      easing: `steps(${PILL_SPIN.frames})`,
    });
    turn.onfinish = done;
    turn.oncancel = done;
  };
}
