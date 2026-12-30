// EVERY RUN ANOTHER MINE (26 Dec): the lakes of a cave floor (dig.water, cavePlans.ts): still water a step below the floor in the game's one
// water look (fx/waterLook3d.ts), rock banks down to the bed, and stones along the shore so no edge runs dead straight. Two draw calls on
// a floor with water, none without. Only the shown water is built. Draws only: to the rules water is a wall.
import * as THREE from 'three';
import type { DungeonRun } from '@pixel-hotel/shared';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { toneHex, type MineBandLook } from './mineBand.ts';
import { cellHash, waterCells } from './mineLayout.ts';
import { mist } from './mineMist3d.ts';

/** The surface and the bed under the floor (world units). */
export const WATER_SURFACE = -0.17;
export const WATER_BED = -0.55;
const SUB = 2;
const SHORE_CAP = 2;
/** How far (cells) the water runs on under the rock past the shown lake: boulders are round, so between them the bare bed showed as a purple zigzag. */
const UNDER_ROCK = 2;

/** The distance from a point to the nearest cell that is no water (capped). */
export function shoreAt(x: number, z: number, wet: (c: number, r: number) => boolean): number {
  let best = SHORE_CAP;
  for (let r = Math.floor(z) - SHORE_CAP; r <= Math.floor(z) + SHORE_CAP; r++) {
    for (let c = Math.floor(x) - SHORE_CAP; c <= Math.floor(x) + SHORE_CAP; c++) {
      if (wet(c, r)) continue;
      best = Math.min(best, Math.hypot(Math.max(c - x, 0, x - (c + 1)), Math.max(r - z, 0, z - (r + 1))));
    }
  }
  return best;
}

const stone = ((): readonly number[][] => {
  const p = new THREE.DodecahedronGeometry(1, 0).attributes.position!;
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
})();

export class MineWater3d {
  private readonly look = createWaterLook(
    { key: 'mine', vDecl: 'attribute float aShore;\nvarying float vShore;', vBody: 'vShore = aShore;', fDecl: 'varying float vShore;', fBody: 'wShore = vShore;\n    wDeep = smoothstep(0.0, 1.6, vShore);' },
    { tone: 'land', foam: 0.12 }, // the breathing line swings 0.05 and must stay over 0.03, or it fills whole stripes
  );
  private readonly bankMat = mist(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), 0.85);
  private readonly surface = tagWater(new THREE.Mesh(new THREE.BufferGeometry(), mist(this.look.material, 0.6)));
  private readonly bank = new THREE.Mesh(new THREE.BufferGeometry(), this.bankMat);
  private readonly rock = new THREE.Color();
  /** The water cells built now (null = none yet on this floor: also a floor whose water is out of sight clears the lake before it). */
  private built: string | null = null;

  constructor(parent: THREE.Object3D) {
    this.surface.name = 'mine-water';
    this.surface.renderOrder = 1;
    // The clock runs with the frame it is drawn in.
    this.surface.onBeforeRender = () => this.look.update(performance.now() / 1000);
    parent.add(this.surface, this.bank);
  }

  setFloor(run: DungeonRun, band: MineBandLook): void {
    this.rock.set(toneHex(band.rock));
    this.built = null;
    this.surface.visible = this.bank.visible = waterCells(run).size > 0;
  }

  /** Builds the shown water (again only when other cells show). */
  show(run: DungeonRun, seen: ReadonlySet<number>): void {
    const all = waterCells(run);
    if (all.size === 0) return;
    const { cols } = run.map;
    const shown = (cell: number): boolean => {
      for (let r = -UNDER_ROCK; r <= UNDER_ROCK; r++) {
        for (let c = Math.max(-UNDER_ROCK, -(cell % cols)); c <= Math.min(UNDER_ROCK, cols - 1 - (cell % cols)); c++) {
          const n = cell + r * cols + c;
          if (seen.has(n) && all.has(n)) return true;
        }
      }
      return false;
    };
    const cells = [...all].filter((c) => seen.has(c) || shown(c));
    const key = cells.join();
    if (key === this.built) return;
    this.built = key;
    const wet = (c: number, r: number): boolean => c >= 0 && c < cols && all.has(r * cols + c);
    const pos: number[] = [];
    const shore: number[] = [];
    const idx: number[] = [];
    const bank: number[] = [];
    const tint: number[] = [];
    const c = new THREE.Color();
    const tri = (pts: readonly (readonly number[])[], k: number): void => {
      c.copy(this.rock).multiplyScalar(k);
      for (const p of pts) {
        bank.push(p[0]!, p[1]!, p[2]!);
        tint.push(c.r, c.g, c.b);
      }
    };
    for (const cell of cells) {
      const x = cell % cols;
      const z = Math.floor(cell / cols);
      const b = pos.length / 3;
      for (let j = 0; j <= SUB; j++) {
        for (let i = 0; i <= SUB; i++) {
          pos.push(x + i / SUB, WATER_SURFACE, z + j / SUB);
          shore.push(shoreAt(x + i / SUB, z + j / SUB, wet));
        }
      }
      for (let j = 0; j < SUB; j++) {
        for (let i = 0; i < SUB; i++) {
          const a = b + j * (SUB + 1) + i;
          idx.push(a, a + SUB + 1, a + SUB + 2, a, a + SUB + 2, a + 1);
        }
      }
      // A bank and a stone or two on every side that is land. Points run so the face looks at the water.
      const sides = [[x, z, x + 1, z, 0, -1], [x + 1, z + 1, x, z + 1, 0, 1], [x, z + 1, x, z, -1, 0], [x + 1, z, x + 1, z + 1, 1, 0]] as const;
      sides.forEach(([x0, z0, x1, z1, dc, dr], s) => {
        if (wet(x + dc, z + dr)) return;
        const [A, B, C, D] = [[x0, -0.03, z0], [x1, -0.03, z1], [x1, WATER_BED, z1], [x0, WATER_BED, z0]];
        tri([A!, C!, B!], 0.62);
        tri([A!, D!, C!], 0.62);
        const n = cellHash(cell, 71 + s) < 0.45 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const h = (salt: number): number => cellHash(cell, salt + s * 7 + k * 31);
          const at = (k + 0.2 + h(80) * 0.6) / n;
          const size = 0.13 + h(81) * 0.15;
          const [px, pz] = [x0 + (x1 - x0) * at - dc * 0.05, z0 + (z1 - z0) * at - dr * 0.05];
          const [cos, sin] = [Math.cos(h(82) * 6), Math.sin(h(82) * 6)];
          const shade = 0.8 + h(83) * 0.4;
          for (let i = 0; i < stone.length; i += 3) tri(stone.slice(i, i + 3).map(([sx, sy, sz]) => [px + (sx! * cos - sz! * sin) * size * 1.25, -0.07 + sy! * size * 0.8, pz + (sx! * sin + sz! * cos) * size]), shade);
        }
      });
    }
    const g = this.surface.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const bg = this.bank.geometry;
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bank, 3));
    bg.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    bg.computeVertexNormals();
    bg.computeBoundingSphere();
  }
}
