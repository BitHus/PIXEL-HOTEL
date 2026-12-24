// THE PARK'S OWN PIECES (24 Dec 2026, park and wood became one place): the stone town gate in the east, the summerhouse where the paths meet,
// the camp fire with its log seats, the crooked golden tree at the end of the road and the ring of mushrooms in the hidden glade. All go into
// ONE merged vertex-colour mesh (woodsScene.ts), so they cost one draw call and open where they hide the avatar. Where they stand and what
// they block: shared/data/woods.json. Models only, no rules.
import * as THREE from 'three';
import { PARK_RESTS, WOODS } from '@pixel-hotel/shared';
import { BARK, crown, leafTone, trunk } from '../nature/foliage.ts';
import { type TriMesh, woodHash } from '../outdoors/woodlandKit.ts';
import { addBoulder, mixCol, mushroomGeometry, pushGeo } from './woodsModels.ts';

const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, yaw = 0, pitch = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz));

const STONE = [mixCol('slate', 'steel', 0.55), mixCol('steel', 'silver', 0.35), mixCol('silver', 'cream', 0.3)] as const;
const WOOD = [mixCol('walnut', 'oak', 0.35), mixCol('oak', 'tan', 0.25), mixCol('oak', 'tan', 0.6)] as const;
const TILE = [mixCol('crimson', 'walnut', 0.5), mixCol('crimson', 'walnut', 0.38), mixCol('crimson', 'oak', 0.45)] as const;
const pick = <T>(list: readonly T[], a: number, b: number, c = 0): T => list[Math.floor(woodHash(a, b, c) * list.length) % list.length]!;

/** Where the gate's lanterns stand (on the two pillars). */
export const GATE_TOP = 1.72;
export const gatePillars = (): readonly { x: number; z: number }[] => {
  const e = WOODS.exits.town;
  return [{ x: e.c + 0.5, z: e.r - 0.5 }, { x: e.c + 0.5, z: e.r + e.h + 0.5 }];
};

/** The town gate: two coursed stone pillars with a wide cap, each with a low wall that runs off into the bushes. */
function gate(t: TriMesh): void {
  const slab = new THREE.BoxGeometry(1, 1, 1);
  gatePillars().forEach((p, n) => {
    pushGeo(t, slab, at(p.x, 0.1, p.z, 0.92, 0.24, 0.92), STONE[0]);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) {
      // Four stones a course round the pillar, every course turned a corner.
      const [dx, dz] = [[-0.19, -0.13], [0.13, -0.19], [0.19, 0.13], [-0.13, 0.19]][k]!;
      const long = (k + r) % 2 === 0;
      pushGeo(t, slab, at(p.x + (r % 2 ? dx! : dz!), 0.35 + r * 0.26, p.z + (r % 2 ? dz! : dx!), long ? 0.44 : 0.36, 0.25, long ? 0.36 : 0.44), pick(STONE, r, k, n + 3));
    }
    pushGeo(t, slab, at(p.x, 0.95, p.z, 0.58, 1.4, 0.58), STONE[0]);
    pushGeo(t, slab, at(p.x, 1.63, p.z, 0.88, 0.14, 0.88), STONE[2]);
    const out = n ? 1 : -1;
    for (let k = 0; k < 3; k++) for (let r = 0; r < 2; r++)
      pushGeo(t, slab, at(p.x, 0.14 + r * 0.25, p.z + out * (0.64 + k * 0.48 + (r ? 0.1 : 0)), 0.38 - r * 0.05, 0.25, 0.46), pick(STONE, k, r, n + 9));
  });
  slab.dispose();
}

/** Half the roof's width at the eaves, the eaves' and the top's height. */
const ROOF = { half: 2.02, y: 2.18, top: 3.52 } as const;
/** How much of the snow lies here (0 .. 1). On the roof: the top is white, lower down lie drifts. */
export const roofDrift = (x: number, y: number, z: number): number => {
  if (y < ROOF.y) return Math.max(Math.abs(x - WOODS.gazebo.x), Math.abs(z - WOODS.gazebo.y)) < ROOF.half - 0.2 ? 0 : 1; // dry under the roof
  return Math.max(0, Math.min(1, 0.25 + 1.1 * ((y - ROOF.y) / (ROOF.top - ROOF.y)) ** 2 + 0.55 * Math.sin(x * 2.3 + 1) * Math.sin(z * 2.1 + y)));
};

