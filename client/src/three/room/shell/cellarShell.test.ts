// CELLAR 13 DEC (tavern look slice 4): the cellar shell never takes a cell (plan S2), keeps off the stair door and the front opening,
// grows a great cask per room level, stays cheap, and steps aside for wall items (S3). Headless: geometry only.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cellarCaskBeds, createRoom, doorX } from '@pixel-hotel/shared';
import { innDoorCells } from '../doorCells.ts';
import { buildCellarShell, CASK_D, cellarLayout, RIB_W } from './cellarShell.ts';
import { SHELL_DEPTH } from './shellKit.ts';

function cellar(level: 1 | 2 | 3) {
  const room = createRoom(5, 'cellar', level, 1, 'cellar_room');
  const w = room.w / 32;
  const h = room.h / 32;
  const cols = [...innDoorCells(room)].map((k) => k.split(',').map(Number)).filter(([, r]) => r === 0).map(([c]) => c!).sort((a, b) => a - b);
  const north: [number, number][] = cols.length ? [[cols[0]!, cols[cols.length - 1]! + 1]] : [];
  const dx = doorX(room) / 32;
  const south: [number, number][] = [[dx - 1, dx + 1]];
  return { w, h, north, south, lay: cellarLayout(w, h, level, north, south) };
}

function build(level: 1 | 2 | 3) {
  const c = cellar(level);
  const parts = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), south: new THREE.Group(), stat: new THREE.Group(), group: new THREE.Group() };
  for (const g of Object.values(parts)) if (g !== parts.group) parts.group.add(g);
  const shell = buildCellarShell(c.w, c.h, c.lay, parts);
  return { c, parts, shell };
}

const inside = (lo: number, hi: number, d: [number, number]): boolean => hi > d[0] + 1e-6 && lo < d[1] - 1e-6;

describe('CELLAR 13 DEC cellar shell', () => {
  it('a great cask per level, one rack, 5 candle niches, open arches for casks (16 x 12), a lantern by the stair; nothing in a door span', () => {
    for (const level of [1, 2, 3] as const) {
      const { lay, north, south } = cellar(level);
      expect(lay.bays.filter((b) => b.use === 'cask').length, `L${level} casks`).toBe(level);
      expect(lay.bays.filter((b) => b.use === 'rack').length).toBe(1);
      expect(lay.bays.filter((b) => b.use === 'niche' || b.use === 'rack').length, `L${level} niches`).toBe(5);
      // Every cask bed (shared) lies under an open arch, or under the ledger board by the stair; and every open arch has its two.
      const beds = cellarCaskBeds(createRoom(5, 'cellar', level, 1));
      const arches = lay.bays.filter((b) => b.use === 'alcove' || b.use === 'rack');
      expect(beds.length, `L${level} beds`).toBe(arches.length * 2);
      for (const [c, r] of beds) {
        const [wall, at] = r === 0 ? ['north', c] : [c === 0 ? 'west' : 'east', r];
        expect(arches.some((b) => b.wall === wall && at >= b.a - 0.05 && at + 1 <= b.b + 0.05), `L${level} bed ${c},${r}`).toBe(true);
      }
      expect(lay.lantern).not.toBeNull();
      for (const b of lay.bays) {
        if (b.use === 'cask') expect(b.b - b.a - RIB_W).toBeGreaterThanOrEqual(CASK_D);
        if (b.wall === 'north') for (const d of north) expect(inside(b.a, b.b, d), `L${level} bay in the stair door`).toBe(false);
      }
      for (const r of lay.ribs) {
        const ds = r.wall === 'north' ? north : r.wall === 'south' ? south : [];
        for (const d of ds) expect(inside(r.at - RIB_W / 2, r.at + RIB_W / 2, d), `L${level} rib in a door`).toBe(false);
      }
    }
  });

  it('no part stands more than SHELL_DEPTH into the room or above the wall top, except flat floor decals', () => {
    for (const level of [1, 2, 3] as const) {
      const { c, parts, shell } = build(level);
      shell.yields.finish(parts.group);
      shell.tips.finish(parts.group);
      parts.group.updateMatrixWorld(true);
      const room = new THREE.Box3(new THREE.Vector3(SHELL_DEPTH + 0.001, -1, SHELL_DEPTH + 0.001), new THREE.Vector3(c.w - SHELL_DEPTH - 0.001, 3, c.h - SHELL_DEPTH - 0.001));
      parts.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o === shell.pools) return;
        const b = new THREE.Box3().setFromObject(o);
        if (b.max.y <= 0.02) return; // floor decal (walkable)
        expect(b.max.y, `L${level} above the wall`).toBeLessThanOrEqual(2.31);
        // Merged batches span the whole room: check their vertices one by one.
        const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y <= 0.02) continue;
          expect(room.containsPoint(v), `L${level} ${o.name || o.type} at ${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`).toBe(false);
        }
      });
    }
  });

  it('stays cheap: at most 2 lights, a few thousand triangles', () => {
    for (const level of [1, 2, 3] as const) {
      const { parts, shell } = build(level);
      expect(shell.lights.length).toBeLessThanOrEqual(2);
      shell.yields.finish(parts.group);
      shell.tips.finish(parts.group);
      let tris = 0;
      parts.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const g = o.geometry as THREE.BufferGeometry;
          tris += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
        }
      });
      expect(tris, `L${level}`).toBeLessThan(9000);
    }
  });

  it('a wall item folds the props behind it away; they come back when it goes', () => {
    const { parts, shell } = build(1);
    shell.yields.finish(parts.group);
    const cask = cellar(1).lay.bays.find((b) => b.use === 'cask')!;
    const mid = (cask.a + cask.b) / 2;
    expect(shell.yields.yieldTo([{ minX: mid - 0.3, maxX: mid + 0.3, minY: 0.8, maxY: 1.4, minZ: 0, maxZ: 0.2 }])).toBeGreaterThan(0);
    expect(shell.yields.hiddenCount).toBeGreaterThan(0);
    shell.yields.yieldTo([]);
    expect(shell.yields.hiddenCount).toBe(0);
  });

  it('a tall keg rack folds the ledger board away (its live chalk must know); a loose cask fits under it', () => {
    const { parts, shell } = build(1);
    shell.yields.finish(parts.group);
    const at = shell.board!;
    const piece = (maxY: number) => ({ minX: at.x - 0.9, maxX: at.x + 0.9, minY: 0, maxY, minZ: 0.015, maxZ: 1.2, floor: true });
    expect(shell.yields.covered(at)).toBe(false);
    shell.yields.yieldTo([piece(1.33)]);
    expect(shell.yields.covered(at)).toBe(false);
    shell.yields.yieldTo([piece(2.17)]);
    expect(shell.yields.covered(at)).toBe(true);
  });
});
