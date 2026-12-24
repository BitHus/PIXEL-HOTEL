// WALLS 17 DEC (owner: "the walls of the crypt and the mine are very strange"): the shared wall look of the crypt and the mine cave.
// - worldScaleSides: an instanced wall box is ONE unit geometry scaled per instance in y (a full wall 1.6, a cut stub 0.18), so its side
//   texture was stretched on full walls and squashed into flat lines on stubs. This patch keeps the side texture at world scale
//   (v times the instance's y scale), so every wall shows the same stone courses at any height.
// - Chunky textures (32 px per unit like the floors, light from the top-left, rounded stone corners): crypt masonry sides and a
//   seamless flagstone cap (no per-cell rim, so a wall run reads as ONE top); the mine's band stone lives in mine/bandStone3d.ts.
// - rockGeometry: a chunky rock wall block with chamfered top edges and an uneven top (rounded blocky, never a sharp slab).
// Draws only, no rules.
import * as THREE from 'three';
import { pixelTexture } from '../kit.ts';

/** Patches a wall SIDE material: its map v follows the instance's y scale (world units), so stone never stretches or squashes. */
export function worldScaleSides(mat: THREE.Material, key: string): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
#if defined(USE_MAP) && defined(USE_INSTANCING)
  if (abs(normal.y) < 0.5) vMapUv.y *= length(instanceMatrix[1].xyz);
#endif`,
    );
  };
  mat.customProgramCacheKey = () => `${prevKey}|ws-${key}`;
}

/** One stone of a course: a lit top-left edge, a shaded bottom-right edge, cut corners (rounded) in the mortar colour. */
function stone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, body: string, lit: string, shade: string, mortar: string, size: number): void {
  const put = (px: number, py: number, pw: number, ph: number, c: string): void => {
    g.fillStyle = c;
    // Wraps across the right edge so the texture tiles seamlessly.
    for (const ox of [0, -size]) g.fillRect(px + ox, py, pw, ph);
  };
  put(x, y, w, h, body);
  put(x, y, w - 1, 1, lit);
  put(x, y, 1, h - 1, lit);
  put(x + 1, y + h - 1, w - 1, 1, shade);
  put(x + w - 1, y + 1, 1, h - 1, shade);
  for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) put(cx, cy, 1, 1, mortar);
}

/** Crypt masonry (wall sides): two courses per unit of big rounded blocks in worn grey (the rock past the walls), deep mortar, a few chips. */
export function cryptStoneFace(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    // CAVES LOOK 22 DEC (R21-LOOK-W9): calm grey-blue stone, a soft lit edge and a shallower joint (the old bright rim on every block
    // made a wall read as a blue grid); the mood's colour sits in the light, not in the stone.
    g.fillStyle = '#25222c';
    g.fillRect(0, 0, 32, 32);
    const bodies = ['#57535f', '#524e5a', '#5c5764', '#55515d'];
    const courses: [number, number[]][] = [
      [0, [0, 13, 21]],
      [16, [6, 17, 27]],
    ];
    for (const [y, cuts] of courses) {
      for (let i = 0; i < cuts.length; i++) {
        const x0 = cuts[i]!;
        const x1 = i + 1 < cuts.length ? cuts[i + 1]! : cuts[0]! + 32;
        stone(g, x0 + 1, y + 1, x1 - x0 - 1, 15, bodies[(i + y / 16) % bodies.length]!, '#6d6874', '#3d3945', '#25222c', 32);
      }
    }
    g.fillStyle = '#3d3945';
    for (let i = 0; i < 8; i++) g.fillRect(2 + Math.floor(rnd() * 28), 3 + Math.floor(rnd() * 26), 2, 1);
  });
}

/** Crypt wall cap: seamless rough flagstones seen from above (no cell rim), darker than the faces, matte, never a glowing tile. */
export function cryptCapTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    // CAVES LOOK 22 DEC (R21-LOOK-W9): warm dark rock, a step darker than the lit faces (MOBS + WORLD 22 DEC: the pale blue caps were the brightest thing in the crypt); two short worn joints instead of a full cross of
    // seams with a lit lip (that cross repeated per cell and drew a grid over every wall run).
    g.fillStyle = '#4a4550';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#444049';
    for (let i = 0; i < 22; i++) g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 2));
    g.fillStyle = '#534d59';
    for (let i = 0; i < 12; i++) g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2, 1);
    g.fillStyle = '#37333d';
    g.fillRect(3, 14, 12, 1);
    g.fillRect(21, 4, 1, 9);
    g.fillRect(24, 24, 5, 1);
  });
}

/**
 * A chunky rock wall block (unit cell, base at y 0, top at y 1): straight sides, chamfered top edges (the rounded blocky look) and a
 * top that bulges a little. Groups: 0 = sides (incl. the chamfers), 1 = top. Cheap: 20 triangles.
 * `cap`: the chamfers belong to the top (the mine: the wall's stones cut to a strip on a slope read as loose zigzags).
 */
