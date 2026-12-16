// UI PASS 1 Dec: the bar's Menu panel got crowded (variety, bell, renown, mug tower, bowling, cravings, then the menu list). This tidies the
// stack with the bell visible above the list. Other feature rows (Mug Tower, barrel bowling) move into ONE fold "Tavern fun", the cravings
// chalkboard into a fold "Cravings"; the order is variety line, renown row, Tavern fun, Cravings, the list. Folds start closed, so on a phone
// the menu list is on screen at once. Idempotent: the decorators call it after every redraw; nothing moves when it already stands right.
/** Feature rows that belong to the "Tavern fun" fold. A new row class (barrel bowling, claw) joins by adding it here. */
const FUN_ROWS = ['.bests-card', '.mug-row', '.bowl-row', '.bowling-row', '.bard-row', '.claw-row', '.fun-row'];

function fold(panel: HTMLElement, cls: string, title: string): HTMLDetailsElement {
  let d = panel.querySelector<HTMLDetailsElement>(`details.${cls}`);
  if (!d) {
    d = document.createElement('details');
    d.className = `menu-fold ${cls}`;
    const s = document.createElement('summary');
    s.textContent = title;
    d.append(s);
  }
  return d;
}

export function groupMenu(panel: HTMLElement): void {
  const list = panel.querySelector('.catalog-list');
  const parent = list?.parentElement;
  if (!list || !parent) return;
  const fun = fold(panel, 'tavern-fun', 'Tavern fun');
  for (const sel of FUN_ROWS) {
    const row = panel.querySelector<HTMLElement>(sel);
    if (row && row.parentElement !== fun) fun.append(row);
  }
  const hasFun = fun.children.length > 1;
  const board = panel.querySelector<HTMLElement>('.craving-board');
  const craves = fold(panel, 'craving-fold', 'Cravings this week');
  if (board && board.parentElement !== craves) craves.append(board);
  // Order: variety line, renown row, regulars fold (G4), fun fold, cravings fold, then the list.
  const wanted: (Element | null)[] = [
    panel.querySelector('.night-bell'),
    panel.querySelector('.menu-variety'),
    panel.querySelector('.renown-row'),
    panel.querySelector('.house-cheer-row'), // D-TR2: the house cheer gauge right under the renown row
    panel.querySelector('details.regulars-fold'),
    hasFun ? fun : null,
    board ? craves : null,
  ];
  let at: Element | null = list.previousElementSibling;
  const present = wanted.filter((e): e is Element => !!e);
  // Walk back from the list: when the siblings already stand in the wanted order, do nothing.
  let ok = true;
  for (let i = present.length - 1; i >= 0; i--) {
    if (at !== present[i]) {
      ok = false;
      break;
    }
    at = at.previousElementSibling;
  }
  if (!ok) for (const e of present) parent.insertBefore(e, list);
}
