// 3D: a Look as one baked figure (cached per look: every avatar with the same look shares the geometry).
// A missing part id is NOT silently swapped: partsMissing() lists it (the coverage test fails on it) and the figure warns once.
import type * as THREE from 'three';
import { BOTTOMS, buildBody, buildShoes, buildWaistApron, HAIR, hatDef, OUTER, outerColors, TOPS } from './parts3d.ts';
import { FigureBuilder } from './rig3d.ts';
import { bodyMesh, bodyVersion } from './body3d.ts';
import { fixedColors, lookKey, type Look } from './look3d.ts';

/** The ids of this look that have no 3D part (empty = complete). */
export function partsMissing(L: Look): string[] {
  const out: string[] = [];
  if (!HAIR[L.hairStyle]) out.push(`hair:${L.hairStyle}`);
  if (!TOPS[L.top]) out.push(`top:${L.top}`);
  if (!BOTTOMS[L.bottoms]) out.push(`bottoms:${L.bottoms}`);
  if (L.hat && !hatDef(L.hat)) out.push(`hat:${L.hat}`);
  if (L.outer && !OUTER[L.outer]) out.push(`outer:${L.outer}`);
  return out;
}

const warned = new Set<string>();
const cache = new Map<string, { geo: THREE.BufferGeometry; mats: THREE.Material[] }>();

export function buildFigure(f: FigureBuilder, L: Look): void {
  const missing = partsMissing(L);
  for (const m of missing) {
    if (warned.has(m)) continue;
    warned.add(m);
    console.warn(`[3D avatar] no 3D part for ${m}: drawn without it`);
  }
  buildBody(f, L);
  buildShoes(f, L);
  BOTTOMS[L.bottoms]?.(f, L);
  TOPS[L.top]?.(f, L);
  const hat = L.hat ? hatDef(L.hat) : undefined;
  if (hat?.hides !== 'all') HAIR[L.hairStyle]?.(f, L.hair, !!hat, L);
  if (hat && L.hat) {
    const [a, b] = fixedColors(L.hat, hat.fallback);
    hat.build(f, a, b);
  }
  if (L.outer && OUTER[L.outer]) {
    const [a, b] = outerColors(L.outer);
    OUTER[L.outer]!(f, a, b);
  } else if (L.apron) buildWaistApron(f);
}

/** The baked geometry and materials of a look (shared, never dispose them). */
export function figureOf(L: Look): { geo: THREE.BufferGeometry; mats: THREE.Material[] } {
  const key = `${bodyVersion()}|${lookKey(L)}`;
  let hit = cache.get(key);
  if (!hit) {
    const f = new FigureBuilder(bodyMesh());
    buildFigure(f, L);
    hit = f.bake();
    cache.set(key, hit);
  }
  return hit;
}
