// SQ3 BUDGET ROOM (docs/PLAN-SQUARE-POLISH.md): the FAR FIGURE of a doll. On the castle square a doll farther than ~14 cells
// (square/squareLod.ts) draws as 6 plain boxes in its own colours (legs, torso, two arms, head, hat: 72 triangles, one draw call, no
// skeleton) instead of its ~1.3k-triangle skinned doll. Same proportions as the doll (people/blocky/proportions.ts), so the
// silhouette and the colour blocks stay; the face and the clothes' detail drop. Geometry is cached per colour set. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { BLOCKY, HEAD_BOTTOM, type Proportions } from './blocky/proportions.ts';
import { HATS } from './blocky/hats.ts';
import { fixedColors, type Look } from './look3d.ts';

/** The colours of a far figure (palette names). */
export interface FarColors {
  head: PaletteName;
  torso: PaletteName;
  arms: PaletteName;
  legs: PaletteName;
  /** null = bare head (no hat box). */
  hat: PaletteName | null;
}

/** Pure: the far figure's colours from a doll's look (the ramps' base shade, the hat's own clothing colour). */
export function farColors(look: Look): FarColors {
  const hat = look.hat ? HATS[look.hat] : undefined;
  return {
    head: look.skin[1],
    torso: look.topColor[1],
    arms: look.topColor[2],
    legs: look.legsColor[1],
    hat: hat && look.hat ? fixedColors(look.hat, hat.fallback)[0] : null,
  };
}

/** Triangles of one far figure at most (6 boxes of 12). */
export const FAR_FIGURE_TRIS = 72;

const cache = new Map<string, THREE.BufferGeometry>();
/** One material for every far figure (vertex colours, soft like the baked square). */
export const farFigureMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

function part(w: number, h: number, d: number, x: number, y: number, z: number, color: PaletteName): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y + h / 2, z);
  const c = new THREE.Color(hex(color));
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

/** The far figure's geometry (feet at y 0, facing +z like the doll), shared per colour set. */
export function farFigureGeometry(look: Look, P: Proportions = BLOCKY): THREE.BufferGeometry {
  const c = farColors(look);
  const key = `${P.id}|${c.head}|${c.torso}|${c.arms}|${c.legs}|${c.hat ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const top = P.hipY + P.torsoH;
  const headY = top + HEAD_BOTTOM;
  const arm = Math.min(P.upper + P.fore + P.hand * 0.6, top - 0.05);
  const parts = [
    part(P.legX * 2 + P.legW, P.hipY, P.legW, 0, 0, 0, c.legs),
    part(P.torsoW, P.torsoH, P.torsoD, 0, P.hipY, 0, c.torso),
    part(P.armW, arm, P.armW, -(P.torsoW / 2 + P.armW / 2), top - arm - 0.01, 0, c.arms),
    part(P.armW, arm, P.armW, P.torsoW / 2 + P.armW / 2, top - arm - 0.01, 0, c.arms),
    part(P.headW, P.headH, P.headD, 0, headY, 0, c.head),
  ];
  // The hat: a flat cap box over the head top (a bare head has 5 boxes).
  if (c.hat) parts.push(part(P.headW * 1.04, P.headH * 0.28, P.headD * 1.04, 0, headY + P.headH * 0.82, 0, c.hat));
  const geo = new THREE.BufferGeometry();
  const merged = mergeColoured(parts);
  geo.setAttribute('position', merged.position);
  geo.setAttribute('normal', merged.normal);
  geo.setAttribute('color', merged.color);
  geo.computeBoundingSphere();
  for (const p of parts) p.dispose();
  cache.set(key, geo);
  return geo;
}

function mergeColoured(list: THREE.BufferGeometry[]): { position: THREE.BufferAttribute; normal: THREE.BufferAttribute; color: THREE.BufferAttribute } {
  const out = (name: string): THREE.BufferAttribute => {
    const n = list.reduce((s, g) => s + g.getAttribute(name).array.length, 0);
    const a = new Float32Array(n);
    let o = 0;
    for (const g of list) {
      a.set(g.getAttribute(name).array as Float32Array, o);
      o += g.getAttribute(name).array.length;
    }
    return new THREE.BufferAttribute(a, 3);
  };
  return { position: out('position'), normal: out('normal'), color: out('color') };
}

/** A far figure mesh for this look (casts no shadow; the doll's contact shadow stays under it). */
export function farFigure(look: Look): THREE.Mesh {
  const m = new THREE.Mesh(farFigureGeometry(look), farFigureMaterial);
  m.name = 'farFigure';
  m.castShadow = false;
  return m;
}
