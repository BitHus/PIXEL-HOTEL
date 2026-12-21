// 3D GEMS + PICKUP POPS (owner 2 Dec): five code-built faceted gems, one CUT per denomination (GS2, fx/gemShapes.ts) (fx/gemLook.ts: 1 blue, 5 green, 10 violet,
// 50 amber, 100 crimson, growing with value), drawn INSTANCED in G2 FAKE GLASS (21 Dec): per denomination a back-face mesh (the inside) and
// a front mesh sharing one instance buffer (2 draw calls per denomination present, none for an absent one), ONE glass material per layer,
// geometry made once per layer, nothing allocated per gem or per frame. A twinkle (instanced glints), the light spots under lying gems
// and the COLLECT POP (instanced particles, pooled) live here too. Low quality: front only, fixed opacity, no spots, no sweep.
//
// GemField = what a scene uses: sync(list) each frame with the gems lying (or pulled) now; a gem that leaves the list hops into the avatar
// on flyCurve and pops. Draws only: positions come from the rules (dungeon run pickups / drops).
import * as THREE from 'three';
import { GEM_DENOMS, PALETTE, PALETTE_NAMES, type GemDenom, type PaletteName } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { gemShapeGeometry } from './gemShapes.ts';
import { FLY_IN_S, flyCurve, followK, GEM_BASE_RADIUS, GEM_GLASS, GEM_LOOKS, gemBob, gemLookOf, gemValueScale, sparkleOf } from './gemLook.ts';
import { activeQuality } from '../core/qualityStage3d.ts';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
/** Light from the top-left, a little toward the camera. */
const LIGHT = new THREE.Vector3(-0.6, 0.75, 0.35).normalize();

/** GS2: the in-world gem of a denomination (fx/gemShapes.ts: 1 round chip, 5 baguette, 10 tall kite, 50 double point, 100 crown stone), flat facets in its ramp. */
export function gemGeometry(denom: GemDenom): THREE.BufferGeometry {
  const look = GEM_LOOKS[denom];
  return gemShapeGeometry(denom, look.ramp, LIGHT, { deep: look.deep, lightCut: look.lightCut });
}

/**
 * G2 FAKE GLASS, the inner layer: the same cut, drawn from the BACK faces first, so the far facets show through the half-clear front
 * (the inside the plastic look lacked). Deep tone everywhere, the ramp's dark on the facets on the key side (the lit side stays the
 * lighter one: nothing on the shadow side outshines it).
 */
export function gemBackGeometry(denom: GemDenom): THREE.BufferGeometry {
  const look = GEM_LOOKS[denom];
  const g = gemGeometry(denom);
  const deep = new THREE.Color(hexOf(look.deep));
  const dark = new THREE.Color(hexOf(look.ramp[0]));
  const nrm = g.getAttribute('normal');
  const col = g.getAttribute('color');
  const n = new THREE.Vector3();
  for (let i = 0; i < nrm.count; i++) {
    n.fromBufferAttribute(nrm, i);
    const c = n.dot(LIGHT) > 0.3 ? dark : deep;
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}

/** G2: the front layer's extra attributes: the ramp's light step per vertex (the rim tone) and a per-gem sweep phase (instanced). */
function frontGeometry(denom: GemDenom, capacity: number): THREE.BufferGeometry {
  const g = gemGeometry(denom);
  const light = new THREE.Color(hexOf(GEM_LOOKS[denom].ramp[2]));
  const n = g.getAttribute('position').count;
  const rim = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) rim.set([light.r, light.g, light.b], i * 3);
  g.setAttribute('gemLight', new THREE.Float32BufferAttribute(rim, 3));
  g.setAttribute('gemPhase', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1));
  return g;
}

/**
 * G2 FAKE GLASS (vault spec 'Materiaal: nepglas'): ONE material for all five cuts (they differ only by vertex colours). No transmission,
 * no refraction, no environment map, no extra render target: a standard material with a small shader addition:
 *  - core glow: the facet tone as self-light (GEM_GLASS.core) so a gem keeps its colour in the dark crypt;
 *  - fresnel: a facet seen face-on is GEM_GLASS.centreAlpha clear (the floor and the inner layer show through), a facet at the rim is
 *    nearly solid and takes the ramp's light tone, but only on the key side (the shadow side never outshines the lit side);
 *  - the sweep: a white band crossing the gem for GEM_GLASS.sweepS every GEM_GLASS.periodS (shared clock uGemTime, own phase per gem);
 *  - low quality (uGemLow): one fixed opacity, no sweep.
 */
