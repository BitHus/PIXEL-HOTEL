// L8 GUEST, the two small NON-BLOCKING cards (docs/PLAN-GUEST-ACCOUNTS.md 5, 7). Neither takes the screen or stops a tap on the game:
// - the 13+ LINE at first start: 'Save online on this device? [ ] I am 13 or older' with Save online / Not now (OWNER OPEN: or only at the upgrade);
// - the gentle SAVE PROMPT: one calm line + 'Save your game' / 'Later' (when it shows: shared/src/net/savePrompt.ts).
// Lantern Dark, bottom-centre above the hotbar, 44 px targets, the game font. No rule here.
import './accountSheets.css';
import { el, textButton } from './dom.ts';

let card: HTMLElement | null = null;

const show = (parent: HTMLElement, label: string, build: (box: HTMLElement, close: () => void) => void): (() => void) => {
  card?.remove();
  const box = el('div', 'ui-panel guest-card');
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', label);
  const close = (): void => {
    box.remove();
    if (card === box) card = null;
  };
  build(box, close);
  parent.append(box);
  card = box;
  return close;
};

/** True while one of the two cards is on screen. */
export const guestCardOpen = (): boolean => card !== null && card.isConnected;

export const AGE_LINE_TEXT = {
  ask: 'Save online on this device?',
  age: 'I am 13 or older',
  yes: 'Save online',
  no: 'Not now',
  need: 'Tick the box first.',
} as const;

/** The one line at first start. `onYes` only with the box ticked; `onNo` = never ask again on this device (Menu > Account turns it back on). */
export function showAgeLine(parent: HTMLElement, on: { yes(): void; no(): void }): () => void {
  return show(parent, AGE_LINE_TEXT.ask, (box, close) => {
    const row = el('label', 'sheet-check');
    const age = el('input');
    age.type = 'checkbox';
    row.append(age, el('span', '', AGE_LINE_TEXT.age));
    const note = el('span', 'guest-card-note');
    note.setAttribute('role', 'status');
    const buttons = el('div', 'sheet-buttons');
    buttons.append(
      textButton(AGE_LINE_TEXT.no, () => {
        close();
        on.no();
      }),
      textButton(
        AGE_LINE_TEXT.yes,
        () => {
          if (!age.checked) {
            note.textContent = AGE_LINE_TEXT.need;
            return;
          }
          close();
          on.yes();
        },
        'primary',
      ),
    );
    box.append(el('div', 'guest-card-line', AGE_LINE_TEXT.ask), row, note, buttons);
  });
}

/** The gentle prompt. Both buttons close it; nothing else on screen is covered or disabled. */
export function showSavePrompt(parent: HTMLElement, line: string, on: { save(): void; later?(): void }): () => void {
  return show(parent, 'Save your game', (box, close) => {
    const buttons = el('div', 'sheet-buttons');
    buttons.append(
      textButton('Later', () => {
        close();
        on.later?.();
      }),
      textButton(
        'Save your game',
        () => {
          close();
          on.save();
        },
        'primary',
      ),
    );
    box.append(el('div', 'guest-card-line', line), el('div', 'guest-card-note', 'Pick a name and a password to keep it for good.'), buttons);
  });
}
