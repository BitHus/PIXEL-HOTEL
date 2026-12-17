// UI PASS 1 Dec: the bar's Menu panel got crowded (variety, bell, renown, mug tower, bowling, cravings, then the menu list). This tidies the
// stack with the bell visible above the list. Other feature rows (Mug Tower, barrel bowling) move into ONE fold "Tavern fun", the cravings
// chalkboard into a fold "Cravings"; the order is variety line, renown row, Tavern fun, Cravings, the list. Folds start closed, so on a phone
// the menu list is on screen at once. Idempotent: the decorators call it after every redraw; nothing moves when it already stands right.
/**
 * Feature rows that belong to the "Tavern fun" fold, each with the furniture pieces that bring it into the tavern. PLAN-TAVERN-FEEL Slice A
 * (quiet shift): a fun row shows only while one of its pieces stands in the room; today no minigame has a piece (owner L14 sends them to
 * the carnival), so the fold stays away. A new row joins by adding it here with its piece ids.
 */
export const FUN_ROWS: Readonly<Record<string, readonly string[]>> = {
  '.bests-card': [],
  '.mug-row': [],
  '.bowl-row': [],
  '.bowling-row': [],
  '.bard-row': [],
  '.claw-row': [],
  '.fun-row': [],
};

/** Slice A: rows whose RULES stay (they still pay or count) but whose row left the bar panel. */
export const QUIET_ROWS = ['.menu-variety', '.house-cheer-row', '.signature-row', 'details.visitors-fold'] as const;

/** True when a fun row may show: one of its pieces stands in the room. */
export function funRowShown(sel: string, placed: ReadonlySet<string>): boolean {
  return (FUN_ROWS[sel] ?? []).some((id) => placed.has(id));
}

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

export function groupMenu(panel: HTMLElement, placed: ReadonlySet<string> = new Set()): void {
  const list = panel.querySelector('.catalog-list');
  const parent = list?.parentElement;
  if (!list || !parent) return;
  const fun = fold(panel, 'tavern-fun', 'Tavern fun');
  let hasFun = false;
  for (const sel of Object.keys(FUN_ROWS)) {
    const row = panel.querySelector<HTMLElement>(sel);
    if (!row) continue;
    if (row.parentElement !== fun) fun.append(row);
    const shown = funRowShown(sel, placed);
    row.style.display = shown ? '' : 'none';
    hasFun ||= shown;
  }
  // Slice A: the quiet rows stay in the DOM (their decorators find them again) but hidden.
  for (const sel of QUIET_ROWS) {
    const row = panel.querySelector<HTMLElement>(sel);
    if (row) row.style.display = 'none'; // style, not [hidden]: a CSS display rule would win over the attribute
  }
  const board = panel.querySelector<HTMLElement>('.craving-board');
  const craves = fold(panel, 'craving-fold', 'Cravings this week');
  if (board && board.parentElement !== craves) craves.append(board);
  // CALM UI 17 Dec (tester 17: the Menu tab stacked eleven sections above the taps): the tab shows the taps and the menu list; the other
  // sections sit in ONE closed fold "More" under the list. Slice A (quiet shift): More holds only Bell, Renown (with its gift), Regulars,
  // Cravings, plus Tavern fun while a fun piece stands in the room.
  const more = fold(panel, 'menu-more', 'More');
  const wanted: (Element | null)[] = [
    panel.querySelector('.night-bell'),
    panel.querySelector('.renown-row:not(.house-cheer-row):not(.signature-row)'),
    panel.querySelector('details.regulars-fold'),
    board ? craves : null,
    hasFun ? fun : null,
  ];
  // The fun fold without a shown row waits outside More, hidden (its rows stay found by their decorators).
  if (!hasFun) {
    fun.style.display = 'none';
    if (fun.parentElement !== parent) parent.append(fun);
  } else fun.style.display = '';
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
