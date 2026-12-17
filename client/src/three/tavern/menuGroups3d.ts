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
  // CALM UI 17 Dec (tester 17: the Menu tab stacked eleven sections above the taps): the tab shows the taps and the menu list; every other
  // section (bell, variety, renown, house cheer, signature, regulars, visitors, fun, cravings) sits in ONE closed fold "More" under the list.
  const more = fold(panel, 'menu-more', 'More');
  const wanted: (Element | null)[] = [
    panel.querySelector('.night-bell'),
    panel.querySelector('.menu-variety'),
    panel.querySelector('.renown-row:not(.house-cheer-row):not(.signature-row)'),
    panel.querySelector('.house-cheer-row'), // D-TR2: the house cheer gauge right under the renown row
    panel.querySelector('.signature-row'),
    panel.querySelector('details.regulars-fold'),
    panel.querySelector('details.visitors-fold'),
    hasFun ? fun : null,
    board ? craves : null,
  ];
  const present = wanted.filter((e): e is Element => !!e);
  if (more.parentElement !== parent || more.previousElementSibling !== list) parent.insertBefore(more, list.nextSibling);
  // When the fold's children already stand in the wanted order, do nothing (the decorators call this after every redraw).
  let at: Element | null = more.querySelector(':scope > summary')?.nextElementSibling ?? null;
  let ok = true;
  for (const e of present) {
    if (at !== e) {
      ok = false;
      break;
    }
    at = at.nextElementSibling;
  }
  if (!ok) for (const e of present) more.append(e);
  // A renown gift waiting shows on the closed fold, so nothing to collect hides in it.
  const sum = more.querySelector(':scope > summary');
  const label = panel.querySelector('.renown-row-name')?.textContent?.includes('(collect!)') ? 'More: a gift to collect' : 'More';
  if (sum && sum.textContent !== label) sum.textContent = label;
}