export function gemGlassMaterial(): THREE.MeshStandardMaterial & { userData: { uniforms: { uGemTime: { value: number }; uGemLow: { value: number } } } } {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.22,
    metalness: 0.1,
    transparent: true,
    depthWrite: false,
  });
  const uniforms = { uGemTime: { value: 0 }, uGemLow: { value: 0 } };
  m.userData.uniforms = uniforms;
  const f = (x: number): string => x.toFixed(3);
  const key = LIGHT;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 gemLight;
attribute float gemPhase;
varying vec3 vGemLight;
varying float vGemPhase;
varying float vGemSweep;
varying float vGemKey;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGemLight = gemLight;
vGemPhase = gemPhase;
vGemSweep = (position.x - position.y) * 0.5;
mat3 gemM = mat3(modelMatrix);
#ifdef USE_INSTANCING
gemM = gemM * mat3(instanceMatrix);
#endif
vGemKey = dot(normalize(gemM * objectNormal), vec3(${f(key.x)}, ${f(key.y)}, ${f(key.z)}));`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uGemTime;
uniform float uGemLow;
varying vec3 vGemLight;
varying float vGemPhase;
varying float vGemSweep;
varying float vGemKey;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#ifdef USE_COLOR
totalEmissiveRadiance += vColor.rgb * ${f(GEM_GLASS.core)};
#endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float gemRim = smoothstep(0.35, 0.8, 1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0));
float gemA = mix(${f(GEM_GLASS.centreAlpha)}, ${f(GEM_GLASS.rimAlpha)}, gemRim);
outgoingLight = mix(outgoingLight, vGemLight, gemRim * 0.55 * smoothstep(0.0, 0.45, vGemKey));
if (uGemLow > 0.5) {
  gemA = ${f(GEM_GLASS.lowAlpha)};
} else {
  float gemC = mod(uGemTime + vGemPhase, ${f(GEM_GLASS.periodS)});
  if (gemC < ${f(GEM_GLASS.sweepS)}) {
    float gemB = gemC / ${f(GEM_GLASS.sweepS)} * 3.4 - 1.7;
    outgoingLight = mix(outgoingLight, vec3(1.0), 0.8 * step(abs(vGemSweep - gemB), 0.16));
    gemA = max(gemA, 0.9 * step(abs(vGemSweep - gemB), 0.16));
  }
}
gl_FragColor = vec4(outgoingLight, gemA * diffuseColor.a);`,
      );
  };
  m.customProgramCacheKey = () => 'gem-glass-g2';
  return m as ReturnType<typeof gemGlassMaterial>;
}

