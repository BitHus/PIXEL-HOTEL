// ICON CHARMS R1: every charm shape builds, uses Endesga 32 only; the bake list covers every skill node, branch and tab; the shipped
// PNGs have their size and sit centred on their visible box (one size class: the visible box fills most of the square).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { CROP_TYPES, PALETTE } from '@pixel-hotel/shared';
import trees from '../../../../shared/data/trees.json';
import skills from '../../../../shared/data/skills.json';
import { FOOD_TYPES, slotOfDish } from '@pixel-hotel/shared';
import { DISHES, dishArt, dishPicture } from '../drawn/dishDraw.ts';
import { fitPixelSize, wholePixelSize } from '../../ui/sharpIcon.ts';
import drinks from '../../../../shared/data/drinks.json';
import { BRANCH_RAMPS, C, METALS, SHAPE_IDS, shapeOf } from './iconCharms3d.ts';
import { BRANCH_EMBLEM, CHAIN_PIXEL_ICONS, CLOTHES_ICONS, DRINK_CHARMS, FAVICON_SIZES, FURNITURE_ICONS, KEEPSAKE_CHARMS, LOOT_CHARMS, MATERIAL_CHARMS, NODE_CHARM, PIXEL_RAW, TAB_CHARMS, bakeList } from './iconBakeList.ts';
import { FAMILY_ITEM_ICONS } from '../core/familyIcons.ts';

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
    for (const it2 of list) if (!it2.model && !it2.crop && !it2.seed && !it2.obj) expect(SHAPE_IDS).toContain(it2.shape);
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

describe('DRINK ICONS R9', () => {
  const drinkIds = (drinks as { id: string }[]).map((d) => d.id);
  const files = drinkIds.flatMap((id) => ['', '_aged', '_vintage', '_reserve'].map((t) => `sprites/icons/${id}${t}.png`));
  it('every drink has its pixel icon and three cask tiers, and the 3D bake never writes over them', () => {
    const outs = new Set(list.map((i) => i.out));
    for (const id of drinkIds) expect(DRINK_CHARMS[id], id).toBeDefined();
    for (const f of files) {
      expect(fs.existsSync(path.join(ASSETS, f)), f).toBe(true);
      expect(outs.has(f), f).toBe(false);
    }
  });
  it('every drink ramp colour (and foam) is Endesga 32', () => {
    for (const [, , r] of Object.values(DRINK_CHARMS)) for (const c of [r.d, r.m, r.l, r.a ?? r.l]) expect(PAL.has(c.toLowerCase()), c).toBe(true);
  });
  it('a drink icon is 32 px, hard pixels in Endesga 32, wholly in its frame, and no two look the same', () => {
    const seen = new Set<string>();
    for (const f of files) {
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, f)));
      expect([png.width, png.height], f).toEqual([32, 32]);
      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3]!;
        if (a === 0) continue;
        const [x, y] = [(i / 4) % 32, Math.floor(i / 128)];
        expect(a, `${f} ${x},${y}`).toBe(255);
        expect(x > 0 && y > 0 && x < 31 && y < 31, `${f} touches the edge at ${x},${y}`).toBe(true);
        expect(PAL.has(`#${png.data.subarray(i, i + 3).toString('hex')}`), `${f} colour at ${x},${y}`).toBe(true);
      }
      seen.add(png.data.toString('base64'));
    }
    expect(seen.size).toBe(files.length);
  });
});

describe('CROPS, ORES AND BARS AS PIXELS 24 DEC', () => {
  it('32 px, hard pixels in Endesga 32, no two the same, never in the 3D bake', () => {
    const outs = new Set(list.map((i) => i.out));
    const seen = new Set<string>();
    for (const id of PIXEL_RAW) {
      const f = `sprites/icons/${id}.png`;
      expect(outs.has(f), f).toBe(false);
      const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(ASSETS, f)));
      expect([width, height], f).toEqual([32, 32]);
      for (let i = 0; i < data.length; i += 4) if (data[i + 3]! > 0) {
        expect(data[i + 3], f).toBe(255);
        expect(PAL.has(`#${data.subarray(i, i + 3).toString('hex')}`), f).toBe(true);
      }
      seen.add(data.toString('base64'));
    }
    expect(seen.size).toBe(PIXEL_RAW.size);
  });
});

