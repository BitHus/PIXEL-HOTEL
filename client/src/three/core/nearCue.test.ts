// NEAR CUE rules (nearCue.ts): one thing lit, no flicker, a tapped thing stays lit until the doll is there.
import { describe, expect, it } from 'vitest';
import { bubbleAim, CUE, CUE_ICON, createCueState, cueDistance, furnitureAct, newsCues, pickCue, readyCues, type Cue } from './nearCue.ts';
import { frontCue, personCue } from './cueShapes.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';

const at = (id: string, x: number, z: number, more: Partial<Cue> = {}): Cue => ({ id, x, z, hw: 0.4, hd: 0.4, top: 1, act: 'talk', ...more });
/** Runs the state for `ms` at one spot. */
const stay = (s: ReturnType<typeof createCueState>, cues: Cue[], me: { x: number; z: number }, from: number, ms: number, walking = false) => {
  let out = s.step(cues, me, walking, from);
  for (let t = from; t <= from + ms; t += 16) out = s.step(cues, me, walking, t);
  return out;
};

describe('which thing is lit', () => {
  it('lights only the nearest in reach, never two and never a far one', () => {
    const cues = [at('a', 0, 0), at('b', 1.6, 0), at('far', 9, 9)];
    expect(pickCue(cues, { x: 0.3, z: 0 }, null)?.id).toBe('a');
    expect(pickCue(cues, { x: 1.5, z: 0 }, null)?.id).toBe('b');
    expect(pickCue(cues, { x: 5, z: 5 }, null)).toBeNull();
  });
  it('measures from the edge of the ring, so a long counter is near along its whole length', () => {
    expect(cueDistance({ x: 0, z: 0, hw: 3, hd: 0.5 }, { x: 2.8, z: 1 })).toBeCloseTo(0.5);
  });
  it('keeps the lit one between two equal things and lets go only a little later', () => {
    const cues = [at('a', 0, 0), at('b', 2, 0)];
    expect(pickCue(cues, { x: 1.05, z: 0 }, 'a')?.id).toBe('a');
    const edge = 0.4 + CUE.reach + CUE.letGo / 2;
    expect(pickCue([cues[0]!], { x: edge, z: 0 }, null)).toBeNull();
    expect(pickCue([cues[0]!], { x: edge, z: 0 }, 'a')?.id).toBe('a');
  });
  it('quiet things never light by walking past', () => {
    expect(pickCue([at('chair', 0, 0, { quiet: true })], { x: 0, z: 0 }, null)).toBeNull();
  });
  it('a "!" is for something new, at most a few, and not on the lit thing', () => {
    const cues = [at('a', 0, 0, { news: true }), at('b', 3, 0, { news: true }), at('c', 5, 0, { news: true }), at('d', 1, 0), at('z', 99, 0, { news: true })];
    expect(newsCues(cues, { x: 0, z: 0 }, 'a').map((c) => c.id)).toEqual(['b', 'c']);
    expect(newsCues(cues, { x: 0, z: 0 }, null)).toHaveLength(CUE.newsMax);
  });
});

describe('ready products', () => {
  it('show from afar without a "!" beside them, a few at most, and not twice on the lit one', () => {
    const cues = [1, 2, 3, 4, 5].map((x) => at(`k${x}`, x, 0, { ready: 'ale.png', news: true }));
    expect(readyCues(cues, { x: 0, z: 0 }, 'k1').map((c) => c.id)).toEqual(['k2', 'k3', 'k4']);
    expect(newsCues(cues, { x: 0, z: 0 }, null)).toEqual([]);
  });
});

describe('over time', () => {
  it('something you only run past stays dark', () => {
    const s = createCueState();
    expect(s.step([at('a', 0, 0)], { x: 0, z: 0 }, true, 0).lit).toBeNull();
    expect(stay(s, [at('a', 0, 0)], { x: 0, z: 0 }, 0, CUE.dwellMs + 40).lit?.id).toBe('a');
  });
  it('a tapped thing is lit at once, also far off and quiet, until the doll stands there; then it rests until you walk off', () => {
    const s = createCueState();
    const cues = [at('stall', 8, 0, { quiet: false }), at('near', 0, 0)];
    s.choose('stall', 0);
    expect(s.step(cues, { x: 0, z: 0 }, false, 16)).toEqual({ lit: cues[0], chosen: true });
    expect(s.step(cues, { x: 4, z: 0 }, true, 900)).toEqual({ lit: cues[0], chosen: true });
    expect(s.step(cues, { x: 7.8, z: 0 }, false, 2000).chosen).toBe(false);
    expect(stay(s, cues, { x: 7.8, z: 0 }, 2000, 600).lit).toBeNull();
    stay(s, cues, { x: 4, z: 0 }, 3000, 300);
    expect(stay(s, cues, { x: 7.8, z: 0 }, 4000, 400).lit?.id).toBe('stall');
  });
  it('a chosen thing that goes away lets go', () => {
    const s = createCueState();
    s.choose('gone', 0);
    expect(s.step([], { x: 0, z: 0 }, false, 16)).toEqual({ lit: null, chosen: false });
  });
});

describe('the pictures and shapes', () => {
  it('every action has an approved picture of its own file', () => {
    for (const icon of Object.values(CUE_ICON)) expect(pixelIconUrl(icon), icon).toMatch(/\.png|^data:image\/png/);
  });
  it('furniture says what a tap does', () => {
    expect(furnitureAct('stove', false)).toBe('cook');
    expect(furnitureAct('taps', false)).toBe('pour');
    expect(furnitureAct('guest', false)).toBeNull();
  });
  it('a stall rings the spot in front, with the bubble over the seller and the whole stall to tap', () => {
    const c = frontCue('s', { x: 48, y: 112 }, { x: 48, y: 48 }, 1.7, 'shop', { x: 0, y: 32, w: 96, h: 64 });
    expect([c.x, c.z, c.over]).toEqual([1.5, 3.5, { x: 1.5, z: 1.5 }]);
    expect(c.body).toEqual({ x: 1.5, z: 2, hw: 1.5, hd: 1, h: 1.7 });
    expect(personCue('p', { x: 32, y: 32 }).act).toBe('talk');
  });
});

describe('a bubble is a button', () => {
  const spots = [{ x: 100, y: 100, size: 36, aim: { x: 100, y: 160 } }, { x: 140, y: 100, size: 44, aim: { x: 150, y: 170 } }];
  it('a tap on it aims at its own thing, the nearest one when two are close', () => {
    expect(bubbleAim(spots, { x: 98, y: 104 })).toEqual({ x: 100, y: 160 });
    expect(bubbleAim(spots, { x: 121, y: 100 })).toEqual({ x: 150, y: 170 });
  });
  it('is a finger wide (44 px) and no more: beside it the world takes the tap', () => {
    expect(bubbleAim(spots, { x: 79, y: 100 })).not.toBeNull();
    expect(bubbleAim(spots, { x: 77, y: 100 })).toBeNull();
    expect(bubbleAim([], { x: 100, y: 100 })).toBeNull();
  });
});
