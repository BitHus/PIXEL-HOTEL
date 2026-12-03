// STATION TIMER 3D (owner 3 Dec): every station ring in ONE draw call. An instanced camera-facing quad; the fragment shader draws a small
// round badge: ink rim (D6), a band that fills clockwise from the top (candle while working, green when ready, grey dashed when it needs
// input), an ink well in the middle. No digits, no texture, no light; unlit and matte. Rules: stationTimer.ts (pure).
import * as THREE from 'three';
import { reducedMotion } from '../core/particles3d.ts';
import { readyBob, readyPopScale, STATION_RING_LIFT, STATION_RING_SIZE, type StationRing } from './stationTimer.ts';

/** At most this many rings at once (a tavern has a few barrels and stoves). */
const RING_MAX = 24;
const STATE_CODE: Record<StationRing['state'], number> = { working: 0, ready: 1, needs: 2 };

const VERT = /* glsl */ `
attribute vec3 aCenter;
attribute vec4 aData;
uniform float uSize;
varying vec2 vUv;
varying vec2 vData;
void main() {
  vUv = position.xy * 2.0;
  vData = aData.xy;
  vec4 mv = viewMatrix * vec4(aCenter, 1.0);
  mv.xy += position.xy * uSize * aData.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uTrack;
uniform vec3 uWork;
uniform vec3 uReady;
uniform vec3 uNeed;
uniform vec3 uLit;
varying vec2 vUv;
varying vec2 vData;
float band(float r, float a, float b, float aa) { return smoothstep(a - aa, a + aa, r) * (1.0 - smoothstep(b - aa, b + aa, r)); }
void main() {
  float r = length(vUv);
  float aa = max(fwidth(r), 0.02);
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (alpha <= 0.0) discard;
  float ang = atan(vUv.x, vUv.y);
  if (ang < 0.0) ang += 6.2831853;
  float f = ang / 6.2831853;
  float state = vData.y;
  vec3 ring = uTrack;
  if (state < 0.5) ring = f <= vData.x ? uWork : uTrack;
  else if (state < 1.5) ring = uReady;
  else ring = mod(floor(f * 16.0), 2.0) < 0.5 ? uNeed : uTrack;
  // Light from the top-left: the upper band a touch lighter (matte, no glow).
  ring *= 1.0 + 0.10 * clamp(vUv.y - vUv.x * 0.5, -1.0, 1.0);
  vec3 col = uInk;
  col = mix(col, ring, band(r, 0.56, 0.84, aa));
  // D6: one lit top edge just inside the outer ink rim.
  col = mix(col, uLit, band(r, 0.84, 0.90, aa) * smoothstep(0.2, 0.8, vUv.y) * 0.55);
  gl_FragColor = vec4(col, alpha * 0.96);
}`;

const rgb = (hex: string): THREE.Color => new THREE.Color(hex);

export class StationRings3d {
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly center = new THREE.InstancedBufferAttribute(new Float32Array(RING_MAX * 3), 3);
  private readonly data = new THREE.InstancedBufferAttribute(new Float32Array(RING_MAX * 4), 4);
  private readonly mesh: THREE.Mesh;
  /** uid -> ring spot (top of the station) and when it turned ready (s of the frame clock; -1 = not ready). */
  private spots = new Map<number, { top: THREE.Vector3; ring: StationRing; readySince: number }>();

  constructor(scene: THREE.Scene) {
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo.index = quad.index;
    this.geo.setAttribute('position', quad.getAttribute('position'));
    this.center.setUsage(THREE.DynamicDrawUsage);
    this.data.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aCenter', this.center);
    this.geo.setAttribute('aData', this.data);
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSize: { value: STATION_RING_SIZE },
        uInk: { value: rgb('#181425') },
        uTrack: { value: rgb('#5d275d') },
        uWork: { value: rgb('#feae34') },
        uReady: { value: rgb('#63c74d') },
        uNeed: { value: rgb('#8b9bb4') },
        uLit: { value: rgb('#ead4aa') },
      },
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
    this.mesh.name = 'station-rings';
    scene.add(this.mesh);
  }

  /** The rings that should be up now (call after a refresh and about once a second): `topOf` gives the station's top in world units. */
  set(rings: readonly StationRing[], topOf: (uid: number) => THREE.Vector3 | null, t: number): void {
    const next: typeof this.spots = new Map();
    for (const ring of rings) {
      if (next.size >= RING_MAX) break;
      const top = topOf(ring.uid);
      if (!top) continue;
      const had = this.spots.get(ring.uid);
      const readySince = ring.state === 'ready' ? (had && had.readySince >= 0 ? had.readySince : t) : -1;
      next.set(ring.uid, { top: top.clone(), ring: { ...ring }, readySince });
    }
    this.spots = next;
    this.mesh.visible = next.size > 0;
    if (next.size === 0) this.geo.instanceCount = 0;
  }

  /** Every frame: the fill moves on with the clock (`fillAt` = the fill of a uid now), ready rings pop once then bob. */
  update(t: number, fillAt: (uid: number) => number | null): void {
    if (this.spots.size === 0) return;
    const reduced = reducedMotion();
    let i = 0;
    for (const [uid, s] of this.spots) {
      const live = fillAt(uid);
      if (live !== null && s.ring.state === 'working') {
        s.ring.fill = live;
        if (live >= 1) {
          s.ring.state = 'ready';
          s.readySince = t;
        }
      }
      const ready = s.ring.state === 'ready';
      const scale = ready ? readyPopScale(t - s.readySince, reduced) : 1;
      this.center.setXYZ(i, s.top.x, s.top.y + STATION_RING_LIFT + (ready ? readyBob(t, reduced) : 0), s.top.z);
      this.data.setXYZW(i, s.ring.fill, STATE_CODE[s.ring.state], scale, 0);
      i++;
    }
    this.geo.instanceCount = i;
    this.center.needsUpdate = true;
    this.data.needsUpdate = true;
  }

  clear(): void {
    this.spots.clear();
    this.geo.instanceCount = 0;
    this.mesh.visible = false;
  }
}
