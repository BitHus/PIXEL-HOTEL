// MARKET M0 (vault 'Markt opnieuw' 10): the triangle measure per stall. Prints one table (body = frame, roof, counter, stock side and
// signature piece; wares = counter range + stock goods; emblem = the roof emblem; yard = the clutter beside it) and holds the caps.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STALLS, type PaletteName } from '@pixel-hotel/shared';
import { booth, BOOTHS, PLAIN_BOOTH } from './stallBooths3d.ts';
import { stallYardClutter } from './stallClutter3d.ts';
import { stallFinial } from './stallFinial3d.ts';
import { bake, bakeHide } from './squareBake.ts';
import { stallShelf } from './stallGoods3d.ts';
import { stallWares } from './stallWares3d.ts';

/** Triangles as the game draws them: after the bake (rounded boxes become plain boxes, faces on the ground are dropped). */
const tris = (build: (t: THREE.Object3D) => void): number => {
  const g = new THREE.Group();
  build(g);
  const b = bake(g);
  const n = (geo: THREE.BufferGeometry | null): number => (geo ? (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3 : 0);
  return Math.round(n(b.solid) + n(b.glow));
};

/** MARKET M1 caps (vault 'Markt opnieuw' 10): the body of a stall and its roof emblem. Signs: 4 atlas planes a stall (8 triangles). */
const BODY_CAP = 650;
const EMBLEM_CAP = 150;

describe('market: triangles per stall (M0)', () => {
  it('prints the table and holds the caps: body at most 650, roof emblem at most 150', () => {
    const rows: Record<string, Record<string, number>> = {};
    const sum = { body: 0, emblem: 0, wares: 0, yard: 0, all: 0 };
    for (const s of STALLS) {
      const body = tris((t) => booth(t, BOOTHS[s.id] ?? PLAIN_BOOTH, s.awning as PaletteName, false, s.dress?.awning ?? 'lean', s.dress?.cloth ?? 'stripe'));
      const wares = tris((t) => {
        stallShelf(t, s.id);
        stallWares(t, s.id, s.awning as PaletteName);
        bakeHide(t, 'down'); // as stalls3d.ts bakes them
      });
      const emblem = tris((t) => stallFinial(t, s.id));
      const yard = tris((t) => stallYardClutter(t, s));
      const all = body + emblem + wares + yard;
      rows[s.id] = { body, emblem, wares, yard, all };
      sum.body += body;
      sum.emblem += emblem;
      sum.wares += wares;
      sum.yard += yard;
      sum.all += all;
    }
    console.info('stall tris', JSON.stringify({ ...rows, SUM: sum }, null, 1));
    for (const s of STALLS) {
      expect(rows[s.id]!.body, `${s.id} body`).toBeLessThanOrEqual(BODY_CAP);
      expect(rows[s.id]!.emblem, `${s.id} roof emblem`).toBeLessThanOrEqual(EMBLEM_CAP);
    }
  });
});
