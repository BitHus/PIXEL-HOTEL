// AUDIT 27 DEC: quick taps on blocks in rooms. A tap out of reach walked there and did nothing; a second tap inside the cooldown was lost.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PerspectiveCamera } from 'three';
import { blockKey, createRoom, type BlockResult, type Room } from '@pixel-hotel/shared';

const under = { c: 5, r: 5 };
let plantHit = false;
const layer = (own: Record<string, unknown> = {}) => new Proxy(own, { get: (t, p) => t[p as string] ?? (() => null) });
vi.mock('../blocks/blocks3d.ts', () => ({ BlockLayer3d: class { constructor() { return layer({ pick: () => (plantHit ? null : { ...under, distance: 5 }), fireCells: () => [] }); } } }));
vi.mock('../blocks/plants3d.ts', () => ({ PlantLayer3d: class { constructor() { return layer({ pick: () => (plantHit ? { ...under } : null), growSpots: () => [] }); } } }));
vi.mock('../fx/preciousBeam3d.ts', () => ({ PreciousBeam3d: class { constructor() { return layer(); } } }));
vi.mock('../blocks/plantMarks3d.ts', () => ({ createPlantMarks3d: () => ({ frame() {} }) }));
vi.mock('../blocks/hitLabel.ts', () => ({ HitLabel: class { key = null; show() {} hide() {} place() {} } }));
vi.mock('../blocks/ghost3d.ts', () => ({ Ghost3d: class { group = { visible: true }; show() {} hide() {} }, GhostTag: class { show() {} hide() {} }, turnLabel: () => '', REFUSAL_TAGS: {} }));
vi.mock('./blockUndo3d.ts', () => ({ setupBlockUndo3d: () => ({ note() {}, clear() {}, close() {} }) }));
vi.mock('../audio/audio3d.ts', () => ({ audio3d: { block: vi.fn(), toy: vi.fn(), feel: vi.fn(), campfire: vi.fn() } }));
vi.mock('./guideEvents3d.ts', () => ({ guideBlockEvents() {}, guideEvent() {} }));
vi.mock('../core/haptics3d.ts', () => ({ haptic() {} }));
vi.mock('../core/drawer3d.ts', () => ({ prefersReducedMotion: () => true }));
vi.mock('./fieldCard3d.ts', () => ({ fieldCard3dFor: () => ({ show() {} }) }));
vi.mock('../../game/spliceDialog.ts', () => ({ askSplice: async () => true }));
vi.mock('./preciousAsk3d.ts', () => ({ askPrecious: async () => true, PRECIOUS_LINE_TOAST: '' }));

const { setupBlockPlay3d } = await import('./blockPlay3d.ts');

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] }); });
afterEach(() => { vi.useRealTimers(); plantHit = false; Object.assign(under, { c: 5, r: 5 }); });

function setup(blocks: string[], o: { far?: boolean; seed?: string } = {}) {
  let room: Room = { ...createRoom(1, 'hotel', 1, 1), blocks: { [blockKey(5, 5)]: blocks.map((id) => ({ id })) } as never, ...(o.seed ? { plants: { [blockKey(5, 5)]: { seed: o.seed, plantedAt: 0, readyAt: 1 } } as never } : {}) };
  let far = o.far === true;
  let last = -Infinity;
  let arrive: (() => void) | null = null;
  const hits: string[] = [];
  const answer = (what: string): BlockResult => {
    if (far) return { kind: 'walk', path: [{ x: 0, y: 0 }, { x: 9, y: 9 }] } as BlockResult;
    if (Date.now() - last < 250) return { kind: 'refused', problem: 'cooldown' };
    last = Date.now();
    hits.push(what);
    if (what === 'plant') {
      room = { ...room, plants: {} };
      return { kind: 'harvested', room, gains: {} } as unknown as BlockResult;
    }
    room = { ...room };
    return { kind: 'cracked', room, gains: {}, hits: 1, hardness: 9 } as unknown as BlockResult;
  };
  const me = {
    pos: { x: 100, y: 100 },
    c: { walking: false, heldBagTool: null, strike: () => 60, root: { position: { x: 0, y: 0, z: 0 } } },
    follow: vi.fn((_p: unknown, done: (() => void) | null) => { me.c.walking = true; arrive = done; }),
  };
  const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 780 }) });
  const camera = new PerspectiveCamera();
  const pointer = (type: string) => canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: 1, clientY: 1 }));
  const play = setupBlockPlay3d({
    api: { hitBlock: async () => answer('block'), hitPlant: async () => answer('plant'), getPlayer: async () => ({ gear: {}, materials: {} }) },
    ui: { dispatchEvent() {} }, parent: {}, canvas, me, toast: vi.fn(), popups: { show() {} },
    rayAt: () => ({ camera }), groundPoint: () => null, items: () => [], roomChanged() {}, bagChanged() {}, busy: () => false,
  } as never);
  play.setRoom(room);
  const flush = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  /** A finger down for `ms`, frames in between. */
  const tap = async (ms = 60) => {
    pointer('pointerdown');
    play.press({ x: 1, y: 1 });
    for (let i = 0; i < ms; i += 16) { await flush(16); play.update(0.016, 0); }
    play.release();
    pointer('pointerup');
  };
  const arrived = async () => { far = false; me.c.walking = false; arrive?.(); await flush(0); };
  return { play, hits, tap, flush, arrived, me, pointer, room: () => room };
}

