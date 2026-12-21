// 3D GEMS + PICKUP POPS (owner 2 Dec): five code-built faceted gems, one CUT per denomination (GS2, fx/gemShapes.ts) (fx/gemLook.ts: 1 blue, 5 green, 10 violet,
// 50 amber, 100 crimson, growing with value), drawn INSTANCED in G2 FAKE GLASS (21 Dec): per denomination a back-face mesh (the inside) and
// a front mesh sharing one instance buffer (2 draw calls per denomination present, none for an absent one), ONE glass material per layer,
// geometry made once per layer, nothing allocated per gem or per frame. A twinkle (instanced glints), the light spots under lying gems
// and the COLLECT POP (instanced particles, pooled) live here too. Low quality: front only, fixed opacity, no spots, no sweep.
// G3 (21 Dec, vault 'Gem-uiterlijk en vlucht' + owner 'GEM FLIGHT CLARIFIED'): a lying gem's bob and turn run in the SHADER (one shared
// clock, a per-gem instance attribute), and an instance write that changes nothing is skipped, so a gem at rest costs no buffer upload;
// the landing bounce + flash, MERGING of lying gems (fx/gemMerge.ts), the flight TRAIL, the PICKUP RING and flash on the avatar. Gems fly
// to the CHARACTER and vanish there: nothing flies on to the HUD (onArrive tells the scene, which pops the pill: fx/moneyFly3d.ts arrive).
//
// GemField = what a scene uses: sync(list) each frame with the gems lying (or pulled) now; a gem that leaves the list hops into the avatar
// on flyCurve and pops. Draws only: positions come from the rules (dungeon run pickups / drops).
import * as THREE from 'three';
import { GEM_DENOMS, PALETTE, PALETTE_NAMES, type GemDenom, type PaletteName } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { gemShapeGeometry } from './gemShapes.ts';
import { FLY_IN_S, flyCurve, followK, GEM_BASE_RADIUS, GEM_GLASS, GEM_LOOKS, gemLookOf, gemValueScale } from './gemLook.ts';
import { arcLift, clusterGems, GEM_FIELD, landSquash, mergedPieces, mergePop, ringAt } from './gemMerge.ts';
import { activeQuality } from '../core/qualityStage3d.ts';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
/** Light from the top-left, a little toward the camera. */
const LIGHT = new THREE.Vector3(-0.6, 0.75, 0.35).normalize();
/** G3: the idle turn (rad/s) and bob (world units, rate) of a gem at rest, now run by the shader. */
const IDLE_SPIN = 1.3;
const IDLE_BOB = 0.035;
const IDLE_BOB_RATE = 2.6;

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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

/** G2: the front layer's extra attribute: the ramp's light step per vertex (the rim tone). */
function frontGeometry(denom: GemDenom): THREE.BufferGeometry {
  const g = gemGeometry(denom);
  const light = new THREE.Color(hexOf(GEM_LOOKS[denom].ramp[2]));
  const n = g.getAttribute('position').count;
  const rim = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) rim.set([light.r, light.g, light.b], i * 3);
  g.setAttribute('gemLight', new THREE.Float32BufferAttribute(rim, 3));
  return g;
}

const f3 = (x: number): string => x.toFixed(3);

/**
 * G3: the shared vertex part of both glass layers. Per instance `gemInst` = (sweep phase s, idle 0/1, fade 0..1, bob seed). An idle gem
 * turns about its own up axis and bobs by the shared clock uGemTime: the CPU writes its matrix once and then nothing. A mesh without the
 * attribute reads (0, 0, 0, 1): still, solid.
 */
const IDLE_VERTEX_COMMON = `
attribute vec4 gemInst;
uniform float uGemTime;
varying float vGemFade;
mat2 gemSpinM() {
  float a = gemInst.y * uGemTime * ${f3(IDLE_SPIN)};
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}`;
const IDLE_VERTEX_MOVE = `
transformed.xz = gemSpinM() * transformed.xz;
#ifdef USE_INSTANCING
transformed.y += gemInst.y * sin(uGemTime * ${f3(IDLE_BOB_RATE)} + gemInst.w * 1.7) * ${f3(IDLE_BOB)} / max(length(instanceMatrix[1].xyz), 0.0001);
#endif
vGemFade = gemInst.z;`;

