// A thing you got flies into the bag button of the hotbar, and the button gives a small bounce when it lands. Display only. Nothing flies
// when the bag is not on screen (a run has its own bag) or with reduced motion; the caller then keeps its own ending (false).
const FLY_MS = 420;
const SIZE = 30;

/** `from` = the middle of the picture now (CSS px, page). */
export function flyToBag(src: string, from: { x: number; y: number }): boolean {
  const bag = document.querySelector<HTMLElement>('.hotbar-bag');
  const to = bag?.getBoundingClientRect();
  if (!bag || !to?.width || typeof bag.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.style.cssText = `position:fixed;left:0;top:0;width:${SIZE}px;height:${SIZE}px;object-fit:contain;pointer-events:none;z-index:50`;
  document.body.append(img);
  const bx = to.x + to.width / 2;
  const by = to.y + to.height / 2;
  const at = (x: number, y: number, k: number): Keyframe => ({ transform: `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px) scale(${k})` });
  img.animate([at(from.x, from.y, 1), at((from.x + bx) / 2, Math.min(from.y, by) - 50, 1.15), at(bx, by, 0.6)], { duration: FLY_MS, easing: 'ease-in' }).onfinish = () => {
    img.remove();
    bag.animate([{ scale: '1' }, { scale: '1.12' }, { scale: '1' }], { duration: 180, easing: 'ease-out' });
  };
  return true;
}
