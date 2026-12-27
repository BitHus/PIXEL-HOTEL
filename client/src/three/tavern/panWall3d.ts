// WHAT HANGS BEHIND THE PAN (27 Dec, sheet Bladen/poppetje-aan-het-werk.png, panel 1): the timber, the dark boards and the shelf with lidded crocks on the
// kitchen wall over the range, a candle on it, and the soft dark and light of an evening kitchen. Part of the close look only (panScene3d.ts): it hangs on
// the wall that really stands behind the range, and only where that wall is bare (WallScout): never over a door, a window or a piece the player hung there.
import * as THREE from 'three';
import { Craft, type Tone } from '../models/craft.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { YieldBox } from '../room/shell/shellKit.ts';
import { END, shader } from './closeLook3d.ts';

/** Its size on the wall (cells from the range's middle and from the floor): the boards, the rail on them and the shelf. */
export const WALL = { half: 0.98, foot: 0.9, rail: 1.3, top: 2.16, shelf: { x0: -0.42, x1: 0.72, y: 1.56 }, candle: { x: -0.28, y: 1.56 } } as const;
/** How far the wall may stand from the range's middle, and how flat it must be (the timbers of the wall itself stand this proud). */
const [NEAR, FAR, FLAT] = [0.35, 0.8, 0.13];

/** A lidded crock: h high without its knob. */
function crock(c: Craft, x: number, z: number, r: number, h: number, tone: Tone, lid: Tone): void {
  const y = WALL.shelf.y;
  c.turn([[0, 0], [r * 0.82, 0], [r * 0.97, h * 0.16], [r, h * 0.55], [r * 0.93, h * 0.74], [r * 0.8, h * 0.8], [0, h * 0.8]], 16, tone, x, y, z);
  c.turn([[0, 0], [r * 0.98, 0], [r, h * 0.05], [r * 0.9, h * 0.13], [r * 0.4, h * 0.2], [0, h * 0.21]], 16, lid, x, y + h * 0.79, z);
  c.turn([[0, 0], [r * 0.16, 0], [r * 0.27, h * 0.08], [r * 0.2, h * 0.15], [0, h * 0.17]], 10, lid, x, y + h * 0.98, z);
}

/** The wall piece, its back on z 0 and looking to +z. */
export function panWall(time: THREE.IUniform<number>): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0);
  const { half, foot, rail, top, shelf, candle } = WALL;
  // Dark boards behind the pan, a moulded rail on top.
  const n = 9;
  for (let i = 0; i < n; i++) c.board((half * 2) / n - 0.012, rail - foot, 0.05, 'wainscot', -half + ((i + 0.5) * half * 2) / n, foot, 0.035, { edge: 0.012, grain: 'y', streaks: 2 });
  c.board(half * 2, rail - foot, 0.02, 'walnut', 0, foot, 0.012, { edge: 0 });
  c.board(half * 2 + 0.1, 0.1, 0.115, 'chestnut', 0, rail, 0.057, { edge: 0.018, streaks: 2 });
  // The timber frame: two posts, the head beam, a brace in the corner.
  for (const s of [-1, 1]) c.board(0.15, top - rail - 0.1, 0.09, 'chestnut', s * (half - 0.055), rail + 0.1, 0.045, { edge: 0.018, grain: 'y', streaks: 2 });
  c.board(half * 2 + 0.1, 0.13, 0.12, 'chestnut', 0, top, 0.06, { edge: 0.02, streaks: 2 });
  c.beam([-half + 0.02, 1.62, 0.036], [-half + 0.5, top + 0.02, 0.036], 0.12, 0.07, 'chestnut', { streaks: 2 });
  // The shelf on two sawn brackets.
  const [sx, sw] = [(shelf.x0 + shelf.x1) / 2, shelf.x1 - shelf.x0];
  c.board(sw, 0.06, 0.27, 'oak', sx, shelf.y - 0.06, 0.135, { edge: 0.016, streaks: 3 });
  for (const s of [-1, 1]) c.sawn([[0, 0], [0.2, 0], [0.2, -0.045], [0.12, -0.075], [0.085, -0.17], [0, -0.17]], 0.075, 'chestnut', sx + s * (sw / 2 - 0.15), shelf.y - 0.06, 0, { rot: [0, -Math.PI / 2, 0], edge: 0.014 });
  crock(c, 0.02, 0.14, 0.095, 0.21, 'cream', 'cream');
  crock(c, 0.255, 0.135, 0.115, 0.285, 'stone', 'stone');
  crock(c, 0.49, 0.14, 0.095, 0.2, 'ashlarJoint', 'ashlarJoint');
  // The candle: a stub in an iron dish.
  c.turn([[0, 0], [0.05, 0], [0.082, 0.022], [0.074, 0.026], [0.04, 0.012], [0, 0.012]], 14, 'cast', candle.x, candle.y, 0.15);
  c.turn([[0, 0], [0.037, 0], [0.034, 0.1], [0.028, 0.11], [0, 0.104]], 12, 'wax', candle.x, candle.y + 0.012, 0.15);
  c.finish(g);
  mergeStatic(g); // a set stands outside the room's batches: every loose board would be a draw call
  // The dark of the evening on the wall, open round the candle; it fades out at its edges, so it has no border.
  const [w, h] = [3.6, 1.9];
  const air = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shader({ uTime: time, uAt: { value: new THREE.Vector2(candle.x, candle.y + 0.16 - (foot + h / 2)) } }, `
    uniform float uTime; uniform vec2 uAt;
    void main() {
      vec2 p = vP.xy; float d = length((p - uAt) * vec2(1.0, 1.1));
      float e = smoothstep(1.8, 1.0, abs(p.x)) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.97, vUv.y);
      float lit = exp(-d * d * 3.2) * (0.97 + 0.03 * sin(uTime * 7.0) * sin(uTime * 3.1));
      float dark = (0.2 + 0.3 * smoothstep(0.25, 1.1, d)) * (1.0 - lit);
      vec3 c = mix(vec3(0.045, 0.02, 0.016), vec3(1.0, 0.5, 0.26), lit);
      gl_FragColor = vec4(c, e * mix(dark, 0.3, lit));
      ${END}
    }`, { transparent: true, depthWrite: false }));
  air.position.set(0, foot + h / 2, 0.128);
  air.renderOrder = 1;
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.17).translate(0, 0.085, 0), shader({ uTime: time }, `
    uniform float uTime;
    void main() {
      vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
      p.x += 0.16 * sin(uTime * 6.0 + p.y * 4.0) * p.y;
      float w = 0.62 * sqrt(max(0.0, sin(3.1416 * pow(p.y, 0.62)))) * (1.0 - 0.45 * p.y);
      float a = smoothstep(w, w - 0.16, abs(p.x));
      vec3 c = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.9, 0.66), smoothstep(w, w * 0.35, abs(p.x)) * smoothstep(1.0, 0.35, p.y));
      gl_FragColor = vec4(c, a);
      ${END}
    }`, { transparent: true, depthWrite: false }));
  flame.position.set(candle.x, candle.y + 0.115, 0.15);
  flame.renderOrder = 2;
  g.add(air, flame);
  return g;
}

