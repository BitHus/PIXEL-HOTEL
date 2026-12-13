// TAVERN LOOK 13 DEC (docs/PLAN-TAVERN-LOOK-10DEC.md section 8): the free ROOM SHELL (kitchen architecture now; frame, pools, cellar later)
// is on by default; `?shell=0` (or off / false / no) draws the old look, so the owner can compare. Look only: no rule, cell or save.

const OFF_WORDS = ['0', 'off', 'false', 'no'];

/** True unless the query string turns the shell off. */
export function shellOnFrom(search: string): boolean {
  const raw = new URLSearchParams(search).get('shell');
  return raw === null || !OFF_WORDS.includes(raw.trim().toLowerCase());
}

/** The page's choice (tests and tools without a location: on). */
export function shellOn(): boolean {
  return typeof location === 'undefined' ? true : shellOnFrom(location.search);
}

/** CELLAR 13 DEC: the tavern merges lean (same picture, fewer triangles); `?lean=0` draws it the plain lite way for a pixel comparison. */
export function tavernLeanOn(): boolean {
  if (typeof location === 'undefined') return true;
  const raw = new URLSearchParams(location.search).get('lean');
  return raw === null || !OFF_WORDS.includes(raw.trim().toLowerCase());
}
