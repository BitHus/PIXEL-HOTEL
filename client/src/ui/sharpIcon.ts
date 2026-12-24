// SMALL ITEM ICONS IN WHOLE PIXELS (24 Dec, owner: "those little beer icons are really bad", and later "real pixels, everywhere"). A 32 px picture shown
// at 20, 24 or 28 px loses or doubles rows. Here it takes the nearest size at which one picture pixel is a whole number of screen pixels.
const ART = 32;

/** The size in CSS px nearest to `want`; never much smaller than asked. */
export function wholePixelSize(want: number, dpr: number): number {
  let n = Math.max(1, Math.round((want * dpr) / ART));
  if ((ART * n) / dpr < want * 0.85) n++;
  return (ART * n) / dpr;
}

/** Shows `url` in `img`, about `want` CSS px large. */
export function setSmallIcon(img: HTMLImageElement, url: string, want = 24): void {
  if (img.getAttribute('src') !== url) img.src = url;
  const size = `${wholePixelSize(want, globalThis.devicePixelRatio || 1)}px`;
  img.style.width = size;
  img.style.height = size;
  img.style.imageRendering = 'pixelated';
}
