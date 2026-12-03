// ICON CHARMS R1: every charm shape builds, uses Endesga 32 only; the bake list covers every skill node, branch and tab; the shipped
// PNGs have their size and sit centred on their visible box (one size class: the visible box fills most of the square).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import skills from '../../../../shared/data/skills.json';
import { BRANCH_RAMPS, C, METALS, SHAPE_IDS, shapeOf } from './iconCharms3d.ts';
import { BRANCH_EMBLEM, NODE_CHARM, TAB_CHARMS, bakeList } from './iconBakeList.ts';

const PAL = new Set(PALETTE.map((c) => c.toLowerCase()));
const ASSETS = path.resolve(import.meta.dirname, '../../assets');
const nodes = (skills as { nodes: { icon: string; branch: string }[]; branches: { id: string }[] }).nodes;
const nodeBranch = Object.fromEntries(nodes.map((n) => [n.icon, n.branch]));
const list = bakeList(nodeBranch);

function visibleBox(file: string): { cx: number; cy: number; w: number; h: number; size: number } {
  const png = PNG.sync.read(fs.readFileSync(file));
  let x0 = png.width, y0 = png.height, x1 = -1, y1 = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if ((png.data[(y * png.width + x) * 4 + 3] ?? 0) < 24) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return { cx: (x0 + x1 + 1) / 2 - png.width / 2, cy: (y0 + y1 + 1) / 2 - png.height / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, size: png.width };
}

describe('icon charm shapes', () => {
  for (const id of SHAPE_IDS) {
    it(`${id}: builds with palette colours only`, () => {
      for (const ramp of [BRANCH_RAMPS.tavern!, METALS.copper!, { ...BRANCH_RAMPS.mining!, a: C.cyan }]) {
        const parts = shapeOf(id).parts(ramp);
        expect(parts.length).toBeGreaterThan(0);
        for (const p of parts) {
          expect(PAL.has(p.c.toLowerCase()), `${id} colour ${p.c}`).toBe(true);
          expect(p.geo.getAttribute('position').count).toBeGreaterThan(0);
          p.geo.dispose();
        }
      }
    });
  }
  it('every ramp colour is Endesga 32', () => {
    for (const r of [...Object.values(BRANCH_RAMPS), ...Object.values(METALS), ...Object.values(TAB_CHARMS).map(([, r]) => r)]) {
      for (const c of [r.d, r.m, r.l]) expect(PAL.has(c.toLowerCase()), c).toBe(true);
    }
  });
});

describe('icon charm bake list', () => {
  it('covers every skill node icon and every branch emblem with a known shape', () => {
    for (const n of nodes) expect(NODE_CHARM[n.icon], n.icon).toBeDefined();
    expect(Object.keys(NODE_CHARM).length).toBe(nodes.length);
    for (const b of (skills as { branches: { id: string }[] }).branches) expect(BRANCH_EMBLEM[b.id], b.id).toBeDefined();
    for (const it2 of list) expect(SHAPE_IDS).toContain(it2.shape);
  });
  it('gives each branch its own hue (no two branches share a mid colour)', () => {
    const mids = Object.values(BRANCH_RAMPS).map((r) => r.m);
    expect(new Set(mids).size).toBe(mids.length);
  });
  it('SKILL ICONS R2: every skill icon (92 nodes + 7 branch emblems) has its OWN shape', () => {
    const shapes = list.filter((i) => i.group === 'skill').map((i) => i.shape);
    expect(shapes.length).toBe(nodes.length + 7);
    const dupes = shapes.filter((s, i) => shapes.indexOf(s) !== i);
    expect(dupes, `shared shapes: ${dupes.join(', ')}`).toEqual([]);
  });
  it('SKILL ICONS R2: every node has ONE accent, an Endesga colour that is not its branch hue', () => {
    for (const [id, [, a]] of Object.entries(NODE_CHARM)) {
      expect(PAL.has(a.toLowerCase()), `${id} accent ${a}`).toBe(true);
      const ramp = BRANCH_RAMPS[nodeBranch[id] ?? 'bridge']!;
      expect(a, `${id} accent equals its branch hue`).not.toBe(ramp.m);
    }
  });
  it('writes every file once', () => {
    const outs = list.map((i) => i.out);
    expect(new Set(outs).size).toBe(outs.length);
  });
});

describe('shipped charm PNGs', () => {
  for (const item of list) {
    const file = path.join(ASSETS, item.out);
    it(`${item.out}: ${item.size} px, centred, one size class`, () => {
      expect(fs.existsSync(file), 'run node e2e/tools/icon-bake.mjs --live').toBe(true);
      const b = visibleBox(file);
      expect(b.size).toBe(item.size);
      const tol = item.size / 32; // 1 px at 32, 2 px at 64
      expect(Math.abs(b.cx), `x off ${b.cx}`).toBeLessThanOrEqual(tol);
      expect(Math.abs(b.cy), `y off ${b.cy}`).toBeLessThanOrEqual(tol);
      expect(Math.max(b.w, b.h) / item.size, 'fills the square').toBeGreaterThanOrEqual(0.78);
    });
  }
});
