// CODE HEALTH 5: tavern-event saves are coalesced into one write per SAVE_COALESCE_MS; flushes write at once, nothing is lost.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveKey, SAVE_COALESCE_MS } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

function setup() {
  const storage = memoryStorage();
  const writes: string[] = [];
  const set = storage.set.bind(storage);
  storage.set = (k, v) => {
    if (k === saveKey()) writes.push(v);
    return set(k, v);
  };
  const { api } = LocalGameAPI.open(storage, () => 1_000_000, () => 0.5);
  writes.length = 0;
  return { api, storage, writes };
}

describe('coalesced saves', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('many events inside the window make one write', () => {
    const { api, writes } = setup();
    for (let i = 0; i < 20; i++) api.saveSoon();
    expect(writes.length).toBe(0);
    expect(api.savePending).toBe(true);
    vi.advanceTimersByTime(SAVE_COALESCE_MS);
    expect(writes.length).toBe(1);
    expect(api.savePending).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(writes.length).toBe(1);
  });

  it('flushSave writes at once and the timer then does nothing more', () => {
    const { api, writes } = setup();
    api.saveSoon();
    api.flushSave();
    expect(writes.length).toBe(1);
    vi.advanceTimersByTime(SAVE_COALESCE_MS * 2);
    expect(writes.length).toBe(1);
    api.flushSave();
    expect(writes.length).toBe(1);
  });

  it('the flushed text holds the latest state (nothing lost)', () => {
    const { api, writes } = setup();
    api.saveSoon();
    api.state = { ...api.state, tavern: { ...api.state.tavern, nightRestUntil: 777 } };
    api.saveSoon();
    api.flushSave();
    expect(JSON.parse(writes[0]!).state.tavern.nightRestUntil).toBe(777);
  });

  it('hiding the page flushes; export flushes; save() cancels the timer', () => {
    const { api, writes } = setup();
    const handlers = new Map<string, () => void>();
    const doc = { visibilityState: 'visible' };
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', {
      setInterval: (f: () => void, ms: number) => setInterval(f, ms),
      clearInterval: (id: number) => clearInterval(id),
      addEventListener: (t: string, f: () => void) => handlers.set(t, f),
    });
    api.startClock();
    api.saveSoon();
    doc.visibilityState = 'hidden';
    handlers.get('visibilitychange')!();
    expect(writes.length).toBe(1);
    api.saveSoon();
    handlers.get('pagehide')!();
    expect(writes.length).toBe(2);
    api.saveSoon();
    api.exportSave();
    expect(writes.length).toBe(3);
    api.saveSoon();
    api.save();
    expect(writes.length).toBe(4);
    vi.advanceTimersByTime(SAVE_COALESCE_MS * 2);
    expect(writes.length).toBe(4);
    api.halt();
  });

  it('a failed write still reports trouble once', () => {
    const { api, storage } = setup();
    storage.set = () => false;
    const told: string[] = [];
    api.onSaveTrouble((m) => told.push(m));
    api.saveSoon();
    vi.advanceTimersByTime(SAVE_COALESCE_MS);
    api.saveSoon();
    vi.advanceTimersByTime(SAVE_COALESCE_MS);
    expect(told.length).toBe(1);
  });
});
