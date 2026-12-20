// RB10 CHASE ONE THING (3D, docs/RESEARCH-COLLECT-20DEC.md step 1): the ONE thing the player chases (picked on a Book card) is device
// data (localStorage, no SAVE bump); every bag refresh (progress3d onPlayer) checks its parts and says at most ONE short toast a minute
// when a part came in ("Crystal 14 of 24"). No HUD element, no reward, no timer the player sees. Rules: shared/src/chase.ts.
import { chaseLine, chaseParts, isChaseable, type ChaseMemo, type Player } from '@pixel-hotel/shared';

/** Device key: the chased thing's id. */
export const CHASE_KEY = 'pixel-hotel.chase';

export interface Chase3d {
  /** The chased id, or null. */
  get(): string | null;
  /** Chase `id` (null = stop). The first bag look after it only remembers the counts. */
  set(id: string | null): void;
  /** A bag refresh: a part that came in is said (at most once a CHASE_LINE_GAP_MS; a waiting gain is said when the gap is over). */
  onPlayer(p: Player): void;
}

function readChase(): string | null {
  try {
    const id = localStorage.getItem(CHASE_KEY);
    return id && isChaseable(id) ? id : null;
  } catch {
    return null;
  }
}

export function createChase3d(say: (line: string) => void, now: () => number = Date.now): Chase3d {
  let id = readChase();
  let memo: ChaseMemo | null = null;
  let last: Player | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const look = (): void => {
    if (!id || !last) return;
    const parts = chaseParts(id, last.materials);
    if (!parts) return;
    const r = chaseLine(memo, id, parts, now());
    memo = r.memo;
    if (r.line) say(r.line);
    if (r.waitMs > 0 && timer === null) {
      timer = setTimeout(() => {
        timer = null;
        look();
      }, r.waitMs + 50);
    }
  };

  return {
    get: () => id,
    set(next) {
      id = next && isChaseable(next) ? next : null;
      memo = null;
      try {
        if (id) localStorage.setItem(CHASE_KEY, id);
        else localStorage.removeItem(CHASE_KEY);
      } catch {
        // storage full or blocked: the chase lasts this visit only
      }
      look();
    },
    onPlayer(p) {
      last = p;
      look();
    },
  };
}
