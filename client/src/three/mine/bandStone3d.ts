// M1 22 DEC: the floor texture and the wall pieces of the mine's depth bands (mineBand.ts) and the materials of its rock: the piece that
// sits in some tall walls (timber frame, marble rib of cut stones, crystal points, glass shards over an ember). The shapes of the rock
// itself are in rockShapes3d.ts. Endesga 32 colours and shades between them. Draws only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex, pixelTexture } from '../kit.ts';
import { timberFrameGeometry } from '../fx/wallStone3d.ts';
import { cellHash } from './mineLayout.ts';
import { toneHex, type MineBandLook } from './mineBand.ts';
import { mist } from './mineMist3d.ts';
import { glowPatch, ribGeometry } from './caveNodes.ts';

/** Wrapping soft step. */
const step = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type RGB = readonly [number, number, number];
const rgb = (n: PaletteName): RGB => {
  const v = parseInt(hex(n).slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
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

export interface BandStone {
  /** The wall stones near the cave, the boulders behind them and the dark between those. */
  rim: THREE.MeshStandardMaterial;
  mass: THREE.MeshStandardMaterial;
  crevice: THREE.MeshBasicMaterial;
  floorMap: THREE.CanvasTexture;
  decor: THREE.BufferGeometry;
}

const made = new Map<string, BandStone>();

export function bandStone(b: MineBandLook): BandStone {
  let s = made.get(b.id);
  if (s) return s;
  const rock = (max: number, k: number): THREE.MeshStandardMaterial =>
    mist(new THREE.MeshStandardMaterial({ color: new THREE.Color(toneHex(b.rock)).multiplyScalar(k), vertexColors: true, flatShading: true, roughness: 0.95 }), max);
  s = {
    rim: rock(0.85, 1),
    mass: rock(0.55, 1),
    crevice: mist(new THREE.MeshBasicMaterial({ color: toneHex(b.crevice) }), 0.6),
    floorMap: bandFloorTexture(b),
    decor: decorGeometry(b),
  };
  made.set(b.id, s);
  return s;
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
