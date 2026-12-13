// GUIDE V2: the walking step's words follow the active move mode (core/moveMode.ts). No rules.
import type { MoveMode } from '../core/moveMode.ts';

/** The walking step (id 'walk') says what the active mode does; other steps keep their data text. */
export function walkLine(stepId: string, mode: MoveMode, dataText: string, touch = false): string {
  if (stepId === 'turn') return turnLine(touch);
  if (stepId !== 'walk') return dataText;
  return mode === 'joystick' ? 'Drag the stick to walk' : mode === 'both' ? 'Tap the floor to walk' : dataText; // TUTORIAL 10 DEC: no stick shows until a thumb drags
}
/** side = where the stick is (TWO THUMBS 'Left-handed': on the right). */
export function walkHint(stepId: string, mode: MoveMode, dataHint: string, side: 'left' | 'right' = 'left', touch = false): string {
  if (stepId === 'turn') return turnHint(touch);
  if (stepId !== 'walk') return dataHint;
  return mode === 'joystick' ? `Hold your thumb on the ${side} side and drag.` : mode === 'both' ? `Tap any free floor cell, or drag the stick on the ${side}.` : dataHint;
}


/** TURN STEP (owner 13 Dec): the card line names the control of THIS device (at most 8 words). Phone: a two-finger twist; PC: right-drag or Z / C. */
export function turnLine(touch: boolean): string {
  return touch ? 'Twist two fingers to turn the view' : 'Right-drag or press Z / C to turn';
}
export function turnHint(touch: boolean): string {
  return touch
    ? 'Put two fingers on the room and twist them, like turning a dial. Your avatar stays where it is.'
    : 'Hold the right mouse button and drag sideways, or press Z or C. Your avatar stays where it is.';
}
