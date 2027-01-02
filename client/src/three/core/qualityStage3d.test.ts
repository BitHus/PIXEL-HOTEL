import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BEAT_FRAMES, PROBE_FRAMES, PROBE_ROUNDS, PROBE_SKIP } from './quality3d.ts';
import { createQualityControl, type QualityControl } from './qualityStage3d.ts';

const search = vi.hoisted(() => ({ text: '' }));
vi.mock('../../api/pageQuery.ts', () => ({ pageSearch: () => search.text }));
let store: Map<string, string>;
beforeEach(() => {
  search.text = '';
  store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal('window', { devicePixelRatio: 3, innerWidth: 360, innerHeight: 780 });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('navigator', { deviceMemory: 8, hardwareConcurrency: 8 });
  vi.stubGlobal('document', { hidden: false });
});
afterEach(() => vi.unstubAllGlobals());

/** Draws enough frames of `ms` for a whole probe. */
const play = (q: QualityControl, ms: number): void => {
  for (let i = 1; i <= PROBE_SKIP + PROBE_FRAMES * PROBE_ROUNDS + 2; i++) q.probeFrame(1000 + i * ms);
};
/** A screen that beats every `ms` while nothing is drawn. */
const screen = (ms: number) => () => Promise.resolve(Array<number>(BEAT_FRAMES).fill(ms));
const start = (beat = 16.7): QualityControl => createQualityControl(true, screen(beat));

it('Auto off: High, and nothing is measured or remembered', async () => {
  const q = createQualityControl(false);
  q.startProbe();
  play(q, 60);
  await q.applyFound();
  expect(q.tier).toBe('high');
  expect(store.size).toBe(0);
});

it('a smooth phone stays High, however small its memory says it is', async () => {
  vi.stubGlobal('navigator', { deviceMemory: 2, hardwareConcurrency: 2 });
  const q = start();
  q.startProbe();
  play(q, 17);
  await q.applyFound();
  expect(q.tier).toBe('high');
  expect(start().tier).toBe('high');
});

it('a very slow one: measured only after startProbe, lowered behind the cover, and the next start begins there', async () => {
  const q = start();
  const changed = vi.fn();
  q.onChange(changed);
  play(q, 60);
  await q.applyFound();
  expect(q.tier).toBe('high');
  q.startProbe();
  play(q, 60);
  expect(changed).not.toHaveBeenCalled();
  await q.applyFound();
  expect(q.tier).toBe('low');
  expect(changed).toHaveBeenCalledTimes(1);
  expect(start().tier).toBe('low');
});

it('the slowest phones (4 pictures a second) are measured too', async () => {
  const q = start();
  q.startProbe();
  play(q, 250);
  await q.applyFound();
  expect(q.tier).toBe('low');
});

it('a slow one goes to Medium, stays there when that is smooth, and only goes on to Low when Medium is too heavy as well', async () => {
  const q = start();
  q.startProbe();
  play(q, 33);
  await q.applyFound();
  expect(q.tier).toBe('medium');
  play(q, 17);
  await q.applyFound();
  expect(q.tier).toBe('medium');
  const next = start();
  expect(next.tier).toBe('medium');
  next.startProbe();
  play(next, 60);
  await next.applyFound();
  expect(next.tier).toBe('low');
});

it('a phone held at 30 pictures a second by its battery saver stays High, and is measured again at the next start', async () => {
  const q = start(33.3);
  q.startProbe();
  play(q, 33.3);
  await q.applyFound();
  expect(q.tier).toBe('high');
  expect(store.size).toBe(0);
});

it('frames behind a full panel (one every 250 ms) do not count', async () => {
  const q = start();
  q.startProbe();
  for (let i = 1; i < 2000; i++) {
    q.probeSkip();
    q.probeFrame(1000 + i * 250);
  }
  await q.applyFound();
  expect(q.tier).toBe('high');
  expect(store.size).toBe(0);
});

it('a player who chooses is never overruled by what was found', async () => {
  const q = start();
  q.startProbe();
  play(q, 60);
  q.setPref('high');
  await q.applyFound();
  expect(q.tier).toBe('high');
});

it('a test run (?e2e, or a browser driven by a tool) stays on High', async () => {
  store.set('ph3d:quality-auto', JSON.stringify({ tier: 'low', at: Date.now() }));
  expect(start().tier).toBe('low');
  search.text = '?e2e';
  expect(start().tier).toBe('high');
  search.text = '';
  vi.stubGlobal('navigator', { webdriver: true });
  expect(start().tier).toBe('high');
  search.text = '?quality=auto';
  expect(start().tier).toBe('low');
});
