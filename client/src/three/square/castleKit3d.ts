// CASTLE KIT (29 Dec, owner: "the castle and the walls are not good yet"): the parts the castle and the town walls are put together from, in ONE stone
// and ONE window style. The look comes from the owner's favourite castle: rounded grey blocks with deep joints, big worked stones on corners and
// arches, chunky merlons, blue slates lying in steps. WHY THE PARTS JOIN: every course of stones is laid by height above the ground (v = y), so a
// joint runs on from wall to buttress to tower; along a wall the pattern runs on by its place (u), round a tower it closes on itself.
// The kit writes plain triangles into one geometry; the relief of the stones is a tiling picture (castle_surfaces.webp, made by
// art-src/blender/castle_stone.py), so it costs no triangles. Look only, no rules here.
import * as THREE from 'three';
import { nearCut } from '../nature/paint3d.ts';

/** The surfaces of the picture, bottom up. 0 = plain vertex colour. */
export const SURF = { none: 0, ashlar: 1, slate: 2, dressed: 3, field: 4, planks: 5 } as const;
export type Surf = (typeof SURF)[keyof typeof SURF];
/** One tile of a surface is this many world units wide and high; a slate is a twelfth of it wide, a row of slates an eighth high. */
export const TILE = 3;
const [N, LAYERS] = [384, 5];

type V3 = readonly [number, number, number];
const rgb = (hex: string): THREE.Color => new THREE.Color(hex);

/** The one set of colours: stone, worked stone, foot, slates, oak, iron, cloth. */
export const TONE = {
  stone: rgb('#a9acb3'), trim: rgb('#c6c5c2'), foot: rgb('#8d919b'), field: rgb('#aca598'), cap: rgb('#bdb7aa'), slate: rgb('#46699b'), slateLow: rgb('#3b5a8a'),
  oak: rgb('#8a5a3a'), beam: rgb('#6d4630'), iron: rgb('#4c5468'), dark: rgb('#2c2e42'), cloth: rgb('#b02a3a'), clothLow: rgb('#8c1f33'), snow: rgb('#e9eef6'), ball: rgb('#7f8ba0'),
} as const;

// ---- The surface picture ---------------------------------------------------------------------------------------------------------------

let picture: THREE.DataArrayTexture | null = null;
/** Flat and plain until the picture is in (a frame or two on a slow line), then the same texture gets its stones. */
export function castleSurfaces(): THREE.DataArrayTexture {
  if (picture) return picture;
  const flat = new Uint8Array(LAYERS * 4);
  for (let i = 0; i < flat.length; i++) flat[i] = i % 4 === 3 ? 255 : 128;
  const t = new THREE.DataArrayTexture(flat, 1, 1, LAYERS);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  picture = t;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return t;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N * LAYERS;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, N, N * LAYERS).data;
    t.dispose(); // another size: the renderer makes its storage anew
    t.image = { data: new Uint8Array(d.buffer), width: N, height: N, depth: LAYERS };
    t.needsUpdate = true;
  };
  img.src = new URL('../../assets/town/castle_surfaces.webp', import.meta.url).href;
  return t;
}

/** While the castle side is sunk, everything north of this line is gone; what stands south of it keeps a low stump. The end towers' whole foot does. */
export const STUMP_Z = -2.13;
/** How high the stump of the sunk castle side is (squareWorld3d.ts cutaway eases to it). */
export const STUMP_H = 0.55;
/** Draws only the stump of a castle mesh (the rest would be thrown away pixel by pixel), or all of it. */
export function stumpOnly(m: THREE.Mesh, on: boolean): void {
  m.geometry.setDrawRange(0, on ? (m.geometry.userData.stump as number) : Infinity);
}

/** The castle's material: vertex colours, the surface picture as shade and relief, moss at the foot of the stones, and (`cut`) the near cut of the
 * castle side (nature/paint3d.ts: it sinks to a low wall while the camera looks from behind it). */
