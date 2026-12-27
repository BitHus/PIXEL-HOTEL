// TM6 / TM7 / TM9 TOWN CITY (docs/PLAN-TOWN-CITY.md): the client-side pure parts: the ground mesh with the canal cut out, the house
// boxes and chimneys, the block fade rule (a block is see-through only while one of its houses hides the avatar), the backdrop's haze.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, isCanalWater, isPaletteName, SQUARE_FOLK_MAX, SQUARE_H, SQUARE_W, squareArrival, STALLS, stallCells, TOWN, townFacades, waterRuns } from '@pixel-hotel/shared';
import { buildStall, STALL_MODELS } from './stallModels3d.ts';
import { canalHole, wheelPose, WATER_Y } from './townCanal3d.ts';
import { ARCH_FADE_AVATAR_CELLS, archFade, blockHides, FADE_OPACITY, followTownBlock, setTownAvatar, stepTownFade, townBlocks, type FadeBlock } from './townFade3d.ts';
import { townGroundGeometry } from './townGround3d.ts';
import { chimneyTop, facadeBox, houseBounds, houseFacade } from './townHouses3d.ts';
import { hazeAt, LAND_REACH, LAND_Y, townLandGeometry } from './townBackdrop3d.ts';
import { PROP_KINDS, washingLine } from './townProps3d.ts';
import { CANAL_SUB, canalSurface, createTownWater, FOUNTAIN_WATER, townWaterBuffer } from './townWater3d.ts';
import { IDLE_LOOK_MS, PAIR_CHAT_MS, PAIR_HEAR_PX, standerSeed } from './squareLife3d.ts';

const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
/** The camera's ground direction at the first view (yaw 45 degrees): it stands south-east of what it looks at. */
const SE = { x: Math.SQRT1_2, z: Math.SQRT1_2 };

describe('TM6 the ground', () => {
  it('is the town rectangle with the canal cut out: its area is every cell but the water, in few quads', () => {
    const g = townGroundGeometry(SQUARE_W, SQUARE_H, canalHole);
    const pos = g.getAttribute('position');
    let area = 0;
    for (let i = 0; i < pos.count; i += 3) {
      const [ax, az, bx, bz, cx, cz] = [pos.getX(i), pos.getZ(i), pos.getX(i + 1), pos.getZ(i + 1), pos.getX(i + 2), pos.getZ(i + 2)];
      area += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
      expect(pos.getY(i)).toBe(0);
    }
    const water = waterRuns().reduce((n, x) => n + x.n, 0);
    expect(water).toBeGreaterThan(50);
    expect(Math.round(area)).toBe(SQUARE_W * SQUARE_H - water);
    expect(tris(g)).toBeLessThan(260);
    // No ground vertex lies inside a water cell (the taps that hit the ground never land on water).
    for (let r = 0; r < SQUARE_H; r++) for (let c = 0; c < SQUARE_W; c++) if (isCanalWater(c, r)) expect(canalHole(c, r)).toBe(true);
    // UVs map the whole town once.
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBeCloseTo(pos.getX(i) / SQUARE_W);
      expect(uv.getY(i)).toBeCloseTo(1 - pos.getZ(i) / SQUARE_H);
    }
    expect(WATER_Y).toBeLessThan(-0.2);
  });

  it('the wheel turns in the water beside the mill, and every prop kind of the data has a builder', () => {
    const p = wheelPose()!;
    const wh = TOWN.canal!.wheel!;
    expect(isCanalWater(wh.col, wh.row)).toBe(true);
    expect(p.x - p.w / 2).toBeGreaterThanOrEqual(wh.col);
    expect(p.x + p.w / 2).toBeLessThanOrEqual(wh.col + 1);
    expect(p.y - p.r).toBeLessThan(WATER_Y); // the paddles dip in
    const mill = TOWN.buildings.find((b) => b.name === 'Mill house')!;
    expect(mill.col + mill.w).toBe(wh.col); // the mill's wall is the canal's edge
    for (const prop of TOWN.props) expect(PROP_KINDS, prop.kind).toContain(prop.kind);
  });
});

