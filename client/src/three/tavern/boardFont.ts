// The game's own font for words drawn on a canvas: a canvas does not know CSS variables ('var(--font)' there falls back to another font).
let family = '';
export function boardFont(): string {
  // A canvas can exist before the page has a body or styles. Only cache the real font.
  if (!family && typeof getComputedStyle === 'function' && typeof document !== 'undefined' && document.body) {
    family = getComputedStyle(document.body).getPropertyValue('--font').trim();
  }
  return family || 'monospace';
}
