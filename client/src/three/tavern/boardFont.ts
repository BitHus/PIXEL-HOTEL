// The game's own font for words drawn on a canvas: a canvas does not know CSS variables ('var(--font)' there falls back to another font).
let family = '';
export function boardFont(): string {
  if (!family) family = getComputedStyle(document.body).getPropertyValue('--font').trim();
  return family || 'monospace';
}