describe('TM6a the land', () => {
  it('runs far past the walls, lies just under the town, and hazes with distance', () => {
    const land = townLandGeometry(SQUARE_W, SQUARE_H, false);
    land.computeBoundingBox();
    const bb = land.boundingBox!;
    expect(bb.min.x).toBe(-LAND_REACH);
    expect(bb.max.z).toBe(SQUARE_H + LAND_REACH);
    expect(bb.max.y).toBeLessThan(0);
    expect(bb.min.y).toBeGreaterThan(-0.1);
    expect(LAND_Y).toBeLessThan(0);
    expect(hazeAt(0)).toBe(0);
    expect(hazeAt(30)).toBeGreaterThan(0.2);
    expect(hazeAt(LAND_REACH)).toBeGreaterThan(hazeAt(30));
    // The widest zoom (0.35: 40 cells of ground each way in depth, 36 sideways on 16:9) from a spot the camera may look at stays on it.
    expect(LAND_REACH).toBeGreaterThanOrEqual(40 + 2);
  });
});

describe('TM7 real houses', () => {
  const looks = townFacades();

  it('every house is a body with depth on its footprint, 1 to 3 floors high, under a roof; the tall ones stand north and west', () => {
    TOWN.buildings.forEach((b) => {
      const f = facadeBox(b);
      expect(f.w).toBeGreaterThan(b.w - 0.5);
      expect(f.d).toBeGreaterThan(b.d - 0.6);
      expect(f.ridgeY).toBeGreaterThan(f.wallH + 0.8);
      expect(f.ridgeY).toBeLessThan(f.wallH + 2.2); // the steepest pitch rises 2.15
      const box = houseBounds(b);
      expect(box.maxX - box.minX).toBeCloseTo(b.w - 0.1);
      expect(box.maxY).toBeGreaterThan(1.5);
    });
    const height = (floors: number): number => facadeBox(TOWN.buildings.find((b) => b.floors === floors && b.typeId !== 'town_tavern')!).wallH;
    expect(height(2)).toBeGreaterThan(height(1) + 0.8);
    expect(height(3)).toBeGreaterThan(height(2) + 1);
  });

  it('a house costs a few hundred triangles, its geometry stays on its footprint (eaves aside) and under 7 high', () => {
    let total = 0;
    TOWN.buildings.forEach((b, i) => {
      const g = new THREE.Group();
      houseFacade(g, b, looks[i]!, false);
      g.updateMatrixWorld(true);
      let n = 0;
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) n += tris((o as THREE.Mesh).geometry);
      });
      total += n;
      expect(n, b.name).toBeGreaterThan(120);
      expect(n, b.name).toBeLessThan(760); // owner 4 Dec: tiled courses, fascia, barge boards, a ridge cap, a chimney pot
      const bb = new THREE.Box3().setFromObject(g);
      expect(bb.min.x, b.name).toBeGreaterThan(b.col - 0.9);
      expect(bb.max.x, b.name).toBeLessThan(b.col + b.w + 0.9);
      expect(bb.min.z, b.name).toBeGreaterThan(b.row - 0.9);
      // SQ5: your tavern's flagstone doorstep reaches 2 cells out into the street (a ground plate; nothing stands there).
      expect(bb.max.z, b.name).toBeLessThan(b.row + b.d + (b.typeId === 'town_tavern' ? 2.05 : 0.9));
      expect(bb.max.y, b.name).toBeLessThan(7);
    });
    expect(total / TOWN.buildings.length).toBeLessThan(450); // 330 before the thick tiled roofs (owner 4 Dec)
  });

  it('deep snow adds a slab per slope; a chimney stands on its own roof', () => {
    const b = TOWN.buildings[0]!;
    const count = (snow: boolean): number => {
      const g = new THREE.Group();
      houseFacade(g, b, looks[0]!, snow);
      let n = 0;
      g.traverse((o) => void ((o as THREE.Mesh).isMesh && n++));
      return n;
    };
    expect(count(true)).toBeGreaterThanOrEqual(count(false) + 2);
    TOWN.buildings.forEach((x) => {
      const c = chimneyTop(x);
      expect(c.x).toBeGreaterThan(x.col);
      expect(c.x).toBeLessThan(x.col + x.w);
      expect(c.z).toBeGreaterThan(x.row);
      expect(c.z).toBeLessThan(x.row + x.d);
    });
  });
});

