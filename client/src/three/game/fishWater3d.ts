// FISHING 10 Dec: the water life of fishing (look only; the numbers are fishLook.ts, the rules shared/src/fishing.ts).
//   createSplash: one instanced mesh of droplets thrown up where the bobber lands, the fish bites, is hooked or comes out (1 draw call).
//   createRings: the rings that run out over the water.
//   createFishWater: fish SHADOWS under the surface: a few that drift about the pond while no line is out (there are fish here), and THE
//   one that comes for the bait: it closes in while the line waits, darts at each nibble, sits under the bobber at the bite and pulls
//   the bobber side to side in the reel. Its length follows the catch (a big fish = a big shadow); ultra rare and legendary shimmer in
//   their rank colour. 2 draw calls (the drifting ones are one instanced mesh).
//   RARE IN THE WATER (23 Dec): a fish from rare up has its own outline (fishShape.ts), a soft rim in its rank colour (a dark shape alone
//   is lost on deep water) and a glint that runs over its back: 2 more draw calls, only then.
import * as THREE from 'three';
import { fishLookOf } from '../fx/fishCharms3d.ts';
import { fightMark, RING_MS, waterRing } from './fishFeel.ts';
import { shadowOutline } from './fishShape.ts';

const DROPS = 48;
const DROP_MS = 760;
const GRAVITY = 7;

