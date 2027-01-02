/** The player asked his device for less movement. On its own, so the start script can ask without Three.js coming along. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
