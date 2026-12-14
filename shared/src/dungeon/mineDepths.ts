// D4 L1 MINE DEPTH LOOKS (owner 14 Dec, docs/IDEAS-14DEC.md L1): every depth of the mine has its own name (sign + descend card) and
// colours (data: shared/data/mineDepths.json). Pure lookup; the client draws it.

import data from '../../data/mineDepths.json';
import type { PaletteName } from '../palette.ts';

export interface MineDepthLook {
  depth: number;
  name: string;
  /** The cave's sky light and the sign's glow. */
  tint: PaletteName;
  /** The far dark (scene background). */
  deep: PaletteName;
  /** 0..1: how much the cave echoes (client sound). */
  echo: number;
}

const DEPTHS = data.depths as MineDepthLook[];

/** The look of a depth (1-based); past the last line the last one; below 1 the first. */
export function mineDepthLook(depth: number): MineDepthLook {
  const i = Math.max(0, Math.min(DEPTHS.length - 1, Math.floor(depth) - 1));
  return DEPTHS[i]!;
}
