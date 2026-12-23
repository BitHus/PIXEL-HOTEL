// FIRST MINUTE 23 DEC (comparison with other games: the Midwinter flag AND a toast came back on every load): a season is announced ONCE per
// device and as ONE message, whoever comes first: the flag (game/midwinter3d.ts) or the square's line (square/square3d.ts). A device
// setting, never in the save.
const KEY = 'pb-season-said';
const claimed = new Set<string>();

/** One run of a season: '<id>-<year it began>' (Midwinter runs over the new year). */
export function seasonRun(id: string, nowMs: number): string {
  const d = new Date(nowMs);
  return `${id}-${d.getUTCMonth() < 6 ? d.getUTCFullYear() - 1 : d.getUTCFullYear()}`;
}

function said(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** True = you may announce this run (nobody did, on this device or since the page loaded); it is yours from now on. */
export function claimSeason(run: string): boolean {
  if (claimed.has(run)) return false;
  claimed.add(run);
  return !said().includes(run);
}

/** The announcement was on screen: never again on this device. */
export function seasonShown(run: string): void {
  const list = said();
  if (list.includes(run)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...list, run].slice(-8)));
  } catch {
    // no storage: once per page load
  }
}
