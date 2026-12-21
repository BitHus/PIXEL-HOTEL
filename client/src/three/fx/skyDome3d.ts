// SKY BACKDROP (look round "werelden" 21 Dec, point 3): ONE full-screen triangle (1 triangle, 1 draw call, no depth) drawn first that turns
// the flat sky colour into: a two-tone gradient (the scene's own sky colour at the bottom, one palette step deeper toward navy at the top),
// a pale MIST SEA with a few flat cloud plumes that lies far under the world (a world-fixed plane, so it parallaxes with the camera),
// and by night a field of stars and a moon disc. The colour is READ from scene.background every frame (the land's sky clock, the stage's
// day / night), so the horizon always equals the fog and the world's edge melts into it. Works for orthographic and perspective cameras
// (per-pixel ray = far point minus near point). Reduced motion = the plumes stand still. No rules here; no geometry beyond the triangle.
import * as THREE from 'three';
import { hex, reducedMotion } from '../kit.ts';

const VERT = /* glsl */ `
varying vec2 vNdc;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
varying vec3 vNear;
varying vec3 vFar;
void main() {
  vec2 p = position.xy;
  vNdc = p;
  vec4 a = uInvProj * vec4(p, -1.0, 1.0);
  vec4 b = uInvProj * vec4(p, 1.0, 1.0);
  vNear = (uCamWorld * vec4(a.xyz / a.w, 1.0)).xyz;
  vFar = (uCamWorld * vec4(b.xyz / b.w, 1.0)).xyz;
  gl_Position = vec4(p, 1.0, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vNdc;
varying vec3 vNear;
varying vec3 vFar;
uniform vec3 uHor;
uniform vec3 uTop;
uniform vec3 uMist;
uniform vec3 uMoonCol;
uniform float uNight;
uniform float uTime;
uniform float uYaw;
uniform float uPlaneY;
uniform float uAspect;
uniform float uPx;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float v = clamp(vNdc.y * 0.5 + 0.5, 0.0, 1.0);
  // the two-tone sky: bottom = the fog colour, top = one step deeper (quantised to 4 bands = no smooth screen-wide ramp, pixel look)
  float band = floor(smoothstep(0.15, 1.0, v) * 4.0) / 4.0;
  vec3 col = mix(uHor, uTop, band);
  // the mist sea: a plane far under the world, flat plumes, 3 toon steps
  vec3 dir = normalize(vFar - vNear);
  if (dir.y < -0.05) {
    float t = (uPlaneY - vNear.y) / dir.y;
    vec2 g = (vNear + dir * t).xz;
    vec2 gs = vec2(g.x * 0.5 + g.y * 0.5, (g.y - g.x) * 1.6);
    float n = vn(gs * 0.09 + vec2(uTime * 0.014, 0.0)) * 0.65 + vn(gs * 0.21 - vec2(uTime * 0.02, 0.0)) * 0.35;
    float cl = floor(smoothstep(0.5, 0.6, n) * 3.0) / 3.0;
    col = mix(col, uMist, cl * 0.9);
  }
  // night: stars (screen space, turning with the camera yaw) and the moon
  if (uNight > 0.02) {
    vec2 sp = vec2(vNdc.x * uAspect + uYaw * 1.6, vNdc.y) * 0.5;
    vec2 q = sp * 90.0;
    vec2 c = floor(q);
    float h = h21(c + 7.0);
    vec2 f = fract(q) - 0.5;
    float star = step(0.94, h) * step(length(f), 0.2 + 0.1 * h);
    col = mix(col, vec3(0.96, 0.93, 0.82), star * uNight * (0.45 + 0.4 * h21(c)));
    vec2 m = vec2(vNdc.x * uAspect + uYaw * 1.6 + 0.62 * uAspect, vNdc.y - 0.7);
    float r = length(m);
    float disc = step(r, 0.085);
    float bite = step(length(m - vec2(0.03, 0.02)), 0.07);
    col = mix(col, uMoonCol, disc * bite * uNight * smoothstep(0.55, 0.8, v));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export interface SkyBackdrop {
  mesh: THREE.Mesh;
  dispose(): void;
}

const tmp = new THREE.Color();
const rgb = { r: 0, g: 0, b: 0 };

/**
 * Adds the sky backdrop to `parent`. `planeY` = the height of the mist plane (far under the world). The colours come from
 * scene.background each frame: bright sky = day, dark = night (stars and the moon fade in under a luminance of ~0.35).
 */
export function createSkyBackdrop(parent: THREE.Object3D, planeY = -9): SkyBackdrop {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uHor: { value: new THREE.Vector3(0.56, 0.78, 0.93) },
      uTop: { value: new THREE.Vector3(0.4, 0.6, 0.85) },
      uMist: { value: new THREE.Vector3(0.9, 0.95, 1) },
      uMoonCol: { value: new THREE.Vector3(0.96, 0.92, 0.78) },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uYaw: { value: 0 },
      uPlaneY: { value: planeY },
      uAspect: { value: 1 },
      uPx: { value: 1 },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky-backdrop';
  mesh.raycast = () => {};
  const navy = new THREE.Color(hex('navy'));
  const white = new THREE.Color(hex('white'));
  const steel = new THREE.Color(hex('steel'));
  const moon = new THREE.Color(hex('cream'));
  mesh.onBeforeRender = (_r, scene, camera) => {
    const bg = scene.background;
    if (!(bg instanceof THREE.Color)) return;
    const u = mat.uniforms;
    camera.updateMatrixWorld();
    (u.uInvProj!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (u.uCamWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    bg.getRGB(rgb, THREE.SRGBColorSpace);
    const luma = rgb.r * 0.3 + rgb.g * 0.59 + rgb.b * 0.11;
    const night = Math.min(1, Math.max(0, (0.34 - luma) / 0.16));
    const set = (name: string, c: THREE.Color): void => {
      c.getRGB(rgb, THREE.SRGBColorSpace);
      (u[name]!.value as THREE.Vector3).set(rgb.r, rgb.g, rgb.b);
    };
    tmp.copy(bg);
    set('uHor', tmp);
    tmp.copy(bg).lerp(navy, 0.22 + 0.1 * night);
    set('uTop', tmp);
    tmp.copy(bg).lerp(night > 0.5 ? steel : white, night > 0.5 ? 0.3 : 0.4);
    set('uMist', tmp);
    set('uMoonCol', moon);
    u.uNight!.value = night;
    u.uTime!.value = reducedMotion() ? 0 : performance.now() / 1000;
    const e = camera.matrixWorld.elements;
    u.uYaw!.value = Math.atan2(-e[8]!, -e[10]!) * 0.5;
    u.uAspect!.value = (camera as THREE.OrthographicCamera).right && (camera as THREE.OrthographicCamera).top ? Math.abs((camera as THREE.OrthographicCamera).right / (camera as THREE.OrthographicCamera).top) : ((camera as THREE.PerspectiveCamera).aspect ?? 1);
  };
  parent.add(mesh);
  return {
    mesh,
    dispose() {
      parent.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