/** The summerhouse: a plank floor, four posts on stones, braces and a tiled pyramid roof. You walk through it on all four sides. */
function gazebo(t: TriMesh): void {
  const { x, y: z } = WOODS.gazebo;
  const slab = new THREE.BoxGeometry(1, 1, 1);
  pushGeo(t, slab, at(x, -0.06, z, 3.5, 0.12, 3.5), STONE[1]);
  for (let k = 0; k < 9; k++) pushGeo(t, slab, at(x - 1.52 + k * 0.38, 0.0, z, 0.355, 0.05, 3.2), pick(WOOD, k, 3));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [px, pz] = [x + sx, z + sz];
    pushGeo(t, slab, at(px, 0.12, pz, 0.42, 0.26, 0.42), STONE[2]);
    pushGeo(t, slab, at(px, 1.2, pz, 0.2, 2.1, 0.2), WOOD[1]);
    // Braces to both beams.
    pushGeo(t, slab, at(px - sx * 0.27, 1.88, pz, 0.1, 0.76, 0.1).multiply(new THREE.Matrix4().makeRotationZ(sx * 0.8)), WOOD[0]);
    pushGeo(t, slab, at(px, 1.88, pz - sz * 0.27, 0.1, 0.76, 0.1).multiply(new THREE.Matrix4().makeRotationX(-sz * 0.8)), WOOD[0]);
  }
  for (const s of [-1, 1]) {
    pushGeo(t, slab, at(x, 2.16, z + s, 2.9, 0.18, 0.16), WOOD[1]);
    pushGeo(t, slab, at(x + s, 2.16, z, 0.16, 0.18, 2.9), WOOD[1]);
  }
  const high = ROOF.top - ROOF.y;
  const pitch = Math.atan2(high, ROOF.half);
  const run = Math.hypot(high, ROOF.half);
  const under = new THREE.ConeGeometry(ROOF.half * Math.SQRT2 - 0.06, high, 4).rotateY(Math.PI / 4);
  pushGeo(t, under, at(x, ROOF.y + high / 2 - 0.03, z), (_m, n) => (n.y < 0 ? WOOD[0] : TILE[0]), true);
  const ROWS = 6;
  for (let side = 0; side < 4; side++) {
    const turn = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeRotationY((side * Math.PI) / 2));
    for (let r = 0; r < ROWS; r++) {
      const s = (r + 0.42) / ROWS;
      const half = ROOF.half * (1 - r / ROWS) - 0.05;
      const n = Math.max(1, Math.round((half * 2) / 0.44));
      for (let k = 0; k < n; k++) {
        const w = (half * 2) / n;
        const lift = 0.045 + 0.02 * woodHash(k, r, side);
        pushGeo(t, slab, turn.clone().multiply(at(-half + (k + 0.5) * w, ROOF.y + high * s + lift, ROOF.half * (1 - s), w - 0.03, 0.07, (run / ROWS) * 1.12, 0, pitch - 0.07)), pick(TILE, k + side * 7, r, 4));
      }
    }
    // The hip on this side's corner.
    const hip = Math.hypot(ROOF.half * Math.SQRT2, high);
    pushGeo(t, slab, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4 + (side * Math.PI) / 2))
      .multiply(at(0, ROOF.y + high / 2 + 0.07, (ROOF.half * Math.SQRT2) / 2, 0.17, 0.12, hip + 0.1, 0, Math.atan2(high, ROOF.half * Math.SQRT2))), WOOD[1]);
  }
  const knob = new THREE.IcosahedronGeometry(0.16, 1);
  pushGeo(t, slab, at(x, ROOF.top + 0.1, z, 0.16, 0.34, 0.16), WOOD[0]);
  pushGeo(t, knob, at(x, ROOF.top + 0.34, z), mixCol('gold', 'butter', 0.3));
  for (const g of [slab, under, knob]) g.dispose();
}

/** A thick log to sit on, two cut ends, on two small chocks. */
function logSeat(t: TriMesh, x: number, z: number, yaw: number, seed: number): void {
  const log = new THREE.CylinderGeometry(0.23, 0.25, 1.6, 9).rotateZ(Math.PI / 2);
  const face = new THREE.CircleGeometry(0.2, 9).rotateY(Math.PI / 2);
  const slab = new THREE.BoxGeometry(1, 1, 1);
  const m = at(x, 0, z, 1, 1, 1, yaw);
  const bark = [mixCol('walnut', 'oak', 0.3), mixCol('walnut', 'oak', 0.6)] as const;
  const cutTone = mixCol('tan', 'sand', 0.5);
  pushGeo(t, log, m.clone().multiply(at(0, 0.23, 0)), (_mid, n, i) => (n.y > 0.75 ? WOOD[1] : bark[i % 2 === seed % 2 ? 0 : 1]!), true);
  for (const s of [-1, 1]) {
    pushGeo(t, face, m.clone().multiply(at(s * 0.805, 0.23, 0, 1, 1, 1, s < 0 ? Math.PI : 0)), cutTone);
    pushGeo(t, slab, m.clone().multiply(at(s * 0.5, 0.05, 0, 0.14, 0.12, 0.56)), bark[0]);
  }
  for (const g of [log, face, slab]) g.dispose();
}

