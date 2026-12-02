// 2.5 PUNCH TOGGLE IN 3D (OB-4, FA1): a round pickaxe button at the hotbar's left end. On (default, session only) = taps and holds break
// blocks and harvest plants; off (chill) = they never do (the tap walks or uses things; placing is unchanged). The mine and the crypt
// always hit and never read this. The rule is shared/src/punchMode.ts (mayBreak / blockCellTap).
import { mayBreak } from '@pixel-hotel/shared';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import './punchToggle3d.css';

type Listener = (on: boolean) => void;

/** Session state (no save, no prefs): default on. */
let punchOn = true;
const listeners = new Set<Listener>();

export const isPunchOn = (): boolean => punchOn;
/** May a room or realm tap / hold break or harvest now? (The runs never ask.) */
export const mayPunchNow = (): boolean => mayBreak(punchOn, false);
export function setPunchOn(on: boolean): void {
  if (on === punchOn) return;
  punchOn = on;
  for (const l of listeners) l(on);
}
export function onPunchChange(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Put the button at the left end of the hotbar element. Returns the button. */
export function mountPunchToggle(hotbar: HTMLElement): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'punch-toggle3d';
  b.append(pixelIcon('pickaxe'));
  const paint = (on: boolean): void => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    const t = on ? 'Punch on: taps break blocks and harvest plants (tap to chill)' : 'Chill: taps never break anything (tap for punch)';
    b.title = t;
    b.setAttribute('aria-label', t);
  };
  paint(punchOn);
  onPunchChange(paint);
  b.addEventListener('click', () => setPunchOn(!punchOn));
  hotbar.prepend(b);
  return b;
}
