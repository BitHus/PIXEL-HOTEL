// THE HERD (animals 24 Dec): draws many small animals of any kind in ONE draw call (THREE.BatchedMesh; an animal out of view costs no
// triangles, three culls a batch per animal). A pose is four numbers per animal (kept in the batch's per-instance colour) and the shader bends the ONE skin with them: the
// head nods, the wings open and beat, the legs swing, the tail turns. `room` = the triangles the animals IN VIEW may use at play zoom:
// everybody starts with the far-off skin and the ones nearest the middle of the screen get the finer ones while there is room (zoomed far
// out nobody does). Fill it every frame (begin, put ..., end). Draw only.
import * as THREE from 'three';
import { animalAt, animalFine, type AnimalKind, type Detail, warmAnimals } from './animals3d.ts';

export interface AnimalPose {
  /** The head's nod (radians, + = down). */
  head?: number;
  /** The wings' beat (radians round the open wing); for the dog: the ears swing out and back (+) or forward (-). */
  flap?: number;
  /** The legs' swing (radians; the legs of the other pair go the other way); for the curled cat: the head's slow look round. */
  step?: number;
  /** Side turn of the tail or the claws (radians); for a bird: 1 = the wings are open (flight), 0 = folded. */
  tail?: number;
}

const BEND = /* glsl */ `
attribute vec3 aPivot;
attribute vec2 aJoint;
vec4 aPose;
vec3 herdBend(vec3 v) {
  if (aJoint.x < 0.5) return v;
  float s = aPivot.x < 0.0 ? -1.0 : 1.0;
  if (aJoint.x < 1.5) { float a = aPose.x * aJoint.y; float c = cos(a), n = sin(a); return vec3(v.x, v.y * c - v.z * n, v.y * n + v.z * c); }
  if (aJoint.x < 2.5) { v.y *= 1.0 + 0.9 * aPose.w * aJoint.y; float a = s * (aPose.y + 1.45 * aPose.w) * aJoint.y; float c = cos(a), n = sin(a); return vec3(v.x * c - v.y * n, v.x * n + v.y * c, v.z); }
  if (aJoint.x < 3.5) { float a = aPose.z * aJoint.y; float c = cos(a), n = sin(a); return vec3(v.x, v.y * c - v.z * n, v.y * n + v.z * c); }
  if (aJoint.x > 5.5) { float a = aPose.x; float c = cos(a), n = sin(a); vec3 q = vec3(v.x, v.y * c - v.z * n, v.y * n + v.z * c); float f = aPose.y * aJoint.y; return q + vec3(sign(v.x) * abs(f) * 0.8, abs(f * aPose.y) * 0.5, -f); }
  float a = (aJoint.x < 4.5 ? aPose.w : aPose.z) * aJoint.y; float c = cos(a), n = sin(a); return vec3(v.x * c + v.z * n, v.y, v.z * c - v.x * n);
}
`;
/** The pose comes out of the batch's per-instance colour; + DARK on the head's nod = the darker shade of the kind. */
const DARK = 100;
const POSE = /* glsl */ `
aPose = getBatchingColor(getIndirectIndex(gl_DrawID));
float herdDark = step(${DARK / 2}.0, aPose.x);
aPose.x -= herdDark * ${DARK}.0;
vColor = vec4(color * (1.0 - 0.2 * herdDark), 1.0);
`;

