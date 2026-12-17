// S-7: a scrolling body gets a soft fade at the edge that has more content behind it (classes fade-top / fade-bottom, ui/scrollFade.css),
// so text is never sliced mid-letter by a hard edge and the end of a list does not look like its last visible line.
import './scrollFade.css';
import { insideHidden } from './lazyDraw.ts';

export function scrollFade(box: HTMLElement): void {
  const update = (): void => {
    if (insideHidden(box)) return; // PERF 17 DEC: a hidden panel's rebuild reads no layout (the ResizeObserver catches up on show)
    const over = box.scrollHeight - box.clientHeight;
    box.classList.toggle('fade-top', over > 2 && box.scrollTop > 2);
    box.classList.toggle('fade-bottom', over > 2 && box.scrollTop < over - 2);
  };
  box.addEventListener('scroll', update, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(box);
  if (typeof MutationObserver !== 'undefined') new MutationObserver(update).observe(box, { childList: true, subtree: true, characterData: true });
  update();
}
