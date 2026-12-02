// REALM FX (B1 S3; moved from the /voxel.html prototype fx.ts): punch feedback. CRACKS on every block the saved realm lists in
// realm.cracks (the game's crack textures, blocks/blockTextures.ts; a pool of boxes, share = hits / hardness), a little squash of the
// block just hit, break CHIPS (one instanced mesh, gravity, bounce on the realm), the target outline and the red "too far" shake.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crackTexture } from '../blocks/blockTextures.ts';
import type { Rgb } from './realmMesher.ts';
import { isSolid, type RealmGrid as Realm } from '@pixel-hotel/shared';

const MAX_CHIPS = 48;
/** At most this many cracked blocks show at once (the nearest ones; cracks heal after BLOCK_HEAL_MS anyway). */
const MAX_CRACKS = 8;
const CHIP_LIFE_S = 0.9;
const FAR_S = 0.45;

/** The 12 edges of a cell as thin bars in one mesh (GL lines are 1 px: invisible on a phone). Depth-tested: hidden behind buildings (TESTER 3 DEC #3). */
function cellFrame(color: string, thick: number): THREE.Mesh {
  const bars: THREE.BufferGeometry[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-0.5, 0.5])
      for (const b of [-0.5, 0.5]) {
        const size = [thick, thick, thick];
        size[axis] = 1 + thick;
        const at = [0, 0, 0];
        at[(axis + 1) % 3] = a;
        at[(axis + 2) % 3] = b;
        bars.push(new THREE.BoxGeometry(size[0], size[1], size[2]).translate(at[0]!, at[1]!, at[2]!));
      }
  const m = new THREE.Mesh(mergeGeometries(bars), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 10;
  m.visible = false;
  return m;
}

