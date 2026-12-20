/** Touch release on the room can open a panel under the finger before the browser
 * sends click. Require the press to start on that button. Keyboard activation
 * and assistive clicks have detail zero and need no preceding pointer event. */
export function guardPanelPress(panel: HTMLElement): void {
  let pressed: Element | null = null;
  const buttonAt = (e: Event) => e.target instanceof Element ? e.target.closest('button') : null;
  panel.addEventListener('pointerdown', e => { pressed = buttonAt(e); }, true);
  panel.addEventListener('pointercancel', () => { pressed = null; }, true);
  panel.addEventListener('click', e => {
    const button = buttonAt(e);
    if (e.detail && button && pressed !== button) {
      e.preventDefault();
      e.stopPropagation();
    }
    pressed = null;
  }, true);
}