/**
 * G2 FAKE GLASS (vault spec 'Materiaal: nepglas'): ONE material for all five cuts (they differ only by vertex colours). No transmission,
 * no refraction, no environment map, no extra render target: a standard material with a small shader addition:
 *  - core glow: the facet tone as self-light (GEM_GLASS.core) so a gem keeps its colour in the dark crypt;
 *  - fresnel: a facet seen face-on is GEM_GLASS.centreAlpha clear (the floor and the inner layer show through), a facet at the rim is
 *    nearly solid and takes the ramp's light tone, but only on the key side (the shadow side never outshines the lit side);
 *  - the sweep: a white band crossing the gem for GEM_GLASS.sweepS every GEM_GLASS.periodS (shared clock uGemTime, own phase per gem);
 *  - low quality (uGemLow): one fixed opacity, no sweep; reduced motion (uGemStill): no sweep;
 *  - G3: the idle turn and bob, and a fade per instance (the flight trail).
 */
export function gemGlassMaterial(): THREE.MeshStandardMaterial & { userData: { uniforms: GemUniforms } } {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.22,
    metalness: 0.1,
    transparent: true,
    depthWrite: false,
  });
  const uniforms: GemUniforms = { uGemTime: { value: 0 }, uGemLow: { value: 0 }, uGemStill: { value: 0 } };
  m.userData.uniforms = uniforms;
  const key = LIGHT;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${IDLE_VERTEX_COMMON}
attribute vec3 gemLight;
varying vec3 vGemLight;
varying float vGemPhase;
varying float vGemSweep;
varying float vGemKey;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
objectNormal.xz = gemSpinM() * objectNormal.xz;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGemLight = gemLight;
vGemPhase = gemInst.x;
vGemSweep = (position.x - position.y) * 0.5;
${IDLE_VERTEX_MOVE}
mat3 gemM = mat3(modelMatrix);
#ifdef USE_INSTANCING
gemM = gemM * mat3(instanceMatrix);
#endif
vGemKey = dot(normalize(gemM * objectNormal), vec3(${f3(key.x)}, ${f3(key.y)}, ${f3(key.z)}));`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uGemTime;
uniform float uGemLow;
uniform float uGemStill;
varying vec3 vGemLight;
varying float vGemPhase;
varying float vGemSweep;
varying float vGemKey;
varying float vGemFade;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#ifdef USE_COLOR
totalEmissiveRadiance += vColor.rgb * ${f3(GEM_GLASS.core)};
#endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float gemRim = smoothstep(0.35, 0.8, 1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0));
float gemA = mix(${f3(GEM_GLASS.centreAlpha)}, ${f3(GEM_GLASS.rimAlpha)}, gemRim);
outgoingLight = mix(outgoingLight, vGemLight, gemRim * 0.55 * smoothstep(0.0, 0.45, vGemKey));
if (uGemLow > 0.5) {
  gemA = ${f3(GEM_GLASS.lowAlpha)};
} else if (uGemStill < 0.5) {
  float gemC = mod(uGemTime + vGemPhase, ${f3(GEM_GLASS.periodS)});
  if (gemC < ${f3(GEM_GLASS.sweepS)}) {
    float gemB = gemC / ${f3(GEM_GLASS.sweepS)} * 3.4 - 1.7;
    outgoingLight = mix(outgoingLight, vec3(1.0), 0.8 * step(abs(vGemSweep - gemB), 0.16));
    gemA = max(gemA, 0.9 * step(abs(vGemSweep - gemB), 0.16));
  }
}
gl_FragColor = vec4(outgoingLight, gemA * diffuseColor.a * vGemFade);`,
      );
  };
  m.customProgramCacheKey = () => 'gem-glass-g3';
  return m as ReturnType<typeof gemGlassMaterial>;
}

interface GemUniforms {
  uGemTime: { value: number };
  uGemLow: { value: number };
  uGemStill: { value: number };
}

/** G2 inner layer material, G3: it turns, bobs and fades with its front layer (same instance attribute, same clock). */
function gemBackMaterial(uniforms: GemUniforms): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, transparent: true, opacity: GEM_GLASS.backAlpha, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGemTime = uniforms.uGemTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${IDLE_VERTEX_COMMON}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${IDLE_VERTEX_MOVE}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGemFade;')
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a * vGemFade);');
  };
  m.customProgramCacheKey = () => 'gem-back-g3';
  return m;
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

