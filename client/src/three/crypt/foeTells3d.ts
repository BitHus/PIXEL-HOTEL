// C6 EVERY KIND ITS OWN BLOW (23 Dec; the rule is shared foeMoves.ts): the danger drawn on the floor, exactly where the blow lands.
// FOUR SHAPES, never colour only: a leap = a CIRCLE on the landing spot, a sweep = a CONE in front of the skeleton, a dive = a LANE with
// arrow heads running along it (a wider one = the warden's crack), the bell's second beat = a RING with a safe middle. In all of them the red fills from the enemy's side outward and lands when it is full; the rim of a sweep
// or a crack is dashed while it still turns with you and closes when its way is fixed. The blow itself = one white blink (a leap also throws a ring).
// Reduced motion: no running arrow heads, no ring. Perf: one quad and one draw call per blow (the rule allows two at once), pooled.
import * as THREE from 'three';
import { diveOf, DUNGEON_BLOCK, leapRadiusPx, QUAKE_HIT_PX, SWEEP_ARC_DEG, SWEEP_REACH_PX, TOLL_RADIUS_PX, TOLL_RING_PX, windupProgressOf, type DungeonRun, type Enemy, type FoeMove } from '@pixel-hotel/shared';

const U = DUNGEON_BLOCK;
/** How long the landing blinks (s), and how long a leap's ring runs out (s). */
export const TELL_BLINK_S = 0.1;
export const TELL_RING_S = 0.3;

export interface FoeTell {
  shape: 0 | 1 | 2 | 3;
  /** Where the quad hangs (world units) and which way it looks (rad). */
  x: number;
  z: number;
  yaw: number;
  /** Half width and length (units): circle, cone and ring = the radius twice, lane = half its width and its length. */
  w: number;
  len: number;
  /** 0..1 filled; false = it still turns with you. */
  k: number;
  fixed: boolean;
}

/** Pure: the shape on the floor of an enemy's blow at its drawn place (px), or null (no blow of its own, or it is in its dive). */
export function foeTell(e: Pick<Enemy, 'kind' | 'windupMs' | 'hp'> & Partial<Pick<Enemy, 'mimic'>>, m: FoeMove | undefined, at: { x: number; y: number }, k: number): FoeTell | null {
  if (!m || e.hp <= 0 || (e.windupMs <= 0 && m.leftPx === undefined)) return null;
  const yaw = Math.atan2(m.dx, m.dy);
  if (m.kind === 'leap' || m.kind === 'lob') {
    const r = leapRadiusPx(e) / U;
    return { shape: 0, x: m.x / U, z: m.y / U, yaw, w: r, len: r, k, fixed: true };
  }
  if (m.kind === 'sweep') return { shape: 1, x: at.x / U, z: at.y / U, yaw, w: SWEEP_REACH_PX / U, len: SWEEP_REACH_PX / U, k, fixed: m.locked === true };
  if (m.kind === 'toll' || m.kind === 'ring') {
    const r = (m.kind === 'toll' ? TOLL_RADIUS_PX : TOLL_RING_PX) / U;
    return { shape: m.kind === 'toll' ? 0 : 3, x: at.x / U, z: at.y / U, yaw, w: r, len: r, k, fixed: true };
  }
  const crack = m.kind === 'quake';
  return { shape: 2, x: at.x / U, z: at.y / U, yaw, w: (crack ? QUAKE_HIT_PX : diveOf(e).half) / U, len: Math.hypot(m.x - at.x, m.y - at.y) / U, k: m.leftPx === undefined ? k : 1, fixed: !crack || m.locked === true };
}

