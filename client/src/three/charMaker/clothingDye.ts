// YOUR COLOURS ON THE PICTURES (27 Dec, play test: an orange T-shirt on the doll, a blue one in the bag and the wardrobe). A plain top or bottoms
// takes the colour you chose in the character maker (AvatarLook.shirt / legs), whichever piece you put on; its picture had one fixed colour.
// The drawn picture stays as it is: only its main cloth goes from its own ramp to yours, palette colour for palette colour.
import { getClothing, PALETTE, PALETTE_NAMES, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';
import { clothingIconUrl, useClothingDye } from '../../ui/itemIcon.ts';
import { ramp4 } from '../people/look3d.ts';

/** The pieces that are cut from your own colour (clothingDye.test.ts holds this list to people/blocky). */
export const DYED: ReadonlySet<string> = new Set([
  't_shirt', 'long_sleeve', 'vest', 'smock', 'striped_shirt', 'kirtle', 'doublet', 'hoodie', 'apron', 'tunic', 'poncho', 'check_overshirt', 'patch_coat', 'trousers', 'shorts', 'skirt', 'patched', 'striped_hose', 'baggy', 'overalls', 'bell_skirt',
]);

const rgbOf = (n: PaletteName): number => Number.parseInt(PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1), 16);
/** The dark edge of every picture: never a cloth. */
const EDGE = new Set([rgbOf('ink'), rgbOf('outline')]);

/** Recolours the picture's main cloth (its most common colour) to `to`, in place. */
export function dyePixels(px: Uint8ClampedArray | Uint8Array, to: PaletteName): void {
  const at = (i: number): number => (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
  const n = new Map<number, number>();
  for (let i = 0; i < px.length; i += 4) if (px[i + 3]! > 9 && !EDGE.has(at(i))) n.set(at(i), (n.get(at(i)) ?? 0) + 1);
  const main = PALETTE_NAMES.map((name) => ({ name, n: n.get(rgbOf(name)) ?? 0 })).sort((a, b) => b.n - a.n)[0]!;
  if (main.n === 0 || main.name === to) return;
  const [from, dye] = [ramp4(main.name).map(rgbOf), ramp4(to).map(rgbOf)];
  for (let i = 0; i < px.length; i += 4) {
    const c = at(i);
    const k = EDGE.has(c) ? -1 : c === from[1] ? 1 : from.indexOf(c);
    if (k < 0) continue;
    [px[i], px[i + 1], px[i + 2]] = [dye[k]! >> 16, (dye[k]! >> 8) & 255, dye[k]! & 255];
  }
}

let key = '';
let work: Promise<void> = Promise.resolve();
/** The two colours the pictures have (or are getting) now. */
export const dyeKey = (): string => key;
/** Puts the pictures of the dyed pieces in this look's colours; done = every picture is ready. */
export function dyeClothes(look: Pick<AvatarLook, 'shirt' | 'legs'>): Promise<void> {
  const now = `${look.shirt}:${look.legs}`;
  if (now !== key) {
    key = now;
    work = dyeAll(look, now);
  }
  return work;
}
async function dyeAll(look: Pick<AvatarLook, 'shirt' | 'legs'>, now: string): Promise<void> {
  const out = new Map<string, string>();
  await Promise.all([...DYED].map(async (id) => {
    const to = PALETTE_NAMES[getClothing(id)?.slot === 'top' ? look.shirt : look.legs];
    if (!to) return;
    try {
      const img = new Image();
      img.src = clothingIconUrl(id, true);
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height);
      dyePixels(data.data, to);
      g.putImageData(data, 0, 0);
      out.set(id, c.toDataURL());
    } catch {
      /* this one keeps its own picture */
    }
  }));
  if (key === now) useClothingDye(out); // else: changed again meanwhile
}
