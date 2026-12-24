// SMALL ITEM ICONS, EVEN PIXELS (24 Dec, owner: "those little beer icons are really bad"). A 32 px icon shown at 20, 24 or 28 px with nearest-pixel
// scaling loses or doubles whole rows. Here it is first enlarged four times in hard pixels; the browser then shrinks that smoothly, so every pixel
// keeps its share and the edges stay clean. For icons shown at another size than 32 px; elsewhere the plain picture is right.
const done = new Map<string, string>();

/** Shows `url` in `img` now, and its sharp copy as soon as that is made (once per picture). */
export function setSmallIcon(img: HTMLImageElement, url: string): void {
  const ready = done.get(url);
  img.style.imageRendering = ready ? 'auto' : '';
  if (img.dataset.icon === url && ready === img.src) return;
  img.dataset.icon = url;
  img.src = ready ?? url;
  if (ready || !url || typeof Image === 'undefined') return;
  const pic = new Image();
  pic.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = pic.width * 4;
      c.height = pic.height * 4;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(pic, 0, 0, c.width, c.height);
      done.set(url, c.toDataURL());
    } catch {
      return; // the plain picture stays
    }
    if (img.dataset.icon === url) setSmallIcon(img, url);
  };
  pic.src = url;
}
