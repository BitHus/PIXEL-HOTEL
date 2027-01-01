// TM6 / TM7 / TM9 TOWN CITY (docs/PLAN-TOWN-CITY.md): the client-side pure parts: the ground mesh with the canal cut out, the house
// boxes and chimneys, the block fade rule (a block is see-through only while one of its houses hides the avatar), the backdrop's haze.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { setGuideTarget } from '../core/worldMarkStore.ts';
import { BUILD_CELL, isCanalWater, isPaletteName, SQUARE_FOLK_MAX, SQUARE_H, SQUARE_W, squareArrival, STALLS, STALL_W, stallYard, TOWN, townFacades, waterRuns } from '@pixel-hotel/shared';
import { awning, AWNING_CLOTHS, AWNING_EDGE, AWNING_FRONT, AWNING_SHAPES, awningProfile } from './stallAwning3d.ts';
import { buildStall, STALL_MODELS } from './stallModels3d.ts';
import { canalHole, wheelPose, WATER_Y } from './townCanal3d.ts';
import { blockHides, FADE_OPACITY, followTownBlock, setTownAvatar, stepTownFade, townBlocks, type FadeBlock } from './townFade3d.ts';
import { townGroundGeometry } from './townGround3d.ts';
import { PAT } from '../nature/paint3d.ts';
import { chimneyTop, facadeBox, houseBounds, houseFacade } from './townHouses3d.ts';
import { hazeAt, LAND_REACH, LAND_Y, townLandGeometry } from './townBackdrop3d.ts';
import { PROP_KINDS } from './townProps3d.ts';
import { WASH_TOP, washingLine } from './washing3d.ts';
import { CANAL_SUB, canalSurface, createTownWater, FOUNTAIN_WATER, townWaterBuffer } from './townWater3d.ts';
import { COUNTER_BACK, COUNTER_FRONT, COUNTER_H, SELLER_CLEAR, SELLER_STEP } from './stallBooths3d.ts';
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

  it('deep snow lies over the ridge as one soft thick skin (27 Dec); a chimney stands on its own roof', () => {
    const b = TOWN.buildings[0]!;
    const skins = (snow: boolean): THREE.Mesh[] => {
      const g = new THREE.Group();
      houseFacade(g, b, looks[0]!, snow);
      const out: THREE.Mesh[] = [];
      g.traverse((o) => void ((o as THREE.Mesh).isMesh && o.userData.pat === PAT.snow && out.push(o as THREE.Mesh)));
      return out;
    };
    expect(skins(false)).toEqual([]);
    const [roof] = skins(true);
    // It covers both slopes, looks up, and is really thick (never a flat sheet again).
    const box = new THREE.Box3().setFromObject(roof!, true);
    expect(box.max.z - box.min.z).toBeGreaterThan(b.d * 0.7);
    const nor = roof!.geometry.getAttribute('normal');
    const ups = new Set<number>();
    for (let i = 0; i < nor.count; i++) ups.add(Math.round(nor.getY(i) * 10));
    expect(Math.min(...ups)).toBeGreaterThan(-3);
    expect(ups.size).toBeGreaterThan(5);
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

  it('neither a guide behind a house nor arrival at the arch fades a clear sightline', () => {
    const a = squareArrival();
    const at = { x: a.x / BUILD_CELL, z: a.y / BUILD_CELL };
    const material = new THREE.MeshStandardMaterial();
    const box = { minX: at.x + 2, maxX: at.x + 4, minZ: at.z + 1, maxZ: at.z + 3, minY: 0, maxY: 5 };
    const house = { id: 'side', mesh: new THREE.Mesh(new THREE.BufferGeometry(), material), material, boxes: [box], v: 1, hiding: false };
    setTownAvatar(at);
    setGuideTarget({ x: at.x + 3, y: 0, z: at.z });
    try {
      stepTownFade([house], { x: 0, z: 1 }, 1);
      expect(house.v).toBe(1);
    } finally {
      setTownAvatar(null);
      setGuideTarget(null);
    }
  });

  it('detects even a tiny step or turn behind a wall and holds the fade at its edge', () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 2, 1, 0, 2, 0, 5, 2], 3));
    const material = new THREE.MeshStandardMaterial();
    const boxes = [{ minX: 0, maxX: 1, minY: 0, maxY: 5, minZ: 2, maxZ: 3 }];
    const houses = [{ id: 'wall', material, mesh: new THREE.Mesh(geo, material), boxes,
      range: { start: 0, count: 3 }, v: 1, hiding: false }];
    function opacity(x: number, angle = 0): number {
      setTownAvatar({ x, z: 0 });
      stepTownFade(houses, { x: Math.sin(angle), z: Math.cos(angle) }, 1);
      return material.opacity;
    }
    try {
      expect(opacity(-0.01)).toBe(1);
      expect(opacity(0.01)).toBe(FADE_OPACITY);
      expect(opacity(-0.06)).toBe(FADE_OPACITY);
      expect(opacity(-0.2)).toBe(1);
      expect(opacity(-0.01)).toBe(1);
      expect(opacity(-0.01, 0.008)).toBe(FADE_OPACITY);
    } finally {
      setTownAvatar(null);
    }
  });

  it('only fades the actual obstruction within one baked block and rejoins it on turning away', () => {
    const geo = new THREE.BufferGeometry();
    // Both bounds cross the ray. Only the first wall has triangles there.
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -1, 0, 2, 1, 0, 2, 0, 5, 2,
      0.4, 0, 2, 1, 0, 2, 0.7, 5, 2,
    ], 3));
    geo.addGroup(0, 6, 0);
    const materials = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()];
    const mesh = new THREE.Mesh(geo, materials);
    const boxes = [{ minX: -1, maxX: 1, minY: 0, maxY: 5, minZ: 2, maxZ: 3 }];
    const houses = materials.map((material, i) => ({
      id: 'east_n', material, mesh, boxes, range: { start: 3 * i, count: 3 }, v: 1, hiding: false,
    }));
    setTownAvatar({ x: 0, z: 0 });
    try {
      stepTownFade(houses, { x: 0, z: 1 }, 1);
      expect(materials.map((m) => m.opacity)).toEqual([FADE_OPACITY, 1]);
      expect(geo.groups.map((g) => g.materialIndex)).toEqual([0, 1]);
      stepTownFade(houses, { x: 0, z: -1 }, 1);
      expect(geo.groups).toEqual([{ start: 0, count: 6, materialIndex: 0 }]);
      expect(materials.every((m) => !m.transparent)).toBe(true);
    } finally {
      setTownAvatar(null);
    }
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