describe('TM7 the foreground fade', () => {
  const blocks = townBlocks(TOWN.buildings);

  it('every house is in exactly one block; blocks are small groups of neighbours', () => {
    expect([...blocks.values()].flat().sort((a, b) => a - b)).toEqual(TOWN.buildings.map((_b, i) => i));
    expect(blocks.size).toBeGreaterThanOrEqual(10);
    expect(blocks.size).toBeLessThanOrEqual(18);
    for (const list of blocks.values()) expect(list.length).toBeLessThanOrEqual(6);
  });

  it('a block is see-through only while one of its houses stands between the camera and the avatar', () => {
    const guard = TOWN.buildings.find((b) => b.name === 'Guard house')!;
    const boxes = [houseBounds(guard)];
    // The camera looks from the south-east: someone just north-west of the house is hidden by it ...
    const behind = { x: guard.col - 0.8, z: guard.row - 0.8 };
    expect(blockHides(false, boxes, behind, SE)).toBe(true);
    // ... someone south-east of it (in front) is not, nor someone far away, nor nobody.
    expect(blockHides(false, boxes, { x: guard.col + guard.w + 1, z: guard.row + guard.d + 1 }, SE)).toBe(false);
    expect(blockHides(false, boxes, { x: guard.col - 14, z: guard.row - 14 }, SE)).toBe(false);
    expect(blockHides(false, boxes, null, SE)).toBe(false);
    // Seen from the other side (the camera turned half round) the same spot is in front of the house.
    expect(blockHides(false, boxes, behind, { x: -SE.x, z: -SE.z })).toBe(false);
  });

  it('SQ2 ARCH ROOFS: at the arch arrival (looking north) the house blocks in front of you by the arch fade; behind you, far, or once you walked on they do not', () => {
    const a = squareArrival();
    const at = { x: a.x / BUILD_CELL, z: a.y / BUILD_CELL };
    const NORTH = { x: 0, z: 1 }; // the camera stands south of the avatar (yaw 0)
    const byBlock = townBlocks(TOWN.buildings);
    const fading = [...byBlock.entries()].filter(([, idx]) => archFade(false, idx.map((i) => houseBounds(TOWN.buildings[i]!)), at, at, NORTH)).map(([id]) => id);
    // The foreground roofs by the arch: at least two blocks, at most three, each with a house south of the arrival line.
    expect(fading.length).toBeGreaterThanOrEqual(2);
    expect(fading.length).toBeLessThanOrEqual(3);
    for (const id of fading) expect(byBlock.get(id)!.some((i) => TOWN.buildings[i]!.row + TOWN.buildings[i]!.d > at.z)).toBe(true);
    // Walked up Gate street: nothing fades for the arch any more.
    const up = { x: at.x, z: at.z - ARCH_FADE_AVATAR_CELLS - 1 };
    for (const [, idx] of byBlock) expect(archFade(false, idx.map((i) => houseBounds(TOWN.buildings[i]!)), up, at, NORTH)).toBe(false);
    // Nobody on the square: nothing.
    for (const [, idx] of byBlock) expect(archFade(false, idx.map((i) => houseBounds(TOWN.buildings[i]!)), null, at, NORTH)).toBe(false);
    // The camera turned half round (looking south): the arch houses are behind you, the plaza blocks are not near: nothing fades for the arch.
    const back = [...byBlock.values()].filter((idx) => archFade(false, idx.map((i) => houseBounds(TOWN.buildings[i]!)), at, at, { x: 0, z: -1 }));
    expect(back.length).toBeLessThan(fading.length);
  });

  it('the fade eases a hiding block down to FADE_OPACITY and back to solid, and never touches the others', () => {
    const mk = (id: string, b = TOWN.buildings.find((x) => x.name === 'Guard house')!): FadeBlock => {
      const material = new THREE.MeshStandardMaterial();
      return { id, mesh: new THREE.Mesh(new THREE.BufferGeometry(), material), material, boxes: [houseBounds(b)], v: 1, hiding: false };
    };
    const a = mk('a');
    const far = mk('far', TOWN.buildings.find((x) => x.name === 'Rope house')!);
    const guard = TOWN.buildings.find((b) => b.name === 'Guard house')!;
    setTownAvatar({ x: guard.col - 0.8, z: guard.row - 0.8 });
    for (let i = 0; i < 120; i++) stepTownFade([a, far], SE, 1 / 60);
    expect(a.v).toBeCloseTo(FADE_OPACITY);
    expect(a.material.transparent).toBe(true);
    expect(a.material.depthWrite).toBe(false);
    expect(a.mesh.visible).toBe(true);
    expect(far.v).toBe(1);
    expect(far.material.transparent).toBe(false);
    setTownAvatar(null);
    for (let i = 0; i < 120; i++) stepTownFade([a, far], SE, 1 / 60);
    expect(a.v).toBe(1);
    expect(a.material.transparent).toBe(false);
    expect(a.material.depthWrite).toBe(true);
  });
});

