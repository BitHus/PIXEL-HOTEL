import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PROBE_FRAMES, PROBE_SKIP } from './quality3d.ts';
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
  for (let i = 1; i <= PROBE_SKIP + PROBE_FRAMES + 2; i++) q.probeFrame(1000 + i * ms);
};

it('Auto off: High, and nothing is measured or remembered', () => {
  const q = createQualityControl(false);
  q.startProbe();
  play(q, 60);
  q.applyFound();
  expect(q.tier).toBe('high');
  expect(store.size).toBe(0);
});

it('Auto on: measures only after startProbe, lowers behind the cover, and the next start begins there without measuring', () => {
  const q = createQualityControl(true);
  const changed = vi.fn();
  q.onChange(changed);
  play(q, 60);
  q.applyFound();
  expect(q.tier).toBe('medium');
  q.startProbe();
  play(q, 60);
  expect(changed).not.toHaveBeenCalled();
  q.applyFound();
  expect(q.tier).toBe('low');
  expect(changed).toHaveBeenCalledTimes(1);
  const next = createQualityControl(true);
  expect(next.tier).toBe('low');
});

it('frames behind a full panel (one every 250 ms) do not count', () => {
  const q = createQualityControl(true);
  q.startProbe();
  play(q, 250);
  q.applyFound();
  expect(q.tier).toBe('medium');
  expect(store.size).toBe(0);
});

it('a player who chooses is never overruled by what was found', () => {
  const q = createQualityControl(true);
  q.startProbe();
  play(q, 60);
  q.setPref('high');
  q.applyFound();
  expect(q.tier).toBe('high');
});

it('a test run (?e2e) stays on High with Auto on', () => {
  search.text = '?e2e';
  expect(createQualityControl(true).tier).toBe('high');
});