let mat: THREE.MeshStandardMaterial | null = null;
/** The one animal material (matte clay, vertex colours, bends by joint): only for the herd's batch. */
function animalMat(): THREE.MeshStandardMaterial {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${BEND}`)
      .replace('#include <color_vertex>', POSE)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = herdBend(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aPivot + herdBend(transformed - aPivot);');
  };
  mat.customProgramCacheKey = () => 'animalHerd';
  return mat;
}

if (typeof window !== 'undefined' && typeof WebGL2RenderingContext === 'function') warmAnimals();

const up = new THREE.Vector3(0, 1, 0);
const trisAt = (kind: AnimalKind, d: Detail): number => animalAt(kind, d).getAttribute('position').count / 3;

/** Blocks from the top to the bottom of the screen: at play zoom, and above which everybody keeps the far-off skin. */
const PLAY_VIEW = 14;
const FAR_VIEW = 20;
/** Zoomed in, less of the world is in view: the animals' room grows with it, at most this many times. */
const ROOM_GROWS = 5;

interface One {
  kind: AnimalKind;
  i: number;
  /** Distance from the middle of the screen (< 0 = out of view). */
  far: number;
  detail: Detail;
}

export class AnimalHerd {
  private mesh: THREE.BatchedMesh | null = null;
  /** Kind + detail -> the batch's geometry id. */
  private readonly ids = new Map<string, number>();
  private verts = 0;
  private readonly all: One[] = [];
  private readonly order: One[] = [];
  private n = 0;
  private used = 0;
  private readonly view = new THREE.Matrix4();
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly tilt = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly pose = new THREE.Vector4();

  /** `cap` = the most animals at once. `room` = the most triangles they may use together (may change every frame). `fine` = one animal that
   *  matters (the dog): in a wide view (the square on a phone) it wears animalFine instead of the far-off skin. */
  constructor(private readonly parent: THREE.Object3D, private readonly cap: number, private readonly name: string, public room = Infinity, private readonly shadow = false, private readonly fine = false) {}

  private batch(): THREE.BatchedMesh {
    if (this.mesh) return this.mesh;
    const mesh = new THREE.BatchedMesh(this.cap, 1, 0, animalMat());
    mesh.name = this.name;
    mesh.castShadow = this.shadow; // off for the tiny ones: the shadow budget belongs to trees
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // each animal is culled alone
    mesh.sortObjects = false;
    mesh.raycast = () => {};
    const cull = mesh.onBeforeRender;
    mesh.onBeforeRender = (r, scene, cam, g, m, group) => {
      if (scene) this.look(cam); // the shadow pass (no scene) keeps the skins of the picture
      cull.call(mesh, r, scene, cam, g, m, group);
    };
    mesh.userData.look = (cam: THREE.Camera): void => this.look(cam); // the budget tests look through their own cameras
    this.parent.add(mesh);
    return (this.mesh = mesh);
  }

  private geo(kind: AnimalKind, d: Detail | 'fine'): number {
    const k = `${kind}${d}`;
    let id = this.ids.get(k);
    if (id !== undefined) return id;
    const mesh = this.batch();
    const g = d === 'fine' ? animalFine(kind) : animalAt(kind, d);
    this.verts += g.getAttribute('position').count;
    mesh.setGeometrySize(this.verts, 0);
    id = mesh.addGeometry(g);
    this.ids.set(k, id);
    return id;
  }

  begin(): void {
    this.n = 0;
  }

  /** One animal: feet at (x, y, z), facing `yaw` (0 = +z). `lean` = the whole body tips forward (radians); `dark` = its darker shade. */
  put(kind: AnimalKind, x: number, y: number, z: number, yaw: number, pose: AnimalPose = {}, scale = 1, lean = 0, dark = false): void {
    if (this.n >= this.cap) return;
    const mesh = this.batch();
    const i = this.n++;
    // All three skins at once: the batch must not grow in the middle of a picture.
    if (!this.ids.has(`${kind}0`)) for (const d of [0, 1, 2] as const) this.geo(kind, d);
    if (this.fine) this.geo(kind, 'fine');
    if (i >= mesh.instanceCount) mesh.addInstance(this.geo(kind, 2));
    const one = (this.all[i] ??= { kind, i, far: 0, detail: 2 });
    one.kind = kind;
    one.detail = 2;
    this.q.setFromAxisAngle(up, yaw);
    if (lean) this.q.multiply(this.tilt.set(Math.sin(lean / 2), 0, 0, Math.cos(lean / 2)));
    mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s.setScalar(scale)));
    // setColorAt writes four numbers when it gets a Vector4 (three's own way to give an alpha).
    mesh.setColorAt(i, this.pose.set((pose.head ?? 0) + (dark ? DARK : 0), pose.flap ?? 0, pose.step ?? 0, pose.tail ?? 0));
  }

  end(): void {
    const mesh = this.mesh;
    if (!mesh) return;
    this.used = 0;
    for (let i = 0; i < mesh.instanceCount; i++) {
      mesh.setVisibleAt(i, i < this.n);
      if (i >= this.n) continue;
      const o = this.all[i]!;
      mesh.setGeometryIdAt(i, this.geo(o.kind, 2));
      this.used += trisAt(o.kind, 2);
    }
    mesh.visible = this.n > 0;
  }

  /** Picks the skins for this camera (the batch calls it right before it draws). */
  look(cam: THREE.Camera): void {
    const mesh = this.mesh;
    if (!mesh) return;
    const { order, ball } = this;
    order.length = 0;
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    const o3 = cam as THREE.OrthographicCamera;
    const tall = o3.isOrthographicCamera ? (o3.top - o3.bottom) / o3.zoom : PLAY_VIEW;
    const wide = tall > FAR_VIEW;
    let left = this.room * Math.min(ROOM_GROWS, Math.max(1, (PLAY_VIEW / tall) ** 2));
    this.used = 0;
    for (let i = 0; i < this.n; i++) {
      const o = this.all[i]!;
      o.detail = 2;
      mesh.getMatrixAt(i, this.m);
      ball.copy(animalAt(o.kind, 2).boundingSphere!).applyMatrix4(this.m).applyMatrix4(mesh.matrixWorld);
      ball.radius *= 1.3; // an open wing, a turned head
      if (!this.frustum.intersectsSphere(ball)) continue;
      ball.center.applyMatrix4(this.view);
      o.far = ball.center.x ** 2 + ball.center.y ** 2;
      left -= trisAt(o.kind, 2);
      order.push(o);
    }
    order.sort((a, b) => a.far - b.far);
    if (!wide)
      for (const d of [1, 0] as const)
        for (const o of order) {
          const more = trisAt(o.kind, d) - trisAt(o.kind, o.detail);
          if (o.detail !== d + 1 || more > left) continue;
          o.detail = d;
          left -= more;
        }
    const fine = this.fine && wide;
    for (let i = 0; i < this.n; i++) mesh.setGeometryIdAt(i, this.geo(this.all[i]!.kind, fine ? 'fine' : this.all[i]!.detail));
    for (const o of order) this.used += fine ? animalFine(o.kind).getAttribute('position').count / 3 : trisAt(o.kind, o.detail);
  }

  /** Draw calls now. */
  get calls(): number {
    return this.n > 0 ? 1 : 0;
  }
  get count(): number {
    return this.n;
  }
  /** Triangles of the animals in the last picture (before the first one: of all of them, far off). */
  get tris(): number {
    return this.n > 0 ? this.used : 0;
  }

  /** The skins are shared and stay; the batch (a copy of the ones it used) goes. */
  dispose(): void {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.mesh = null;
    this.ids.clear();
    this.verts = 0;
    this.n = 0;
  }
}
