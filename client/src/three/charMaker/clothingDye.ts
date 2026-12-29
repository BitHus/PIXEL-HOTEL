// YOUR COLOURS ON THE PICTURES (27 Dec, play test: an orange T-shirt on the doll, a blue one in the bag and the wardrobe). A plain top or bottoms
// takes the colour you chose in the character maker (AvatarLook.shirt / legs), whichever piece you put on; its picture had one fixed colour.
// The picture stays as it is: only its main cloth goes to your colour, shade for shade.
import { getClothing, PALETTE, PALETTE_NAMES, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';
import { clothingIconUrl, useClothingDye } from '../../ui/itemIcon.ts';

/** The pieces that are cut from your own colour (clothingDye.test.ts holds this list to people/blocky). */
export const DYED: ReadonlySet<string> = new Set([
  't_shirt', 'long_sleeve', 'vest', 'smock', 'striped_shirt', 'kirtle', 'doublet', 'hoodie', 'apron', 'tunic', 'poncho', 'check_overshirt', 'patch_coat', 'trousers', 'shorts', 'skirt', 'patched', 'striped_hose', 'baggy', 'overalls', 'bell_skirt',
  'roadworn_jerkin', 'roadworn_trousers', 'tidewatch_coat', 'sellsword_gambeson', 'feast_doublet', 'feast_hose', 'marketday_dress',
]);

type Lab = readonly [number, number, number];
const rgbOf = (n: PaletteName): [number, number, number] => {
  const v = Number.parseInt(PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
function oklab(r: number, g: number, b: number): Lab {
  const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Cloth of one colour: the same tint, light or dark; the shades of a bright colour drift further than those of a grey. */
const reach = (main: Lab): number => Math.min(0.125, 0.05 + 0.5 * Math.hypot(main[1], main[2]));
/** Near-white linen under a coloured piece is no lighter shade of it. */
const WHITE_L = 0.88;
/** The rim round every picture is darker than any cloth. */
const EDGE_L = 0.27;

/** Recolours the picture's main cloth to `to`, in place: its commonest colour near `cloth` (the piece's icon colour) and every lighter or
 *  darker shade of that. The pictures have their own colours since 27 Dec (pixel-24dec/build.py), so this goes by tint, not by palette. */
export function dyePixels(px: Uint8ClampedArray | Uint8Array, to: PaletteName, cloth: PaletteName): void {
  const seen = new Map<number, { n: number; lab: Lab }>();
  const at = (i: number): number => (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3]! < 10) continue;
    const c = seen.get(at(i));
    if (c) c.n++;
    else seen.set(at(i), { n: 1, lab: oklab(px[i]!, px[i + 1]!, px[i + 2]!) });
  }
  const tint = (a: Lab, b: Lab): number => Math.hypot(a[1] - b[1], a[2] - b[2]);
  const want = oklab(...rgbOf(cloth));
  // the icon colour points at the cloth, the commonest colour there is it
  const main = [...seen.values()].filter((c) => c.lab[0] > EDGE_L).sort((a, b) => b.n / (0.03 + tint(b.lab, want)) - a.n / (0.03 + tint(a.lab, want)))[0]?.lab;
  if (!main) return;
  const far = reach(main);
  const dye = rgbOf(to);
  for (let i = 0; i < px.length; i += 4) {
    const lab = px[i + 3]! < 10 ? undefined : seen.get(at(i))?.lab;
    if (!lab || lab[0] <= EDGE_L || tint(lab, main) > far || lab[0] > main[0] * 1.5 || (lab[0] > WHITE_L && main[0] < 0.75)) continue;
    const k = lab[0] / main[0];
    for (let q = 0; q < 3; q++) px[i + q] = Math.round(k <= 1 ? dye[q]! * k ** 1.4 : dye[q]! + (255 - dye[q]!) * Math.min(0.3, k - 1));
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
      dyePixels(data.data, to, (getClothing(id)!.icon.colors[0] ?? to) as PaletteName);
      g.putImageData(data, 0, 0);
      out.set(id, c.toDataURL());
    } catch {
      /* this one keeps its own picture */
    }
  }));
  if (key === now) useClothingDye(out); // else: changed again meanwhile
}
