// THUMBS 3D (owner 3 Dec: Catalog / Bag pictures must match the chunky 3D models): the pure part. A cache of furniture thumbnails per
// (type id, size), filled lazily by an injected render function under a per-frame time budget, so opening a catalog of 150 pieces never
// stalls a phone frame. Over budget, the caller gets the old icon with a marker (#t3d=<id>:<size>) and the piece is queued; when the
// queue renders it, onReady swaps every marked <img>. No three.js, no DOM here (thumbRender3d.ts / installThumbs3d.ts hold those).

/** Device flag, default OFF: ?thumbs3d=1 turns the 3D thumbnails on, ?thumbs3d=0 off (read once at start). */
export const THUMBS_3D = false;

/** Pure: the flag and the address query. */
export function thumbs3dOn(flag: boolean, query: string | null): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

export type ThumbSize = 64 | 96;

/** Milliseconds of thumbnail rendering allowed per frame window (the rest waits for the queue). */
export const THUMB_FRAME_BUDGET_MS = 6;
/** Length of one budget window. */
export const THUMB_FRAME_MS = 16;

export interface ThumbDeps {
  /** True when the type has a real hand-made 3D model (else the old icon stays). */
  hasModel(typeId: string): boolean;
  /** Renders one thumbnail; null (or a throw) = could not (no WebGL): the old icon stays for that piece. */
  render(typeId: string, size: ThumbSize): string | null;
  now(): number;
  /** Runs cb later (next animation frame in the game). */
  schedule(cb: () => void): void;
  /** A queued thumbnail is ready: swap the marked pictures. */
  onReady(marker: string, url: string): void;
  budgetMs?: number;
}

export interface ThumbCache {
  /** The thumbnail URL, or the fallback (marked when it is queued). */
  get(typeId: string, size: ThumbSize, fallback: () => string): string;
  /** Renders queued pieces within one budget window (called by schedule). */
  drain(): void;
  readonly pending: number;
  /** Renders done so far (for perf numbers). */
  readonly rendered: number;
}

/** The marker appended to a fallback URL while its thumbnail is queued (a URL fragment: the picture still loads). */
export function thumbMarker(typeId: string, size: ThumbSize): string {
  return `#t3d=${typeId}:${size}`;
}

export function createThumbCache(deps: ThumbDeps): ThumbCache {
  const budget = deps.budgetMs ?? THUMB_FRAME_BUDGET_MS;
  const cache = new Map<string, string | null>();
  const queue: { id: string; size: ThumbSize }[] = [];
  const queued = new Set<string>();
  let windowStart = Number.NEGATIVE_INFINITY;
  let spent = 0;
  let scheduled = false;
  let rendered = 0;

  const keyOf = (id: string, size: ThumbSize): string => `${id}@${size}`;

  function roll(): void {
    const t = deps.now();
    if (t - windowStart >= THUMB_FRAME_MS) {
      windowStart = t;
      spent = 0;
    }
  }

  function renderNow(id: string, size: ThumbSize): string | null {
    const t0 = deps.now();
    let url: string | null;
    try {
      url = deps.render(id, size);
    } catch {
      url = null;
    }
    spent += Math.max(0, deps.now() - t0);
    rendered++;
    cache.set(keyOf(id, size), url);
    return url;
  }

  function kick(): void {
    if (scheduled || queue.length === 0) return;
    scheduled = true;
    deps.schedule(() => {
      scheduled = false;
      api.drain();
    });
  }

  const api: ThumbCache = {
    get(id, size, fallback) {
      if (!deps.hasModel(id)) return fallback();
      const k = keyOf(id, size);
      const hit = cache.get(k);
      if (hit !== undefined) return hit ?? fallback();
      if (queued.has(k)) return fallback() + thumbMarker(id, size);
      roll();
      if (spent < budget) {
        const url = renderNow(id, size);
        return url ?? fallback();
      }
      queued.add(k);
      queue.push({ id, size });
      kick();
      return fallback() + thumbMarker(id, size);
    },
    drain() {
      roll();
      while (queue.length > 0 && spent < budget) {
        const { id, size } = queue.shift()!;
        const k = keyOf(id, size);
        queued.delete(k);
        if (cache.has(k)) continue;
        const url = renderNow(id, size);
        if (url) deps.onReady(thumbMarker(id, size), url);
      }
      // A failed piece keeps its plain fallback picture: the marker is harmless.
      kick();
    },
    get pending() {
      return queue.length;
    },
    get rendered() {
      return rendered;
    },
  };
  return api;
}

/** Pure: the square orthographic frame that fits projected points (camera space x, y) with a padding fraction. */
export function fitSquare(points: readonly { x: number; y: number }[], pad = 0.08): { cx: number; cy: number; half: number } {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  if (!Number.isFinite(x0) || !Number.isFinite(y0)) return { cx: 0, cy: 0, half: 0.5 };
  const half = Math.max(0.05, Math.max(x1 - x0, y1 - y0) / 2) * (1 + pad);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, half };
}
