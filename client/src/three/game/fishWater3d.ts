// FISHING 10 Dec: the water life of fishing (look only; the numbers are fishLook.ts, the rules shared/src/fishing.ts).
//   createSplash: one instanced mesh of droplets thrown up where the bobber lands, the fish bites, is hooked or comes out (1 draw call).
//   createFishWater: fish SHADOWS under the surface: a few that drift about the pond while no line is out (there are fish here), and THE
//   one that comes for the bait: it closes in while the line waits, darts at each nibble, sits under the bobber at the bite and pulls
//   the bobber side to side in the reel. Its length follows the catch (a big fish = a big shadow); ultra rare and legendary shimmer in
//   their rank colour. 2 draw calls (the drifting ones are one instanced mesh).
import * as THREE from 'three';

const DROPS = 16;
const DROP_MS = 650;
const GRAVITY = 7;

/** Splash droplets: burst(at, power 0..1.5) throws some up; update(dtMs) moves them. */
export function createSplash() {
  const geo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  const mat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.9, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, DROPS);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const pos = Array.from({ length: DROPS }, () => new THREE.Vector3());
  const vel = Array.from({ length: DROPS }, () => new THREE.Vector3());
  const age = new Array<number>(DROPS).fill(DROP_MS);
  const floorY = new Array<number>(DROPS).fill(0);
  const m4 = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  let next = 0;
  let live = 0;
  return {
    mesh,
    burst(at: THREE.Vector3, power = 1): void {
      const n = Math.max(3, Math.round(6 + 6 * power));
      for (let i = 0; i < n; i++) {
        const k = next;
        next = (next + 1) % DROPS;
        const a = Math.random() * Math.PI * 2;
        const r = (0.6 + Math.random() * 0.8) * (0.6 + power * 0.5);
        pos[k]!.copy(at);
        vel[k]!.set(Math.cos(a) * r, (1.6 + Math.random() * 1.4) * (0.7 + power * 0.4), Math.sin(a) * r);
        age[k] = 0;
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
        const alive = age[i]! < DROP_MS && pos[i]!.y >= floorY[i]! - 0.01;
        if (alive) {
          vel[i]!.y -= GRAVITY * dt;
          pos[i]!.addScaledVector(vel[i]!, dt);
        }
        const s = alive ? Math.max(0.2, 1 - age[i]! / DROP_MS) : 0.0001;
        m4.compose(pos[i]!, q, sc.copy(one).multiplyScalar(s));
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
  const one = new THREE.Mesh(geo, mat);
  one.visible = false;
  one.renderOrder = 2;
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
    /** Sets this cast's fish look: length (world units) and shimmer colour (null = a plain shadow); `square` = a chest's shadow. */
    castLook(len: number, shimmerHex: string | null, square = false): void {
      one.geometry = square ? boxGeo : geo;
      one.scale.set(len, 1, len);
      shimmerOn = shimmerHex !== null;
      if (shimmerHex) shimmer.set(shimmerHex);
      mat.color.copy(SHADOW_COLOR);
    },
    /** THE fish this frame: where it is (world), the way it faces (yaw, radians: 0 = head to +x), how clear it is; null = hidden. */
    place(at: THREE.Vector3 | null, faceYaw: number, opacity: number, t: number): void {
      one.visible = at !== null && opacity > 0.01;
      if (!at || !one.visible) return;
      let turn = faceYaw - yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      yaw += turn * 0.2;
      one.position.set(at.x, at.y + 0.014, at.z);
      one.rotation.y = yaw + Math.sin(t * 7) * 0.1;
      mat.opacity = opacity;
      if (shimmerOn) mat.color.copy(SHADOW_COLOR).lerp(shimmer, 0.35 + 0.25 * Math.sin(t * 4));
    },
    dispose(): void {
      geo.dispose();
      boxGeo.dispose();
      mat.dispose();
      ambMat.dispose();
    },
  };
}
export type FishWater3d = ReturnType<typeof createFishWater>;
