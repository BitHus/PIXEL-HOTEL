// SOUTH BEACH, the painted ground and the sea (two draw calls). The ground is one height mesh whose colour comes from a small field (path,
// coast, dune grass) in the shader: rippled dry sand, wet sand that follows the tide, trodden trail, green dunes, snow above the tide line in
// winter. The sea is the game's shared water look; where the bank is follows from the ground's height and the tide, so the ebb lays bare the
// same sand everywhere (also the bar to the sea cave).
import * as THREE from 'three';
import { beachCoast, beachNorth, beachPathDist, SOUTH_BEACH } from '@pixel-hotel/shared';
import { GROUND_PAINT_GLSL } from '../fx/groundPaint.ts';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { reducedMotion } from '../kit.ts';
import { mixCol } from '../woods/woodsModels.ts';
import { snowRgb } from '../woods/woodsSeason.ts';
import { groundY, PAD, SEA_HIGH, seaY } from './beachLand.ts';

const rgb = (c: THREE.Color): string => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
const X0 = -PAD.x;
const X1 = SOUTH_BEACH.w + PAD.x;
const Z0 = -PAD.n;
const Z1 = SOUTH_BEACH.h + PAD.s;
/** The grass that looks out of the snow: faded, never the summer green. */
export const WINTER_TURF = mixCol('forest', 'tan', 0.34);
/** Past this row everything is deep: large quads. */
const DEEP_Z = 40;

