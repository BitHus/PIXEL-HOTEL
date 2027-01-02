// A CLOSE LOOK over your own doll's shoulder (owner 27 Dec: 'zoveel mogelijk het poppetje erin'): the lens that glides from the room's view to behind the
// doll and back, the softer light it draws with, and a set that stands in the room at that spot. Pouring (pourScene3d.ts) and the pan (panScene3d.ts) are
// built on it; a next one (forge, casks) gives its own view and set. Pure numbers: closeShot.ts. The low panel: closePanel.ts. Look only.
import * as THREE from 'three';
import { easeGlide, glide, type View } from './closeShot.ts';

const V = new THREE.Vector3();
const [EYE, LOOK, FWD] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
export const UP = new THREE.Vector3(0, 1, 0);
const [Q0, Q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
const M = new THREE.Matrix4();
const START_FOV = 5;
const [CANDLE, SKY] = [new THREE.Color('#fff3e6'), new THREE.Color('#dcdce2')];

/** What a set draws in its own light: the colours are the ones you see: no tone mapping, no lamp. */
export const END = '#include <colorspace_fragment>';
const VERT = `varying vec3 vN; varying vec3 vP; varying vec2 vUv;
#ifdef USE_INSTANCING_COLOR
  varying vec3 vC;
#endif
uniform float uTilt; uniform float uH;
void main() {
  vUv = uv; vP = position;
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  vec3 p = position;
  p.y += uTilt * p.x * step(0.5, uv.y) / max(uH, 0.02);
  #ifdef USE_INSTANCING
    vec4 w = instanceMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #else
    vec4 w = vec4(p, 1.0); vN = normalize(normalMatrix * normal);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * w;
}`;
export const shader = (uniforms: Record<string, THREE.IUniform>, frag: string, o: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ uniforms: { uTilt: { value: 0 }, uH: { value: 1 }, ...uniforms }, vertexShader: VERT, fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec2 vUv;\n${frag}`, ...o });

/** What can be seen, and every lamp in it. Hidden parts are skipped whole; a lamp the light pool hid (core/lightPool3d.ts) still counts: its stand-in copies it. */
export function seenOrLight(o: THREE.Object3D, f: (o: THREE.Object3D) => void): void {
  if (!o.visible && !(o as THREE.Light).isLight) return;
  f(o);
  for (const c of o.children) seenOrLight(c, f);
}

export class CloseLook3d {
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  readonly root = new THREE.Group();
  /** 0..1 the glide. */
  protected k = 0;
  protected yaw = 0;
  /** Seconds it is on screen. */
  protected t = 0;

  /** The light of this look: how far the lamps go to white and what is left of their power, how far the sky goes to white and how strong it is. */
  protected mood = { white: 0.8, lamp: 0.5, sky: 0.75, fill: 1.25 };

  /** What does not belong in this look (drawn for the room's view). */
  protected away = (_o: THREE.Object3D): boolean => false;

  /** `view` = the lens at rest in the set's own frame; `clear` = nothing nearer than this before the thing you look at is drawn (a wall behind the doll). */
  constructor(name: string, private readonly view: (w: number, h: number) => View, private readonly clear: number) {
    this.root.name = name;
    this.root.visible = false;
  }

  /** The close look is (partly) on screen: draw with `camera`. */
  get on(): boolean {
    return this.k > 0;
  }
  /** It has the whole screen. */
  get full(): boolean {
    return this.k >= 1;
  }
  /** From the set to the eye, on the ground (which walls are cut away). */
  ground(): { x: number; z: number } {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }
  /** The set stands at `at`, turned to `yaw`. */
  protected put(at: THREE.Vector3): void {
    this.root.position.copy(at);
    this.root.rotation.y = this.yaw;
    this.root.updateMatrixWorld(true);
  }
  /** One frame nearer or back. */
  protected glideTo(open: boolean, dt: number, still: boolean): void {
    this.k = glide(this.k, open, dt, still);
    this.root.visible = this.k > 0;
    this.root.scale.setScalar(Math.min(1, 0.6 + this.k * 1.6));
    if (this.k > 0) this.t += dt;
  }

  /** Draws with the room's candles whiter and softer (owner: no yellow cast): so near, their amber painted wood and skin one orange. Only colours and powers
   *  of the lights that are there change, for this one draw; their number never does (that would build every material again). */
  draw(scene: THREE.Scene, render: () => void): void {
    const e = easeGlide(this.k);
    const was: [THREE.Light, number, THREE.Color][] = [];
    const signs: THREE.Object3D[] = [];
    seenOrLight(scene, (o) => {
      // The words on the doors hang for the room's view: so near they would be half a word behind the cask.
      if (o.visible && this.away(o)) signs.push(o);
      if (!(o instanceof THREE.PointLight || o instanceof THREE.HemisphereLight) || o.intensity === 0) return;
      was.push([o, o.intensity, o.color.clone()]);
      if (o instanceof THREE.PointLight) {
        o.color.lerp(CANDLE, this.mood.white * e);
        o.intensity *= 1 + (this.mood.lamp - 1) * e;
      } else if (o instanceof THREE.HemisphereLight) {
        o.color.lerp(SKY, this.mood.sky * e);
        o.intensity *= 1 + (this.mood.fill - 1) * e;
      }
    });
    for (const o of signs) o.visible = false;
    render();
    for (const o of signs) o.visible = true;
    for (const [l, i, c] of was) {
      l.intensity = i;
      l.color.copy(c);
    }
  }

  /** After the room's camera moved: the lens between its view and the close one. */
  aim(from: THREE.OrthographicCamera, w: number, h: number): void {
    const cam = this.camera;
    const e = easeGlide(this.k);
    const v = this.view(w, h);
    this.root.localToWorld(EYE.set(...v.eye));
    this.root.localToWorld(LOOK.set(...v.look));
    const dist1 = EYE.distanceTo(LOOK);
    Q1.setFromRotationMatrix(M.lookAt(EYE, LOOK, UP));
    // The room's view has no perspective: a very long lens from far away looks the same, and from there it flies in.
    from.updateMatrixWorld();
    Q0.setFromRotationMatrix(from.matrixWorld);
    FWD.set(0, 0, -1).applyQuaternion(Q0);
    const [from0, axis] = [V.setFromMatrixPosition(from.matrixWorld), FWD];
    const start = from0.addScaledVector(axis, LOOK.clone().sub(from0).dot(axis)).addScaledVector(UP.clone().applyQuaternion(Q0), (from.top + from.bottom) / 2 / from.zoom);
    const rad = Math.PI / 180;
    const h0 = (from.top - from.bottom) / from.zoom;
    const h1 = 2 * dist1 * Math.tan((v.fov / 2) * rad);
    cam.fov = START_FOV + (v.fov - START_FOV) * e;
    cam.aspect = w / h;
    const dist = (h0 * (h1 / h0) ** e) / (2 * Math.tan((cam.fov / 2) * rad));
    cam.quaternion.slerpQuaternions(Q0, Q1, e);
    cam.position.copy(start.lerp(LOOK, e)).addScaledVector(FWD.set(0, 0, -1).applyQuaternion(cam.quaternion), -dist);
    // What stands behind the doll (a wall, the shelves) never comes between.
    cam.near = Math.max(0.62, dist - 45 * (1 - e) - this.clear);
    cam.far = dist + 60;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