const VERT = 'varying vec2 vP; void main() { vP = position.xz; vec4 c = modelViewMatrix * vec4(position, 1.0); c.z += 0.55; gl_Position = projectionMatrix * c; }';
// vP: circle and cone -1..1 both ways (z = forward); lane x -1..1, z 0..1.
const FRAG = `
uniform float uShape; uniform float uK; uniform float uFixed; uniform float uWhite; uniform float uAlpha; uniform float uLen; uniform float uT; uniform float uRing;
varying vec2 vP;
void main() {
  float r = length(vP); float in1; float rim; float fill; float mark = 0.0;
  if (uShape < 0.5) {
    in1 = 1.0 - smoothstep(0.98, 1.0, r);
    rim = smoothstep(0.87, 0.9, r);
    fill = 1.0 - step(uK, r);
    mark = (1.0 - smoothstep(0.02, 0.05, abs(r - uK * 0.95))) * 0.5;
    if (uRing > 0.0) { rim = smoothstep(0.8, 0.98, r); fill = 0.0; mark = 0.0; }
  } else if (uShape < 1.5) {
    float half1 = ${((SWEEP_ARC_DEG / 2) * Math.PI) / 180};
    float a = abs(atan(vP.x, vP.y));
    in1 = (1.0 - smoothstep(0.98, 1.0, r)) * step(a, half1) * smoothstep(0.1, 0.14, r);
    float side = (half1 - a) * r;
    rim = max(smoothstep(0.9, 0.925, r), 1.0 - smoothstep(0.05, 0.075, side));
    if (uFixed < 0.5) rim *= step(0.5, fract((a / half1 + r) * 5.0));
    fill = 1.0 - step(uK, r);
    mark = (1.0 - smoothstep(0.02, 0.05, abs(r - uK * 0.95))) * 0.5;
  } else if (uShape > 2.5) {
    float hole = ${(TOLL_RADIUS_PX / TOLL_RING_PX).toFixed(4)};
    in1 = (1.0 - smoothstep(0.98, 1.0, r)) * smoothstep(hole - 0.01, hole + 0.01, r);
    rim = max(smoothstep(0.93, 0.95, r), 1.0 - smoothstep(hole + 0.04, hole + 0.06, r));
    float edge = mix(hole, 1.0, uK);
    fill = 1.0 - step(edge, r);
    mark = (1.0 - smoothstep(0.01, 0.03, abs(r - edge))) * 0.5;
  } else {
    float ax = abs(vP.x);
    in1 = 1.0;
    rim = max(smoothstep(0.78, 0.86, ax), step(1.0 - 0.06 / uLen, vP.y));
    if (uFixed < 0.5) rim *= step(0.5, fract(vP.y * uLen * 2.0));
    fill = 1.0 - step(uK, vP.y);
    float s = fract(vP.y * uLen * 1.6 + ax * 0.45 - uT);
    mark = step(0.72, s) * step(ax, 0.62) * 0.55;
  }
  float a1 = max(max(rim, fill * 0.62), max(mark, 0.26)) * in1;
  vec3 red = mix(vec3(0.72, 0.03, 0.08), vec3(1.0, 0.24, 0.2), max(rim, mark));
  gl_FragColor = vec4(mix(red, vec3(1.0), uWhite), mix(a1, in1 * (uRing > 0.0 ? rim : 0.8), uWhite) * uAlpha);
}`;

interface Slot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  id: number;
  /** The last shape it showed, and the clock (s) of its landing (-9 = not landed). */
  last: FoeTell | null;
  landAt: number;
}

export class FoeTells3d {
  private readonly square = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly lane = new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  private readonly slots: Slot[] = [];
  /** The wind-up's smooth progress: the run's own moves in steps of a tick. */
  private readonly smooth = new Map<number, number>();

  constructor(private readonly parent: THREE.Object3D) {}

