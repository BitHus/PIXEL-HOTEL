import { describe, expect, it } from 'vitest';
import { CRASH_FRAMES_IN_A_ROW, CRASH_LOG_MAX, type CrashEntry, crashMessage, crashReport, frameStreak, isBenignCrash, pushCrash } from './crashRules.ts';

describe('AD4 crash rules', () => {
  it('real code errors raise the card; blocked sound, network, resize notes and lazy chunks do not', () => {
    expect(isBenignCrash(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(isBenignCrash(new Error('boom'))).toBe(false);
    expect(isBenignCrash(Object.assign(new Error('play() failed'), { name: 'NotAllowedError' }))).toBe(true);
    expect(isBenignCrash(Object.assign(new Error('aborted'), { name: 'AbortError' }))).toBe(true);
    expect(isBenignCrash(new TypeError('Failed to fetch'))).toBe(true);
    expect(isBenignCrash(new TypeError('Failed to fetch dynamically imported module: x.js'))).toBe(true);
    expect(isBenignCrash(null, 'ResizeObserver loop completed with undelivered notifications.')).toBe(true);
    expect(isBenignCrash(null, 'Script error.')).toBe(true);
    expect(isBenignCrash(null, 'Uncaught ReferenceError: x is not defined')).toBe(false);
  });
  it('keeps at most CRASH_LOG_MAX errors, newest last, and the report lists them', () => {
    const log: CrashEntry[] = [];
    for (let i = 0; i < CRASH_LOG_MAX + 5; i++) pushCrash(log, { at: i * 1000, where: 'error', message: `e${i}` });
    expect(log.length).toBe(CRASH_LOG_MAX);
    expect(log[log.length - 1]?.message).toBe(`e${CRASH_LOG_MAX + 4}`);
    const r = crashReport(log, 'three-abc.js', 'UA');
    expect(r).toContain('build: three-abc.js');
    expect(r.split('\n').length).toBe(4 + CRASH_LOG_MAX);
    expect(crashReport([], 'dev', 'UA')).toContain('errors: none');
  });
  it('messages are short and never throw on odd values', () => {
    expect(crashMessage('x'.repeat(1000)).length).toBeLessThan(310);
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(typeof crashMessage(loop)).toBe('string');
    expect(crashMessage(new RangeError('bad'))).toMatch(/^RangeError: bad/);
  });
  it('one odd frame is only noted; frames that keep failing count as broken; a good frame resets', () => {
    const s = frameStreak();
    for (let i = 1; i < CRASH_FRAMES_IN_A_ROW; i++) expect(s.bad()).toBe(false);
    s.good();
    for (let i = 1; i < CRASH_FRAMES_IN_A_ROW; i++) expect(s.bad()).toBe(false);
    expect(s.bad()).toBe(true);
  });
});