describe('TM10 people and street dressing', () => {
  it('standers: two talking pairs and at most four idlers, at most 12 dolls with the walkers, spread over the districts', () => {
    const pairs = TOWN.standers.filter((s) => s.cells.length === 2);
    const idlers = TOWN.standers.filter((s) => s.cells.length === 1);
    expect(pairs.length).toBe(2);
    expect(idlers.length).toBeGreaterThanOrEqual(1);
    expect(idlers.length).toBeLessThanOrEqual(4);
    expect(TOWN.standers.reduce((n, s) => n + s.cells.length, 0) + SQUARE_FOLK_MAX).toBeLessThanOrEqual(12);
    expect(new Set(TOWN.standers.map((s) => s.id)).size).toBe(TOWN.standers.length);
    // No two groups share a phone window: they stand at least 10 cells apart.
    TOWN.standers.forEach((a, i) => TOWN.standers.slice(i + 1).forEach((b) => expect(Math.hypot(a.cells[0]![0] - b.cells[0]![0], a.cells[0]![1] - b.cells[0]![1]), `${a.id} x ${b.id}`).toBeGreaterThan(10)));
  });

  it('a stander keeps its look and rhythm (a stable seed); pairs chat every 12 to 20 s, idlers look round every 5 to 9 s', () => {
    expect(standerSeed('plaza_pair', 0)).toBe(standerSeed('plaza_pair', 0));
    expect(standerSeed('plaza_pair', 0)).not.toBe(standerSeed('plaza_pair', 1));
    expect(PAIR_CHAT_MS[0]).toBeGreaterThanOrEqual(12_000);
    expect(PAIR_CHAT_MS[1]).toBeLessThanOrEqual(20_000);
    expect(IDLE_LOOK_MS[0]).toBeGreaterThanOrEqual(5_000);
    expect(PAIR_HEAR_PX).toBeGreaterThan(8 * 32);
  });

  it('washing lines hang between houses above head height, with cloths; none crosses a stall', () => {
    expect(TOWN.lines.length).toBeGreaterThanOrEqual(3);
    TOWN.lines.forEach((l, i) => {
      const len = Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]);
      expect(len).toBeGreaterThan(1.5);
      expect(len).toBeLessThan(5.5);
      const g = new THREE.Group();
      washingLine(g, l, i);
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(g);
      expect(bb.min.y, `line ${i}`).toBeGreaterThan(1.75); // above a doll's head
      expect(bb.max.y).toBeLessThan(3);
      let cloths = 0;
      g.traverse((o) => void ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry' && cloths++));
      expect(cloths).toBeGreaterThanOrEqual(2);
      for (const s of STALLS) expect(l.from[0] >= s.cell.c + stallCells(s).w || l.to[0] < s.cell.c || Math.min(l.from[1], l.to[1]) > s.cell.r + stallCells(s).d || Math.max(l.from[1], l.to[1]) < s.cell.r, s.id).toBe(true);
    });
  });
});

describe('owner 4 Dec: every stall is its own booth', () => {
  it('every stall has a model of its own', () => {
    expect(Object.keys(STALL_MODELS).sort()).toEqual(STALLS.map((s) => s.id).sort());
  });

  it('every place stays on its own cells (roof edges reach a little over) and has its own height', () => {
    const heights: number[] = [];
    for (const s of STALLS) {
      const { w, d } = stallCells(s);
      const g = new THREE.Group();
      buildStall(g, s.id);
      g.updateMatrixWorld(true);
      const all = new THREE.Box3().setFromObject(g);
      heights.push(Math.round(all.max.y * 10) / 10);
      g.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        const bb = new THREE.Box3().setFromObject(o);
        // What stands lower than a head keeps to the blocked cells: nobody walks through a crate. A roof may reach out over the street.
        // The boat's plank and its mooring post stand on the quay beside it.
        const over = bb.min.y > 1.1 ? 0.6 : s.afloat ? 0.9 : 0.32; // a wagon's shafts
        expect(bb.min.x, s.id).toBeGreaterThanOrEqual(-over);
        expect(bb.max.x, s.id).toBeLessThanOrEqual(w + over);
        expect(bb.min.z, s.id).toBeGreaterThanOrEqual(-over);
        expect(bb.max.z, s.id).toBeLessThanOrEqual(d + over);
      });
    }
    // Silhouettes differ in height too: at least five different tops among the eleven.
    expect(new Set(heights).size).toBeGreaterThanOrEqual(5);
  });
});
