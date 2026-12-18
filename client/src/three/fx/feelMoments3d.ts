// D18 FEEL PASS I4: the one call a block break makes for its rank pop (rooms: game/blockPlay3d.ts, the land: realm/realm3d.ts).
// Rare and up: its own sound per rank, a tinted flash (a blink of slow motion for ultra rare and legendary) and extra sparks in the
// rank colour through the caller's own spark kit. Common: nothing. Look and sound only.
import type { Rank } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { feelBlink } from './feelBlink3d.ts';
import { rankBang } from './feelPass.ts';

export function rankBreakFeel(rank: Rank, sparks?: (n: number, tint: [number, number, number]) => void): void {
  const bang = rankBang(rank);
  if (!bang) return;
  audio3d.feel('bang', rank);
  feelBlink(bang.blink);
  sparks?.(bang.sparks, bang.tint);
}