describe('TM8 stall dressing', () => {
  it('every stall has a known awning shape and cloth word (all four shapes are used) and most have a yard column', () => {
    for (const s of STALLS) {
      expect(s.dress, s.id).toBeDefined();
      expect(AWNING_SHAPES, s.id).toContain(s.dress!.awning);
      expect(AWNING_CLOTHS, s.id).toContain(s.dress!.cloth);
    }
    expect(new Set(STALLS.map((s) => s.dress!.awning)).size).toBe(AWNING_SHAPES.length);
    expect(new Set(STALLS.map((s) => s.dress!.cloth)).size).toBe(AWNING_CLOTHS.length);
    expect(STALLS.filter((s) => stallYard(s)).length).toBeGreaterThanOrEqual(8);
  });

  it('every shape covers the back row only and ends in the same front edge (signs, garlands and snow caps line up)', () => {
    for (const shape of AWNING_SHAPES)
      for (let i = 0; i < 6; i++) {
        const pts = awningProfile(shape, i, 6);
        const last = pts[pts.length - 1]!;
        expect(last[0]).toBeCloseTo(AWNING_EDGE + 0.07);
        expect(last[1]).toBe(AWNING_FRONT);
        for (const [z, y] of pts) {
          expect(z).toBeLessThanOrEqual(AWNING_EDGE + 0.08); // never over the seller (who stands at z 1.02)
          expect(y).toBeGreaterThanOrEqual(AWNING_FRONT); // never lower than a head
        }
      }
  });

  it('an open stall stays inside its cells and its yard column (roof edges and the signs may reach a little over)', () => {
    for (const s of STALLS) {
      const g = new THREE.Group();
      buildStall(g, s.id);
      g.updateMatrixWorld(true);
      // What stands on the ground (lower than a head) keeps to the blocked cells: nobody walks through a crate or a pot.
      g.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        const bb = new THREE.Box3().setFromObject(o);
        if (bb.min.y > 1.1) return;
        expect(bb.min.x, s.id).toBeGreaterThanOrEqual(s.dress?.yard === 'left' ? -1.02 : -0.32);
        expect(bb.max.x, s.id).toBeLessThanOrEqual(s.dress?.yard === 'right' ? 4.02 : 3.25);
        expect(bb.max.z, s.id).toBeLessThan(2.16);
        expect(bb.min.z, s.id).toBeGreaterThan(-0.35);
      });
    }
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

  it('washing lines hang between posts that stand on the ground, the wash pegged to the rope; none crosses a stall', () => {
    expect(TOWN.lines.length).toBeGreaterThanOrEqual(3);
    TOWN.lines.forEach((l, i) => {
      const len = Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]);
      expect(len).toBeGreaterThan(1.5);
      expect(len).toBeLessThan(5.5);
      const g = new THREE.Group();
      washingLine(g, l, i);
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(g);
      expect(bb.min.y, `line ${i} stands`).toBeLessThanOrEqual(0); // 29 DEC (owner): nothing floats, the posts are in the ground
      expect(bb.max.y).toBeLessThan(3);
      let cloths = 0;
      g.traverse((o) => {
        if (o.name !== 'cloth') return;
        cloths++;
        // Every piece hangs from the rope (its top at the rope, or a sleeve's just under it) and clear of the garden under it.
        const b = new THREE.Box3().setFromObject(o);
        expect(b.max.y, `line ${i}`).toBeGreaterThan(WASH_TOP - 0.35);
        expect(b.min.y, `line ${i}`).toBeGreaterThan(0.8);
      });
      expect(cloths).toBeGreaterThanOrEqual(2);
      // It stands in a kitchen garden, where nobody walks: low washing in a street would hang through the dolls.
      const inGarden = ([x, z]: readonly [number, number]): boolean => TOWN.props.some((q) => q.kind === 'garden' && x > q.col && x < q.col + (q.w ?? 1) && z > q.row && z < q.row + (q.d ?? 1));
      expect(inGarden(l.from) && inGarden(l.to), `line ${i} in a garden`).toBe(true);
      for (const s of STALLS) expect(l.from[0] > s.cell.c + 3 || l.to[0] < s.cell.c || Math.min(l.from[1], l.to[1]) > s.cell.r + 2 || Math.max(l.from[1], l.to[1]) < s.cell.r, s.id).toBe(true);
    });
  });
});

