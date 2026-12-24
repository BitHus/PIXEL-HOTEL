// C3 THE FOE'S BAR (22 Dec): one billboard quad over an awake enemy (one draw call; the old bar took two and showed only after a hit):
// an ink frame, what is left in amber (red means danger to YOU, nothing else), the piece the last blow took in white for a moment, and a
// dark notch per plain hit it still takes, so 'two more' is read at a glance.
import * as THREE from 'three';
import { hex } from '../kit.ts';

const W = 0.6; // 24 Dec: was 0.78 x 0.15, three foes in a heap showed one yellow stack
const H = 0.12;
/** More hits than this and the notches would be a comb: none are drawn. */
export const NOTCH_MAX = 8;
/** How fast the white piece drains (share of the bar per second). */
const LAG_PER_S = 1.4;

/** Pure: one plain hit as a share of the whole bar (0 = no notches: too many, or one hit is all it takes). */
export function notchStep(maxHp: number, attackMin: number, attackMax: number): number {
  const hit = (attackMin + attackMax) / 2;
  if (!(hit > 0) || !(maxHp > 0)) return 0;
  const n = maxHp / hit;
  return n <= 1 || n > NOTCH_MAX ? 0 : 1 / n;
}

const geo = new THREE.PlaneGeometry(1, 1);

export interface FoeBar {
  root: THREE.Mesh;
  /** `quiet` = not the foe that strikes or that you just hit: half as strong (24 Dec: four equal bars said nothing). */
  set(frac: number, step: number, dtS: number, quiet?: boolean): void;
  dispose(): void;
}

export function buildFoeBar(): FoeBar {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uFrac: { value: 1 },
      uLag: { value: 1 },
      uStep: { value: 0 },
      uAlpha: { value: 1 },
      uFill: { value: new THREE.Color(hex('gold')) },
      uLip: { value: new THREE.Color(hex('butter')) },
      uInk: { value: new THREE.Color(hex('ink')) },
      uEmpty: { value: new THREE.Color(hex('outline')) },
    },
    // A billboard: the quad is laid out in view space round the mesh's own origin (the parents' scale counts, their turn does not).
    vertexShader: `varying vec2 vP; void main() { vP = uv; float s = length(modelMatrix[1].xyz); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * vec2(${W}, ${H}) * s; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uFrac; uniform float uLag; uniform float uStep; uniform float uAlpha; uniform vec3 uFill; uniform vec3 uLip; uniform vec3 uInk; uniform vec3 uEmpty; varying vec2 vP;
      void main() {
        vec2 b = vec2(${(0.028 / W).toFixed(4)}, ${(0.028 / H).toFixed(4)});
        vec3 c = uInk;
        vec2 q = (vP - b) / (1.0 - 2.0 * b);
        if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
          c = q.x < uFrac ? (q.y > 0.62 ? uLip : uFill) : q.x < uLag ? vec3(1.0) : uEmpty;
          if (uStep > 0.0 && q.x < uFrac) { float m = mod(q.x, uStep); if (q.x > uStep * 0.5 && min(m, uStep - m) < 0.014) c = uInk; }
        }
        gl_FragColor = vec4(c, uAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, // drawn after the solid world, over it
    depthTest: false,
    depthWrite: false,
  });
  const root = new THREE.Mesh(geo, mat);
  root.renderOrder = 22; // over the danger circle (20) and the slash (21)
  root.frustumCulled = false;
  root.raycast = () => {};
  root.visible = false;
  let lag = 1;
  return {
    root,
    set(frac, step, dtS, quiet = false) {
      const al = mat.uniforms.uAlpha!;
      al.value += ((quiet ? 0.45 : 1) - al.value) * Math.min(1, dtS * 12);
      const f = Math.min(1, Math.max(0, frac));
      lag = Math.max(f, lag - LAG_PER_S * dtS * Math.max(0.15, lag - f + 0.15));
      mat.uniforms.uFrac!.value = f;
      mat.uniforms.uLag!.value = lag;
      mat.uniforms.uStep!.value = step;
    },
    dispose: () => mat.dispose(),
  };
}
