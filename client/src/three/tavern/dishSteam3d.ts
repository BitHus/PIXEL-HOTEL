// STEAM OVER A SERVED DISH (27 Dec: the thin curl in the dish model was lost on a phone): two soft white wisps that rise from every hot plate
// on a table or the bar while it is eaten. They lean away from the guest, over the table, so the face stays free. One draw call and two
// triangles a dish, whatever the count; the shader moves it, nothing runs per frame here. Look only.
import * as THREE from 'three';
import { reducedMotion } from '../kit.ts';

/** Width and height of the plume, how high over the table it starts, and how far its top drifts from the guest (units). */
const [WIDE, HIGH, START, DRIFT] = [0.46, 0.66, 0.12, 0.24];
const MAX = 64;

const vert = `varying vec2 vUv; varying float vSeed;
void main(){
  vUv = uv;
  mat4 m = modelMatrix * instanceMatrix;
  vec3 at = m[3].xyz;
  vSeed = fract(at.x * 0.37 + at.z * 0.73) * 6.28;
  vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  at += side * position.x * ${WIDE.toFixed(2)} + vec3(0.0, ${START.toFixed(2)} + uv.y * ${HIGH.toFixed(2)}, 0.0) + normalize(m[2].xyz) * uv.y * uv.y * ${DRIFT.toFixed(2)};
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const frag = `varying vec2 vUv; varying float vSeed; uniform float uTime;
float wisp(float x0, float seed, float top){
  float v = vUv.y / top;
  float mid = x0 + 0.13 * sin(v * 6.0 - uTime * 1.9 + seed) * (0.35 + v * 0.65);
  float w = mix(0.075, 0.13, v);
  float body = 1.0 - smoothstep(w * 0.35, w, abs(vUv.x - mid));
  float puff = 0.78 + 0.22 * sin(v * 10.0 - uTime * 3.1 + seed);
  return body * puff * smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.5, 1.0, v));
}
void main(){
  float a = max(wisp(0.33, vSeed, 0.82), wisp(0.66, vSeed + 2.4, 1.0));
  gl_FragColor = vec4(vec3(0.94, 0.95, 0.97), a * 0.95);
  #include <colorspace_fragment>
}`;

export interface HotSpot { x: number; y: number; z: number; spin: number }

export class DishSteam3d {
  private readonly mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  private readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mat, MAX);
  private readonly o = new THREE.Object3D();

  constructor(parent: THREE.Object3D) {
    const m = this.mesh;
    m.name = 'dish-steam';
    m.count = 0;
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.raycast = () => {};
    m.onBeforeRender = () => void (this.mat.uniforms.uTime!.value = reducedMotion() ? 0 : (performance.now() / 1000) % 3600);
    parent.add(m);
  }

  /** The hot dishes on show now; `spin` = the way their guest looks. */
  set(spots: readonly HotSpot[]): void {
    const n = Math.min(MAX, spots.length);
    for (let i = 0; i < n; i++) {
      const s = spots[i]!;
      this.o.position.set(s.x, s.y, s.z);
      this.o.rotation.y = s.spin;
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  get count(): number {
    return this.mesh.count;
  }
}
