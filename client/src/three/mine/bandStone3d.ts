// M1 22 DEC: the textures and wall pieces of the mine's depth bands (mineBand.ts): big readable stones per band (flat earth layers, slate
// slabs with a marble vein, pale quartz columns, black glass with glowing cracks), a calm top for the rock mass, a trodden floor, and the
// piece that sits in some tall walls (timber frame, marble rib of cut stones, crystal points, glass shards over an ember). Endesga 32 colours
// and shades between them. Draws only.
// 24 DEC (owner's eye: jagged speckled patches): the stones were painted at 32 hard pixels per unit; seen aslant every edge became a zigzag and the
// lit / shaded rims broke into flecks. Now every edge is a soft curve at 128 px per unit, filtered.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex, pixelTexture } from '../kit.ts';
import { timberFrameGeometry } from '../fx/wallStone3d.ts';
import { cellHash } from './mineLayout.ts';
import type { MineBandLook } from './mineBand.ts';
import { mist, patchMaterial, worldRock } from './mineMist3d.ts';
import { glowPatch, ribGeometry } from './caveNodes.ts';

/** World units one wall / top texture spans. */
const FACE_SPAN = 2;
const TOP_SPAN = 4;

interface StoneAt {
  id: number;
  /** Distance to the crack (px) and which side of the stone's middle this is (< 0 = top-left, lit). */
  edge: number;
  side: number;
}