export class VoxelFx {
  private readonly crack: THREE.Mesh;
  private readonly crackPool: THREE.Mesh[] = [];
  private readonly crackMats: THREE.MeshBasicMaterial[];
  private readonly chips: THREE.InstancedMesh;
  private readonly chip: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; life: number }[] = [];
  readonly marker: THREE.Mesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly one = new THREE.Vector3();
  private punchT = -1;
  /** THE ONE TARGET (yellow) and the red "too far" shake. */
  private readonly aim = cellFrame('#fee761', 0.06);
  private readonly far = cellFrame('#e43b44', 0.08);
  private farAt = { x: 0, y: 0, z: 0 };
  private farT = -Infinity;

  constructor(
    scene: THREE.Scene,
    private realm: Realm,
  ) {
    this.crackMats = [1, 2, 3].map((s) => new THREE.MeshBasicMaterial({ map: crackTexture(s), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), this.crackMats[0]);
    this.crack.visible = false;
    scene.add(this.crack);
    for (let i = 0; i < MAX_CRACKS; i++) {
      const m = new THREE.Mesh(this.crack.geometry, this.crackMats[0]);
      m.visible = false;
      this.crackPool.push(m);
      scene.add(m);
    }
    this.chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.8 }), MAX_CHIPS);
    this.chips.count = 0;
    this.chips.frustumCulled = false;
    scene.add(this.chips);
    // The face a placed block would go on: a soft ring-square on that face.
    this.marker = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: '#fee761', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    this.marker.visible = false;
    scene.add(this.marker, this.aim, this.far);
  }

  /** The grid the chips bounce on (a new realm grid after a reload). */
  setRealm(r: Realm): void {
    this.realm = r;
  }

  /** Outlines the one target cell (null = none). */
  target(c: { x: number; y: number; z: number } | null): void {
    this.aim.visible = !!c;
    if (c) this.aim.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
  }

  /** This cell is out of reach: a red outline that shakes. */
  tooFar(c: { x: number; y: number; z: number }, t: number): void {
    this.farAt = { x: c.x + 0.5, y: c.y + 0.5, z: c.z + 0.5 };
    this.farT = t;
  }

  /** Shows the crack on block (x, y, z) at this share of its hits (0 hides it), with a short squash. */
  hit(x: number, y: number, z: number, share: number, t: number): void {
    if (share <= 0) {
      this.crack.visible = false;
      return;
    }
    this.crack.visible = true;
    this.crack.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.crack.material = this.crackMats[Math.min(2, Math.floor(share * 3))]!;
    this.punchT = t;
  }

  /** The saved cracks (share = hits / hardness, 0..1): one crack box each, the stage by the share. The one just hit squashes. */
  cracks(list: readonly { x: number; y: number; z: number; share: number }[]): void {
    this.crack.visible = false;
    this.crackPool.forEach((m, i) => {
      const c = list[i];
      m.visible = !!c && c.share > 0;
      if (!c) return;
      m.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      m.material = this.crackMats[Math.min(2, Math.floor(c.share * 3))]!;
      const near = this.crack.position.distanceToSquared(m.position) < 0.01;
      m.scale.copy(near ? this.crack.scale : this.one.set(1, 1, 1));
    });
  }

  hideCrack(): void {
    this.crack.visible = false;
  }

  /** Break chips of this colour fly out of block (x, y, z). */
  burst(x: number, y: number, z: number, color: Rgb, n = 10): void {
    const c = new THREE.Color(color[0], color[1], color[2]);
    for (let i = 0; i < n; i++) {
      if (this.chip.length >= MAX_CHIPS) {
        this.chip.shift();
        this.colors.shift();
      }
      this.colors.push(c);
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 1.6;
      this.chip.push({
        p: new THREE.Vector3(x + 0.3 + Math.random() * 0.4, y + 0.3 + Math.random() * 0.5, z + 0.3 + Math.random() * 0.4),
        v: new THREE.Vector3(Math.cos(a) * s, 2.5 + Math.random() * 2.5, Math.sin(a) * s),
        r: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0),
        life: CHIP_LIFE_S * (0.7 + Math.random() * 0.5),
      });
    }
  }
  private readonly colors: THREE.Color[] = [];

  /** Shows the place marker on a face (n = its normal) or hides it (null). */
  mark(at: { x: number; y: number; z: number; n: readonly number[] } | null): void {
    this.marker.visible = !!at;
    if (!at) return;
    const [nx, ny, nz] = at.n as [number, number, number];
    this.marker.position.set(at.x + 0.5 + nx * 0.505, at.y + 0.5 + ny * 0.505, at.z + 0.5 + nz * 0.505);
    this.marker.lookAt(this.marker.position.x + nx, this.marker.position.y + ny, this.marker.position.z + nz);
  }

  update(dt: number, t: number): void {
    // The squash of a punched block: a quick pulse on the crack box.
    const k = this.punchT < 0 ? 0 : Math.max(0, 1 - (t - this.punchT) / 0.15);
    this.crack.scale.setScalar(1 - k * 0.06);
    const age = (t - this.farT) / FAR_S;
    this.far.visible = age >= 0 && age < 1;
    if (this.far.visible) {
      const shake = Math.sin(age * Math.PI * 8) * 0.12 * (1 - age);
      this.far.position.set(this.farAt.x + shake, this.farAt.y, this.farAt.z - shake);
    }
    for (let i = this.chip.length - 1; i >= 0; i--) {
      const c = this.chip[i]!;
      c.life -= dt;
      if (c.life <= 0) {
        this.chip.splice(i, 1);
        this.colors.splice(i, 1);
        continue;
      }
      c.v.y -= 18 * dt;
      c.p.addScaledVector(c.v, dt);
      if (isSolid(this.realm, Math.floor(c.p.x), Math.floor(c.p.y - 0.08), Math.floor(c.p.z)) && c.v.y < 0) {
        c.p.y = Math.floor(c.p.y - 0.08) + 1.08;
        c.v.y *= -0.35;
        c.v.x *= 0.6;
        c.v.z *= 0.6;
      }
      c.r.x += dt * 8;
      c.r.y += dt * 6;
    }
    this.chip.forEach((c, i) => {
      this.one.setScalar(Math.min(1, c.life / 0.25));
      this.m.compose(c.p, this.q.setFromEuler(c.r), this.one);
      this.chips.setMatrixAt(i, this.m);
      this.chips.setColorAt(i, this.colors[i]!);
    });
    this.chips.count = this.chip.length;
    this.chips.instanceMatrix.needsUpdate = true;
    if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
  }
}

/** The realm game name. */
export { VoxelFx as RealmFx };
