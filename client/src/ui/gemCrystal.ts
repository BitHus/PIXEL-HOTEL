import { gemDenomOf } from '@pixel-hotel/shared';
import blue from '../assets/ui/icons/gem-crystal-1.png?url';
import green from '../assets/ui/icons/gem-crystal-5.png?url';
import violet from '../assets/ui/icons/gem-crystal-10.png?url';
import amber from '../assets/ui/icons/gem-crystal-50.png?url';
import crimson from '../assets/ui/icons/gem-crystal-100.png?url';
// G2 (21 Dec): baked from the in-game glass layer by e2e/tools/gem-crystal-bake.mjs --live, which also writes the 12-frame turn strips
// client/src/assets/ui/gems/gem-spin-<1|5|10|50|100>.png (768 x 64) for the pill spin (G4 wires them).

const cuts = { 1: blue, 5: green, 10: violet, 50: amber, 100: crimson };

/** Match the incoming piece, never the wallet balance. Prices and resting counters use blue. */
export function gemCrystalUrl(amount = 1): string {
  return cuts[gemDenomOf(amount)];
}

/** Only the visible piece chooses the cut. Unseen money may have joined the same landing.
 * The existing HUD reads the authoritative balance once, including on a zero-value recovery. */
/** G4: the arriving stone stays in the pill this long (ms), then the blue chip is back. */
export const PILL_SHOW_MS = 500;

export function gemLanding(image: Pick<SVGImageElement, 'setAttribute'> | null | undefined,
  sync: () => void, hop: (piece: number) => void, reduced: () => boolean) {
  let reset: ReturnType<typeof setTimeout> | undefined;
  return (amount: number, piece = amount) => {
    if (piece > 0 && image) {
      clearTimeout(reset);
      image.setAttribute('href', gemCrystalUrl(piece));
      reset = setTimeout(() => image.setAttribute('href', gemCrystalUrl()), PILL_SHOW_MS);
      if (!reduced()) hop(piece);
    }
    sync();
  };
}
