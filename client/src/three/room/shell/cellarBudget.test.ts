// THE BIG CELLAR (24 Dec): the 16 x 12 cellar's own cost on a phone, at its fullest level. The goal of the plan (70 calls, 35,000 triangles, main and
// shadow pass together) leaves room for the furniture under the shared cap of 120 calls and 90,000 triangles. Never raise it.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, STYLE_TYPES } from '@pixel-hotel/shared';
import { buildWorld } from '../../world.ts';
import { SHADOW_ONLY_LAYER } from '../mergeStatic.ts';

const ctx: unknown = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'createImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => undefined), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

it.each([1, 3] as const)('the cellar of level %i stays under 70 calls and 35,000 triangles', (level) => {
  const w = buildWorld(createRoom(5, 'cellar', level, 1));
  let calls = 0;
  let tris = 0;
  let lights = 0;
  w.group.traverseVisible((o) => {
    if ((o as THREE.PointLight).isPointLight) lights++;
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const t = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
    const passes = (o.layers.isEnabled(SHADOW_ONLY_LAYER) ? 0 : 1) + (m.castShadow ? 1 : 0);
    calls += passes;
    tris += t * passes;
  });
  expect(calls).toBeLessThanOrEqual(70);
  expect(tris).toBeLessThanOrEqual(35_000);
  expect(lights).toBeLessThanOrEqual(2);
});

/** Triangles (main and shadow pass) and draw calls of a room's building. */
function cost(kind: 'shop' | 'hotel', floorStyle: string, wallStyle: string): { calls: number; tris: number } {
  const w = buildWorld({ ...createRoom(5, kind, 1, 1), floorStyle, wallStyle });
  let [calls, tris] = [0, 0];
  w.group.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const passes = (o.layers.isEnabled(SHADOW_ONLY_LAYER) ? 0 : 1) + (m.castShadow ? 1 : 0);
    calls += passes;
    tris += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3) * passes;
  });
  return { calls, tris };
}
it.each(['shop', 'hotel'] as const)('29 Dec: a picked floor and wall cost a %s at most 5,000 triangles and 12 calls more than the bare room', (kind) => {
  const bare = cost(kind, 'bare', 'bare');
  for (const s of STYLE_TYPES.filter((t) => t.appeal > 0)) {
    const c = s.kind === 'floor' ? cost(kind, s.id, 'bare') : cost(kind, 'bare', s.id);
    if (process.env.PB_COST) console.log(kind, s.id, c.tris - bare.tris, c.calls - bare.calls, 'of', bare.tris, bare.calls);
    expect(c.tris - bare.tris, s.id).toBeLessThanOrEqual(5_000);
    expect(c.calls - bare.calls, s.id).toBeLessThanOrEqual(12);
  }
}, 30_000); // it builds a room per style: on a busy pc that takes over 5 s
