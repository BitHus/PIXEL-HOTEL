// WT1 CRYPT PUDDLES (owner 7 Dec: water looks beautiful everywhere, the crypt too): a few still puddles of seep water on the crypt floor,
// in the game's ONE water look (fx/waterLook3d.ts, the cold 'crypt' tone: slate shallows, a near-black middle, warm glints; the torch
// point lights shine in them through the material's own sheen). A fixed scatter per floor (puddleSpots, pure), drawn only on SEEN
// floor cells, never under a prop, the stairs or the start. ONE instanced mesh (1 draw call, 24 triangles a puddle). Decor only: you
// walk through them, no rules.
import * as THREE from 'three';
import type { DungeonMap } from '@pixel-hotel/shared';
import { createWaterLook, tagWater, waterBlob, type WaterLook } from '../fx/waterLook3d.ts';
import { cellHash, floorCells, pillarCells } from './cryptLayout.ts';

/** Share of plain floor cells with a puddle (per mille), the most per floor, and the puddle size range (blocks across). */
export const CRYPT_PUDDLES = { perMille: 45, max: 24, min: 0.42, span: 0.3 } as const;

/** The most puddles a floor can hold (a flooded mood doubles the plain floor's max). */
export const PUDDLE_CAP = CRYPT_PUDDLES.max * 2;

export interface PuddleSpot {
  c: number;
  r: number;
  x: number;
  z: number;
  /** Half width (blocks); the depth is 0.7 of it. */
  s: number;
  yaw: number;
}

/** The floor's puddles: a fixed pick of plain floor cells (no decor, not the exit, not next to the start), a spot and a size per cell.
 *  Pure: the same map always gives the same puddles. */
export function puddleSpots(m: DungeonMap, start: { c: number; r: number } | null = null, mult = 1): PuddleSpot[] {
  // RT4 FLOOR MOODS: a flooded floor has more, a frozen one none (mult; at most PUDDLE_CAP, the mesh's size).
  const perMille = Math.round(CRYPT_PUDDLES.perMille * mult);
  const most = Math.min(PUDDLE_CAP, Math.round(CRYPT_PUDDLES.max * mult));
  const busy = new Set((m.decor ?? []).map((d) => d.r * m.cols + d.c));
  busy.add(m.exit.r * m.cols + m.exit.c);
  // CRYPT 18 DEC: none beside a free-standing pillar: a puddle just behind a stump peeked over its top as a grey hoop on the pillar.
  for (const k of pillarCells(m)) {
    const pc = k % m.cols;
    const pr = (k - pc) / m.cols;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) busy.add((pr + dr) * m.cols + pc + dc);
  }
  const out: PuddleSpot[] = [];
  for (const f of floorCells(m)) {
    if (out.length >= most) break;
    if (busy.has(f.r * m.cols + f.c)) continue;
    if (start && Math.abs(f.c - start.c) <= 1 && Math.abs(f.r - start.r) <= 1) continue;
    if (cellHash(f.c, f.r, 41) % 1000 >= perMille) continue;
    const s = (CRYPT_PUDDLES.min + ((cellHash(f.c, f.r, 42) % 100) / 100) * CRYPT_PUDDLES.span) / 2;
    const jx = ((cellHash(f.c, f.r, 43) % 100) / 100 - 0.5) * (1 - 2 * s) * 0.8;
    const jz = ((cellHash(f.c, f.r, 44) % 100) / 100 - 0.5) * (1 - 2 * s) * 0.8;
    out.push({ c: f.c, r: f.r, x: f.c + 0.5 + jx, z: f.r + 0.5 + jz, s, yaw: ((cellHash(f.c, f.r, 45) % 628) / 100) });
  }
  return out;
}

export class CryptPuddles3d {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: WaterLook;
  private spots: PuddleSpot[] = [];
  private key = -1;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(parent: THREE.Object3D) {
    // One unit blob (half sizes 1 x 0.7, an irregular rim); the instance scale sets its size, the shader scales the shore distance with it.
    const b = waterBlob(0, 0, 0, 1, 0.7, 12, 0.45, 5);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setAttribute('aShore', new THREE.Float32BufferAttribute(b.shore, 1));
    geo.setIndex(b.idx);
    this.look = createWaterLook(
      {
        key: 'puddle',
        vDecl: 'attribute float aShore;\nvarying float vShore;',
        vBody: '#ifdef USE_INSTANCING\n    vShore = aShore * length(instanceMatrix[0].xyz);\n    #else\n    vShore = aShore;\n    #endif',
        fDecl: 'varying float vShore;',
        // VISUAL 18 DEC: the shore distance runs 4x faster, so the white foam is a hairline wet edge, not a thick pale hoop round a small puddle.
        fBody: 'wShore = vShore * 4.0;\n    wDeep = clamp(vShore * 3.0, 0.0, 1.0);',
      },
      { tone: 'crypt' },
    );
    this.mesh = tagWater(new THREE.InstancedMesh(geo, this.look.material, PUDDLE_CAP));
    this.mesh.name = 'crypt-puddles';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.receiveShadow = true;
    parent.add(this.mesh);
  }

  /** A new floor: its puddle scatter (none shown until seen), only on cells that `fits` allows. */
  setFloor(m: DungeonMap, start: { c: number; r: number } | null, mult = 1, fits: (cell: number) => boolean = () => true): void {
    this.spots = puddleSpots(m, start, mult).filter((p) => fits(p.r * m.cols + p.c));
    this.key = -1;
    this.mesh.count = 0;
  }

  /** The seen set grew: show the puddles on seen cells. */
  refresh(seen: ReadonlySet<number>, cols: number): void {
    if (seen.size === this.key) return;
    this.key = seen.size;
    let n = 0;
    for (const p of this.spots) {
      if (!seen.has(p.r * cols + p.c)) continue;
      this.q.setFromAxisAngle(this.up, p.yaw);
      this.m.compose(this.v.set(p.x, 0.006, p.z), this.q, this.s.set(p.s, 1, p.s));
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(t: number, calm: boolean): void {
    this.look.setCalm(calm);
    this.look.update(t);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.look.dispose();
    this.mesh.removeFromParent();
  }
}
