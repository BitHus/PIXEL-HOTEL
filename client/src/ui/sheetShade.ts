// The dim around an account sheet (house rules, public name, delete, reset, upgrade, save conflict): a tap on it closes the sheet, and the
// sheet stays inside the part of the screen the on-screen keyboard leaves free. A phone keyboard does not shrink the page (Android Chrome,
// iOS): it covers it, so only visualViewport knows how much is left. The sheet itself: ui/accountSheets.css.
import { onShadeTap } from './dom.ts';

/** What the keyboard (or an iOS page pan) covers above and below, of a dim `height` px high. */
export function coveredEdges(height: number, view: { offsetTop: number; height: number }): { top: number; bottom: number } {
  const top = Math.max(0, Math.round(view.offsetTop));
  return { top, bottom: Math.max(0, Math.round(height - view.offsetTop - view.height)) };
}

/** Call once, after the dim is on the page. It lets go by itself when the dim is gone. */
export function sheetShade(shade: HTMLElement, close: () => void): void {
  onShadeTap(shade, close);
  const view = window.visualViewport;
  if (!view) return;
  const fit = (): void => {
    if (!shade.isConnected) {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
      return;
    }
    const c = coveredEdges(shade.clientHeight, view);
    shade.style.setProperty('--covered-top', `${c.top}px`);
    shade.style.setProperty('--covered-bottom', `${c.bottom}px`);
    // The sheet just got smaller round the field that is typed in: keep that field in sight.
    const field = document.activeElement;
    if (field instanceof HTMLInputElement && shade.contains(field)) field.scrollIntoView({ block: 'nearest' });
  };
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', fit);
  fit();
}
