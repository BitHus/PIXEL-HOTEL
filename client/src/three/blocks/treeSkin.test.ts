import { expect, it } from 'vitest';
import { allSeedIds, getBlockType, isBlockId, seedProduct } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { CUE, cueEdge, seedSkin } from '../fx/seedSkin3d.ts';
import { treeSkin } from './treeSkin.ts';

const blocks = new Set(allSeedIds().map(seedProduct).filter(isBlockId));

it('every block seed has a cached, atlas-ready skin with a rank-dependent glow', () => {
  for (const id of blocks) {
    const { rank } = getBlockType(id);
    const m = treeSkin(id);
    expect(treeSkin(id)).toBe(m);
    const map = m.map as THREE.DataTexture;
    expect(map, id).toBeInstanceOf(THREE.DataTexture);
    expect(map.image.data?.length, id).toBe(16 * 16 * 4);
    expect(map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(m.emissiveIntensity > 0).toBe(rank !== 'common');
    if (rank !== 'common') expect(m.emissiveMap).toBe(map);
  }
});

it('retains surface and shape differences in the baked pixels', () => {
  const pixels = (id: string) => (treeSkin(id).map as THREE.DataTexture).image.data?.join();
  expect(new Set([...blocks].map(pixels)).size).toBe(blocks.size);
});

it('stairs, slab and post stand out: a light top edge and a dark lower edge round the raised part', () => {
  let shaped = 0;
  for (const id of blocks) {
    const name = seedSkin(id, true).cue;
    if (!name) continue;
    shaped++;
    const data = (treeSkin(id).map as THREE.DataTexture).image.data!;
    const light: number[] = [], flat: number[] = [], dark: number[] = [], beside: number[] = [];
    for (let i = 0; i < 256; i++) {
      const x = (i % 16 + 0.5) / 16 - 0.5, y = 0.5 - (Math.floor(i / 16) + 0.5) / 16;
      const edge = cueEdge(CUE[name], x, y);
      (!CUE[name](x, y) ? beside : edge > 0 ? light : edge < 0 ? dark : flat).push(0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!);
    }
    const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / a.length;
    expect(Math.min(light.length, flat.length, dark.length), id).toBeGreaterThan(3);
    // not light against flat: the face of a ledge is almost white already
    expect(mean(light) - mean(dark), id).toBeGreaterThan(30);
    expect(mean(light) - mean(beside), id).toBeGreaterThan(20);
    expect(mean(flat) - mean(dark), id).toBeGreaterThan(8);
  }
  expect(shaped).toBeGreaterThan(5);
});

it('a block without a baked skin yet still draws (stone), so a missed bake never breaks the land', () => {
  expect((treeSkin('dirt_without_bake').map as THREE.DataTexture).image.data).toEqual((treeSkin('stone').map as THREE.DataTexture).image.data);
});
