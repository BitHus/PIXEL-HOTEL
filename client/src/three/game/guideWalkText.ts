// GUIDE V2: the walking step's words follow the active move mode (core/moveMode.ts). No rules.
import type { MoveMode } from '../core/moveMode.ts';

/** The walking step (id 'walk') says what the active mode does; other steps keep their data text. */
export function walkLine(stepId: string, mode: MoveMode, dataText: string): string {
  if (stepId !== 'walk') return dataText;
  return mode === 'joystick' ? 'Drag the stick to walk' : mode === 'both' ? 'Tap the floor to walk' : dataText; // TUTORIAL 10 DEC: no stick shows until a thumb drags
}
/** side = where the stick is (TWO THUMBS 'Left-handed': on the right). */
export function walkHint(stepId: string, mode: MoveMode, dataHint: string, side: 'left' | 'right' = 'left'): string {
  if (stepId !== 'walk') return dataHint;
  return mode === 'joystick' ? `Hold your thumb on the ${side} side and drag.` : mode === 'both' ? `Tap any free floor cell, or drag the stick on the ${side}.` : dataHint;
}

