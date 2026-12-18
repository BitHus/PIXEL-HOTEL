// D18 FEEL PASS H12: the FIRST time a new seed comes out of a splice (the harvest that discovers the pair: 'new-mix'), a name card
// rises with a short drum roll ("A new seed..."), then the name lands in its rank colour, holds and fades. Our own form: a small
// Lantern Dark slate (.ui-panel) up top, never a copy of another game's card. Never blocks a tap (pointer-events none). Look and sound only.
// Reduced motion: no rise or pop, the name just shows after the roll.
import { getMaterialType, type MaterialId, PALETTE, RANK_COLORS, rankOf } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { reducedMotion } from '../core/particles3d.ts';
import { SPLICE_FADE_MS, SPLICE_HOLD_MS, SPLICE_ROLL_MS } from '../fx/feelPass.ts';

let showing: HTMLElement | null = null;

/** Shows the card for a newly found seed id (one at a time: a second discovery replaces the first). */
export function showSpliceCard(parent: HTMLElement, seedId: string): void {
  showing?.remove();
  const rank = rankOf(seedId);
  // Tester 18 Dec: the common rank colour (dark brown) is unreadable on the dark slate; common names show in light parchment.
  const color = rank === 'common' ? PALETTE[2]! : (PALETTE[RANK_COLORS[rank]] ?? PALETTE[2]!);
  const still = reducedMotion();
  const card = document.createElement('div');
  card.className = 'ui-panel splice-card';
  card.setAttribute('role', 'status');
  Object.assign(card.style, {
    position: 'fixed', left: '50%', top: '22%', transform: 'translateX(-50%)', zIndex: '40', pointerEvents: 'none',
    padding: '10px 18px', textAlign: 'center', fontFamily: 'var(--font)', minWidth: '180px', maxWidth: 'calc(100vw - 32px)',
    // .ui-panel is a flex row: stack the kicker over the name (tester 18 Dec: the kicker wrapped in four short lines beside it).
    display: 'flex', flexDirection: 'column', alignItems: 'center',
  });
  const kicker = document.createElement('div');
  kicker.textContent = 'A new seed...';
  Object.assign(kicker.style, { fontSize: '12px', opacity: '0.8', whiteSpace: 'nowrap' });
  const name = document.createElement('div');
  name.textContent = '?';
  Object.assign(name.style, { fontSize: '18px', marginTop: '4px', color });
  card.append(kicker, name);
  parent.appendChild(card);
  showing = card;
  audio3d.feel('roll');
  if (!still) {
    card.animate([{ translate: '0 16px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 220, easing: 'ease-out' });
    name.animate([{ opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }], { duration: 180, iterations: Math.ceil(SPLICE_ROLL_MS / 180) });
  }
  window.setTimeout(() => {
    if (showing !== card) return;
    name.textContent = getMaterialType(seedId as MaterialId).name;
    kicker.textContent = 'You found a new seed!';
    if (!still) name.animate([{ scale: '0.6' }, { scale: '1.2' }, { scale: '1' }], { duration: 260, easing: 'ease-out' });
  }, SPLICE_ROLL_MS);
  window.setTimeout(() => {
    if (showing !== card) return;
    if (still) card.remove();
    else card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SPLICE_FADE_MS, fill: 'forwards' }).onfinish = () => card.remove();
    showing = null;
  }, SPLICE_ROLL_MS + SPLICE_HOLD_MS);
}