/** A sheet of quads: 1 cell up to DEEP_Z, 8 cells beyond; quads that `keep` refuses are left out. */
function sheet(z0: number, y: (x: number, z: number) => number, keep: (ys: number[]) => boolean, attr?: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [];
  const extra: number[] = [];
  const idx: number[] = [];
  const at = new Map<string, number>();
  const v = (x: number, z: number): number => {
    const k = `${x},${z}`;
    let i = at.get(k);
    if (i === undefined) {
      at.set(k, (i = pos.length / 3));
      pos.push(x, y(x, z), z);
      if (attr) extra.push(attr(x, z));
    }
    return i;
  };
  const strip = (a: number, b: number, s: number): void => {
    for (let z = a; z < b; z += s) for (let x = X0; x < X1; x += s) {
      const c = [[x, z], [x, z + s], [x + s, z + s], [x + s, z]] as const;
      if (!keep(c.map(([p, q]) => groundY(p, q)))) continue;
      const [i, j, k, l] = c.map(([p, q]) => v(p, q)) as [number, number, number, number];
      idx.push(i, j, k, i, k, l);
    }
  };
  strip(z0, DEEP_Z, 1);
  strip(DEEP_Z, Z1, 8);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (attr) g.setAttribute('aGround', new THREE.Float32BufferAttribute(extra, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fieldTexture(): THREE.DataTexture {
  const w = (X1 - X0) * 2;
  const h = (DEEP_Z - Z0) * 2;
  const data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = X0 + (i + 0.5) / 2;
    const z = Z0 + (j + 0.5) / 2;
    const v = [Math.min(6, beachPathDist(x, z)), Math.max(-20, Math.min(20, z - beachCoast(x))), Math.max(-20, Math.min(20, beachNorth(x) - z)), 1];
    for (let k = 0; k < 4; k++) data[(j * w + i) * 4 + k] = THREE.DataUtils.toHalfFloat(v[k]!);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createBeachGround(group: THREE.Object3D, snow: boolean) {
  const tex = fieldTexture();
  const uSea = { value: SEA_HIGH };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
  m.customProgramCacheKey = () => `beach-ground:${snow}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLand = { value: tex };
    sh.uniforms.uSea = uSea;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal;\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nvarying vec3 vUp;\nuniform sampler2D uLand;\nuniform float uSea;\n${GROUND_PAINT_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vAt.xz;
    vec4 land = texture2D(uLand, (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${(X1 - X0).toFixed(1)}, ${(DEEP_Z - Z0).toFixed(1)}));
    float n1 = gNoise(p * 2.1);
    float n2 = gNoise(p * 6.3 + 5.0);
    float drift = gDrift(p * 1.4 + 4.0);
    // dry sand (pale, 25 Dec: pure sand and cream lay there as one yellow sheet): two calm tones, wind ripples, a few grains
    vec3 g = mix(${rgb(mixCol('cream', 'silver', 0.35))}, ${rgb(mixCol('cream', 'steel', 0.24))}, smoothstep(0.5, 0.54, drift));
    float rip = sin(p.y * 7.0 + sin(p.x * 0.9) * 1.6 + n1 * 2.4);
    g *= 1.0 - 0.055 * smoothstep(0.35, 0.8, rip) * smoothstep(0.36, 0.5, gNoise(p * 0.5 + 9.0));
    g *= 1.0 - 0.13 * step(0.93, gHash(floor(p * 9.0)));
    g *= 1.0 + 0.1 * smoothstep(0.25, 1.8, vAt.y);
${snow ? `    // winter: wind-laid snow above the tide line, bare round the trail
    float cold = smoothstep(-3.4, -5.4, land.g + (n1 - 0.5) * 1.6) * smoothstep(0.7, 1.15, land.r + (n1 - 0.5) * 0.5);
    float cov = cold * smoothstep(0.37, 0.41, gNoise(p * 0.19 + 3.0) * 0.82 + n1 * 0.13 + n2 * 0.05 + 0.14 * smoothstep(0.1, 0.9, vAt.y));
    g = mix(g, ${snowRgb()} * (0.94 + 0.06 * step(0.5, drift)), cov);` : ''}
    // the trail: trodden, darker, a few flat stones at its rim
    float tr = land.r + (n1 - 0.5) * 0.45;
    float trail = smoothstep(1.0, 0.72, tr);
    g = mix(g, ${rgb(mixCol('cream', 'walnut', 0.3))} * (0.94 + 0.1 * n2), trail * 0.8);
    // green dunes in the north with a ragged foot
    float up = land.b + (n1 - 0.5) * 1.3 + (n2 - 0.5) * 0.4;
    vec3 turf = ${rgb(snow ? WINTER_TURF : mixCol('green', 'lime', 0.5))} * meadowTone(p);
    vec2 b = p * vec2(5.2, 3.6);
    float bh = gHash(floor(b) + 7.0);
    vec2 bl = fract(b) - 0.5;
    turf *= 1.0 + (step(0.8, bh) - step(bh, 0.17) * 0.8) * 0.15 * step(abs(bl.x), 0.13) * step(abs(bl.y), 0.34);
${snow ? `    // 1 JAN (bright green patches with a hard rim lay on the snow like paint): dull winter grass that thins out into the snow in tufts, with frost on it
    float laid = gNoise(p * 0.42 + 3.0) * 0.62 + n1 * 0.38;
    float tuft = (gNoise(p * vec2(13.0, 9.0) + 3.0) - 0.5) * 0.16 + (n2 - 0.5) * 0.16;
    turf = mix(turf, ${snowRgb()}, 0.16 + 0.84 * smoothstep(0.3, 0.44, laid + tuft));` : ''}
    float grassy = smoothstep(-0.12, 0.12, up) * smoothstep(0.9, 1.3, land.r);
    g = mix(g, g * 0.82, smoothstep(-0.45, -0.1, up) * (1.0 - grassy) * smoothstep(0.9, 1.3, land.r));
    g = mix(g, turf, grassy);
    // the hills read by their own light: warm on the sunny side, cool in the lee
    float lee = dot(normalize(vUp).xz, vec2(0.75, 0.55));
    g *= mix(vec3(1.07, 1.05, 1.0), ${snow ? 'vec3(0.7, 0.78, 0.92)' : 'vec3(0.8, 0.77, 0.8)'}, smoothstep(-0.18, 0.42, lee));
    // the shore: a dark band that follows the tide, then the bed under water
    float over = vAt.y - uSea;
    float shore = smoothstep(-0.9, 0.2, land.g + (n1 - 0.5) * 0.5);
    g = mix(g, ${rgb(mixCol('sand', 'silver', 0.22))}, shore * 0.85);
    g = mix(g, ${rgb(mixCol('tan', 'steel', 0.35))}, shore * smoothstep(0.3, 0.05, over) * 0.6);
    g = mix(g, ${rgb(mixCol('tan', 'slate', 0.4))}, smoothstep(-0.15, -1.3, over));
    diffuseColor.rgb = g;
  }`);
  };
  const ground = new THREE.Mesh(sheet(Z0, groundY, () => true), m);
  ground.name = 'beach-ground';
  ground.receiveShadow = true;
  group.add(ground);

  const look = createWaterLook(
    {
      key: 'southbeach', vDecl: 'attribute float aGround;\nvarying float vGround;', vBody: 'vGround = aGround;', fDecl: 'varying float vGround;\nuniform float uSea;',
      fBody: 'float wd = (uSea - vGround) / 0.3;\n    if (wd < -0.4) discard;\n    wShore = max(wd + 0.05, 0.0);\n    wDeep = clamp((wd - 0.6) / 4.6, 0.0, 1.0);\n    wStreak = 0.35;',
      uniforms: { uSea },
    },
    { tone: 'clear', foam: 0.34 },
  );
  look.setCalm(reducedMotion());
  const sea = tagWater(new THREE.Mesh(sheet(16, () => 0, (ys) => Math.min(...ys) < SEA_HIGH + 0.15, groundY), look.material));
  sea.name = 'beach-sea';
  sea.renderOrder = 1;
  sea.receiveShadow = true;
  group.add(sea);
  sea.position.y = SEA_HIGH;
  return {
    ground,
    uSea,
    update(t: number, dark: number, level: number): void {
      uSea.value = sea.position.y = seaY(level);
      look.update(t);
      look.setNight(dark);
    },
    dispose(): void {
      tex.dispose();
      look.dispose();
    },
  };
}