/** G3: writes a 4x4 matrix into an instance array only if it changes; true = it changed (the buffer needs an upload). */
function writeIfChanged(arr: { [i: number]: number }, offset: number, src: ArrayLike<number>, n: number): boolean {
  let changed = false;
  for (let j = 0; j < n; j++) {
    const v = Math.fround(src[j]!);
    if (arr[offset + j] !== v) {
      arr[offset + j] = v;
      changed = true;
    }
  }
  return changed;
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

/** G3: a short-lived flash (white star) or ring (pickup) at a point. */
interface Burst {
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

const PARTICLE_LIFE_S = 0.38;
const PARTICLES_PER_POP = 7;
const RING_POOL = 8;

/** Extra per-gem draw options (G3). */
export interface GemDrawOpts {
  /** Height factor of the landing bounce (1 = none); the width takes the opposite so the volume reads the same. */
  squash?: number;
  /** True = the shader turns and bobs it (a gem at rest); its matrix then stays put. */
  idle?: boolean;
  /** Opacity factor 0..1 (the flight trail). */
  fade?: number;
}

/** Instanced gems, glints and pop particles for one scene. begin() -> gem() / pop() -> end(). */
export class GemLayer {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<GemDenom, THREE.InstancedMesh>();
  /** G2: the inner layer per denomination (back faces), sharing the front mesh's instance buffer. */
  private readonly backs = new Map<GemDenom, THREE.InstancedMesh>();
  /** G3: per denomination the instance attribute (sweep phase, idle, fade, bob seed), shared by both layers. */
  private readonly insts = new Map<GemDenom, THREE.InstancedBufferAttribute>();
  private readonly dirty = new Map<GemDenom, boolean>();
  private readonly glass = gemGlassMaterial();
  private readonly backMaterial = gemBackMaterial(this.glass.userData.uniforms);
  /** GS2: per cut, the lowest point (the gem rests on it) and the height (the glint sits above the top), in unit-gem space. */
  private readonly rest = new Map<GemDenom, { low: number; high: number }>();
  private readonly counts = new Map<GemDenom, number>();
  private readonly glints: THREE.InstancedMesh;
  private glintCount = 0;
  private glintWas = 0;
  private readonly spots: THREE.InstancedMesh;
  private spotCount = 0;
  private spotsDirty = false;
  private readonly spotColor = new THREE.Color();
  private readonly sparks: THREE.InstancedMesh;
  private sparksWas = 0;
  private readonly particles: Particle[] = [];
  private readonly free: Particle[] = [];
  private readonly flashes: Burst[] = [];
  private readonly ringList: Burst[] = [];
  private readonly rings: THREE.InstancedMesh;
  private ringsWas = 0;
  private readonly freeBursts: Burst[] = [];
  private readonly o = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly inst4 = [0, 0, 0, 0];
  private clock = 0;
  private idleNow = true;
  /** G2: null = follow the page's quality tier (core/qualityStage3d.ts); true / false = force low / full (tests, icon bakes). */
  forceLow: boolean | null = null;
  /** G3: null = follow prefers-reduced-motion; true / false = force (tests). */
  forceStill: boolean | null = null;

  constructor(
    parent: THREE.Object3D,
    private readonly capacity = 96,
  ) {
    this.group.name = 'gems';
    for (const d of GEM_DENOMS) {
      const geo = frontGeometry(d);
      const inst = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      geo.setAttribute('gemInst', inst);
      const box = geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox!);
      this.rest.set(d, { low: box.min.y, high: box.max.y });
      const m = new THREE.InstancedMesh(geo, this.glass, capacity);
      m.count = 0;
      m.frustumCulled = false;
      m.name = `gem${d}`;
      m.renderOrder = 2;
      const backGeo = gemBackGeometry(d);
      backGeo.setAttribute('gemInst', inst); // one instance attribute for both layers
      const back = new THREE.InstancedMesh(backGeo, this.backMaterial, capacity);
      back.instanceMatrix = m.instanceMatrix; // one instance buffer, written once for both layers
      back.count = 0;
      back.frustumCulled = false;
      back.name = `gemBack${d}`;
      back.renderOrder = 1;
      this.meshes.set(d, m);
      this.backs.set(d, back);
      this.insts.set(d, inst);
      this.dirty.set(d, false);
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
    // G3: the pickup ring (flat, additive: it fades by darkening its colour), one draw call for all rings.
    const ringGeo = new THREE.RingGeometry(0.82, 1, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), RING_POOL);
    this.rings.count = 0;
    this.rings.frustumCulled = false;
    this.rings.name = 'gemRings';
    this.rings.setColorAt(0, new THREE.Color(0xffffff));
    this.group.add(this.glints, this.sparks, this.rings);
    parent.add(this.group);
  }

  begin(): void {
    for (const d of GEM_DENOMS) this.counts.set(d, 0);
    this.glintCount = 0;
    this.spotCount = 0;
    this.idleNow = !this.still && !this.low; // read once per frame, not per gem
  }

  /** True while the gems draw the low-quality look (front only, fixed opacity, no spots, no sweep). */
  get low(): boolean {
    return this.forceLow ?? activeQuality()?.tier === 'low';
  }

  /** G3: reduced motion: no bounce, bob, turn, sweep, flight or ring (the gem just vanishes at the avatar). */
  get still(): boolean {
    return this.forceStill ?? reducedMotion();
  }

  /** G3: the flight trail only on the high quality tier (medium: everything but the trail). */
  get trail(): boolean {
    if (this.forceLow !== null) return !this.forceLow;
    return activeQuality()?.tier === 'high';
  }

  /**
   * One gem worth `value` at (x, y, z) (y = its lowest point), turned by `spin`, sized by `scale` (1 = its own size); `phase` (s) shifts
   * its glass sweep so gems side by side do not flash together (G2). G3 `o`: bounce squash, idle (shader turn + bob), trail fade.
   */
  gem(value: number, x: number, y: number, z: number, spin: number, scale = 1, sparkle = 0, phase = 0, o?: GemDrawOpts): void {
    const look = gemLookOf(value);
    const m = this.meshes.get(look.denom)!;
    const i = this.counts.get(look.denom)!;
    if (i >= this.capacity) return;
    const r = GEM_BASE_RADIUS * look.scale * scale * gemValueScale(value);
    const sq = o?.squash ?? 1;
    const sy = r * 1.05 * sq;
    const sxz = r / Math.sqrt(sq);
    const rest = this.rest.get(look.denom)!;
    this.o.position.set(x, y - rest.low * sy, z);
    this.o.rotation.set(0, spin, 0);
    this.o.scale.set(sxz, sy, sxz);
    this.o.updateMatrix();
    let changed = writeIfChanged(m.instanceMatrix.array, i * 16, this.o.matrix.elements, 16);
    const inst = this.insts.get(look.denom)!;
    const q = this.inst4;
    q[0] = phase;
    q[1] = o?.idle && this.idleNow ? 1 : 0;
    q[2] = o?.fade ?? 1;
    q[3] = spin;
    if (writeIfChanged(inst.array, i * 4, q, 4)) changed = true;
    if (changed) this.dirty.set(look.denom, true);
    this.counts.set(look.denom, i + 1);
    if (sparkle > 0.02 && this.glintCount + 2 <= this.capacity * 2) {
      const s = r * 0.9 * sparkle;
      this.star(x - r * 0.35, y + (rest.high - rest.low) * sy + r * 0.1, z + r * 0.3, s);
    }
  }

  /** Two crossed glints (a white star) of size `s` at a point. */
  private star(x: number, y: number, z: number, s: number): void {
    if (this.glintCount + 2 > this.capacity * 2) return;
    for (const rz of [0, Math.PI / 2]) {
      this.o.position.set(x, y, z);
      this.o.rotation.set(0, 0, rz);
      this.o.scale.setScalar(s);
      this.o.updateMatrix();
      this.glints.setMatrixAt(this.glintCount++, this.o.matrix);
    }
  }

  /**
   * G2: the light spot under a LYING gem worth `value` (its mid tone, additive, GEM_GLASS.spotRadius x the gem): the cheapest sign that
   * light falls THROUGH the stone. One draw call for all spots, 2 triangles each; none on low quality. `groundY` = the floor under it.
   */
  spot(value: number, x: number, groundY: number, z: number, scale = 1): void {
    if (this.spotCount >= this.capacity || this.low) return;
    const look = gemLookOf(value);
    const r = GEM_BASE_RADIUS * look.scale * gemValueScale(value) * GEM_GLASS.spotRadius * scale;
    this.o.position.set(x, groundY + 0.012, z);
    this.o.rotation.set(0, 0, 0);
    this.o.scale.set(r, 1, r);
    this.o.updateMatrix();
    if (writeIfChanged(this.spots.instanceMatrix.array, this.spotCount * 16, this.o.matrix.elements, 16)) this.spotsDirty = true;
    this.spotColor.set(hexOf(look.ramp[1]));
    const col = this.spots.instanceColor;
    if (col && writeIfChanged(col.array, this.spotCount * 3, [this.spotColor.r, this.spotColor.g, this.spotColor.b], 3)) this.spotsDirty = true;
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

  private burst(list: Burst[], cap: number, x: number, y: number, z: number, life: number, size: number, color: string): void {
    if (list.length >= cap) return;
    const b = this.freeBursts.pop() ?? { x: 0, y: 0, z: 0, age: 0, life: 0, size: 0, color: new THREE.Color() };
    b.x = x;
    b.y = y;
    b.z = z;
    b.age = 0;
    b.life = life;
    b.size = size;
    b.color.set(color);
    list.push(b);
  }

  /** G3: a white flash (a star that grows and shrinks in GEM_FIELD.flashS) of size `size` (world units): the landing touch, a merge. */
  flash(x: number, y: number, z: number, size: number): void {
    this.burst(this.flashes, this.capacity, x, y, z, GEM_FIELD.flashS, size, '#ffffff');
  }

  /** G3 phase 5: the pickup ring around the avatar at height y, in the stone's colour, 0.2 -> 0.5 cell in GEM_FIELD.ringS. */
  ring(x: number, y: number, z: number, color: string): void {
    this.burst(this.ringList, RING_POOL, x, y, z, GEM_FIELD.ringS, 1, color);
  }

  /** Writes the counts and moves the pop bits on by dtS. */
  end(dtS: number): void {
    const low = this.low;
    this.clock += dtS;
    const u = this.glass.userData.uniforms;
    u.uGemTime.value = this.clock % 1000;
    u.uGemLow.value = low ? 1 : 0;
    u.uGemStill.value = this.still ? 1 : 0;
    for (const d of GEM_DENOMS) {
      const m = this.meshes.get(d)!;
      const n = this.counts.get(d)!;
      m.count = n;
      m.visible = n > 0; // an absent denomination draws nothing (crypt: draw calls are tight)
      if (this.dirty.get(d)) {
        // G3: only when a gem moved, turned in JS, appeared or changed: a lying gem costs no upload
        m.instanceMatrix.needsUpdate = true;
        this.insts.get(d)!.needsUpdate = true;
        this.dirty.set(d, false);
      }
      const back = this.backs.get(d)!;
      back.count = n;
      back.visible = n > 0 && !low;
    }
    this.spots.count = this.spotCount;
    this.spots.visible = this.spotCount > 0;
    if (this.spotsDirty) {
      this.spots.instanceMatrix.needsUpdate = true;
      if (this.spots.instanceColor) this.spots.instanceColor.needsUpdate = true;
      this.spotsDirty = false;
    }
    // G3 flashes: a star that swells and shrinks (sin), drawn with the glints.
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const b = this.flashes[i]!;
      b.age += dtS;
      if (b.age >= b.life) {
        this.flashes.splice(i, 1);
        this.freeBursts.push(b);
        continue;
      }
      this.star(b.x, b.y, b.z, b.size * Math.sin((b.age / b.life) * Math.PI));
    }
    this.glints.count = this.glintCount;
    if (this.glintCount > 0 || this.glintWas > 0) this.glints.instanceMatrix.needsUpdate = true;
    this.glintWas = this.glintCount;
    // G3 rings: grow (ease-out) and fade by darkening (additive).
    let r = 0;
    for (let i = this.ringList.length - 1; i >= 0; i--) {
      const b = this.ringList[i]!;
      b.age += dtS;
      if (b.age >= b.life) {
        this.ringList.splice(i, 1);
        this.freeBursts.push(b);
        continue;
      }
      const at = ringAt(b.age / b.life);
      this.o.position.set(b.x, b.y, b.z);
      this.o.rotation.set(0, 0, 0);
      this.o.scale.set(at.r, 1, at.r);
      this.o.updateMatrix();
      this.rings.setMatrixAt(r, this.o.matrix);
      this.rings.setColorAt(r, this.tmpColor.copy(b.color).multiplyScalar(at.a));
      r++;
    }
    this.rings.count = r;
    this.rings.visible = r > 0;
    if (r > 0 || this.ringsWas > 0) {
      this.rings.instanceMatrix.needsUpdate = true;
      if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    }
    this.ringsWas = r;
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
    if (k > 0 || this.sparksWas > 0) {
      this.sparks.instanceMatrix.needsUpdate = true;
      if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
    }
    this.sparksWas = k;
  }

  /** Pop bits in flight (tests). */
  get popping(): number {
    return this.particles.length;
  }

  /** G3: pickup rings and flashes alive now (tests). */
  get bursts(): { rings: number; flashes: number } {
    return { rings: this.ringList.length, flashes: this.flashes.length };
  }

  /** Gems drawn in the last frame (tests, e2e). */
  get drawn(): number {
    let n = 0;
    for (const d of GEM_DENOMS) n += this.meshes.get(d)!.count;
    return n;
  }

  /** G3: the instance buffer version of a denomination (tests: unchanged while gems lie still). */
  uploads(denom: GemDenom): number {
    return this.meshes.get(denom)!.instanceMatrix.version;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of [...this.meshes.values(), ...this.backs.values(), this.glints, this.sparks, this.spots, this.rings]) {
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
    this.flashes.length = 0;
    this.ringList.length = 0;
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
  /** G3: the rule's magnet pulls it now (it never merges, a merged one leaves its group). */
  pulled?: boolean;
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
  /** G3: clock (s) when it first showed, when it touched the ground (NaN = still in its arc). */
  bornT: number;
  landT: number;
  /** G3 merge: when it joined a merged group (-1 = none), drawn inside the group's stones, its pop played, the group's key and middle. */
  mergeAt: number;
  merged: boolean;
  popped: boolean;
  ck: number;
  cx: number;
  cz: number;
}

/** Spread of the (at most three) stones of a merged group around its middle (cells). */
const PIECE_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.24, 0.08],
  [-0.22, 0.12],
];
/** Most gems flying to the avatar at once (vault limit); past it a gem is taken at once. */
const FLYING_MAX = 12;