/** Splash droplets: burst(at, power 0..1.5) throws a crown of round drops up (a ring of tall ones, small ones between); update(dtMs) moves them. */
export function createSplash() {
  const geo = new THREE.IcosahedronGeometry(0.032, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.95, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, DROPS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.count = 0;
  const pos = Array.from({ length: DROPS }, () => new THREE.Vector3());
  const vel = Array.from({ length: DROPS }, () => new THREE.Vector3());
  const age = new Array<number>(DROPS).fill(DROP_MS);
  const big = new Array<number>(DROPS).fill(1);
  const floorY = new Array<number>(DROPS).fill(0);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const way = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let next = 0;
  let live = 0;
  return {
    mesh,
    burst(at: THREE.Vector3, power = 1): void {
      const n = Math.max(4, Math.round(6 + 14 * power));
      const turn = Math.random() * Math.PI;
      for (let i = 0; i < n; i++) {
        const k = next;
        next = (next + 1) % DROPS;
        const tall = i % 2 === 0;
        const a = turn + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const r = (tall ? 0.75 : 0.45) * (0.7 + power * 0.45) * (0.85 + Math.random() * 0.3);
        pos[k]!.set(at.x + Math.cos(a) * 0.09, at.y, at.z + Math.sin(a) * 0.09);
        vel[k]!.set(Math.cos(a) * r, (tall ? 2.5 : 1.7) * (0.65 + power * 0.35) * (0.85 + Math.random() * 0.3), Math.sin(a) * r);
        age[k] = 0;
        big[k] = (tall ? 1.25 : 0.7) * (0.8 + Math.random() * 0.4);
        floorY[k] = at.y;
      }
      live = DROP_MS;
    },
    update(dtMs: number): void {
      if (live <= 0) {
        mesh.count = 0;
        return;
      }
      live -= dtMs;
      const dt = dtMs / 1000;
      mesh.count = DROPS;
      for (let i = 0; i < DROPS; i++) {
        age[i]! += dtMs;
        const alive = age[i]! < DROP_MS && pos[i]!.y >= floorY[i]! - 0.02;
        if (alive) {
          vel[i]!.y -= GRAVITY * dt;
          pos[i]!.addScaledVector(vel[i]!, dt);
        }
        // Grows out of the water and shrinks away: nothing pops. A fast drop is drawn long along its way.
        const s = alive ? big[i]! * Math.min(1, 0.35 + age[i]! / 90) * Math.sqrt(1 - age[i]! / DROP_MS) : 0;
        const fast = vel[i]!.length();
        if (s > 0) q.setFromUnitVectors(up, way.copy(vel[i]!).divideScalar(fast || 1));
        m4.compose(pos[i]!, q, sc.set(s, s * (1 + 0.35 * Math.min(3, fast)), s));
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      geo.dispose();
      mat.dispose();
    },
  };
}

const RINGS = 7;
/** The rings that run out over the water (one draw call each, only while seen). Timing and size: fishFeel.ts waterRing. */
export function createRings() {
  const geo = new THREE.RingGeometry(0.135, 0.16, 40).rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  const rings = Array.from({ length: RINGS }, () => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    mesh.visible = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    return { mesh, kind: 'wide' as 'small' | 'wide', age: Infinity, k: 1 };
  });
  let next = 0;
  return {
    group,
    /** A ring at `at` (on the water); `size` makes it wider. */
    add(at: { x: number; y: number; z: number }, kind: 'small' | 'wide' = 'wide', color: THREE.ColorRepresentation = 0xffffff, size = 1): void {
      const r = rings[next]!;
      next = (next + 1) % RINGS;
      Object.assign(r, { kind, age: 0, k: size });
      r.mesh.position.set(at.x, at.y + 0.01, at.z);
      r.mesh.material.color.set(color);
    },
    update(dtMs: number): void {
      for (const r of rings) {
        r.age += dtMs;
        r.mesh.visible = r.age < RING_MS[r.kind];
        if (!r.mesh.visible) continue;
        const w = waterRing(r.kind, r.age);
        r.mesh.scale.setScalar(w.scale * r.k);
        r.mesh.material.opacity = w.opacity;
      }
    },
  };
}

/** A flat band along points on the water (x, z), `w` wide in the middle and thin at both ends. */
function bandGeometry(pts: readonly (readonly [number, number])[], w: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(([x, z], i) => {
    const [ax, az] = pts[Math.max(0, i - 1)]!;
    const [bx, bz] = pts[Math.min(pts.length - 1, i + 1)]!;
    const l = Math.hypot(bx - ax, bz - az) || 1;
    const h = (w / 2) * (0.2 + 0.8 * Math.sin((i / (pts.length - 1)) * Math.PI));
    pos.push(x - ((bz - az) / l) * h, 0, z + ((bx - ax) / l) * h, x + ((bz - az) / l) * h, 0, z - ((bx - ax) / l) * h);
    if (i > 0) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** THE FIRST SECOND IN THE WATER: the mark each way of fighting leaves (fishFeel.ts fightMark), +x = toward the angler: the water
 *  between him and the bobber is never under the reel panel. One draw call for
 *  the zigzag, two for the other two, only in that second. */
export function createFightMarks() {
  const mat = new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const group = new THREE.Group();
  group.visible = false;
  const line = (n: number, at: (k: number) => [number, number]): [number, number][] => Array.from({ length: n }, (_, i) => at(i / (n - 1)));
  // Heavy: two long low waves, one behind the other.
  const wave = (r: number, half: number): [number, number][] => line(28, (k) => [Math.cos((k * 2 - 1) * half) * r, Math.sin((k * 2 - 1) * half) * r]);
  // Dive: two arms that wind in to the middle.
  const arm = (from: number): [number, number][] => line(36, (k) => [Math.cos(from + k * 5.2) * (0.62 - 0.54 * k), Math.sin(from + k * 5.2) * (0.62 - 0.54 * k)]);
  // Dart: corners, left and right, from the bank side out to the bobber: the trail of a dash away from you.
  const corner = [[1.35, 0.1], [1.1, -0.28], [0.84, 0.3], [0.58, -0.3], [0.32, 0.26], [0.08, 0]] as const;
  const zig = line(41, (k) => {
    const i = Math.min(corner.length - 2, Math.floor(k * (corner.length - 1)));
    const f = k * (corner.length - 1) - i;
    return [corner[i]![0] + (corner[i + 1]![0] - corner[i]![0]) * f, corner[i]![1] + (corner[i + 1]![1] - corner[i]![1]) * f];
  });
  const shapes = {
    heavy: [bandGeometry(wave(1.25, 1.15), 0.19), bandGeometry(wave(0.85, 1.1), 0.14)],
    dart: [bandGeometry(zig, 0.17)],
    dive: [bandGeometry(arm(0), 0.13), bandGeometry(arm(Math.PI), 0.13)],
  };
  const looks = Object.fromEntries(Object.entries(shapes).map(([id, geos]) => {
    const g = new THREE.Group();
    for (const geo of geos) {
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 3;
      g.add(m);
    }
    group.add(g);
    return [id, g];
  })) as Record<keyof typeof shapes, THREE.Group>;
  const zigN = shapes.dart[0]!.index!.count;
  return {
    group,
    /** This frame: the style (undefined = none), ms since the hook, the spot on the water and the way out from the angler. */
    update(style: keyof typeof shapes | undefined, ms: number, at: { x: number; y: number; z: number } | null, out: { x: number; z: number }, still: boolean): void {
      const m = at ? fightMark(style, ms, still) : null;
      group.visible = m !== null;
      if (!m || !at || !style) return;
      for (const [id, g] of Object.entries(looks)) g.visible = id === style;
      group.position.set(at.x, at.y + 0.016, at.z);
      group.rotation.y = Math.atan2(out.z, -out.x) + m.turn;
      group.scale.setScalar(m.scale);
      shapes.dart[0]!.setDrawRange(0, Math.ceil((zigN * m.drawn) / 6) * 6);
      mat.opacity = m.opacity;
    },
    dispose(): void {
      for (const g of Object.values(shapes).flat()) g.dispose();
      mat.dispose();
    },
  };
}

/** A flat fish shadow, head to +x, 1 unit long (scale sets the length), lying on the xz plane. */
function shadowGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.5, 0);
  s.bezierCurveTo(0.45, 0.17, 0.05, 0.2, -0.22, 0.08);
  s.lineTo(-0.5, 0.17);
  s.lineTo(-0.42, 0);
  s.lineTo(-0.5, -0.17);
  s.lineTo(-0.22, -0.08);
  s.bezierCurveTo(0.05, -0.2, 0.45, -0.17, 0.5, 0);
  // Shape lies in xy; laid flat its y becomes -z (head to +x either way).
  return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2);
}

/** A small four-point star lying on the water (the glint), 1 unit across. */
function glintGeometry(): THREE.BufferGeometry {
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const r = i % 2 ? 0.09 : 0.5;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
}

const SHADOW_COLOR = new THREE.Color(0x0b1a2a);
const AMBIENT_N = 3;

interface Wanderer {
  x: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  speed: number;
  len: number;
  pauseMs: number;
}

export function createFishWater() {
  const geo = shadowGeometry();
  // V5 THE CHEST ON THE LINE: its shadow is a square (1 unit a side; the scale sets the size).
  const boxGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // THE fish (the one on this line).
  const mat = new THREE.MeshBasicMaterial({ color: SHADOW_COLOR.clone(), transparent: true, opacity: 0, depthWrite: false });
  const one = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(geo, mat);
  one.visible = false;
  one.renderOrder = 2;
  // The rare fish: outlines per species (kept while the lake lives), the rim and the glint.
  const shapes = new Map<string, THREE.BufferGeometry>();
  const shapeOf = (id: string): THREE.BufferGeometry => {
    let g = shapes.get(id);
    if (!g) {
      g = new THREE.ShapeGeometry(new THREE.Shape(shadowOutline(fishLookOf(id)).map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2);
      shapes.set(id, g);
    }
    return g;
  };
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const rim = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(geo, rimMat);
  const glintGeo = glintGeometry();
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glint = new THREE.Mesh(glintGeo, glintMat);
  rim.visible = glint.visible = false;
  rim.renderOrder = 1;
  glint.renderOrder = 3;
  let rare = false;
  let len = 1;
  // The drifting ones (lake only).
  const ambMat = new THREE.MeshBasicMaterial({ color: SHADOW_COLOR, transparent: true, opacity: 0, depthWrite: false });
  const amb = new THREE.InstancedMesh(geo, ambMat, AMBIENT_N);
  amb.frustumCulled = false;
  amb.renderOrder = 2;
  amb.visible = false;
  let points: { x: number; z: number }[] = [];
  let waterY = 0;
  const fish: Wanderer[] = [];
  let ambFade = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const pick = (): { x: number; z: number } => points[Math.floor(Math.random() * points.length)] ?? { x: 0, z: 0 };
  const shimmer = new THREE.Color();
  let shimmerOn = false;
  let yaw = 0;

  return {
    one,
    rim,
    glint,
    ambient: amb,
    /** The water cells (world units, centres) the drifting shadows may swim over, and the surface height. Empty = none. */
    setWater(cells: { x: number; z: number }[], y: number): void {
      points = cells;
      waterY = y;
      fish.length = 0;
      if (cells.length === 0) return;
      for (let i = 0; i < AMBIENT_N; i++) {
        const a = pick();
        const b = pick();
        fish.push({ x: a.x, z: a.z, tx: b.x, tz: b.z, yaw: 0, speed: 0.35 + Math.random() * 0.3, len: 0.35 + Math.random() * 0.45, pauseMs: Math.random() * 2000 });
      }
    },
    /** The drifting shadows: `on` = no line out (they fade away while one comes for the bait). */
    updateAmbient(dtMs: number, t: number, on: boolean): void {
      ambFade = Math.max(0, Math.min(1, ambFade + (on ? dtMs : -dtMs) / 700));
      amb.visible = ambFade > 0.01 && fish.length > 0;
      if (!amb.visible) return;
      ambMat.opacity = 0.28 * ambFade;
      const dt = dtMs / 1000;
      fish.forEach((f, i) => {
        if (f.pauseMs > 0) f.pauseMs -= dtMs;
        else {
          const dx = f.tx - f.x;
          const dz = f.tz - f.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.1) {
            const n = pick();
            f.tx = n.x;
            f.tz = n.z;
            f.pauseMs = 600 + Math.random() * 2600;
          } else {
            const want = Math.atan2(-dz, dx);
            let turn = want - f.yaw;
            turn = Math.atan2(Math.sin(turn), Math.cos(turn));
            f.yaw += turn * Math.min(1, dt * 3);
            const sp = f.speed * Math.min(1, d);
            f.x += Math.cos(f.yaw) * sp * dt;
            f.z -= Math.sin(f.yaw) * sp * dt;
          }
        }
        const wig = Math.sin(t * 6 + i * 2) * 0.12;
        q.setFromAxisAngle(up, f.yaw + wig);
        m4.compose(v.set(f.x, waterY + 0.012, f.z), q, sc.set(f.len, 1, f.len));
        amb.setMatrixAt(i, m4);
      });
      amb.instanceMatrix.needsUpdate = true;
    },
    /** Sets this cast's fish look: length (world units) and shimmer colour (null = a plain shadow); `square` = a chest's shadow; `own` = a
     *  rare fish: its own outline and its rank colour for the rim and the glint. */
    castLook(length: number, shimmerHex: string | null, square = false, own: { id: string; color: string } | null = null): void {
      len = length;
      rare = own !== null;
      one.geometry = square ? boxGeo : own ? shapeOf(own.id) : geo;
      one.scale.set(len, 1, len);
      if (own) {
        rim.geometry = one.geometry;
        rim.scale.set(len * 1.12, 1, len * 1.12 + 0.08);
        rimMat.color.set(own.color);
        glintMat.color.set(own.color).lerp(shimmer.set(0xffffff), 0.6);
      }
      shimmerOn = shimmerHex !== null;
      if (shimmerHex) shimmer.set(shimmerHex);
      mat.color.copy(SHADOW_COLOR);
    },
    /** THE fish this frame: where it is (world), the way it faces (yaw, radians: 0 = head to +x), how clear it is; null = hidden. */
    place(at: THREE.Vector3 | null, faceYaw: number, opacity: number, t: number, shine: { at: number; size: number } = { at: 0, size: 0 }): void {
      one.visible = at !== null && opacity > 0.01;
      rim.visible = one.visible && rare;
      glint.visible = rim.visible && shine.size > 0.01;
      if (!at || !one.visible) return;
      let turn = faceYaw - yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      yaw += turn * 0.2;
      one.position.set(at.x, at.y + 0.014, at.z);
      one.rotation.y = yaw + Math.sin(t * 7) * 0.1;
      mat.opacity = opacity;
      if (rim.visible) {
        rim.position.set(at.x, at.y + 0.012, at.z);
        rim.rotation.y = one.rotation.y;
        rimMat.opacity = opacity * 0.7;
      }
      if (glint.visible) {
        const d = shine.at * len;
        glint.position.set(at.x + Math.cos(one.rotation.y) * d, at.y + 0.02, at.z - Math.sin(one.rotation.y) * d);
        glint.scale.setScalar((0.3 + 0.25 * len) * shine.size);
        glintMat.opacity = Math.min(1, opacity * 1.8);
      }
      if (shimmerOn) mat.color.copy(SHADOW_COLOR).lerp(shimmer, 0.35 + 0.25 * Math.sin(t * 4));
    },
    dispose(): void {
      geo.dispose();
      boxGeo.dispose();
      for (const g of shapes.values()) g.dispose();
      rimMat.dispose();
      glintGeo.dispose();
      glintMat.dispose();
      mat.dispose();
      ambMat.dispose();
    },
  };
}
export type FishWater3d = ReturnType<typeof createFishWater>;
