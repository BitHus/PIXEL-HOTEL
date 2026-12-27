// THE LOW PANEL of a close look over your own shoulder (owner 27 Dec): one line of text, one round Hold button in the taupe wood of the other buttons, a way
// back and one slot. Pouring (pour3d.ts) and the pan (stir3d.ts) share it, so every station feels the same; its looks are in pour3d.css. While one is open
// `#ui.pour-close` puts away what belongs to the walk through the room.
import './pour3d.css';

export interface ClosePanelHooks {
  /** The word on the button, and what a screen reader says. */
  word: string;
  label: string;
  /** The finger comes down on the button; it lets go; it is taken away (a call, a panel). */
  press(): void;
  release(): void;
  lost(): void;
  /** Back to the room. */
  leave(): void;
}

const open = new Set<object>();
/** What belongs to the walk through the place steps away while a close look has the screen (pour3d.css); `who` = the panel that asks. */
export function closeLookOn(ui: HTMLElement, who: object, on: boolean): void {
  if (on) open.add(who);
  else open.delete(who);
  ui.classList.toggle('pour-close', open.size > 0);
}

export function createClosePanel(ui: HTMLElement, h: ClosePanelHooks) {
  const box = document.createElement('div');
  box.className = 'pour3d';
  box.hidden = true;
  box.setAttribute('aria-hidden', 'true');
  const cue = document.createElement('div');
  cue.className = 'pour3d-cue';
  const panel = document.createElement('div');
  panel.className = 'pour3d-panel';
  // Buttons that never take the keyboard's focus: Space keeps working for the hold.
  const button = (cls: string, label: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.tabIndex = -1;
    b.setAttribute('aria-label', label);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  const hold = button('pour3d-hold', h.label);
  const word = document.createElement('span');
  word.textContent = h.word;
  hold.append(word);
  hold.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button !== 0) return;
    hold.setPointerCapture(e.pointerId);
    h.press();
  });
  hold.addEventListener('pointerup', () => h.release());
  for (const t of ['pointercancel', 'lostpointercapture'] as const) hold.addEventListener(t, () => h.lost());
  const back = button('pour3d-back', 'Back to the room');
  back.addEventListener('click', () => h.leave());
  /** What you work with, beside the button. */
  const slot = document.createElement('div');
  slot.className = 'pour3d-slot';
  panel.append(cue, back, hold, slot);
  box.append(panel);
  ui.append(box);
  return {
    box, cue, panel, hold, back, slot,
    /** Shows or hides it with all that waits for it. */
    show(on: boolean): void {
      if (box.hidden !== on) return;
      box.hidden = !on;
      closeLookOn(ui, box, on);
    },
  };
}