/**
 * The gems of one scene: eases them to their rule positions, lands them with a bounce, MERGES lying gems (fx/gemMerge.ts: the sum of a
 * group re-split greedily into at most 3 stones, at most GEM_FIELD.cap lying stones), and hops them into the avatar (trail, ring, pop)
 * when they go. Display only: the rule's pieces stay as they are.
 */
export class GemField {
  readonly layer: GemLayer;
  private readonly views = new Map<string, FieldView>();
  private readonly seen = new Set<string>();
  private readonly lying: FieldView[] = [];
  private readonly settled: FieldView[] = [];
  private readonly flyers = new Map<number, FieldView>();
  private seq = 0;
  private ckSeq = 0;
  private lyingCount = 0;
  /**
   * A gem reached the avatar (value, world point at its chest). GEM FLIGHT CLARIFIED (owner 21 Dec): the gem vanishes there; the scene
   * pops the pill and counts it up (fx/moneyFly3d.ts arrive), nothing flies on to the HUD. Unset = nothing.
   */
  onArrive: ((value: number, at: THREE.Vector3) => void) | null = null;
  private readonly arriveAt = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    this.layer = new GemLayer(parent);
  }

  /** G3: stones lying on the ground drawn in the last frame (merged groups count their stones; tests, e2e; cap GEM_FIELD.cap). */
  get lyingDrawn(): number {
    return this.lyingCount;
  }

  /** Per frame: the gems lying now (`spots`), the avatar's feet (world units; y = its ground height), time step and clock (s). */
  sync(spots: readonly GemSpot[], avatar: { x: number; y?: number; z: number }, dtS: number, t: number): void {
    const L = this.layer;
    L.begin();
    const still = L.still;
    const low = L.low;
    const fx = !still && !low;
    this.seen.clear();
    this.lying.length = 0;
    this.lyingCount = 0;
    const k = followK(dtS);
    for (const s of spots) {
      this.seen.add(s.id);
      let v = this.views.get(s.id);
      if (!v) {
        v = { value: s.value, x: s.x, y: s.y ?? 0, z: s.z, fly: -1, seed: this.seq++, bornT: t, landT: still ? t - 1 : Number.NaN, mergeAt: -1, merged: false, popped: false, ck: -1, cx: 0, cz: 0 };
        this.views.set(s.id, v);
      }
      v.value = s.value;
      v.x += (s.x - v.x) * k;
      v.z += (s.z - v.z) * k;
      v.y = s.y ?? 0;
      const lift = s.lift ?? 0;
      if (lift > 0 || s.pulled) {
        // the magnet has it: it leaves any merged group and comes on its own
        this.unmerge(v);
        if (Number.isNaN(v.landT)) v.landT = t;
        L.gem(v.value, v.x, v.y + 0.05 + lift, v.z, t * 1.3 + v.seed, 1, 0, sweepPhase(v.seed));
        continue;
      }
      if (Number.isNaN(v.landT)) {
        const age = t - v.bornT;
        if (age < GEM_FIELD.arcS) {
          // phase 1: the small arc onto its spot
          L.gem(v.value, v.x, v.y + 0.05 + arcLift(age / GEM_FIELD.arcS), v.z, t * 4 + v.seed, 1, 0, sweepPhase(v.seed));
          continue;
        }
        v.landT = t;
        if (fx) L.flash(v.x, v.y + 0.14, v.z, 0.13);
      }
      this.lying.push(v);
    }
    // Phase 3: gems lying long enough merge (others still bouncing count against the cap but stay apart this frame).
    this.settled.length = 0;
    for (const v of this.lying) if (t - v.landT >= GEM_FIELD.settleS) this.settled.push(v);
    const others = this.lying.length - this.settled.length;
    for (const v of this.lying) if (t - v.landT < GEM_FIELD.settleS) this.drawLone(v, t, still);
    const groups = clusterGems(this.settled, GEM_FIELD.radius, low ? GEM_FIELD.lowCap : GEM_FIELD.cap, others);
    for (const g of groups) {
      if (g.length === 1) {
        const v = this.settled[g[0]!]!;
        this.unmerge(v);
        this.drawLone(v, t, still);
        continue;
      }
      this.drawGroup(g.map((i) => this.settled[i]!), t, still, fx);
    }
    // Leavers: the rule took them. A merged group's leavers this frame fly as ONE stone from the group's middle.
    const ay = avatar.y ?? 0;
    this.flyers.clear();
    let flying = 0;
    for (const [id, v] of this.views) {
      if (this.seen.has(id)) continue;
      if (v.fly < 0) {
        if (v.merged) {
          v.x = v.cx;
          v.z = v.cz;
          const f = this.flyers.get(v.ck);
          if (f) {
            f.value += v.value;
            this.views.delete(id);
            continue;
          }
          this.flyers.set(v.ck, v);
        }
        v.merged = false;
        v.fly = 0;
        if (still || flying >= FLYING_MAX) {
          this.arrive(v, avatar, ay, still);
          this.views.delete(id);
          continue;
        }
      }
      flying++;
      const crown = v.value >= 100;
      v.fly += dtS / (crown ? GEM_FIELD.crownFlyS : FLY_IN_S);
      if (v.fly >= 1) {
        this.arrive(v, avatar, ay, false);
        this.views.delete(id);
        continue;
      }
      this.drawFlight(v, v.fly, avatar, ay, t, 1);
      if (L.trail) {
        const fades = crown ? GEM_FIELD.crownTrail : GEM_FIELD.trail;
        for (let j = 0; j < fades.length; j++) {
          const kk = v.fly - (j + 1) * GEM_FIELD.trailGap;
          if (kk <= 0) break;
          this.drawFlight(v, kk, avatar, ay, t - (j + 1) * 0.03, fades[j]!);
        }
      }
    }
    L.end(dtS);
  }

  /** A lying gem on its own: the landing bounce, then still (the shader turns and bobs it), its light spot under it. */
  private drawLone(v: FieldView, t: number, still: boolean): void {
    const sq = still ? 1 : landSquash((t - v.landT) / GEM_FIELD.bounceS);
    this.layer.gem(v.value, v.x, v.y + 0.05, v.z, v.seed, 1, 0, sweepPhase(v.seed), { squash: sq, idle: true });
    this.layer.spot(v.value, v.x, v.y, v.z);
    this.lyingCount++;
  }

  /** A merged group: new members slide to the middle (pull), then the group's stones pop in (0.6 -> 1.15 -> 1) with a flash. */
  private drawGroup(members: FieldView[], t: number, still: boolean, fx: boolean): void {
    const L = this.layer;
    let cx = 0;
    let cz = 0;
    let sum = 0;
    for (const v of members) {
      cx += v.x;
      cz += v.z;
      sum += v.value;
    }
    cx /= members.length;
    cz /= members.length;
    const y = members[0]!.y;
    const key = this.ckSeq++;
    let latest = -Infinity;
    let seed = Infinity;
    for (const v of members) {
      if (v.mergeAt < 0) v.mergeAt = t;
      latest = Math.max(latest, v.mergeAt);
      seed = Math.min(seed, v.seed);
      v.ck = key;
      v.cx = cx;
      v.cz = cz;
    }
    const pull = still ? 1 : (t - latest) / GEM_FIELD.pullS;
    if (pull < 1) {
      // the ones already merged stay as their stones in the middle; the new ones slide in (ease-in)
      let old = 0;
      for (const v of members) {
        const kv = (t - v.mergeAt) / GEM_FIELD.pullS;
        if (v.merged && kv >= 1) {
          old += v.value;
          continue;
        }
        const e = Math.min(1, kv) ** 2;
        L.gem(v.value, v.x + (cx - v.x) * e, y + 0.05, v.z + (cz - v.z) * e, v.seed, 1, 0, sweepPhase(v.seed));
        this.lyingCount++;
      }
      if (old > 0) this.drawPieces(old, cx, y, cz, 1, seed);
      return;
    }
    if (members.some((v) => !v.popped)) {
      for (const v of members) {
        v.popped = true;
        v.merged = true;
      }
      if (fx) L.flash(cx, y + 0.16, cz, 0.17);
      if (!still) audio3d.gemMerge();
    }
    this.drawPieces(sum, cx, y, cz, still ? 1 : mergePop((t - latest - GEM_FIELD.pullS) / GEM_FIELD.popS), seed);
  }

  private drawPieces(sum: number, cx: number, y: number, cz: number, scale: number, seed: number): void {
    const pieces = mergedPieces(sum);
    pieces.forEach((p, i) => {
      const [ox, oz] = PIECE_OFFSETS[i] ?? PIECE_OFFSETS[0]!;
      this.layer.gem(p, cx + ox, y + 0.05, cz + oz, seed + i, scale, 0, sweepPhase(seed + i), { idle: scale === 1 });
      this.layer.spot(p, cx + ox, y, cz + oz);
      this.lyingCount++;
    });
  }

  /** One point of the flight to the avatar's chest at share k (with `fade` < 1: a trail copy). */
  private drawFlight(v: FieldView, k: number, avatar: { x: number; z: number }, ay: number, t: number, fade: number): void {
    const c = flyCurve(k);
    const x = v.x + (avatar.x - v.x) * c.p;
    const z = v.z + (avatar.z - v.z) * c.p;
    const y = v.y + (ay + 0.7 - v.y) * c.p + c.lift;
    this.layer.gem(v.value, x, y, z, t * 6 + v.seed, c.scale, 0, sweepPhase(v.seed), fade < 1 ? { fade } : undefined);
  }

  /** Phase 5: the gem touches the avatar and vanishes: pop bits, the ring, a flash (none under reduced motion), the tink, onArrive. */
  private arrive(v: FieldView, avatar: { x: number; z: number }, ay: number, still: boolean): void {
    const L = this.layer;
    const light = hexOf(gemLookOf(v.value).ramp[2]);
    if (!still) {
      L.pop(avatar.x, ay + 0.8, avatar.z, light);
      L.ring(avatar.x, ay + 0.45, avatar.z, light);
      if (!L.low) L.flash(avatar.x, ay + 0.85, avatar.z, 0.15);
    }
    audio3d.gemPickup(v.value); // D19 GS3: a tiny tick per piece as it reaches the hand, rising in a quick row
    this.onArrive?.(v.value, this.arriveAt.set(avatar.x, ay + 0.8, avatar.z));
  }

  private unmerge(v: FieldView): void {
    if (v.merged) {
      v.x = v.cx;
      v.z = v.cz;
    }
    v.merged = false;
    v.popped = false;
    v.mergeAt = -1;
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