/** G2: the light spot under a lying gem: a soft round disc (two rings, hard steps: no blur), 16 x 16 alpha. */
function spotTexture(): THREE.DataTexture {
  const S = 16;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2);
      const a = d < 0.55 ? 255 : d < 1 ? 130 : 0;
      data.set([a, a, a, 255], (y * S + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  color: THREE.Color;
}

const PARTICLE_LIFE_S = 0.38;
const PARTICLES_PER_POP = 7;

/** Instanced gems, glints and pop particles for one scene. begin() -> gem() / pop() -> end(). */
export class GemLayer {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<GemDenom, THREE.InstancedMesh>();
  /** G2: the inner layer per denomination (back faces), sharing the front mesh's instance buffer. */
  private readonly backs = new Map<GemDenom, THREE.InstancedMesh>();
  private readonly phases = new Map<GemDenom, THREE.InstancedBufferAttribute>();
  private readonly glass = gemGlassMaterial();
  private readonly backMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, transparent: true, opacity: GEM_GLASS.backAlpha, depthWrite: false });
  /** GS2: per cut, the lowest point (the gem rests on it) and the height (the glint sits above the top), in unit-gem space. */
  private readonly rest = new Map<GemDenom, { low: number; high: number }>();
  private readonly counts = new Map<GemDenom, number>();
  private readonly glints: THREE.InstancedMesh;
  private glintCount = 0;
  private readonly spots: THREE.InstancedMesh;
  private spotCount = 0;
  private readonly spotColor = new THREE.Color();
  private readonly sparks: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly free: Particle[] = [];
  private readonly o = new THREE.Object3D();
  private clock = 0;
  /** G2: null = follow the page's quality tier (core/qualityStage3d.ts); true / false = force low / full (tests, icon bakes). */
  forceLow: boolean | null = null;

  constructor(
    parent: THREE.Object3D,
    private readonly capacity = 96,
  ) {
    this.group.name = 'gems';
    for (const d of GEM_DENOMS) {
      const geo = frontGeometry(d, capacity);
      const box = geo.boundingBox!;
      this.rest.set(d, { low: box.min.y, high: box.max.y });
      const m = new THREE.InstancedMesh(geo, this.glass, capacity);
      m.count = 0;
      m.frustumCulled = false;
      m.name = `gem${d}`;
      m.renderOrder = 2;
      const back = new THREE.InstancedMesh(gemBackGeometry(d), this.backMaterial, capacity);
      back.instanceMatrix = m.instanceMatrix; // one instance buffer, written once for both layers
      back.count = 0;
      back.frustumCulled = false;
      back.name = `gemBack${d}`;
      back.renderOrder = 1;
      this.meshes.set(d, m);
      this.backs.set(d, back);
      this.phases.set(d, geo.getAttribute('gemPhase') as THREE.InstancedBufferAttribute);
      this.counts.set(d, 0);
      this.group.add(back, m);
    }
    const spotGeo = new THREE.PlaneGeometry(2, 2);
    spotGeo.rotateX(-Math.PI / 2);
    this.spots = new THREE.InstancedMesh(
      spotGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: spotTexture(), transparent: true, opacity: GEM_GLASS.spotAlpha, depthWrite: false, blending: THREE.AdditiveBlending }),
      capacity,
    );
    this.spots.count = 0;
    this.spots.frustumCulled = false;
    this.spots.name = 'gemSpots';
    this.spots.setColorAt(0, this.spotColor.set(0xffffff));
    this.group.add(this.spots);
    const glintGeo = new THREE.OctahedronGeometry(1, 0);
    glintGeo.scale(0.18, 1, 0.18);
    this.glints = new THREE.InstancedMesh(glintGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), capacity * 2);
    this.glints.count = 0;
    this.glints.frustumCulled = false;
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), capacity);
    this.sparks.count = 0;
    this.sparks.frustumCulled = false;
    // Instance colours (white base so setColorAt gives the true colour).
    this.sparks.setColorAt(0, new THREE.Color(0xffffff));
    this.group.add(this.glints, this.sparks);
    parent.add(this.group);
  }

  begin(): void {
    for (const d of GEM_DENOMS) this.counts.set(d, 0);
    this.glintCount = 0;
    this.spotCount = 0;
  }

  /** True while the gems draw the low-quality look (front only, fixed opacity, no spots, no sweep). */
  get low(): boolean {
    return this.forceLow ?? activeQuality()?.tier === 'low';
  }

  /**
   * One gem worth `value` at (x, y, z) (y = its lowest point), turned by `spin`, sized by `scale` (1 = its own size); `phase` (s) shifts
   * its glass sweep so gems side by side do not flash together (G2).
   */
  gem(value: number, x: number, y: number, z: number, spin: number, scale = 1, sparkle = 0, phase = 0): void {
    const look = gemLookOf(value);
    const m = this.meshes.get(look.denom)!;
    const i = this.counts.get(look.denom)!;
    if (i >= this.capacity) return;
    const r = GEM_BASE_RADIUS * look.scale * scale * gemValueScale(value);
    const rest = this.rest.get(look.denom)!;
    this.o.position.set(x, y - rest.low * r * 1.05, z);
    this.o.rotation.set(0, spin, 0);
    this.o.scale.set(r, r * 1.05, r);
    this.o.updateMatrix();
    m.setMatrixAt(i, this.o.matrix);
    this.phases.get(look.denom)!.setX(i, phase);
    this.counts.set(look.denom, i + 1);
    if (sparkle > 0.02 && this.glintCount + 2 <= this.capacity * 2) {
      const s = r * 0.9 * sparkle;
      const gx = x - r * 0.35;
      const gy = y + (rest.high - rest.low) * r * 1.05 + r * 0.1;
      for (const rz of [0, Math.PI / 2]) {
        this.o.position.set(gx, gy, z + r * 0.3);
        this.o.rotation.set(0, 0, rz);
        this.o.scale.setScalar(s);
        this.o.updateMatrix();
        this.glints.setMatrixAt(this.glintCount++, this.o.matrix);
      }
    }
  }

  /**
   * G2: the light spot under a LYING gem worth `value` (its mid tone, additive, GEM_GLASS.spotRadius x the gem): the cheapest sign that
   * light falls THROUGH the stone. One draw call for all spots, 2 triangles each; none on low quality. `groundY` = the floor under it.
   */
  spot(value: number, x: number, groundY: number, z: number): void {
    if (this.spotCount >= this.capacity || this.low) return;
    const look = gemLookOf(value);
    const r = GEM_BASE_RADIUS * look.scale * gemValueScale(value) * GEM_GLASS.spotRadius;
    this.o.position.set(x, groundY + 0.012, z);
    this.o.rotation.set(0, 0, 0);
    this.o.scale.set(r, 1, r);
    this.o.updateMatrix();
    this.spots.setMatrixAt(this.spotCount, this.o.matrix);
    this.spots.setColorAt(this.spotCount, this.spotColor.set(hexOf(look.ramp[1])));
    this.spotCount++;
  }

  /** The collect pop: a few small bits of `color` burst out and fall (pooled; no allocation once warm). */
  pop(x: number, y: number, z: number, color: string, n = PARTICLES_PER_POP): void {
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.capacity) return;
      const p = this.free.pop() ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0, color: new THREE.Color() };
      const a = (i / n) * Math.PI * 2 + i * 0.37;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * 1.4;
      p.vz = Math.sin(a) * 1.4;
      p.vy = 1.6 + (i % 3) * 0.5;
      p.age = 0;
      p.life = PARTICLE_LIFE_S * (0.8 + (i % 4) * 0.1);
      p.color.set(color);
      this.particles.push(p);
    }
  }

  /** Writes the counts and moves the pop bits on by dtS. */
  end(dtS: number): void {
    const low = this.low;
    this.clock += dtS;
    this.glass.userData.uniforms.uGemTime.value = this.clock % 1000;
    this.glass.userData.uniforms.uGemLow.value = low ? 1 : 0;
    for (const d of GEM_DENOMS) {
      const m = this.meshes.get(d)!;
      const n = this.counts.get(d)!;
      m.count = n;
      m.visible = n > 0; // an absent denomination draws nothing (crypt: draw calls are tight)
      m.instanceMatrix.needsUpdate = true;
      this.phases.get(d)!.needsUpdate = true;
      const back = this.backs.get(d)!;
      back.count = n;
      back.visible = n > 0 && !low;
    }
    this.spots.count = this.spotCount;
    this.spots.visible = this.spotCount > 0;
    this.spots.instanceMatrix.needsUpdate = true;
    if (this.spots.instanceColor) this.spots.instanceColor.needsUpdate = true;
    this.glints.count = this.glintCount;
    this.glints.instanceMatrix.needsUpdate = true;
    let k = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dtS;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        this.free.push(p);
        continue;
      }
      p.vy -= 7 * dtS;
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.z += p.vz * dtS;
      const s = 0.06 * (1 - p.age / p.life);
      this.o.position.set(p.x, p.y, p.z);
      this.o.rotation.set(p.age * 9, p.age * 7, 0);
      this.o.scale.setScalar(s);
      this.o.updateMatrix();
      this.sparks.setMatrixAt(k, this.o.matrix);
      this.sparks.setColorAt(k, p.color);
      k++;
    }
    this.sparks.count = k;
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
  }

  /** Pop bits in flight (tests). */
  get popping(): number {
    return this.particles.length;
  }

  /** Gems drawn in the last frame (tests, e2e). */
  get drawn(): number {
    let n = 0;
    for (const d of GEM_DENOMS) n += this.meshes.get(d)!.count;
    return n;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of [...this.meshes.values(), ...this.backs.values(), this.glints, this.sparks, this.spots]) {
      m.geometry.dispose();
      const mat = m.material as THREE.Material & { alphaMap?: THREE.Texture | null };
      mat.alphaMap?.dispose();
      mat.dispose(); // shared glass / back materials: dispose() twice is harmless
      m.dispose();
    }
    this.meshes.clear();
    this.backs.clear();
    this.particles.length = 0;
    this.free.length = 0;
  }
}

