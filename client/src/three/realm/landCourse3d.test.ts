import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kindIndex, setCell, type RealmCell } from '@pixel-hotel/shared';
import { flat } from '../../../../shared/src/realm/testKit.ts';
import { fakeDocument, FakeEl } from '../../testDom.ts';
import { courseHand, createLandCourse3d } from './landCourse3d.ts';

// PK1 MUG IN HAND (19 Dec): the pretend delivery's mug goes into a free hand at the start and only the mug is put away at the end.
describe('courseHand', () => {
  it('takes the mug into a free hand when a run starts', () => {
    expect(courseHand(true, null)).toBe('mug');
  });
  it('never takes a full or empty bucket out of the hand', () => {
    expect(courseHand(true, 'bucket_full')).toBeUndefined();
    expect(courseHand(true, 'bucket')).toBeUndefined();
  });
  it('puts only the mug away when the run ends', () => {
    expect(courseHand(false, 'mug')).toBeNull();
    expect(courseHand(false, 'bucket')).toBeUndefined();
    expect(courseHand(false, null)).toBeUndefined();
  });
});

describe('a run on the land', () => {
  beforeEach(() => void vi.stubGlobal('document', fakeDocument()));
  afterEach(() => void vi.unstubAllGlobals());

  const on = (c: RealmCell): RealmCell => ({ ...c, y: c.y + 1 });
  const A = { x: 1, y: 3, z: 1 }, bellA = { x: 5, y: 3, z: 1 }, B = { x: 1, y: 3, z: 6 }, bellB = { x: 5, y: 3, z: 6 }, off = { x: 3, y: 3, z: 3 };
  function setup() {
    const g = flat(20, 20);
    for (const c of [A, B]) setCell(g, c.x, c.y, c.z, kindIndex(g, 'banner_block'));
    for (const c of [bellA, bellB]) setCell(g, c.x, c.y, c.z, kindIndex(g, 'call_bell'));
    const ui = new FakeEl();
    const toast = vi.fn();
    const mem = new Map<string, string>();
    let world = 0;
    const course = createLandCourse3d(new THREE.Scene(), {
      ui: ui as unknown as HTMLElement, toast, respawnAt: vi.fn(), sound: vi.fn(), poke: vi.fn(), cheer: vi.fn(), world: () => world,
      store: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) },
    });
    let t = 0;
    const step = (c: RealmCell, ms = 100): void => {
      t += ms;
      const s = on(c);
      course.frame(g, s, true, s, new THREE.Group(), t);
    };
    const run = (from: RealmCell, to: RealmCell, ms: number): string => {
      step(from);
      step(off, ms / 2);
      step(to, ms / 2);
      step(off);
      return toast.mock.calls.at(-1)![0] as string;
    };
    return { ui, toast, course, step, run, go: (w: number) => (world = w) };
  }

  it('stopping while you stand on the banner stays stopped; stepping off and on starts again', () => {
    const s = setup();
    s.step(A);
    expect(s.course.running).toBe(true);
    s.ui.find('course-chip3d').click();
    s.step(A);
    expect(s.course.running).toBe(false);
    expect(s.toast).toHaveBeenCalledTimes(1);
    s.step(off);
    s.step(A);
    expect(s.course.running).toBe(true);
  });

  it('keeps a best time for each course and each world', () => {
    const s = setup();
    expect(s.run(A, bellA, 4000)).toContain('Your first time');
    expect(s.run(B, bellB, 6000)).toContain('Your first time');
    expect(s.run(A, bellA, 5000)).toContain('Best 0:04.0');
    s.go(2);
    expect(s.run(A, bellA, 5000)).toContain('Your first time');
    s.go(0);
    expect(s.run(A, bellA, 3000)).toContain('New best!');
  });
});
