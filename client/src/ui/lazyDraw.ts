// PERF 17 DEC (docs/PERF-17DEC.md): a panel that is HIDDEN does not redraw on every bag / wallet change (a held punch on the land
// changed the bag several times a second and rebuilt the closed Workshop and Catalog each time: hundreds of ms on a phone). The draw
// is remembered and runs the moment the panel shows again: synchronously on the Panels 'panelshow' event (before its onOpen), or on
// the hidden attribute going away (any other way of showing it).
export const PANEL_SHOW_EVENT = 'panelshow';

/** Returns a redraw that runs now when `el` is shown, else once when it is shown next. */
export function drawWhenShown(el: HTMLElement, draw: () => void): () => void {
  let stale = false;
  const show = (): void => {
    if (!stale || el.hidden) return;
    stale = false;
    draw();
  };
  el.addEventListener(PANEL_SHOW_EVENT, show);
  if (typeof MutationObserver !== 'undefined') new MutationObserver(show).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  return () => {
    if (el.hidden) {
      stale = true;
      return;
    }
    stale = false;
    draw();
  };
}

/** True when `el` sits inside a hidden element (nothing to measure: a layout read there is wasted). */
export const insideHidden = (el: HTMLElement): boolean => !el.isConnected || el.closest('[hidden]') !== null;
