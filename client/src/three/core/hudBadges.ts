// HI4 BADGE RULE (docs/RESEARCH-PHONE-MAP-HUD-JUICE-4DEC.md 2.4): the HUD has only TWO badge meanings: an 8 px RED dot top-right on the
// rim = something waits for you to collect (letter, a ready Menu tile, unread chat); a GOLD glow = the guide points here (g2-glow and the
// guide's ready ring). Counts cap at '9+'. At most 2 HUD buttons wear a dot at once; the others queue (class badge-queued hides the dot)
// until one clears. A dot clears when its owner hides it (the thing was seen). Display only: no rules, no new button.

/** The count text of a 16 px badge: '' for none, 1..9, then '9+'. */
export function badgeCount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  return n > 9 ? '9+' : String(Math.floor(n));
}

/** At most `max` dotted buttons: the first ones in priority order keep their dot, the rest queue. Returns the ids that show. */
export function pickDots(wanting: readonly string[], max = 2): string[] {
  return wanting.slice(0, Math.max(0, max));
}

/** The dotted HUD buttons, most urgent first: the letter waits, a ready Menu tile, a level gift, unread chat. */
const SOURCES: readonly { id: string; host: string; on(ui: HTMLElement): boolean }[] = [
  { id: 'letter', host: '.letter-env', on: (ui) => ui.querySelector('.letter-env.letter-env-shown') !== null },
  { id: 'menu', host: '.hud3d-top .gm3d-btn', on: (ui) => ui.querySelector('.gm3d-tile:not([hidden]) > .new-dot:not([hidden])') !== null },
  { id: 'level', host: '.hud3d-lv', on: (ui) => ui.querySelector('.hud3d-lv > .new-dot:not([hidden])') !== null },
  { id: 'chat', host: '.ch3d-handle', on: (ui) => ui.querySelector('.ch3d-dot:not([hidden])') !== null },
];

/** Keeps the 2-dot cap and the Menu disc's spoken count ('Menu (M), 2 ready'); a light 500 ms check, no observer on the whole HUD. */
export function setupHudBadges(ui: HTMLElement): void {
  const check = (): void => {
    const wanting = SOURCES.filter((s) => s.on(ui)).map((s) => s.id);
    const shows = new Set(pickDots(wanting));
    for (const s of SOURCES) ui.querySelector(s.host)?.classList.toggle('badge-queued', wanting.includes(s.id) && !shows.has(s.id));
    const menu = ui.querySelector<HTMLElement>('.hud3d-top .gm3d-btn');
    if (menu) {
      const n = badgeCount(ui.querySelectorAll('.gm3d-tile:not([hidden]) > .new-dot:not([hidden])').length);
      const label = n === '' ? 'Menu (M)' : `Menu (M), ${n} ready`;
      if (menu.getAttribute('aria-label') !== label) menu.setAttribute('aria-label', label);
    }
  };
  window.setInterval(check, 500);
  check();
}