/** One gem in a scene's list this frame: its id, its value, where it lies (world units) and the extra lift (pop arc, magnet arc). */
export interface GemSpot {
  id: string;
  value: number;
  x: number;
  z: number;
  /** Ground height (realm levels; 0 in rooms, crypt and mine). */
  y?: number;
  lift?: number;
}

/** G2: a gem's own sweep phase (s), spread over the sweep period by the golden ratio so neighbours never flash together. */
export const sweepPhase = (seed: number): number => ((seed * 0.618034) % 1) * GEM_GLASS.periodS;

interface FieldView {
  value: number;
  x: number;
  y: number;
  z: number;
  /** -1 on the ground, else 0..1 of the hop into the avatar. */
  fly: number;
  seed: number;
}

/** The gems of one scene: eases them to their rule positions, bobs and spins them, and hops them into the avatar (with a pop) when they go. */
export class GemField {
  readonly layer: GemLayer;
  private readonly views = new Map<string, FieldView>();
  private readonly seen = new Set<string>();
  private seq = 0;
  /**
   * 2.26 EUI9 hook: a gem reached the avatar (value, world point of the pop). A scene sets it to send a "+N" chip into the gem pill
   * (fx/moneyFly3d.ts moneyFly().fly(toScreen(point), value)). Unset = nothing.
   */
  onArrive: ((value: number, at: THREE.Vector3) => void) | null = null;
  private readonly arriveAt = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    this.layer = new GemLayer(parent);
  }

  /** Per frame: the gems lying now (`spots`), the avatar's feet (world units; y = its ground height), time step and clock (s). */
  sync(spots: readonly GemSpot[], avatar: { x: number; y?: number; z: number }, dtS: number, t: number): void {
    const L = this.layer;
    L.begin();
    this.seen.clear();
    const k = followK(dtS);
    for (const s of spots) {
      this.seen.add(s.id);
      let v = this.views.get(s.id);
      if (!v) {
        v = { value: s.value, x: s.x, y: s.y ?? 0, z: s.z, fly: -1, seed: this.seq++ };
        this.views.set(s.id, v);
      }
      v.value = s.value;
      v.x += (s.x - v.x) * k;
      v.z += (s.z - v.z) * k;
      v.y = s.y ?? 0;
      const lift = s.lift ?? 0;
      L.gem(v.value, v.x, v.y + 0.05 + lift + (lift > 0 ? 0 : gemBob(t, v.seed)), v.z, t * 1.3 + v.seed, 1, sparkleOf(t, v.seed), sweepPhase(v.seed));
      if (lift <= 0) L.spot(v.value, v.x, v.y, v.z); // G2: light through the stone, only while it lies
    }
    const ay = avatar.y ?? 0;
    for (const [id, v] of this.views) {
      if (this.seen.has(id)) continue;
      if (v.fly < 0) v.fly = 0;
      v.fly += dtS / FLY_IN_S;
      const c = flyCurve(v.fly);
      const x = v.x + (avatar.x - v.x) * c.p;
      const z = v.z + (avatar.z - v.z) * c.p;
      const y = v.y + (ay + 0.7 - v.y) * c.p + c.lift;
      if (v.fly >= 1) {
        L.pop(avatar.x, ay + 0.8, avatar.z, hexOf(gemLookOf(v.value).ramp[2]));
        audio3d.gemPickup(v.value); // D19 GS3: a tiny tick per piece as it reaches the hand
        this.onArrive?.(v.value, this.arriveAt.set(avatar.x, ay + 0.8, avatar.z));
        this.views.delete(id);
        continue;
      }
      L.gem(v.value, x, y, z, t * 6 + v.seed, c.scale, 0, sweepPhase(v.seed));
    }
    L.end(dtS);
  }

  /** Forget every gem at once (a new floor, a room change): no hops, no pops. */
  clear(): void {
    this.views.clear();
    this.layer.begin();
    this.layer.end(0);
  }

  dispose(): void {
    this.views.clear();
    this.layer.dispose();
  }
}