export function castleMaterial(cut: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  m.shadowSide = THREE.DoubleSide; // no part has an underside or a hidden back
  m.onBeforeCompile = (s) => {
    s.uniforms.uSurf = { value: castleSurfaces() };
    s.uniforms.uCut = { get value() { return nearCut(); } };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surf;\nvarying vec3 vSurf;\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uSurf;
        uniform float uCut;
        varying vec3 vSurf;
        varying vec3 vAt;
        vec3 surfPx = vec3(0.5);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${cut ? `if (vAt.y > (vAt.z < ${STUMP_Z.toFixed(2)} ? uCut - 0.65 : uCut)) discard;` : ''}
        int surfL = int(vSurf.z + 0.5);
        if (surfL > 0) {
          surfPx = texture(uSurf, vec3(vSurf.xy / ${TILE.toFixed(1)}, float(surfL - 1))).rgb;
          diffuseColor.rgb *= surfPx.b * 2.0;
          if (surfL == 1 || surfL == 4) {
            // Moss creeps up out of the ground, most of it in the joints.
            float wob = sin(vAt.x * 1.7 + vAt.z * 2.3) * 0.5 + sin(vAt.x * 0.63 - vAt.z * 0.9 + 1.3) * 0.5;
            float moss = smoothstep(0.75 + wob * 0.5, 0.0, vAt.y) * smoothstep(0.62, 0.36, surfPx.b);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.21, 0.06), moss * 0.75);
          }
        }
        diffuseColor.rgb *= mix(0.7, 1.0, smoothstep(0.0, 0.5, vAt.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (surfL > 0) {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
          vec2 s0 = dFdx(vSurf.xy), s1 = dFdy(vSurf.xy);
          vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
          vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
          float len = max(dot(T, T), dot(B, B));
          vec2 slope = (surfPx.rg - 0.502) * 2.0;
          if (len > 0.0) { float k = inversesqrt(len); normal = normalize(T * (slope.x * k) + B * (slope.y * k) + normal * sqrt(max(0.05, 1.0 - dot(slope, slope)))); }
        }`);
  };
  m.customProgramCacheKey = () => `castle1:${cut ? 1 : 0}`;
  return m;
}

// ---- The builder -----------------------------------------------------------------------------------------------------------------------

export interface Look {
  tone: THREE.Color;
  surf: Surf;
}
export const L = {
  stone: { tone: TONE.stone, surf: SURF.ashlar }, foot: { tone: TONE.foot, surf: SURF.ashlar }, trim: { tone: TONE.trim, surf: SURF.dressed }, block: { tone: TONE.stone, surf: SURF.dressed },
  field: { tone: TONE.field, surf: SURF.field }, cap: { tone: TONE.cap, surf: SURF.dressed }, slate: { tone: TONE.slate, surf: SURF.slate }, slateLow: { tone: TONE.slateLow, surf: SURF.slate },
  oak: { tone: TONE.oak, surf: SURF.planks }, beam: { tone: TONE.beam, surf: SURF.dressed }, iron: { tone: TONE.iron, surf: SURF.none }, dark: { tone: TONE.dark, surf: SURF.none },
  cloth: { tone: TONE.cloth, surf: SURF.none }, clothLow: { tone: TONE.clothLow, surf: SURF.none }, ball: { tone: TONE.ball, surf: SURF.none },
} as const satisfies Record<string, Look>;
export const shaded = (l: Look, k: number): Look => ({ tone: l.tone.clone().multiplyScalar(k), surf: l.surf });

export interface BlockOpts {
  /** The slanted edge round its top. */
  chamfer?: number;
  /** Faces left out: b(ack), l(eft), r(ight), f(ront), t(op). */
  no?: string;
  /** Snow on its top. */
  snow?: boolean;
}

/** A pile of triangles with a current place: `at` puts a part on a face (local +z looks out of it, x to the right, y up). */
export class CastleKit {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly srf: number[] = [];
  private frame = { x: 0, z: 0, c: 1, s: 0, u: 0 };
  constructor(readonly snow = false) {}

  get triangles(): number {
    return this.pos.length / 9;
  }

  /** Runs `f` in a frame standing at (x, z) and turned by rotY (0 = looks south, PI = north, PI/2 = east). `u` = where the pattern starts. */
  at(x: number, z: number, rotY: number, f: () => void, u = 0): void {
    const old = this.frame;
    const [c, s] = [Math.cos(rotY), Math.sin(rotY)];
    this.frame = { x: old.x + x * old.c + z * old.s, z: old.z - x * old.s + z * old.c, c: old.c * c - old.s * s, s: old.s * c + old.c * s, u };
    f();
    this.frame = old;
  }

  private vertex(p: V3, n: V3, tone: THREE.Color, u: number, v: number, surf: Surf): void {
    const f = this.frame;
    this.pos.push(f.x + p[0] * f.c + p[2] * f.s, p[1], f.z - p[0] * f.s + p[2] * f.c);
    this.nor.push(n[0] * f.c + n[2] * f.s, n[1], -n[0] * f.s + n[2] * f.c);
    this.col.push(tone.r, tone.g, tone.b);
    this.srf.push(u + f.u, v, surf);
  }

  /** A flat polygon (3 or 4 points, any order round), its face toward `out`; `uv` in world units, else x (or z) along and y up. */
  poly(look: Look, pts: readonly V3[], out: V3, uv?: readonly (readonly [number, number])[], normals?: readonly V3[]): void {
    const [a, b, c] = pts as [V3, V3, V3];
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    const len = Math.hypot(...n) * (flip ? -1 : 1) || 1;
    n = [n[0] / len, n[1] / len, n[2] / len];
    const side = Math.abs(n[0]) > Math.abs(n[2]) && Math.abs(n[0]) > Math.abs(n[1]) * 0.5;
    const flat = Math.abs(n[1]) > 0.9;
    const order = pts.length === 4 ? (flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) : flip ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) {
      const p = pts[i]!;
      const [u, v] = uv?.[i] ?? [side ? -Math.sign(n[0]) * p[2] : p[0], flat ? -p[2] : p[1]];
      this.vertex(p, normals?.[i] ?? n, look.tone, u, v, look.surf);
    }
  }

  /** An upright rectangle looking along local +z. */
  face(look: Look, x0: number, x1: number, y0: number, y1: number, z: number): void {
    this.poly(look, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1]);
  }

  /** A strip along x whose section runs through (y, z) points: a battered foot, a string course, a ledge. Ends stay open unless `ends`. */
  strip(look: Look, x0: number, x1: number, section: readonly (readonly [number, number])[], ends = false): void {
    for (let i = 0; i + 1 < section.length; i++) {
      const [[ya, za], [yb, zb]] = [section[i]!, section[i + 1]!];
      const up: V3 = [0, za - zb, yb - ya]; // outward of a section walked bottom to top
      this.poly(look, [[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], Math.hypot(up[1], up[2]) > 1e-6 ? up : [0, 0, 1], [[x0, ya], [x1, ya], [x1, ya + Math.hypot(yb - ya, zb - za)], [x0, ya + Math.hypot(yb - ya, zb - za)]]);
    }
    if (!ends) return;
    const back = Math.min(...section.map((q) => q[1]));
    for (let i = 0; i + 1 < section.length; i++) {
      const [[ya, za], [yb, zb]] = [section[i]!, section[i + 1]!];
      if (yb - ya < 0.01) continue;
      for (const [x, o] of [[x0, -1], [x1, 1]] as const) this.poly(look, [[x, ya, back], [x, ya, za], [x, yb, zb], [x, yb, back]], [o, 0, 0]);
    }
  }

  /** A worked block: upright sides, a slanted edge round the top. (x, z) = the middle of its foot. Up to 18 triangles. */
  block(look: Look, x: number, y: number, z: number, w: number, h: number, d: number, o: BlockOpts = {}): void {
    const ch = o.chamfer ?? 0.07;
    const no = o.no ?? '';
    const [a, b, f, k, y1, y2] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2, y + h - ch, y + h];
    const top: Look = o.snow ?? this.snow ? { tone: TONE.snow, surf: SURF.none } : shaded(look, 1.07);
    const sides: [string, V3, V3, V3, V3, V3, V3, V3][] = [
      ['f', [a, y, f], [b, y, f], [b, y1, f], [a, y1, f], [b - ch, y2, f - ch], [a + ch, y2, f - ch], [0, 0, 1]],
      ['b', [b, y, k], [a, y, k], [a, y1, k], [b, y1, k], [a + ch, y2, k + ch], [b - ch, y2, k + ch], [0, 0, -1]],
      ['r', [b, y, f], [b, y, k], [b, y1, k], [b, y1, f], [b - ch, y2, k + ch], [b - ch, y2, f - ch], [1, 0, 0]],
      ['l', [a, y, k], [a, y, f], [a, y1, f], [a, y1, k], [a + ch, y2, f - ch], [a + ch, y2, k + ch], [-1, 0, 0]],
    ];
    for (const [id, p0, p1, p2, p3, q2, q3, out] of sides) {
      if (no.includes(id)) continue;
      this.poly(look, [p0, p1, p2, p3], out);
      if (ch > 0) this.poly(top, [p3, p2, q2, q3], [out[0], 1, out[2]]);
    }
    if (!no.includes('t')) this.poly(top, [[a + ch, y2, f - ch], [b - ch, y2, f - ch], [b - ch, y2, k + ch], [a + ch, y2, k + ch]], [0, 1, 0]);
  }

  /** A round (a tower's foot, shaft, crown): `section` = (radius, height) from bottom to top. The stones run round it and close on themselves. */
  round(look: Look, x: number, z: number, section: readonly (readonly [number, number])[], sides = 12, rPattern = section[0]![0]): void {
    const around = 2 * Math.PI * rPattern;
    const near = Math.max(1, Math.round(around / TILE)) * TILE;
    const k = (look.surf === SURF.ashlar && Math.abs(near / around - 1) < 0.22 ? near : around) / (2 * Math.PI);
    const turn = Math.PI / sides;
    for (let i = 0; i + 1 < section.length; i++) {
      const [[ra, ya], [rb, yb]] = [section[i]!, section[i + 1]!];
      const slope = Math.hypot(rb - ra, yb - ya) || 1;
      const [out, up] = [(yb - ya) / slope, (ra - rb) / slope];
      // Along a slope (a roof) the rows count from its lower edge; an upright part counts from the ground, so its courses meet the wall's.
      const steep = Math.abs(rb - ra) > Math.abs(yb - ya) * 0.3;
      const [va, vb] = steep ? [0, slope] : [ya, yb];
      for (let j = 0; j < sides; j++) {
        const [a, b] = [(2 * Math.PI * j) / sides - turn, (2 * Math.PI * (j + 1)) / sides - turn];
        const P = (r: number, y: number, q: number): V3 => [x + Math.sin(q) * r, y, z + Math.cos(q) * r];
        const n = (q: number): V3 => [Math.sin(q) * out, up, Math.cos(q) * out];
        const mid = (a + b) / 2;
        const o: V3 = [Math.sin(mid) * out, up, Math.cos(mid) * out];
        if (rb < 0.001) this.poly(look, [P(ra, ya, a), P(ra, ya, b), [x, yb, z]], o, [[a * k, va], [b * k, va], [mid * k, vb]], [n(a), n(b), n(mid)]);
        else if (ra < 0.001) this.poly(look, [[x, ya, z], P(rb, yb, b), P(rb, yb, a)], o, [[mid * k, va], [b * k, vb], [a * k, vb]], [n(mid), n(b), n(a)]);
        else this.poly(look, [P(ra, ya, a), P(ra, ya, b), P(rb, yb, b), P(rb, yb, a)], o, [[a * k, va], [b * k, va], [b * k, vb], [a * k, vb]], [n(a), n(b), n(b), n(a)]);
      }
    }
  }

  /** The finished geometry (position, normal, colour, surf = u, v, surface). The triangles that still show while the castle side is sunk come first:
   * userData.stump = how many vertices that is (stumpOnly). */
  geometry(): THREE.BufferGeometry {
    const low: number[] = [];
    const high: number[] = [];
    for (let i = 0; i < this.pos.length; i += 9) {
      const p = this.pos;
      const stays = Math.min(p[i + 1]!, p[i + 4]!, p[i + 7]!) < STUMP_H && Math.max(p[i + 2]!, p[i + 5]!, p[i + 8]!) > STUMP_Z;
      (stays ? low : high).push(i);
    }
    const order = [...low, ...high];
    const sorted = (a: readonly number[]): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute(order.flatMap((i) => a.slice(i, i + 9)), 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', sorted(this.pos));
    g.setAttribute('normal', sorted(this.nor));
    g.setAttribute('color', sorted(this.col));
    g.setAttribute('surf', sorted(this.srf));
    g.userData.stump = low.length * 3;
    g.computeBoundingSphere();
    return g;
  }

  mesh(name: string, cut: boolean): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), castleMaterial(cut));
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // ---- The parts -----------------------------------------------------------------------------------------------------------------------

  /** Merlons along x from x0 to x1, evenly spread, `d` deep round z. */
  merlons(x0: number, x1: number, y: number, z: number, d: number, w = 0.72, h = 0.52, gap = 0.5, o: BlockOpts = {}): void {
    const n = Math.max(1, Math.round((x1 - x0 + gap) / (w + gap)));
    const step = (x1 - x0 - w) / Math.max(1, n - 1);
    for (let i = 0; i < n; i++) this.block(shaded(L.block, 0.96 + ((i * 7) % 5) * 0.03), n === 1 ? (x0 + x1) / 2 : x0 + w / 2 + i * step, y, z, w, h, d, o);
  }

  /** A slate roof in steps: each step lies over the one below with a thick lip. `r` = its reach at the eave (round: the radius). */
  roundRoof(x: number, z: number, r: number, y: number, h: number, sides = 12, steps = 4): void {
    const R = (t: number): number => r * (1 - t) * (1 - 0.32 * t * (1 - t) * 2); // a little hollow, like a bell
    for (let i = 0; i < steps; i++) {
      const [ta, tb] = [i / steps, (i + 1) / steps];
      const [ra, ya, rb, yb] = [R(ta) + (i ? 0.07 : 0), y + ta * h, i === steps - 1 ? 0 : R(tb) - 0.05, y + tb * h];
      const look = i % 2 ? L.slate : shaded(L.slate, 0.93);
      // As many whole slates as fit round this step, so none is cut and they are all as wide.
      const slates = Math.max(6, Math.round((2 * Math.PI * ((ra + rb) / 2 + ra)) / 2 / (TILE / 12)));
      const top = this.snow ? { tone: TONE.snow, surf: SURF.none } : look;
      this.round(shaded(L.slateLow, 0.75), x, z, [[ra - 0.03, ya - 0.1], [ra, ya]], sides);
      this.round(this.snow && i > 0 ? top : look, x, z, [[ra, ya], [rb, yb + (i === steps - 1 ? 0 : 0.02)]], sides, (slates * (TILE / 12)) / (2 * Math.PI));
    }
    // The ball on its top.
    this.round(L.ball, x, z, [[0.05, y + h - 0.12], [0.13, y + h + 0.05], [0, y + h + 0.19]], 6);
  }

  /** A square slate roof in steps over a body w x d (reaching `over` past it), up to a short ridge or a point. */
  squareRoof(x: number, z: number, w: number, d: number, y: number, h: number, steps = 4): void {
    const at = (t: number): [number, number] => {
      const q = (1 - t) * (1 - 0.5 * t * (1 - t));
      return [(w / 2) * q, (d / 2) * q];
    };
    for (let i = 0; i < steps; i++) {
      const [ta, tb] = [i / steps, (i + 1) / steps];
      const [[ax, az], [bx, bz]] = [at(ta), at(tb)];
      const [ox, oz] = i ? [ax + 0.07, az + 0.07] : [ax, az];
      const [ya, yb] = [y + ta * h, y + tb * h + 0.02];
      const look = i % 2 ? L.slate : shaded(L.slate, 0.93);
      for (const [rot, half, reach, half2, reach2] of [[0, ox, oz, bx, bz], [Math.PI, ox, oz, bx, bz], [Math.PI / 2, oz, ox, bz, bx], [-Math.PI / 2, oz, ox, bz, bx]] as const)
        this.at(x, z, rot, () => {
          const run = Math.hypot(yb - ya, reach - reach2);
          this.poly(shaded(L.slateLow, 0.75), [[-half, ya - 0.11, reach - 0.03], [half, ya - 0.11, reach - 0.03], [half, ya, reach], [-half, ya, reach]], [0, 0, 1]);
          const pts: V3[] = [[-half, ya, reach], [half, ya, reach], [half2, yb, reach2], [-half2, yb, reach2]];
          this.poly(this.snow && i > 0 ? { tone: TONE.snow, surf: SURF.none } : look, half2 < 0.01 ? pts.slice(0, 3) : pts, [0, 1, 1], [[-half, 0], [half, 0], [half2, run], [-half2, run]]);
        });
    }
    this.round(L.ball, x, z, [[0.06, y + h - 0.12], [0.16, y + h + 0.06], [0, y + h + 0.24]], 6);
  }

  /** An arch of `n` worked wedges round (x, y): inner radius r, `t` thick, standing from z to z + deep, its inside closed. */
  arch(x: number, y: number, z: number, r: number, t: number, deep: number, n = 7): void {
    for (let k = 0; k < n; k++) {
      const [a, b] = [(Math.PI * k) / n, (Math.PI * (k + 1)) / n];
      const mid = (a + b) / 2;
      const key = n % 2 === 1 && k === (n - 1) / 2;
      const [R, zf] = [r + t + (key ? t * 0.35 : 0), z + deep + (key ? 0.04 : 0)];
      const P = (q: number, rr: number, zz: number): V3 => [x + Math.cos(q) * rr, y + Math.sin(q) * rr, zz];
      const look = shaded(L.trim, k % 2 ? 0.9 : 1.02);
      this.poly(look, [P(a, r, zf), P(b, r, zf), P(b, R, zf), P(a, R, zf)], [0, 0, 1]); // wedge against wedge, their tones tell them apart
      if (key && r > 0.3) for (const [q, s] of [[a, 1], [b, -1]] as const) this.poly(shaded(look, 0.85), [P(q, r, zf - 0.04), P(q, R, zf - 0.04), P(q, R, zf), P(q, r, zf)], [Math.sin(q) * s, -Math.cos(q) * s, 0]);
      this.poly(look, [P(a, R, zf), P(b, R, zf), P(b, R, z), P(a, R, z)], [Math.cos(mid), Math.sin(mid), 0]);
      if (r > 0.3) this.poly(shaded(look, 0.7), [P(a, r, zf), P(b, r, zf), P(b, r, z), P(a, r, z)], [-Math.cos(mid), -Math.sin(mid), 0]);
    }
  }

  /** THE window of the castle: a round-headed opening in worked stone, deep in its frame, with a lead cross; the glass is added by the caller
   * (it glows). (x, y) = the middle of its sill on the plane z. */
  window(x: number, y: number, z: number, w = 0.42, h = 0.58): void {
    const [r, t, out] = [w / 2, 0.13, 0.12];
    this.arch(x, y + h, z, r, t, out, 5);
    for (const s of [-1, 1]) this.block(shaded(L.trim, 0.96), x + s * (r + t / 2), y, z + out / 2, t, h, out, { chamfer: 0, no: 'bt' });
    this.block(L.trim, x, y - 0.13, z + 0.1, w + t * 2 + 0.14, 0.14, 0.2, { chamfer: 0.03, no: 'b' });
    this.face(L.iron, x - 0.022, x + 0.022, y, y + h + r, z + 0.05);
    this.face(L.iron, x - r, x + r, y + h * 0.62, y + h * 0.62 + 0.04, z + 0.045);
  }

  /** The same window for walls far behind the street (the keep): the same outline and cross, its frame one flat ring of stones (20 triangles). */
  farWindow(x: number, y: number, z: number, w = 0.42, h = 0.58): void {
    const [r, R, f, n] = [w / 2, w / 2 + 0.14, z + 0.025, 5];
    for (let i = 0; i < n; i++) {
      const [a, b] = [(Math.PI * i) / n, (Math.PI * (i + 1)) / n];
      const P = (q: number, k: number): V3 => [x + Math.cos(q) * k, y + h + Math.sin(q) * k, f];
      this.poly(shaded(L.trim, i % 2 ? 0.9 : 1.02), [P(a, r), P(b, r), P(b, R), P(a, R)], [0, 0, 1]);
    }
    for (const s of [-1, 1]) this.face(L.trim, x + (s < 0 ? -R : r), x + (s < 0 ? -r : R), y, y + h, f);
    this.face(L.trim, x - R - 0.06, x + R + 0.06, y - 0.13, y, f + 0.02);
    this.face(L.iron, x - 0.022, x + 0.022, y, y + h + r, z + 0.05);
    this.face(L.iron, x - r, x + r, y + h * 0.62, y + h * 0.62 + 0.04, z + 0.045);
  }

  /** A narrow slit in a worked frame. */
  slit(x: number, y: number, z: number): void {
    this.poly(shaded(L.trim, 0.94), [[x - 0.17, y - 0.08, z + 0.02], [x + 0.17, y - 0.08, z + 0.02], [x + 0.17, y + 0.8, z + 0.02], [x - 0.17, y + 0.8, z + 0.02]], [0, 0, 1]);
    this.face(L.dark, x - 0.065, x + 0.065, y, y + 0.7, z + 0.035);
  }

  /** A forked cloth in soft folds on a rod, hanging free of the wall. Its top at y. */
  banner(x: number, y: number, z: number, w: number, len: number): void {
    this.block(L.beam, x, y, z + 0.09, w + 0.26, 0.09, 0.09, { chamfer: 0, no: 'b' });
    const folds = 3;
    for (let i = 0; i < folds; i++) {
      const [x0, x1] = [x - w / 2 + (w * i) / folds, x - w / 2 + (w * (i + 1)) / folds];
      const [z0, z1] = [z + 0.09 + (i % 2) * 0.07, z + 0.09 + ((i + 1) % 2) * 0.07];
      const drop = (q: number): number => y - len - Math.abs(q - x) * 0.9;
      this.poly(i % 2 ? L.clothLow : L.cloth, [[x0, drop(x0), z0], [x1, drop(x1), z1], [x1, y + 0.02, z1], [x0, y + 0.02, z0]], [0, 0, 1]);
    }
  }

  /** A swallow-tailed flag blowing off its pole, seen from both sides. */
  flag(x: number, y: number, z: number, pole: number, big = 1): void {
    this.round(L.beam, x, z, [[0.05, y], [0.035, y + pole]], 4);
    const [w, h, top] = [1.0 * big, 0.54 * big, y + pole - 0.06];
    const wave = (k: number): number => z + Math.sin(k * 2.4) * 0.11 * big;
    for (let i = 0; i < 2; i++) for (const s of [-1, 1] as const) {
      const [a, b] = [i / 2, (i + 1) / 2];
      const look = i ? L.cloth : L.clothLow;
      const [xa, xb] = [x + a * w, x + b * w];
      const mid = i ? 0.24 * w : 0; // the notch
      this.poly(look, [[xa, top, wave(a)], [xb, top, wave(b)], [xb - mid, top - h / 2, wave(b)], [xa, top - h / 2, wave(a)]], [0, 0, s]);
      this.poly(look, [[xa, top - h / 2, wave(a)], [xb - mid, top - h / 2, wave(b)], [xb, top - h, wave(b)], [xa, top - h, wave(a)]], [0, 0, s]);
    }
  }

  /** The same lid for a square part. */
  lid(x0: number, x1: number, z0: number, z1: number): void {
    this.poly(shaded(L.foot, 0.9), [[x0, 0.54, z0], [x1, 0.54, z0], [x1, 0.54, z1], [x0, 0.54, z1]], [0, 1, 0]);
  }

  /** What shows of a hollow part while the castle side is sunk (the near cut at 0.55): a stone lid just under the cut, not the grass inside. */
  stump(x: number, z: number, r: number): void {
    this.round(shaded(L.foot, 0.9), x, z, [[r + 0.02, 0.545], [0, 0.546]], 12);
  }

  /** A ROUND TOWER: a broad foot, the shaft, a corbelled crown with openings between its merlons under a stepped slate roof. `plain` = far away:
   * the roof sits right on the crown. */
  tower(x: number, z: number, r: number, h: number, roofH: number, sides = 12, look: 'fine' | 'small' | 'plain' = 'fine'): void {
    const fine = look === 'fine';
    if (fine) this.round(L.foot, x, z, [[r + 0.22, 0], [r, 0.62]], sides, r);
    this.round(L.stone, x, z, [[r, fine ? 0.62 : 0], [r, h - 0.34]], sides);
    this.round(L.trim, x, z, [[r, h - 0.34], [r + 0.2, h - 0.02], [r + 0.2, h + 0.14], [r + 0.16, h + 0.14]], sides, r + 0.2);
    this.round(shaded(L.stone, 1.03), x, z, [[r + 0.16, h + 0.14], [r + 0.16, h + 0.42]], sides);
    const [y, n, R] = [h + 0.42, 6, r + 0.16];
    if (look === 'plain') return this.roundRoof(x, z, R + 0.22, y, roofH, sides, 2);
    this.round(L.foot, x, z, [[R, y], [R - 0.24, y]], sides); // the floor of the openings
    this.round(L.dark, x, z, [[R - 0.2, y - 0.02], [R - 0.2, y + 0.42]], 6);
    const w = ((2 * Math.PI * R) / n) * 0.62;
    for (let i = 0; i < n; i++) this.at(x, z, (2 * Math.PI * i) / n, () => this.block(shaded(L.block, 0.97 + (i % 3) * 0.04), 0, y, R - 0.12, w, 0.42, 0.28, { chamfer: 0, no: 'bt' })); // their backs stand before the dark
    this.roundRoof(x, z, R + 0.24, y + 0.42, roofH, sides, 3);
  }
}
