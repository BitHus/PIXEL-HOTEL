// GRAPHICS PAUSED (code-health slice 6, 1.4): webglcontextlost / restored. The loss is not prevented from recovering
// (preventDefault lets the browser restore it); a calm card shows while it is gone. three re-uploads its own resources on restore,
// so the card then only needs a tap. If the context does not come back, the same tap reloads the page (the save is already stored).

import { questionOpen } from '../../ui/confirmBuy.ts';

export const GRAPHICS_PAUSED_TITLE = 'Graphics paused';
export const GRAPHICS_PAUSED_TEXT = 'The screen lost its graphics for a moment (this happens on phones when memory is short). Your game is saved.';

let paused = false;
/** A run in the mine or the crypt stands still: a question is over it, or this card is up and nothing is drawn. */
export const runWaits = (): boolean => paused || questionOpen();

export function watchContextLoss3d(canvas: HTMLCanvasElement, parent: HTMLElement = document.body): void {
  let card: HTMLElement | null = null;
  let restored = false;
  const hide = (): void => {
    card?.remove();
    card = null;
    paused = false;
  };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    restored = false;
    paused = true;
    if (card) return;
    card = document.createElement('div');
    card.id = 'graphics-paused';
    card.setAttribute('role', 'alert');
    card.style.cssText = 'position:fixed;inset:0;z-index:1000;display:flex;background:rgba(24,20,37,.92);color:#ead4aa;font-family:var(--font, system-ui),sans-serif;pointer-events:auto';
    const box = document.createElement('div');
    box.style.cssText = 'margin:auto;max-width:420px;width:100%;box-sizing:border-box;padding:24px 16px;display:flex;flex-direction:column;gap:12px;text-align:center';
    const h = document.createElement('h1');
    h.textContent = GRAPHICS_PAUSED_TITLE;
    h.style.cssText = 'margin:0;font-size:22px';
    const p = document.createElement('p');
    p.textContent = GRAPHICS_PAUSED_TEXT;
    p.style.cssText = 'margin:0;font-size:16px;line-height:1.4';
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Tap to continue';
    b.style.cssText = 'min-height:48px;padding:8px 12px;border:2px solid #b86f50;border-radius:8px;background:#3e2731;color:#ead4aa;font:inherit;font-size:16px;cursor:pointer';
    // Restored: just close the card. Not restored yet: reload (the reload path).
    b.addEventListener('click', () => (restored ? hide() : location.reload()));
    box.append(h, p, b);
    card.append(box);
    parent.append(card);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    restored = true;
    hide();
  });
}