describe('DISH PICTURES 24 DEC', () => {
  it('every dish has a 64 px and a 32 px picture: hard pixels, Endesga 32, one piece, one dark rim; every dish its own, the free-slot dishes too; the bake leaves them alone', () => {
    const outs = new Set(list.map((i) => i.out));
    for (const [dir, n] of [['dishes', 64], ['icons', 32]] as const) {
      const seen = new Set<string>();
      for (const { id } of FOOD_TYPES) {
        const f = `sprites/${dir}/${id}.png`;
        expect(outs.has(f), f).toBe(false);
        const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(ASSETS, f)));
        expect([width, height], f).toEqual([n, n]);
        const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= n || y >= n ? 0 : data[(y * n + x) * 4 + 3]!);
        const near = (i: number): number[][] => [[(i % n) + 1, Math.floor(i / n)], [(i % n) - 1, Math.floor(i / n)], [i % n, Math.floor(i / n) + 1], [i % n, Math.floor(i / n) - 1]];
        const full = [...Array(n * n).keys()].filter((i) => data[i * 4 + 3]! > 0);
        const bad = full.filter((i) => data[i * 4 + 3] !== 255 || !PAL.has(`#${data.subarray(i * 4, i * 4 + 3).toString('hex')}`) || (near(i).some(([x, y]) => !at(x!, y!)) && data[i * 4]! + data[i * 4 + 1]! + data[i * 4 + 2]! > 90));
        expect(bad, f).toEqual([]);
        const todo = [full[0]!];
        const met = new Set(todo);
        while (todo.length) for (const [x, y] of near(todo.pop()!)) if (at(x!, y!) && !met.has(y! * n + x!)) { met.add(y! * n + x!); todo.push(y! * n + x!); }
        expect(met.size, `${f} loose specks`).toBe(full.length);
        seen.add(data.toString('base64'));
      }
      expect(seen.size).toBe(FOOD_TYPES.length);
    }
  });
  it('every dish has its own food in the pan and its large picture', () => {
    for (const { id } of FOOD_TYPES) {
      expect(dishPicture(id), id).toBeDefined();
      expect(dishArt(id).main, id).toMatch(/^#[0-9a-f]{6}$/i);
      if (!slotOfDish(id)) expect(DISHES[id], `${id} has no pan food`).toBeDefined();
    }
  });
  it('a 32 px picture in any box gets whole screen pixels without outgrowing the box by much', () => {
    for (const dpr of [2, 2.625, 3]) for (const want of [22, 24, 28, 32, 40, 48, 56]) {
      const size = fitPixelSize(want, dpr);
      expect(size).toBeLessThanOrEqual(want * 1.25);
      expect(size).toBeGreaterThanOrEqual(want * 0.74);
      if (size !== want) expect(((size * dpr) / 32) % 1).toBeCloseTo(0, 6);
    }
  });
  it('a small icon always has whole screen pixels and is never much smaller than asked', () => {
    for (const dpr of [1, 1.5, 2, 2.625, 3, 3.5]) for (const want of [20, 22, 28, 32]) {
      const size = wholePixelSize(want, dpr);
      expect(((size * dpr) / 32) % 1).toBeCloseTo(0, 6);
      expect(size).toBeGreaterThanOrEqual(want * 0.85);
    }
  });
});

describe('shipped charm PNGs', () => {
  for (const item of list.filter((i) => i.group !== 'site')) {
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

describe('MATERIAL ICON FAMILY R10 + furniture rebake + FAVICON F6', () => {
  const r10 = list.filter((i) => i.group === 'material' || i.group === 'ore' || i.group === 'furniture' || i.group === 'misc');
  it('material ramps are 3 Endesga tones + ONE Endesga accent', () => {
    for (const [id, [, r]] of Object.entries({ ...MATERIAL_CHARMS, ...LOOT_CHARMS, ...KEEPSAKE_CHARMS })) {
      for (const c of [r.d, r.m, r.l, r.a]) expect(PAL.has(String(c).toLowerCase()), `${id} ${c}`).toBe(true);
      expect(new Set([r.d, r.m, r.l, r.a]).size, `${id}: four different colours`).toBe(4);
    }
  });
  it('every baked material and furniture picture is a listed family icon of the 3D page', () => {
    for (const id of [...Object.keys(MATERIAL_CHARMS), ...Object.keys(LOOT_CHARMS), ...Object.keys(KEEPSAKE_CHARMS), ...CLOTHES_ICONS, ...FURNITURE_ICONS]) expect(FAMILY_ITEM_ICONS, id).toContain(id);
  });
  it('no material, ore or furniture icon touches the edge (1 px clear margin all round: 24 Dec one size for the whole bag, 28 px + the dark rim)', () => {
    for (const item of r10) {
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, item.out)));
      for (let y = 0; y < png.height; y++) {
        for (let x = 0; x < png.width; x++) {
          const edge = x < 1 || y < 1 || x >= png.width - 1 || y >= png.height - 1;
          if (edge) expect(png.data[(y * png.width + x) * 4 + 3] ?? 0, `${item.out} pixel ${x},${y}`).toBeLessThan(24);
        }
      }
    }
  });
  it('keeps the 15 approved pixel icons out of the 3D bake', () => {
    const files = ['ui/close_x.png', 'ui/icons/where_bar.png', 'ui/icons/where_table.png'];
    for (const carrier of ['chest', 'pouch', 'geode']) {
      for (const tier of ['bronze', 'silver', 'gold', 'diamond']) files.push(`ui/icons/surprise_${carrier}_${tier}.png`);
    }
    const outputs = new Set(list.map((item) => item.out));
    for (const file of files) {
      expect(outputs.has(file), file).toBe(false);
      const { width, height, data } = PNG.sync.read(fs.readFileSync(path.join(ASSETS, file)));
      expect([width, height], file).toEqual([32, 32]);
      expect(data.every((v, i) => i % 4 !== 3 || v === 0 || v === 255), file).toBe(true);
    }
  });
  it('the favicon set has its sizes (16 / 32 / 48 tab, 180 apple touch on an opaque card)', () => {
    for (const s of FAVICON_SIZES) {
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, s === 180 ? 'favicon/apple-touch-icon.png' : `favicon/favicon-${s}.png`)));
      expect(png.width).toBe(s);
      expect(png.height).toBe(s);
      if (s === 180) expect(png.data[3]).toBe(255);
    }
  });
});

