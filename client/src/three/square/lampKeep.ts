// 21 Dec PHONE LOOK (art direction round, point 4): the square had over fifteen lit lamp posts in one phone screen. HALF of them keep the lantern
// head, the banner and the light pool; the others stay as a short unlit stone post (the cell is still blocked, nothing invisible). Pure: the
// choice comes from the order of the lamps in the scene, so it never changes between visits. Plaza lamps (round the fountain) alternate, which
// leaves four banners on the eight.
import { BUILD_CELL, onPlaza, type SquareScene } from '@pixel-hotel/shared';

type LampItem = SquareScene['items'][number];

/** The set of `square_lamp` items of this scene that keep their light (every second one, plaza and street counted apart). */
export function keptLamps(scene: SquareScene): Set<LampItem> {
  const kept = new Set<LampItem>();
  let plaza = 0;
  let street = 0;
  for (const it of scene.items) {
    if (it.typeId !== 'square_lamp') continue;
    const onRing = onPlaza(Math.floor(it.x / BUILD_CELL), Math.floor((it.y - BUILD_CELL / 2) / BUILD_CELL));
    const n = onRing ? plaza++ : street++;
    if (n % 2 === 0) kept.add(it);
  }
  return kept;
}
