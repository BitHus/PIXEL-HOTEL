import { gemDenomOf } from '@pixel-hotel/shared';
import blue from '../assets/ui/icons/gem-crystal-1.png?url';
import green from '../assets/ui/icons/gem-crystal-5.png?url';
import violet from '../assets/ui/icons/gem-crystal-25.png?url';
import amber from '../assets/ui/icons/gem-crystal-100.png?url';
import crimson from '../assets/ui/icons/gem-crystal-500.png?url';

const cuts = { 1: blue, 5: green, 25: violet, 100: amber, 500: crimson };

/** Match the incoming piece, never the wallet balance. Prices and resting counters use blue. */
export function gemCrystalUrl(amount = 1): string {
  return cuts[gemDenomOf(amount)];
}

/** Only the visible piece chooses the cut. Unseen money may have joined the same landing.
 * The existing HUD reads the authoritative balance once, including on a zero-value recovery. */
export function gemLanding(image: Pick<SVGImageElement, 'setAttribute'> | null | undefined,
  sync: () => void, hop: () => void, reduced: () => boolean) {
  let reset: ReturnType<typeof setTimeout> | undefined;
  return (amount: number, piece = amount) => {
    if (piece > 0 && image) {
      clearTimeout(reset);
      image.setAttribute('href', gemCrystalUrl(piece));
      reset = setTimeout(() => image.setAttribute('href', gemCrystalUrl()), 580);
      if (!reduced()) hop();
    }
    sync();
  };
}