it.each([[6, 'block'], [4, 'plant']] as const)('a tap hits the nearer target when a plant at distance %i overlaps a block at 5', async (distance, expected) => {
  const { play, room, tap, hits } = setup(['dirt']);
  play.setRoom({ ...room(), plants: { [blockKey(5, 6)]: { seed: 'turnip_seed', plantedAt: 0, readyAt: 1 } } as never });
  play.plants.pick = () => ({ c: 5, r: 6, distance });
  await tap();
  expect(hits).toEqual([expected]);
});

it('a short tap out of reach walks there and hits once', async () => {
  const { hits, tap, arrived, flush } = setup(['dirt'], { far: true });
  await tap();
  expect(hits).toEqual([]);
  await arrived();
  await flush(1000);
  expect(hits).toEqual(['block']);
});

it('a short tap on a far ripe plant harvests it on arrival', async () => {
  plantHit = true;
  const { hits, tap, arrived } = setup([], { far: true, seed: 'turnip_seed' });
  await tap();
  await arrived();
  expect(hits).toEqual(['plant']);
});

it('a finger still down on arrival leaves the hits to the hold', async () => {
  const held = setup(['dirt'], { far: true });
  held.play.press({ x: 1, y: 1 });
  await held.flush(16);
  await held.arrived();
  expect(held.hits).toEqual([]);
  held.play.update(0.016, 0);
  await held.flush(260);
  held.play.update(0.016, 0);
  await held.flush(0);
  expect(held.hits.length).toBeGreaterThan(0);
  held.play.release();
});

it('a slide to another block on the way drops the old tap', async () => {
  const slid = setup(['dirt'], { far: true });
  slid.play.press({ x: 1, y: 1 });
  await slid.flush(16);
  under.c = 6;
  slid.play.setRoom({ ...slid.room(), blocks: { [blockKey(5, 5)]: [{ id: 'dirt' }], [blockKey(6, 5)]: [{ id: 'dirt' }] } as never });
  slid.play.move({ x: 2, y: 1 });
  slid.play.release();
  await slid.arrived();
  expect(slid.hits).toEqual([]);
});

it('a precious block out of reach is never broken by an arrival', async () => {
  const { hits, tap, arrived, me } = setup(['hearthstar'], { far: true });
  await tap(1600); // long enough to ask the API, let go on the way
  expect(me.follow).toHaveBeenCalled();
  await arrived();
  expect(hits).toEqual([]);
});

it('two quick taps are two hits, three quick taps three; a long hold adds none after it', async () => {
  const two = setup(['dirt']);
  await two.tap(48);
  await two.flush(40);
  await two.tap(48);
  expect(two.hits).toHaveLength(1);
  await two.flush(1000);
  expect(two.hits).toHaveLength(2);
  const three = setup(['dirt']);
  for (let i = 0; i < 3; i++) { await three.tap(32); await three.flush(16); }
  await three.flush(2000);
  expect(three.hits).toHaveLength(3);
  const long = setup(['dirt']);
  await long.tap(800);
  const n = long.hits.length;
  await long.flush(2000);
  expect(long.hits).toHaveLength(n);
});

