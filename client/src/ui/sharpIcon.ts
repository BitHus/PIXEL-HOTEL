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

/** The whole-pixel size for a box of `want` CSS px: up to a tenth larger, else smaller; a quarter off or more is taken one step up, and past
 *  a quarter too large the box keeps its own size. */
export function fitPixelSize(want: number, dpr: number): number {
  const at = (n: number): number => (ART * n) / dpr;
  let n = Math.max(1, Math.floor((want * dpr * 1.1) / ART));
  if (at(n) < want * 0.75) n++;
  return at(n) > want * 1.25 ? want : at(n);
}

/** ONE rule for every place (24 Dec, owner: right size everywhere): any 32 px picture in an <img> is drawn at a whole number of screen pixels
 *  per picture pixel. `scale` keeps the layout as it is, so no panel moves. */
export function installSharpIcons(): void {
  if (typeof ResizeObserver === 'undefined') return;
  const fit = (img: HTMLImageElement): void => {
    // the picture's own box: a shop well pads around its thumbnail, so measuring the whole element gave 4.2 screen pixels per picture pixel
    const s = getComputedStyle(img);
    const want = Math.min(img.offsetWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), img.offsetHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom));
    if (img.naturalWidth !== ART || img.naturalHeight !== ART || !want) return;
    img.style.scale = String(fitPixelSize(want, globalThis.devicePixelRatio || 1) / want);
    img.style.imageRendering = 'pixelated';
  };
  const sizes = new ResizeObserver((all) => all.forEach((e) => fit(e.target as HTMLImageElement)));
  document.addEventListener('load', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.naturalWidth === ART && img.naturalHeight === ART) {
      sizes.observe(img);
      fit(img);
    } else if (img.style.scale) img.style.scale = '';
  }, true);
}
