// GH2: the hotel-only pieces are real code models (never empty), stay within a phone budget, and their floor pieces pass the same three-value
// rule (R6) as every registered piece (room/threeValues.test.ts) over the lobby floor AND the tavern floor.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HOTEL_TYPES, lobbyScene } from '@pixel-hotel/shared';
import { floorTint, readsOffFloor } from '../room/threeValues.ts';
import { lookFor } from '../room/styleLooks.ts';
import { modelStats } from './common.ts';
import { HOTEL_MODELS, hotelModel, landingDoorway } from './hotel.ts';

function mainColour(g: THREE.Object3D): string | null {
  const area = new Map<string, number>();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (!m.color || m.transparent || (m.emissiveIntensity > 0.01 && m.emissive?.getHex() !== 0)) return;
    const pos = o.geometry.attributes.position as THREE.BufferAttribute;
    const idx = o.geometry.index;
    const n = idx ? idx.count : pos.count;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let sum = 0;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
      b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
      c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
      sum += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    const key = `#${m.color.getHexString()}`;
    area.set(key, (area.get(key) ?? 0) + sum);
  });
  let best: string | null = null;
  let bestA = 0;
  for (const [k, v] of area) if (v > bestA) [best, bestA] = [k, v];
  return best;
}

describe('grand hotel models', () => {
  it('every hotel type has a hand-made model with meshes and a small triangle count', () => {
    for (const t of HOTEL_TYPES) {
      expect(HOTEL_MODELS[t.id], t.id).toBeDefined();
      const s = modelStats(hotelModel(t.id, t.w, t.d));
      expect(s.calls, t.id).toBeGreaterThan(0);
      expect(s.tris, t.id).toBeLessThan(6000);
    }
    expect(modelStats(landingDoorway('crimson', true)).calls).toBeGreaterThan(0);
  });

  it('floor pieces read one ramp step over the lobby floor and the tavern floor (R6)', () => {
    const floors = [floorTint(lookFor('floor', lobbyScene().room.floorStyle, 'hotel').colors), floorTint(lookFor('floor', 'bare', 'shop').colors)];
    const fails: string[] = [];
    for (const t of HOTEL_TYPES.filter((x) => !x.wall && !x.onSurface)) {
      const c = mainColour(hotelModel(t.id, t.w, t.d));
      for (const f of floors) if (c && !readsOffFloor(f, c, 'furniture')) fails.push(`${t.id}:${c}`);
    }
    expect(fails).toEqual([]);
  });

  it('the lobby room stays under the phone budget for its own pieces (hotel-only types: at most 30k triangles)', () => {
    let tris = 0;
    for (const i of lobbyScene().items) {
      const t = HOTEL_TYPES.find((x) => x.id === i.typeId);
      if (t) tris += modelStats(hotelModel(t.id, t.w, t.d)).tris;
    }
    expect(tris).toBeLessThan(30000);
  });
});
