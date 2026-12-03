import { describe, expect, it } from 'vitest';
import { createThumbCache, fitSquare, thumbMarker, thumbs3dOn, THUMBS_3D, type ThumbDeps } from './thumbCache.ts';

function rig(o: Partial<ThumbDeps> & { cost?: number; models?: string[] } = {}) {
  let t = 0;
  const cost = o.cost ?? 1;
  const renders: string[] = [];
  const ready: [string, string][] = [];
  const later: (() => void)[] = [];
  const models = new Set(o.models ?? ['chair', 'table', 'bar', 'stove']);
  const deps: ThumbDeps = {
    hasModel: o.hasModel ?? ((id) => models.has(id)),
    render:
      o.render ??
      ((id, size) => {
        t += cost;
        renders.push(`${id}@${size}`);
        return `png:${id}:${size}`;
      }),
    now: () => t,
    schedule: (cb) => later.push(cb),
    onReady: (m, u) => ready.push([m, u]),
    budgetMs: o.budgetMs ?? 6,
  };
  const cache = createThumbCache(deps);
  return { cache, renders, ready, later, tick: (ms: number) => (t += ms), runLater: () => later.splice(0).forEach((f) => f()) };
}

const fb = (id: string) => () => `old:${id}`;

describe('thumbs3d flag', () => {
  it('defaults off; the query wins both ways', () => {
    expect(THUMBS_3D).toBe(false);
    expect(thumbs3dOn(false, null)).toBe(false);
    expect(thumbs3dOn(false, '1')).toBe(true);
    expect(thumbs3dOn(true, '0')).toBe(false);
    expect(thumbs3dOn(true, null)).toBe(true);
  });
});

describe('thumb cache', () => {
  it('renders a piece with a model once per size and caches it', () => {
    const r = rig();
    expect(r.cache.get('chair', 96, fb('chair'))).toBe('png:chair:96');
    expect(r.cache.get('chair', 96, fb('chair'))).toBe('png:chair:96');
    expect(r.cache.get('chair', 64, fb('chair'))).toBe('png:chair:64');
    expect(r.renders).toEqual(['chair@96', 'chair@64']);
  });

  it('a type without a model keeps the old icon and never renders', () => {
    const r = rig();
    expect(r.cache.get('mystery', 96, fb('mystery'))).toBe('old:mystery');
    expect(r.renders).toEqual([]);
  });

  it('a failed or throwing render falls back for good (no retry storm)', () => {
    let calls = 0;
    const r = rig({
      render: () => {
        calls++;
        throw new Error('no webgl');
      },
    });
    expect(r.cache.get('chair', 96, fb('chair'))).toBe('old:chair');
    expect(r.cache.get('chair', 96, fb('chair'))).toBe('old:chair');
    expect(calls).toBe(1);
    const n = rig({ render: () => null });
    expect(n.cache.get('table', 64, fb('table'))).toBe('old:table');
  });

  it('over the frame budget: marked fallback, queued once, swapped on drain', () => {
    const r = rig({ cost: 4, budgetMs: 6 });
    expect(r.cache.get('chair', 96, fb('chair'))).toBe('png:chair:96'); // 4 ms spent
    expect(r.cache.get('table', 96, fb('table'))).toBe('png:table:96'); // 8 ms: budget gone
    const q = r.cache.get('bar', 96, fb('bar'));
    expect(q).toBe(`old:bar${thumbMarker('bar', 96)}`);
    expect(r.cache.get('bar', 96, fb('bar'))).toBe(q); // asked again: still one queue entry
    r.cache.get('stove', 96, fb('stove'));
    expect(r.cache.pending).toBe(2);
    expect(r.later.length).toBe(1); // one scheduled drain
    r.tick(20);
    r.runLater(); // window 1: bar (4 ms) + stove (8 ms > 6 stops after)
    expect(r.ready.map((x) => x[0])).toEqual([thumbMarker('bar', 96), thumbMarker('stove', 96)]);
    expect(r.cache.pending).toBe(0);
    expect(r.cache.get('bar', 96, fb('bar'))).toBe('png:bar:96');
  });

  it('a long queue spreads over several frames', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const r = rig({ cost: 3, budgetMs: 6, models: ids });
    for (const id of ids) r.cache.get(id, 64, fb(id));
    expect(r.renders.length).toBe(2);
    let frames = 0;
    while (r.cache.pending > 0 && frames < 20) {
      r.tick(16);
      r.runLater();
      frames++;
    }
    expect(r.cache.pending).toBe(0);
    expect(r.renders.length).toBe(10);
    expect(frames).toBe(4);
  });
});

describe('fitSquare', () => {
  it('centres and pads the larger side', () => {
    const f = fitSquare([{ x: -1, y: 0 }, { x: 3, y: 1 }], 0.1);
    expect(f.cx).toBe(1);
    expect(f.cy).toBe(0.5);
    expect(f.half).toBeCloseTo(2.2);
  });
  it('empty input gives a safe frame', () => {
    expect(fitSquare([])).toEqual({ cx: 0, cy: 0, half: 0.5 });
  });
});