/** Wrapping stones: one jittered middle per grid cell, `nx` x `ny` stones over `n` px. The answer is one object, used again every call. */
function stones(n: number, nx: number, ny: number, salt: number): (x: number, y: number) => StoneAt {
  const w = n / nx;
  const h = n / ny;
  const mid = (i: number, j: number): [number, number] => {
    const id = (((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx);
    return [(i + 0.5 + (j & 1 ? 0.25 : -0.25) + (cellHash(id, salt) - 0.5) * 0.8) * w, (j + 0.5 + (cellHash(id, salt + 1) - 0.5) * 0.6) * h];
  };
  // Every middle once, with a border of two cells for the wrap: this runs for some hundred thousand pixels when a floor opens.
  const W = nx + 4;
  const mids = Array.from({ length: W * (ny + 4) }, (_, k) => {
    const [i, j] = [(k % W) - 2, Math.floor(k / W) - 2];
    const [mx, my] = mid(i, j);
    return { mx, my, id: (((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx) };
  });
  const best: StoneAt = { id: 0, edge: 0, side: 0 };
  return (x, y) => {
    let d1 = Infinity;
    let d2 = Infinity;
    const ci = Math.floor(x / w);
    const cj = Math.floor(y / h);
    for (let j = cj - 1; j <= cj + 1; j++) {
      for (let i = ci - 1; i <= ci + 1; i++) {
        const m = mids[(j + 2) * W + i + 2]!;
        // Distance in stone sizes, so wide stones stay wide.
        const dx = (x - m.mx) / w;
        const dy = (y - m.my) / h;
        const d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          best.id = m.id;
          best.side = dx + dy;
        } else if (d < d2) d2 = d;
      }
    }
    best.edge = (Math.sqrt(d2) - Math.sqrt(d1)) * Math.min(w, h);
    return best;
  };
}

const step = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type RGB = readonly [number, number, number];
const rgb = (n: PaletteName): RGB => {
  const v = parseInt(hex(n).slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
const BLACK: RGB = [0, 0, 0];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** A smooth, wrapping texture: `at` gives the colour at (x, y) in the old 32-per-unit px, `scale` real pixels each. */
function smoothTexture(n: number, scale: number, at: (x: number, y: number) => RGB): THREE.CanvasTexture {
  const size = n * scale;
  const t = pixelTexture(size, (g) => {
    const img = g.createImageData(size, size);
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i += 4) {
        const c = at((x + 0.5) / scale, (y + 0.5) / scale);
        img.data[i] = c[0];
        img.data[i + 1] = c[1];
        img.data[i + 2] = c[2];
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  return t;
}

function face(b: MineBandLook, emberOnly = false): THREE.CanvasTexture {
  const n = FACE_SPAN * 32;
  const at = stones(n, b.grain[0], b.grain[1], 61);
  const [lit, shade, crack] = [rgb(b.wall.lit), rgb(b.wall.shade), rgb(b.wall.crack)];
  const body = b.wall.body.map(rgb);
  const ember = b.ember ? rgb(b.ember) : null;
  const vein = b.vein ? rgb(b.vein) : null;
  return smoothTexture(n, 4, (x, y) => {
    const s = at(x, y);
    const gap = 1 - step(0.9, 2.3, s.edge);
    // Two broad glowing seams, not every crack: the texture's middle stones only.
    const hot = ember !== null && s.id % 4 === 1 ? gap : 0;
    if (emberOnly) return hot > 0 ? mix(BLACK, ember!, hot) : BLACK;
    // A rounded stone: a soft lit shoulder to the top left, a soft dark one to the bottom right.
    const rim = 1 - step(1.5, 7, s.edge);
    const lean = Math.min(1, Math.max(-1, s.side * 2.2));
    let c = body[s.id % body.length]!;
    c = mix(c, lean < 0 ? lit : shade, Math.abs(lean) * (0.12 + rim * 0.68));
    c = mix(c, crack, gap * 0.9);
    if (vein) {
      // One broad marble vein that wanders up through the slabs (wraps), with a softer edge.
      const v = (((x + y + Math.sin((y / n) * Math.PI * 2) * 2) % n) + n) % n;
      c = mix(c, vein, (1 - step(1.7, 3.1, Math.abs(v - 3.2))) * 0.85);
    }
    return ember ? mix(c, ember, hot) : c;
  });
}

function topTexture(b: MineBandLook): THREE.CanvasTexture {
  const n = TOP_SPAN * 32;
  // Little contrast, no paving: broad patches of the band's body tone and its shade, with a soft lit lip where a patch steps up.
  const at = stones(n, 5, 4, 71);
  const [body, lit, shade] = [rgb(b.wall.body[0]!), rgb(b.wall.lit), rgb(b.wall.shade)];
  return smoothTexture(n, 2, (x, y) => {
    const s = at(x, y);
    const inside = step(0, 3, s.edge);
    if (cellHash(s.id, 72) < 0.4) return mix(body, shade, 0.4 * inside);
    return mix(body, lit, 0.22 * inside * (1 - step(3, 9, s.edge)) * Math.min(1, Math.max(0, -s.side * 2)));
  });
}

/** Trodden floor: one base tone, broad soft patches and a few flat stones worn smooth. */
export function bandFloorTexture(b: MineBandLook): THREE.CanvasTexture {
  const [base, dark, light] = [rgb(b.floor.base), rgb(b.floor.dark), rgb(b.floor.light)];
  const spots = Array.from({ length: 16 }, (_, i) => {
    const flat = i > 10;
    const w = (flat ? 2.6 : 9) * (0.7 + cellHash(i, 81) * 0.8);
    return { x: cellHash(i, 82) * 64, y: cellHash(i, 83) * 64, w, h: w * (0.45 + cellHash(i, 84) * 0.3), c: i % 2 ? light : dark, k: flat ? 0.3 : 0.24, soft: flat ? 0.75 : 0.35 };
  });
  const near = (d: number): number => d - Math.round(d / 64) * 64;
  return smoothTexture(64, 2, (x, y) => {
    let c = base;
    for (const s of spots) c = mix(c, s.c, s.k * (1 - step(s.soft, 1, Math.hypot(near(x - s.x) / s.w, near(y - s.y) / s.h))));
    return c;
  });
}

/** A rock cut low (in front of the cave) is no wall: its strip of side takes the plain stone tone, else the wall's cracks show there as loose bits. */
function plainWhenLow<T extends THREE.Material>(m: T, tone: PaletteName): T {
  const c = new THREE.Color(hex(tone));
  patchMaterial(m, `low${tone}`, (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vLowRock;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vLowRock = 0.0;
#ifdef USE_INSTANCING
  vLowRock = 1.0 - smoothstep(0.7, 1.3, length(instanceMatrix[1].xyz));
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLowRock;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${[c.r, c.g, c.b].map((v) => (v * 0.8).toFixed(4)).join(', ')}), vLowRock);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 1.0 - vLowRock;');
  });
  return m;
}

export interface BandStone {
  /** [sides, top] of the wall blocks near the cave and of the rock mass behind them. */
  rim: THREE.MeshStandardMaterial[];
  mass: THREE.MeshStandardMaterial[];
  floorMap: THREE.CanvasTexture;
  decor: THREE.BufferGeometry;
}

const made = new Map<string, BandStone>();

export function bandStone(b: MineBandLook): BandStone {
  let s = made.get(b.id);
  if (s) return s;
  const sideMap = face(b);
  const topMap = topTexture(b);
  const glow = b.ember ? { emissive: new THREE.Color('#ffffff'), emissiveMap: face(b, true), emissiveIntensity: 0.9 } : {};
  const shine = b.id === 'obsidian' ? 0.6 : 1;
  const rockTop = (max: number): THREE.MeshStandardMaterial => mist(worldRock(new THREE.MeshStandardMaterial({ map: topMap, roughness: 1 }), TOP_SPAN, true), max);
  const rim = [mist(plainWhenLow(worldRock(new THREE.MeshStandardMaterial({ map: sideMap, roughness: shine, ...glow }), FACE_SPAN, false), b.wall.body[0]!), 0.85), rockTop(0.85)];
  // The mass steps down in plain dark sides (the wall's stones cut to a thin strip read as loose dashes).
  const mass = [mist(worldRock(new THREE.MeshStandardMaterial({ map: topMap, roughness: 1 }), TOP_SPAN, false), 1), rockTop(1)];
  s = { rim, mass, floorMap: bandFloorTexture(b), decor: decorGeometry(b) };
  made.set(b.id, s);
  return s;
}

/** The rock mass block: four sides and a flat top (10 triangles; groups 0 = sides, 1 = top), base at y 0, top at y 1. */
export function massGeometry(): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  // BoxGeometry order: +x, -x, +y, -y, +z, -z; six vertices each.
  const order = [0, 1, 4, 5, 2];
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const src = box.attributes[name]!.array;
    const out = new Float32Array(order.length * 6 * size);
    order.forEach((f, i) => out.set(src.slice(f * 6 * size, (f + 1) * 6 * size), i * 6 * size));
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.addGroup(0, 24, 0);
  g.addGroup(24, 6, 1);
  return g;
}

type Spike = [x: number, y: number, r: number, h: number, leanX: number, colour: string, glow: number];

/** Pieces on a wall block's +z face, about one unit tall (the instance scales them with the wall), with aGlow per vertex. */
function decorGeometry(b: MineBandLook): THREE.BufferGeometry {
  if (b.decor === 'timber') {
    const t = timberFrameGeometry();
    t.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(t.attributes.position!.count), 1));
    return t;
  }
  if (b.decor === 'marble') return ribGeometry();
  const parts: THREE.BufferGeometry[] = [];
  const add = (g0: THREE.BufferGeometry, colour: string, glow: number): void => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute('uv');
    const n = g.attributes.position!.count;
    const c = new THREE.Color(colour);
    const lit = c.clone().lerp(new THREE.Color('#ffffff'), 0.25);
    const col = new Float32Array(n * 3);
    g.computeVertexNormals();
    for (let i = 0; i < n; i++) (g.attributes.normal!.getY(i) > 0.4 ? lit : c).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
    parts.push(g);
  };
  const crystal = b.decor === 'crystal';
  const spikes: Spike[] = crystal
    ? [[0, 0, 0.17, 0.72, 0.1, hex('orchid'), 1], [-0.26, 0, 0.12, 0.44, 0.45, hex('rose'), 1], [0.27, 0, 0.13, 0.5, -0.4, hex('orchid'), 1]]
    : [[-0.12, 0, 0.22, 0.8, 0.12, hex('night'), 0], [0.24, 0, 0.17, 0.52, -0.3, hex('ink'), 0], [-0.36, 0, 0.13, 0.36, 0.4, hex('dusk'), 0]];
  for (const [x, y, r, h, lean, c, glow] of spikes) {
    add(new THREE.CylinderGeometry(r * 0.75, r, h * 0.7, 5).translate(0, h * 0.35, 0).rotateZ(lean).rotateX(0.3).translate(x, y, 0.5), c, glow);
    add(new THREE.ConeGeometry(r * 0.75, h * 0.3, 5).translate(0, h * 0.85, 0).rotateZ(lean).rotateX(0.3).translate(x, y, 0.5), crystal ? hex('skin') : hex('slate'), glow);
  }
  // The ember at the shards' foot.
  if (!crystal) add(new THREE.BoxGeometry(0.8, 0.07, 0.3).translate(0, 0.04, 0.62), hex('orange'), 2.2);
  const out = new THREE.BufferGeometry();
  const total = parts.reduce((a, g) => a + g.attributes.position!.count, 0);
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aGlow', 1]] as const) {
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const p of parts) {
      arr.set(p.attributes[name]!.array as Float32Array, o);
      o += p.attributes[name]!.array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

/** One material for every band's wall pieces (vertex colours; crystal and ember shine by themselves). */
export function decorMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  glowPatch(m, 0.7);
  return mist(m, 0.75);
}
