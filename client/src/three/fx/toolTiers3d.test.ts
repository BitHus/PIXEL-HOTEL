import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { heldModel, TOWN_TOOLS, toolShapesOf } from '../people/held3d.ts';
import type { HeldId } from '../people/look3d.ts';
import { bakeList } from './iconBakeList.ts';

const TIERS: readonly (readonly HeldId[])[] = [
  ['fight_sword', 'fight_sword_copper', 'fight_sword_iron', 'fight_sword_mithril'],
  ['pickaxe', 'pickaxe_copper', 'pickaxe_iron', 'pickaxe_steel'],
  ['rod', 'rod_copper', 'rod_mithril', 'rod_merrow', 'rod_star'],
  ['axe', 'axe_copper', 'axe_iron', 'axe_steel'],
  ['shovel_copper', 'shovel', 'shovel_steel'],
];

describe('tool tiers', () => {
  it('gives every tier its own size and keeps it cheap', () => {
    for (const set of TIERS) {
      const sizes = set.map((id) => {
        const m = heldModel(id);
        let tris = 0;
        m.traverse((o) => { if (o instanceof THREE.Mesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
        expect(tris, id).toBeLessThanOrEqual(500);
        return new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).toArray().map((n) => n.toFixed(2)).join('x');
      });
      expect(new Set(sizes).size).toBe(set.length);
    }
  });
  it('TOOLS 24 DEC: the hanging and kitchen tools stay in budget, their town copies are a third', () => {
    const count = (id: HeldId): number => {
      let n = 0;
      heldModel(id).traverse((o) => { if (o instanceof THREE.Mesh) n += o.geometry.attributes.position.count / 3; });
      return n;
    };
    for (const id of ['axe', 'shovel', 'bucket', 'bucket_full', 'broom', 'ladle', 'lantern'] as const) expect(count(id), id).toBeLessThanOrEqual(500);
    for (const [full, lite] of Object.entries(TOWN_TOOLS) as [HeldId, HeldId][]) expect(count(lite), lite).toBeLessThan(count(full) * 0.45);
  });
  it.each(['pickaxe', 'axe'])('keeps one sharp %s drawing, changing only the head material', (tool) => {
    const read = (file: string): PNG => PNG.sync.read(fs.readFileSync(path.resolve(import.meta.dirname, '../../assets', file)));
    const baked = new Set(bakeList({}).map((i) => i.out));
    const icons = ['starter', 'copper', 'iron', 'steel'].map((tier) => {
      const file = `sprites/icons/${tier}_${tool}.png`;
      expect(baked.has(file)).toBe(false);
      const icon = read(file);
      expect([icon.width, icon.height]).toEqual([32, 32]);
      const large = read(`sprites/icons64/${tier}_${tool}.png`);
      expect([large.width, large.height]).toEqual([64, 64]);
      for (let i = 0; i < 64 * 64; i++) {
        const small = Math.floor(i / 128) * 32 + Math.floor((i % 64) / 2);
        if (large.data.readUInt32BE(i * 4) !== icon.data.readUInt32BE(small * 4)) throw new Error(`${tier} pixel ${i}`);
      }
      return icon.data;
    });
    expect(read(`ui/pixel/icons/${tool}.png`).data).toEqual(icons[2]);
    const starter = [0x733e39, 0xb86f50, 0xe4a672, 0xead4aa];
    const copper = [0x733e39, 0xbe4a2f, 0xd77643, 0xe8b796];
    const iron = [0x3a4466, 0x5a6988, 0x8b9bb4, 0xc0cbdc];
    const steel = [0x5a6988, 0x8b9bb4, 0xc0cbdc, 0xffffff];
    const shades = new Set<string>();
    for (let i = 0; i < 32 * 32; i++) {
      const pixels = icons.map((data) => data.readUInt32BE(i * 4));
      const alpha = pixels[0]! & 255;
      expect([0, 255]).toContain(alpha);
      expect(pixels.every((p) => (p & 255) === alpha)).toBe(true);
      if (new Set(pixels).size === 1) continue;
      const x = i % 32, y = Math.floor(i / 32);
      expect(tool === 'axe'
        ? x >= 15 && y >= 5 && y <= 22 && (y <= 10 || x >= 17) && (y <= 13 || x >= 18)
        : x >= 11 && y <= 22 && x + y >= 13 && x - y >= 3).toBe(true);
      const shade = iron.indexOf(pixels[2]! >>> 8);
      expect(pixels[0]! >>> 8).toBe(starter[shade]);
      expect(pixels[1]! >>> 8).toBe(copper[shade]);
      expect(pixels[3]! >>> 8).toBe(steel[shade]);
      shades.add(pixels.join());
    }
    expect(shades.size).toBe(4);
  });
  it('keeps one sharp shovel drawing, changing only the blade metal; copper is never yellow', () => {
    const read = (file: string): PNG => PNG.sync.read(fs.readFileSync(path.resolve(import.meta.dirname, '../../assets', file)));
    const baked = new Set(bakeList({}).map((i) => i.out));
    const icons = ['copper', 'iron', 'steel'].map((tier) => {
      const file = `sprites/icons/${tier}_shovel.png`;
      expect(baked.has(file)).toBe(false);
      const icon = read(file), large = read(`sprites/icons64/${tier}_shovel.png`);
      expect([icon.width, icon.height, large.width, large.height]).toEqual([32, 32, 64, 64]);
      for (let i = 0; i < 64 * 64; i++) {
        const small = Math.floor(i / 128) * 32 + Math.floor((i % 64) / 2);
        if (large.data.readUInt32BE(i * 4) !== icon.data.readUInt32BE(small * 4)) throw new Error(`${tier} pixel ${i}`);
      }
      return icon.data;
    });
    expect(read('ui/pixel/icons/shovel.png').data).toEqual(icons[1]);
    const shades = new Set<string>();
    for (let i = 0; i < 32 * 32; i++) {
      const pixels = icons.map((data) => data.readUInt32BE(i * 4));
      expect(new Set(pixels.map((p) => p & 255)).size).toBe(1);
      if (new Set(pixels).size > 1) shades.add(pixels.map((p) => (p >>> 8).toString(16)).join());
    }
    expect([...shades].sort()).toEqual(['733e39,3a4466,5a6988', 'be4a2f,5a6988,8b9bb4', 'd77643,8b9bb4,c0cbdc', 'e8b796,c0cbdc,ffffff']);
  });
  it('keeps the hand-drawn weapons out of the model bake, with an exact 2x large copy', () => {
    const read = (file: string): PNG => PNG.sync.read(fs.readFileSync(path.resolve(import.meta.dirname, '../../assets', file)));
    const baked = new Set(bakeList({}).map((i) => i.out));
    for (const id of ['starter_sword', 'copper_sword', 'iron_sword', 'mithril_sword', 'tavern_sword', 'harbour_cutlass',
      'winged_spear', 'boar_spear', 'woodland_axe', 'bearded_axe', 'gravemoon_axe', 'oak_cudgel', 'flanged_mace', 'thorn_mace']) {
      const file = `sprites/icons/${id}.png`;
      expect(baked.has(file), id).toBe(false);
      const icon = read(file), large = read(`sprites/icons64/${id}.png`);
      expect([icon.width, icon.height, large.width, large.height]).toEqual([32, 32, 64, 64]);
      for (let i = 0; i < 64 * 64; i++) {
        const small = Math.floor(i / 128) * 32 + Math.floor((i % 64) / 2);
        if (large.data.readUInt32BE(i * 4) !== icon.data.readUInt32BE(small * 4)) throw new Error(`${id} pixel ${i}`);
      }
    }
  });
  it('keeps the hand-drawn hammer out of the model bake, one drawing for button and tab', () => {
    const read = (file: string): PNG => PNG.sync.read(fs.readFileSync(path.resolve(import.meta.dirname, '../../assets', file)));
    expect(new Set(bakeList({}).map((i) => i.out)).has('ui/icons/hammer.png')).toBe(false);
    expect(read('ui/pixel/tabs/hammer.png').data).toEqual(read('ui/pixel/icons/hammer.png').data);
    expect(read('ui/icons/hammer.png').width).toBe(64);
  });
  it('bakes other tools from their own shapes', () => {
    const ids = ['starter_rod', 'copper_reel_rod', 'mithril_rod', 'merrow_rod', 'star_rod'];
    const shapes = bakeList({}).filter((i) => ids.some((id) => i.out.endsWith(`icons/${id}.png`))).map((i) => i.shape);
    expect(new Set(shapes).size).toBe(ids.length);
  });
  it('carries the best one owned', () => {
    expect(toolShapesOf([])).toEqual({ pickaxe: 'pickaxe', axe: 'axe', shovel: 'shovel', sword: 'fight_sword', rod: 'rod' });
    expect(toolShapesOf(['copper_pickaxe', 'steel_pickaxe', 'iron_sword', 'mithril_rod', 'iron_axe', 'copper_shovel'])).toEqual({ pickaxe: 'pickaxe_steel', axe: 'axe_iron', shovel: 'shovel_copper', sword: 'fight_sword_iron', rod: 'rod_mithril' });
  });
});