const RAY = new THREE.Raycaster();
const [FROM, INTO] = [new THREE.Vector3(), new THREE.Vector3()];
const [XS, YS] = [[-0.92, -0.46, 0.02, 0.48, 0.94], [1.45, 1.85, 2.15]] as const;

/** Keeps one look per range, and only as long as the room's items are the same list: building hands out a new one (roomView.setItems),
 *  and then what hangs behind the range may have changed. */
export class ScoutCache {
  private kept: { uid: number; items: object; wall: WallScout } | null = null;
  at(uid: number, items: object, look: () => WallScout): WallScout {
    if (this.kept?.uid !== uid || this.kept.items !== items) this.kept = { uid, items, wall: look() };
    return this.kept.wall;
  }
}

/** Looks for a bare wall behind the range at `at` (its front looks to `front`), one look per step(): a whole look costs 25 ms on a PC, too much for the frame
 *  of a press, so stir3d.ts lets it look while the spoon button waits. */
export class WallScout {
  private readonly far: number[] = [];
  private bare = true;
  constructor(private readonly room: THREE.Object3D, private readonly at: THREE.Vector3, private readonly front: { x: number; z: number }) {}

  /** One more look; true = it knows. */
  step(): boolean {
    const n = this.far.length;
    if (!this.bare || n >= XS.length * YS.length) return true;
    const [x, y] = [XS[n % XS.length]!, YS[Math.floor(n / XS.length)]!];
    const { at, front } = this;
    RAY.set(FROM.set(at.x + front.z * x, at.y + y, at.z - front.x * x), INTO.set(-front.x, 0, -front.z));
    RAY.far = FAR;
    const hit = RAY.intersectObject(this.room, true)[0];
    if (hit) this.far.push(hit.distance);
    else this.bare = false;
    return false;
  }
  /** True when the kitchen's own shelves or herbs hang where the wall piece would: no ray meets those (shellKit.ts YieldBatch). */
  private hung(deep: number): boolean {
    const { at, front } = this;
    const mine = new THREE.Box3().setFromPoints([-1, 1].flatMap((s) => [0.25, deep + 0.05].map((d, i) => new THREE.Vector3(at.x + front.z * s * WALL.half - front.x * d, at.y + (i ? WALL.top : WALL.foot), at.z - front.x * s * WALL.half - front.z * d))));
    let hit = false;
    this.room.traverse((o) => {
      const boxes = (o.userData.hangs as (() => YieldBox[]) | undefined)?.() ?? [];
      for (const b of boxes) hit ||= mine.intersectsBox(new THREE.Box3(new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ)).applyMatrix4(o.matrixWorld));
    });
    return hit;
  }
  /** How far behind the range the bare wall stands; null = there is none, or something hangs, opens or stands there. */
  depth(): number | null {
    while (!this.step());
    if (!this.bare) return null;
    const [near, deep] = [Math.min(...this.far), Math.max(...this.far)];
    return near >= NEAR && deep - near <= FLAT && !this.hung(deep) ? deep : null;
  }
}