describe('owner 4 Dec: every stall is its own booth', () => {
  it('every stall has a model of its own', () => {
    expect(Object.keys(STALL_MODELS).sort()).toEqual(STALLS.map((s) => s.id).sort());
  });

  it('every booth keeps the counter top, stays on its footprint (a wagon bar and side drapes may reach a little out), leaves the seller gap free and rises to its own height', () => {
    const heights: number[] = [];
    for (const s of STALLS) {
      const g = new THREE.Group();
      buildStall(g, s.id);
      g.updateMatrixWorld(true);
      const all = new THREE.Box3().setFromObject(g);
      expect(all.min.x, s.id).toBeGreaterThan(-1.05);
      expect(all.max.x, s.id).toBeLessThan(STALL_W + 1.05);
      expect(all.min.z, s.id).toBeGreaterThan(-0.5);
      expect(all.max.z, s.id).toBeLessThan(2.2);
      heights.push(Math.round(all.max.y * 10) / 10);
      let top = false;
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const bb = new THREE.Box3().setFromObject(m);
        const c = bb.getCenter(new THREE.Vector3());
        // A piece with its middle in the seller's gap would stand in the seller (the roof and what hangs high above do not count;
        // MARKET M1: nor does the low step the seller stands ON).
        if (bb.max.y <= SELLER_STEP + 0.01) return;
        if (c.x > SELLER_CLEAR.x0 && c.x < SELLER_CLEAR.x1 && c.z > SELLER_CLEAR.z0 + 0.12 && c.z < SELLER_CLEAR.z1 - 0.12) expect(bb.min.y, `${s.id} piece in the seller gap`).toBeGreaterThan(1.9);
        if (Math.abs(bb.max.y - COUNTER_H) < 0.05 && bb.min.z > COUNTER_BACK - 0.06 && bb.max.z < COUNTER_FRONT + 0.06 && bb.max.x - bb.min.x > 1) top = true;
      });
      expect(top, `${s.id} counter top`).toBe(true);
    }
    // Silhouettes differ in height too: at least five different tops among the eleven.
    expect(new Set(heights).size).toBeGreaterThanOrEqual(5);
  });
});