export function rockGeometry(b = 0.12, c = 0.14, bulge = 0.05, cap = false): THREE.BufferGeometry {
  // b = chamfer in x/z, c = chamfer drop in y (fraction of the unit height), bulge = how far the top's middle rises.
  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (a: number[], bb: number[], cc: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[]): void => {
    pos.push(...a, ...bb, ...cc, ...a, ...cc, ...d);
    uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
  };
  const h = 0.5;
  const yTop = 1 - c;
  // Four sides (outward faces), u along the side, v = height. Then the chamfer band of each side (lean-in), v continues.
  const sides: [[number, number], [number, number]][] = [
    [[-h, h], [h, h]], // +z (front): left to right
    [[h, h], [h, -h]], // +x
    [[h, -h], [-h, -h]], // -z
    [[-h, -h], [-h, h]], // -x
  ];
  for (const [[x0, z0], [x1, z1]] of sides) quad([x0, 0, z0], [x1, 0, z1], [x1, yTop, z1], [x0, yTop, z0], [0, 0], [1, 0], [1, yTop], [0, yTop]);
  for (const [[x0, z0], [x1, z1]] of sides) {
    // Inset point toward the centre for the chamfer top.
    const ix0 = x0 - Math.sign(x0) * b;
    const iz0 = z0 - Math.sign(z0) * b;
    const ix1 = x1 - Math.sign(x1) * b;
    const iz1 = z1 - Math.sign(z1) * b;
    quad([x0, yTop, z0], [x1, yTop, z1], [ix1, 1, iz1], [ix0, 1, iz0], [0, yTop], [1, yTop], [1 - b, 1], [b, 1]);
  }
  const sideCount = cap ? 24 : pos.length / 3;
  // Top: the inset square with a raised middle (4 triangles to a centre point).
  const t = h - b;
  const mid = [0, 1 + bulge, 0];
  const corners: [number, number, number][] = [
    [-t, 1, t],
    [t, 1, t],
    [t, 1, -t],
    [-t, 1, -t],
  ];
  for (let i = 0; i < 4; i++) {
    const p = corners[i]!;
    const q = corners[(i + 1) % 4]!;
    pos.push(...p, ...q, ...mid);
    uv.push(p[0]! + 0.5, p[2]! + 0.5, q[0]! + 0.5, q[2]! + 0.5, 0.5, 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.addGroup(0, sideCount, 0);
  g.addGroup(sideCount, pos.length / 3 - sideCount, 1);
  g.computeVertexNormals();
  return g;
}

/**
 * A mine shoring frame on a rock's +z face (unit height, scaled per instance with its rock): two square posts and a cap beam, with a
 * lighter top face on the beam (vertex colours: one material, one draw call for every frame of the floor).
 */
export function timberFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string): void => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).toNonIndexed();
    const col = new THREE.Color(colour);
    const lit = col.clone().multiplyScalar(1.25);
    const n = g.attributes.position!.count;
    const a = new Float32Array(n * 3);
    const norm = g.attributes.normal!;
    for (let i = 0; i < n; i++) {
      const c = norm.getY(i) > 0.5 ? lit : col;
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  box(0.13, 0.9, 0.13, -0.38, 0, 0.56, '#733e39');
  box(0.13, 0.9, 0.13, 0.38, 0, 0.56, '#733e39');
  box(0.98, 0.13, 0.16, 0, 0.84, 0.56, '#733e39');
  // Two small braces under the beam.
  box(0.16, 0.07, 0.1, -0.27, 0.78, 0.58, '#3e2731');
  box(0.16, 0.07, 0.1, 0.27, 0.78, 0.58, '#3e2731');
  const merged = new THREE.BufferGeometry();
  let count = 0;
  for (const p of parts) count += p.attributes.position!.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position!.array as Float32Array, o);
    nor.set(p.attributes.normal!.array as Float32Array, o);
    col.set(p.attributes.color!.array as Float32Array, o);
    o += p.attributes.position!.count * 3;
  }
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

/** Merges parts into one non-indexed geometry with two groups: 0 = sides (normal mostly sideways), 1 = tops (normal up). */
function splitTops(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const side: number[][] = [[], [], []];
  const top: number[][] = [[], [], []];
  for (const p0 of parts) {
    const p = p0.index ? p0.toNonIndexed() : p0;
    p.computeVertexNormals();
    const pos = p.attributes.position!;
    const nor = p.attributes.normal!;
    const uv = p.attributes.uv!;
    for (let i = 0; i < pos.count; i += 3) {
      const ny = (nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2)) / 3;
      const into = ny > 0.7 ? top : side;
      for (let k = i; k < i + 3; k++) {
        into[0]!.push(pos.getX(k), pos.getY(k), pos.getZ(k));
        into[1]!.push(nor.getX(k), nor.getY(k), nor.getZ(k));
        into[2]!.push(uv.getX(k), uv.getY(k));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...side[0]!, ...top[0]!], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...side[1]!, ...top[1]!], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...side[2]!, ...top[2]!], 2));
  const n = side[0]!.length / 3;
  g.addGroup(0, n, 0);
  g.addGroup(n, top[0]!.length / 3, 1);
  return g;
}

/**
 * WALLS 17 DEC round 2: a free-standing crypt pillar (a lone wall cell in a room), unit height (scaled per instance): a square
 * chamfered plinth, an eight-sided column and a square capital. stump = the cut-away version: the plinth and a short broken column
 * (a slanted top), so a cut pillar reads as a solid stone stump, never a flat tile. Groups: 0 sides, 1 tops.
 */
export function pillarGeometry(stump: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const plinthH = stump ? 0.42 : 0.14;
  parts.push(rockGeometry(0.08, 0.2, 0).scale(0.94, plinthH, 0.94));
  if (stump) {
    const col = new THREE.CylinderGeometry(0.3, 0.33, 0.5, 8).translate(0, plinthH + 0.25, 0);
    // A broken, slanted top: lift the top ring's +x side.
    const p = col.attributes.position!;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > plinthH + 0.2) p.setY(i, p.getY(i) + p.getX(i) * 0.25);
    parts.push(col);
  } else {
    parts.push(new THREE.CylinderGeometry(0.3, 0.34, 0.76, 8).translate(0, plinthH + 0.38, 0));
    parts.push(rockGeometry(0.06, 0.3, 0).scale(0.86, 0.1, 0.86).translate(0, 0.9, 0));
  }
  return splitTops(parts);
}