it('a tap that waited never hits the soil after the crop on it was picked', async () => {
  plantHit = true;
  const crop = setup(['dirt'], { seed: 'dirt_seed' });
  await crop.tap(32);
  await crop.tap(32);
  await crop.flush(1000);
  expect(crop.hits.filter((h) => h === 'plant')).toHaveLength(1);
});

it('HOLD TO BREAK: a held block breaks like the fist and that press never places; letting go stops it', async () => {
  const { play, hits, flush } = setup(['dirt']);
  play.select('stone');
  expect(play.press({ x: 1, y: 1 })).toBe(false); // a short tap stays a stack
  expect(play.holdPlace({ x: 1, y: 1 })).toBe(true);
  for (let i = 0; i < 700; i += 16) { await flush(16); play.update(0.016, 0); }
  expect(hits.length).toBeGreaterThanOrEqual(2);
  expect(play.tap({ x: 1, y: 1 })).toBe(true); // swallowed
  play.holdEnd();
  const n = hits.length;
  for (let i = 0; i < 700; i += 16) { await flush(16); play.update(0.016, 0); }
  expect(hits).toHaveLength(n);
});

it('pending hold: cancelling during cooldown drops the delayed break', async () => {
  const { play, hits, tap, flush } = setup(['dirt']);
  await tap(32);
  play.select('stone');
  expect(play.holdPlace({ x: 1, y: 1 })).toBe(true);
  await flush(16);
  play.holdEnd();
  await flush(1000);
  expect(hits).toEqual(['block']);
});

it.each([5, 6])('sliding onto a precious block before the hold starts cannot break it (start column %i)', async (start) => {
  const { play, hits, flush, pointer } = setup(['hearthstar']);
  play.select('stone');
  under.c = start;
  pointer('pointerdown');
  expect(play.press({ x: 1, y: 1 })).toBe(false);
  for (const c of [6, 5]) {
    under.c = c;
    pointer('pointermove');
  }
  play.holdPlace({ x: 2, y: 1 });
  for (let i = 0; i < 1600; i += 16) { await flush(16); play.update(0.016, 0); }
  expect(hits).toEqual([]);
});

it('leaving a precious room block for empty space cancels the hold even after returning', async () => {
  const { play, hits, flush, pointer } = setup(['hearthstar']);
  play.select('stone');
  pointer('pointerdown');
  play.press({ x: 1, y: 1 });
  expect(play.holdPlace({ x: 1, y: 1 })).toBe(true);
  await flush(300);
  for (const c of [6, 5]) {
    under.c = c;
    play.holdPlace({ x: c, y: 1 });
    for (let i = 0; i < 1000; i += 16) { await flush(16); play.update(0.016, 0); }
  }
  expect(hits).toEqual([]);
});

it('HOLD TO BREAK: a precious block needs its own longer hold and is never broken by sliding onto it', async () => {
  const a = setup(['hearthstar']);
  a.play.select('stone');
  a.pointer('pointerdown');
  a.play.press({ x: 1, y: 1 });
  a.play.holdPlace({ x: 1, y: 1 });
  for (let i = 0; i < 600; i += 16) { await a.flush(16); a.play.update(0.016, 0); }
  expect(a.hits).toEqual([]);
  for (let i = 0; i < 300; i += 16) { await a.flush(16); a.play.update(0.016, 0); }
  expect(a.hits.length).toBeGreaterThan(0);
  const b = setup(['dirt']);
  b.play.press({ x: 1, y: 1 });
  await b.flush(300); // the first hit's answer is in
  const slid = { ...b.room(), blocks: { ...b.room().blocks, [blockKey(6, 5)]: [{ id: 'hearthstar' }] } } as never;
  b.play.setRoom(slid);
  Object.assign(under, { c: 6 });
  b.play.move({ x: 2, y: 1 });
  const n = b.hits.length;
  for (let i = 0; i < 2000; i += 16) { await b.flush(16); b.play.update(0.016, 0); }
  expect(b.hits).toHaveLength(n);
});
