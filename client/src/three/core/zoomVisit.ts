// ZOOM VISIT (SPEELTEST 25 DEC: the guide zoomed out to show a target, again and again, and never came back: 0.85 went to 0.35 and the tavern
// and the doll stayed tiny). A view that zooms out by itself to SHOW something is a visit: it holds a moment, then the zoom the player had
// comes back. A walk ends it at once; a zoom by the player (or anything else that sets the zoom) ends it without a way back: that zoom is
// theirs. A second visit while one runs keeps the FIRST zoom to go back to. Pure: time is passed in as a step.

/** How long (s) a visit stays out: the ease there, and a good second to look. */
export const ZOOM_VISIT_S = 2.6;
/** The least share of the player's own zoom a visit may use, however many follow each other. */
export const ZOOM_VISIT_MIN = 0.5;

export interface ZoomVisit {
  /** The zoom to go back to. */
  from: number;
  /** The zoom of the visit. */
  to: number;
  /** Seconds left. */
  left: number;
}

/** A visit to zoom `to` starts at zoom goal `goal`. */
export function startZoomVisit(running: ZoomVisit | null, goal: number, to: number): ZoomVisit {
  const from = running && same(running.to, goal) ? running.from : goal;
  return { from, to: Math.max(from * ZOOM_VISIT_MIN, to), left: ZOOM_VISIT_S };
}

/** The thing shown is still the one thing to do: the look starts its time again. */
export function holdZoomVisit(v: ZoomVisit | null): ZoomVisit | null {
  return v && { ...v, left: ZOOM_VISIT_S };
}

/** One frame: `home` = the zoom to go back to now (the visit is over), null = nothing to do. */
export function zoomVisitStep(v: ZoomVisit | null, goal: number, dtS: number, walking: boolean): { visit: ZoomVisit | null; home: number | null } {
  if (!v || !same(v.to, goal)) return { visit: null, home: null };
  const left = v.left - dtS;
  return left <= 0 || walking ? { visit: null, home: v.from } : { visit: { ...v, left }, home: null };
}

const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