/** The fire's place: a ring of stones, ash, crossed logs. The flame itself is the kit's (woodsScene.ts). */
function campFire(t: TriMesh): void {
  const { x, y: z } = WOODS.fire;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    addBoulder(t, x + Math.cos(a) * 0.46, 0.04, z + Math.sin(a) * 0.46, 0.13 + 0.03 * woodHash(i, 4, 4), i, 0);
  }
  const ash = new THREE.CylinderGeometry(0.42, 0.44, 0.05, 10);
  pushGeo(t, ash, at(x, 0.02, z), mixCol('ink', 'slate', 0.35));
  const log = new THREE.CylinderGeometry(0.055, 0.07, 0.66, 6);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.3;
    pushGeo(t, log, at(x + Math.cos(a) * 0.15, 0.25, z + Math.sin(a) * 0.15, 1, 1, 1, -a - Math.PI / 2, -0.62), i % 2 ? WOOD[0] : mixCol('walnut', 'ink', 0.4));
  }
  for (const g of [ash, log]) g.dispose();
}

/** The ring of mushrooms round a mossy stone, big and small. */
function mushroomRing(t: TriMesh): void {
  const { x, y: z } = WOODS.glade;
  addBoulder(t, x, 0.02, z, 0.34, 5, 1);
  const geo = mushroomGeometry();
  const tones = geo.getAttribute('color');
  const red = mixCol('crimson', 'red', 0.5);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = 1.42 + 0.12 * (woodHash(i, 6, 1) - 0.5);
    // Every third one is a red cap (the cap is what is browner than it is pale).
    pushGeo(t, geo, at(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.5 + 0.35 * woodHash(i, 6, 2), undefined, undefined, i * 2.3), (_m, _n, k) => {
      const c = new THREE.Color().fromBufferAttribute(tones, k * 3);
      return i % 3 === 0 && c.b < 0.2 ? red : c;
    });
  }
  geo.dispose();
}

/** Everything that stands still, in one mesh. */
export function addParkPieces(t: TriMesh): void {
  gate(t);
  gazebo(t);
  campFire(t);
  mushroomRing(t);
  PARK_RESTS.forEach((r, i) => { if (r.kind === 'log') logSeat(t, r.x, r.z, r.yaw, i); });
}

const GOLD = leafTone('orange', 'gold', 'butter');
/** The crooked old tree at the end of the road: a trunk that turned twice, golden leaves the whole year. */
export function addCrookedTree(t: TriMesh): void {
  const { x, y: z } = WOODS.crooked;
  trunk(t, x, -0.05, z, { line: [[0, 0, 0, 0.5], [0.3, 0.6, 0.06, 0.38], [0.22, 1.2, 0.2, 0.34], [-0.4, 1.72, 0.12, 0.29], [-0.5, 2.35, -0.1, 0.22], [0.1, 2.95, -0.16, 0.15], [0.5, 3.4, -0.1, 0.09]], n: 8, roots: 0.7, seed: 2 }, BARK.oak);
  for (const line of [
    [[-0.35, 1.7, 0.12, 0.2], [-1.0, 1.95, 0.4, 0.13], [-1.45, 2.45, 0.5, 0.06]],
    [[0.2, 1.2, 0.2, 0.17], [0.85, 1.55, 0.35, 0.11], [1.25, 2.1, 0.3, 0.05]],
    [[-0.45, 2.3, -0.1, 0.15], [-0.75, 2.7, -0.65, 0.09], [-0.7, 3.1, -0.95, 0.04]],
  ] as const) trunk(t, x, 0, z, { line, n: 5 }, BARK.oak);
  const b = (bx: number, by: number, bz: number, r: number): { x: number; y: number; z: number; r: number; h: number } => ({ x: x + bx, y: by, z: z + bz, r, h: r * 0.78 });
  crown(t, [b(-1.5, 2.65, 0.5, 0.62), b(-1.05, 2.95, 0.05, 0.6), b(1.3, 2.3, 0.3, 0.56), b(0.95, 2.6, -0.2, 0.5), b(-0.7, 3.25, -0.95, 0.6), b(0.5, 3.65, -0.1, 0.72), b(-0.15, 3.7, 0.35, 0.6), b(-0.1, 3.9, -0.45, 0.55), b(1.0, 3.25, 0.25, 0.48)], GOLD, { seed: 11 });
}