describe('THE KITCHEN CHAIN pictures (24 Dec)', () => {
  it('32 and 64 px, hard Endesga 32 pixels, one piece, dark all round; the bake leaves them alone', () => {
    const outs = new Set(list.map((i) => i.out));
    for (const id of CHAIN_PIXEL_ICONS) for (const n of [32, 64]) {
      const f = n === 32 ? `sprites/icons/${id}.png` : [`sprites/icons64/${id}.png`, `sprites/dishes/${id}.png`].find((x) => fs.existsSync(path.join(ASSETS, x)))!;
      expect(outs.has(f), f).toBe(false);
      const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(ASSETS, f)));
      expect([width, height], f).toEqual([n, n]);
      const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < n && y < n && data[(y * n + x) * 4 + 3]! > 0;
      const near = (i: number): [number, number][] => [[(i % n) + 1, Math.floor(i / n)], [(i % n) - 1, Math.floor(i / n)], [i % n, Math.floor(i / n) + 1], [i % n, Math.floor(i / n) - 1]];
      const full = [...Array(n * n).keys()].filter((i) => data[i * 4 + 3]! > 0);
      for (const i of full) {
        expect(data[i * 4 + 3], f).toBe(255);
        expect(PAL.has(`#${data.subarray(i * 4, i * 4 + 3).toString('hex')}`), f).toBe(true);
        if (near(i).some(([x, y]) => !at(x, y))) expect(data[i * 4]! + data[i * 4 + 1]! + data[i * 4 + 2]!, `${f} rim ${i % n},${Math.floor(i / n)}`).toBeLessThan(90);
      }
      const met = new Set([full[0]!]);
      const todo = [full[0]!];
      while (todo.length) for (const [x, y] of near(todo.pop()!)) if (at(x, y) && !met.has(y * n + x)) { met.add(y * n + x); todo.push(y * n + x); }
      expect(met.size, `${f} loose specks`).toBe(full.length);
    }
  });
});

describe('FOOD SEED SACKS and saplings (25 Dec)', () => {
  const ids = [...CROP_TYPES.map((c) => c.seed), ...trees.map((t) => `${t.id}_sapling`)];
  it('one per crop and tree: 32 px, hard Endesga 32 pixels, a dark rim, 1 px clear all round, none alike; the bake leaves them alone', () => {
    const outs = new Set(list.map((i) => i.out));
    const seen: string[] = [];
    for (const id of ids) {
      const f = `sprites/icons/${id}.png`;
      expect(outs.has(f), f).toBe(false);
      const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(ASSETS, f)));
      expect([width, height], f).toEqual([32, 32]);
      const full = (x: number, y: number): boolean => data[(y * 32 + x) * 4 + 3]! > 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        if (!full(x, y)) continue;
        expect(x > 0 && y > 0 && x < 31 && y < 31, `${f} edge ${x},${y}`).toBe(true);
        expect(data[i + 3], f).toBe(255);
        expect(PAL.has(`#${data.subarray(i, i + 3).toString('hex')}`), f).toBe(true);
        if (!full(x + 1, y) || !full(x - 1, y) || !full(x, y + 1) || !full(x, y - 1)) expect(data[i]! + data[i + 1]! + data[i + 2]!, `${f} rim ${x},${y}`).toBeLessThan(90);
      }
      seen.push(data.toString('base64'));
    }
    expect(new Set(seen).size).toBe(ids.length);
  });
});
