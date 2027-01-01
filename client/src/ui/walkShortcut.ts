/** Walking uses physical WASD. On AZERTY keep potion and camera on the neighbouring
 * physical Q and Z too, so walking left or forward never triggers them. */
export function walkShortcut(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const key = e.key.toLowerCase();
  if (e.code === 'KeyA' && key === 'q') return 'a';
  if (e.code === 'KeyW' && key === 'z') return 'w';
  if (e.code === 'KeyQ' && key === 'a') return 'q';
  if (e.code === 'KeyZ' && key === 'w') return 'z';
  return key;
}
