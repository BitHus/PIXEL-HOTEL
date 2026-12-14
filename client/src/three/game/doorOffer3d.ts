// DOOR INTENT: the one 'door button' (doorIntent.ts). It shows while the avatar stands still on a door's mat ("Out to the square");
// a tap goes through. One button for every place: the watch that showed it owns it until it hides it. Built on first use under #ui.
import './doorOffer3d.css';

let btn: HTMLButtonElement | null = null;
let owner: object | null = null;
let act: (() => void) | null = null;

function button(): HTMLButtonElement | null {
  if (btn) return btn;
  if (typeof document === 'undefined') return null; // unit tests (node)
  const ui = document.getElementById('ui');
  if (!ui) return null;
  btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'door-offer3d';
  btn.hidden = true;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const go = act;
    if (go) go();
  });
  // A press on the button never reaches the canvas (no walk under it).
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.append(btn);
  return btn;
}

export function showDoorOffer(by: object, label: string, go: () => void): void {
  const b = button();
  if (!b) return;
  owner = by;
  act = go;
  if (b.textContent !== label) {
    b.textContent = label;
    b.setAttribute('aria-label', label);
  }
  b.hidden = false;
}

export function hideDoorOffer(by: object): void {
  if (owner !== by || !btn) return;
  owner = null;
  act = null;
  btn.hidden = true;
}

/** e2e: the words on the door button now (null = hidden). */
export function doorOfferNow(): string | null {
  return btn && !btn.hidden ? btn.textContent : null;
}
