// M1 22 DEC: the textures and wall pieces of the mine's depth bands (mineBand.ts): big readable stones per band (flat earth layers, slate
// slabs with a marble vein, pale quartz columns, black glass with glowing cracks), a calm top for the rock mass, a trodden floor, and the
// piece that sits in some tall walls (timber frame, marble rib, crystal points, glass shards over an ember). 32 px per unit like every
// texture; Endesga 32 colours only. Draws only.
import * as THREE from 'three';
import { hex, pixelTexture } from '../kit.ts';
import { timberFrameGeometry } from '../fx/wallStone3d.ts';
import { cellHash } from './mineLayout.ts';
import type { MineBandLook } from './mineBand.ts';
import { mist, worldRock } from './mineMist3d.ts';
import { glowPatch } from './caveNodes.ts';

/** World units one wall / top texture spans. */
const FACE_SPAN = 2;
const TOP_SPAN = 4;

interface StoneAt {
  id: number;
  /** Distance to the crack (px) and which side of the stone's middle this is (< 0 = top-left, lit). */
  edge: number;
  side: number;
}

/** Wrapping stones: one jittered middle per grid cell, `nx` x `ny` stones over `n` px. */
function stones(n: number, nx: number, ny: number, salt: number): (x: number, y: number) => StoneAt {
  const w = n / nx;
  const h = n / ny;
  const mid = (i: number, j: number): [number, number] => {
    const id = (((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx);
    return [(i + 0.5 + (j & 1 ? 0.25 : -0.25) + (cellHash(id, salt) - 0.5) * 0.8) * w, (j + 0.5 + (cellHash(id, salt + 1) - 0.5) * 0.6) * h];
  };
  return (x, y) => {
    let d1 = Infinity;
    let d2 = Infinity;
    let best: StoneAt = { id: 0, edge: 0, side: 0 };
    const ci = Math.floor(x / w);
    const cj = Math.floor(y / h);
    for (let j = cj - 1; j <= cj + 1; j++) {
      for (let i = ci - 1; i <= ci + 1; i++) {
        const [mx, my] = mid(i, j);
        // Distance in stone sizes, so wide stones stay wide.
        const d = Math.hypot((x - mx) / w, (y - my) / h);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          best = { id: (((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx), edge: 0, side: (x - mx) / w + (y - my) / h };
        } else if (d < d2) d2 = d;
      }
    }
    best.edge = (d2 - d1) * Math.min(w, h);
    return best;
  };
}

function face(b: MineBandLook, emberOnly = false): THREE.CanvasTexture {
  const n = FACE_SPAN * 32;
  return pixelTexture(n, (g) => {
    const at = stones(n, b.grain[0], b.grain[1], 61);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const s = at(x, y);
        const crack = s.edge < 1.8;
        // Two broad glowing seams, not every crack: the texture's middle stones only.
        const hot = b.ember !== null && crack && s.id % 4 === 1;
        let c: string;
        if (emberOnly) c = hot ? hex(b.ember!) : '#000000';
        else if (hot) c = hex(b.ember!);
        else if (crack) c = hex(b.wall.crack);
        else if (s.edge < 5 && s.side < -0.12) c = hex(b.wall.lit);
        else if (s.edge < 5 && s.side > 0.12) c = hex(b.wall.shade);
        else c = hex(b.wall.body[s.id % b.wall.body.length]!);
        if (!emberOnly && b.vein) {
          // One broad marble vein that wanders up through the slabs (wraps), with a softer edge.
          const v = (((x + y + Math.round(Math.sin((y / n) * Math.PI * 2) * 2)) % n) + n) % n;
          if (v < 6) c = hex(v > 0 && v < 5 ? b.vein : 'silver');
        }
        g.fillStyle = c;
        g.fillRect(x, y, 1, 1);
      }
    }
  });
}

function topTexture(b: MineBandLook): THREE.CanvasTexture {
  const n = TOP_SPAN * 32;
  return pixelTexture(n, (g) => {
    // Little contrast, no paving: broad patches of the band's body tone and its shade, with a lit lip where a patch steps up.
    const at = stones(n, 5, 4, 71);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const s = at(x, y);
        const low = cellHash(s.id, 72) < 0.4;
        const lip = !low && s.edge < 2 && s.side < -0.2;
        g.fillStyle = hex(b.wall.body[0]!);
        g.fillRect(x, y, 1, 1);
        if (!low && !lip) continue;
        g.globalAlpha = lip ? 0.35 : 0.45;
        g.fillStyle = hex(lip ? b.wall.lit : b.wall.shade);
        g.fillRect(x, y, 1, 1);
        g.globalAlpha = 1;
      }
    }
  });
}

/** Trodden floor: one base tone, a few broad patches and some pebbles. */
export function bandFloorTexture(b: MineBandLook): THREE.CanvasTexture {
  return pixelTexture(64, (g, rnd) => {
    g.fillStyle = hex(b.floor.base);
    g.fillRect(0, 0, 64, 64);
    const blot = (c: string, n: number, w: number, h: number, a: number): void => {
      g.fillStyle = c;
      g.globalAlpha = a;
      for (let i = 0; i < n; i++) {
        const bw = Math.round(w * (0.6 + rnd() * 0.8));
        const x = Math.floor(rnd() * 64);
        const y = Math.floor(rnd() * 64);
        for (const ox of [0, -64]) for (const oy of [0, -64]) {
          g.fillRect(x + ox + 1, y + oy, bw - 2, h);
          g.fillRect(x + ox, y + oy + 1, bw, Math.max(1, h - 2));
        }
      }
      g.globalAlpha = 1;
    };
    blot(hex(b.floor.dark), 6, 20, 9, 0.2);
    blot(hex(b.floor.light), 5, 16, 7, 0.16);
    blot(hex(b.floor.dark), 5, 4, 2, 0.6);
    blot(hex(b.floor.light), 4, 3, 2, 0.6);
  });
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
  const rim = [mist(worldRock(new THREE.MeshStandardMaterial({ map: sideMap, roughness: shine, ...glow }), FACE_SPAN, false), 0.85), rockTop(0.85)];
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
  if (b.decor === 'marble') {
    // A pale rib of three fat blocks that climbs the wall.
    for (const [x, y, w, h, c] of [[-0.24, 0, 0.44, 0.34, 'silver'], [0, 0.28, 0.46, 0.32, 'white'], [0.24, 0.54, 0.4, 0.3, 'silver']] as const) {
      add(new THREE.BoxGeometry(w, h, 0.26).translate(x, y + h / 2, 0.52), hex(c), 0.12);
    }
  } else {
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
  }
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
