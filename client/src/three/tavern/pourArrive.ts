// SERVE 17 DEC (tester 17 Dec, phone): the API's walk can reach the taps (event 'pour_ready') a moment before the 3D avatar is drawn
// there, so the gauge and 'Hold anywhere to pour' showed while the avatar was still crossing the hall. The pour now waits until the avatar
// on screen stands still (or POUR_ARRIVE_MAX_MS passed, so a stuck walk animation never hides the pour). Pure: no DOM, no three.js.

/** The longest the gauge waits for the avatar on screen to arrive after 'pour_ready' (ms). */
export const POUR_ARRIVE_MAX_MS = 2500;

/** True = show the pour now: the avatar on screen stopped walking, or it took longer than POUR_ARRIVE_MAX_MS. */
export function pourArrived(readySince: number, walking: boolean, now: number): boolean {
  return !walking || now - readySince >= POUR_ARRIVE_MAX_MS;
}