  private slotFor(id: number): Slot {
    let s = this.slots.find((x) => x.id === id) ?? this.slots.find((x) => x.id < 0);
    if (!s) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uShape: { value: 0 }, uK: { value: 0 }, uFixed: { value: 1 }, uWhite: { value: 0 }, uAlpha: { value: 1 }, uLen: { value: 1 }, uT: { value: 0 }, uRing: { value: 0 } },
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.square, mat);
      mesh.renderOrder = 20;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      this.parent.add(mesh);
      s = { mesh, mat, id, last: null, landAt: -9 };
      this.slots.push(s);
    }
    if (s.id !== id) {
      s.last = null;
      s.landAt = -9;
    }
    s.id = id;
    return s;
  }

  /** The blow of enemy `id` came down (its shape blinks white once). Hands back that shape. */
  land(id: number, t: number): FoeTell | null {
    const s = this.slots.find((x) => x.id === id);
    if (s?.last) s.landAt = t;
    return s?.last ?? null;
  }

  update(dtS: number, t: number, run: DungeonRun, shown: (id: number) => boolean, pos: (id: number) => { x: number; y: number } | null, reduced: boolean): void {
    // 24 Dec: two at once: the one that lands first is drawn full, the other a step quieter.
    const left = (e: Enemy): number => (e.move?.leftPx !== undefined ? 0 : e.windupMs);
    const next = Math.min(...run.enemies.filter((e) => e.hp > 0 && e.move && shown(e.id)).map(left));
    for (const e of run.enemies) {
      if (!e.move) {
        this.smooth.delete(e.id);
        continue;
      }
      const want = windupProgressOf(run, e);
      const had = this.smooth.get(e.id) ?? 0;
      const k = e.move.leftPx !== undefined ? 1 : Math.max(want, Math.min(want + 0.24, had + dtS * 1.3 * (want >= had ? 1 : 0.4)));
      this.smooth.set(e.id, k);
      // A blow out of sight has no shape: it would point at a foe behind a wall.
      const tell = shown(e.id) ? foeTell(e, e.move, pos(e.id) ?? e, Math.min(1, k)) : null;
      if (!tell) continue;
      const s = this.slotFor(e.id);
      s.last = tell;
      s.landAt = -9;
      this.draw(s, tell, t, reduced, left(e) > next ? 0.55 : 1);
    }
    for (const s of this.slots) {
      if (s.id < 0 || run.enemies.some((e) => e.id === s.id && e.move && shown(e.id))) continue;
      const age = t - s.landAt;
      const ring = s.last?.shape === 0 && !reduced;
      if (!s.last || age < 0 || age > (ring ? TELL_RING_S : TELL_BLINK_S)) {
        s.mesh.visible = false;
        s.id = -1;
        s.last = null;
        continue;
      }
      const u = s.mat.uniforms;
      u.uWhite!.value = 1;
      const out = age > TELL_BLINK_S;
      u.uRing!.value = out ? 1 : 0;
      const k = out ? (age - TELL_BLINK_S) / (TELL_RING_S - TELL_BLINK_S) : 0;
      u.uAlpha!.value = 1 - k;
      s.mesh.scale.set(s.last.w * (1 + 0.5 * k), 1, s.last.len * (s.last.shape === 2 ? 1 : 1 + 0.5 * k));
    }
  }

  private draw(s: Slot, f: FoeTell, t: number, reduced: boolean, alpha: number): void {
    const u = s.mat.uniforms;
    s.mesh.geometry = f.shape === 2 ? this.lane : this.square;
    s.mesh.visible = f.len > 0.02;
    s.mesh.position.set(f.x, 0.03, f.z);
    s.mesh.rotation.y = f.yaw;
    s.mesh.scale.set(f.w, 1, f.len);
    u.uShape!.value = f.shape;
    u.uK!.value = f.k;
    u.uFixed!.value = f.fixed ? 1 : 0;
    u.uWhite!.value = 0;
    u.uRing!.value = 0;
    u.uLen!.value = Math.max(0.1, f.len);
    u.uT!.value = reduced ? 0 : t * 2.2;
    u.uAlpha!.value = alpha;
  }

  clear(): void {
    for (const s of this.slots) {
      s.mesh.visible = false;
      s.id = -1;
      s.last = null;
    }
    this.smooth.clear();
  }
}