describe('owner 4 Dec: real water', () => {
  it('the canal surface is CANAL_SUB^2 quads per open water cell (WT2), under the quay edge, with a smooth bank distance; decks are not water', () => {
    const buf = canalSurface(WATER_Y + 0.1);
    let open = 0;
    for (let r = 0; r < SQUARE_H; r++) for (let c = 0; c < SQUARE_W; c++) if (canalHole(c, r)) open++;
    expect(open).toBeGreaterThan(40);
    const n = CANAL_SUB;
    expect(buf.idx.length).toBe(open * n * n * 6);
    expect(buf.pos.length).toBe(open * (n + 1) * (n + 1) * 3);
    for (let i = 1; i < buf.pos.length; i += 3) expect(buf.pos[i]).toBeLessThan(0);
    const banks = buf.water.filter((_v, i) => i % 2 === 0);
    expect(banks.some((v) => v === 0)).toBe(true);
    expect(banks.some((v) => v >= 0.99)).toBe(true);
    expect(banks.every((v) => v >= 0 && v <= 3)).toBe(true);
  });

  it('SQ1: the fountain adds a basin, two bowls, falls from both bowls, four jets, a sparkle ring and coins; the whole is ONE animated mesh, and ice (no mesh) in a snowy festival is the caller\'s choice', () => {
    const F = FOUNTAIN_WATER;
    const canal = townWaterBuffer(null);
    const all = townWaterBuffer({ x: 24, z: 19 });
    const kinds = all.water.filter((_v, i) => i % 2 === 1);
    // Curtains and jets (kind 1): SQ 13 DEC two full curtains (segs x (rows + 1) points, topSegs x rows), 2 x 5 points a jet (4 segments).
    expect(kinds.filter((v) => v === 1).length).toBe(F.segs * (F.rows + 1) + F.topSegs * F.rows + F.jets * 10);
    expect(kinds.filter((v) => v === 2).length).toBe(24 + 20);
    expect(kinds.filter((v) => v === 3).length).toBe(F.coins * 4);
    // Triangles: discs 12 + 12 + 10, curtains 2 a quad, jets 8 each, two sparkle rings, coins 2 each (the mesh stays tiny).
    const tris = 12 + 12 + 10 + 2 * (F.segs * F.rows + F.topSegs * (F.rows - 1)) + F.jets * 8 + 24 + 20 + F.coins * 2;
    expect(all.idx.length / 3 - canal.idx.length / 3).toBe(tris);
    expect(tris).toBeLessThan(260);
    expect(F.bowlY).toBeGreaterThan(F.basinY + 0.5);
    expect(F.topY).toBeGreaterThan(F.bowlY + 0.5);
    // The jets start inside the basin and land outside the big curtain's foot; the top bowl (and its curtain's foot) sits inside the big
    // bowl's water, and the statue's drum leaves an open water ring in the top bowl.
    expect(F.jetFrom).toBeLessThan(F.basinR);
    expect(F.jetTo).toBeGreaterThan(F.bowlR + F.lip + F.curtainGap + F.flare);
    expect(F.topR + F.topLip + F.curtainGap + F.topFlare).toBeLessThan(F.bowlR);
    expect(F.topR - F.drumR).toBeGreaterThan(0.25);
    // A curtain's points carry 1 + the drop share (the town material softens it toward the foot); plain surfaces stay under 1 at the lip.
    const shares = all.water.filter((_v, i) => i % 2 === 0 && all.water[i + 1] === 1 && all.water[i]! >= 1);
    expect(shares.length).toBe(F.segs * (F.rows + 1) + F.topSegs * F.rows);
    expect(Math.min(...shares)).toBe(1);
    expect(Math.max(...shares)).toBe(2);
    // Every fountain point stays inside the fountain's 6 x 6 footprint (3 cells from its middle) and above the ground.
    for (let i = canal.pos.length; i < all.pos.length; i += 3) {
      expect(Math.hypot(all.pos[i]! - 24, all.pos[i + 2]! - 19)).toBeLessThan(2.95);
      expect(all.pos[i + 1]!).toBeGreaterThan(0.3);
    }
    const w = createTownWater({ x: 24, z: 19 })!;
    expect(w.mesh.name).toBe('town-water');
    expect((w.mesh.material as THREE.Material).transparent).toBe(true);
    w.update(3);
    w.dispose();
  });
});

describe('what hangs on a house fades with it', () => {
  it('the glow stretch and a follower board go see-through with the block and come back', () => {
    const material = new THREE.MeshStandardMaterial();
    const board = new THREE.MeshStandardMaterial();
    const gone = new THREE.BufferAttribute(new Float32Array(6), 1);
    const at = { x: 5, z: 5 };
    const box = { minX: 3, maxX: 7, minY: 0, maxY: 4, minZ: 6, maxZ: 8 };
    const blocks = [{ id: 'a', mesh: new THREE.Mesh(new THREE.BufferGeometry(), material), material, boxes: [box], v: 1, hiding: false, glow: { gone, start: 3, count: 3 } }];
    const undo = followTownBlock({ block: 'a', mesh: new THREE.Mesh(new THREE.BufferGeometry(), board), material: board });
    setTownAvatar(at);
    for (let i = 0; i < 100; i++) stepTownFade(blocks, { x: 0, z: 1 }, 0.1);
    expect(board.opacity).toBe(FADE_OPACITY);
    expect(gone.array[2]).toBe(0);
    expect(gone.array[3]).toBeCloseTo(1.001 - FADE_OPACITY);
    setTownAvatar(null);
    for (let i = 0; i < 100; i++) stepTownFade(blocks, { x: 0, z: 1 }, 0.1);
    expect(board.opacity).toBe(1);
    expect(gone.array[3]).toBeCloseTo(0.001);
    undo();
  });
});
