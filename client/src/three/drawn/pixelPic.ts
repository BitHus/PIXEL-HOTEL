// A real pixel picture inside a drawn scene (24 Dec, owner: things stay real pixels, large too): hard pixels, each a whole number of screen pixels,
// standing on `foot`. The scene is redrawn while it is on screen, so a picture that still loads simply comes a moment later.
import { ell, type Pen } from './ink.ts';

const pics = new Map<string, { img: HTMLImageElement; low: number }>();
/** The lowest filled row, so that it stands and does not float. */
function lowest(img: HTMLImageElement): number {
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  for (let y = h; y > 1; y--) for (let x = 0; x < w; x++) if (d[((y - 1) * w + x) * 4 + 3]! > 0) return y;
  return h;
}
/** `x` = middle, `foot` = where it stands, `size` = about how large (drawing units). */
export function pixelPic(g: Pen, url: string, x: number, foot: number, size: number): void {
  let p = pics.get(url);
  if (!p) {
    p = { img: new Image(), low: 0 };
    p.img.src = url;
    pics.set(url, p);
  }
  g.fillStyle = 'rgba(16,14,18,.4)';
  g.fill(ell(x, foot, size * 0.42, size * 0.035));
  const n = p.img.naturalWidth;
  if (!p.img.complete || !n) return;
  p.low ||= lowest(p.img);
  const m = g.getTransform();
  const k = Math.max(1, Math.round((size * m.a) / n));
  const at = m.transformPoint({ x, y: foot });
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(p.img, Math.round(at.x - (n * k) / 2), Math.round(at.y) - p.low * k + k, n * k, p.img.naturalHeight * k);
  g.restore();
}
