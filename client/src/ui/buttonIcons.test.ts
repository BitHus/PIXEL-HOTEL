// 26 Dec (owner: real pixel pictures in the whole UI): the Menu tiles, the right column, the panel tabs and the skill pictures are pixel art like
// the bag: 32 px, hard alpha, Endesga 32, a dark rim, in one frame. Made by art-src/ui-icons/knoppen-26dec/build.py; a smooth bake over one fails here.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import skills from '../../../shared/data/skills.json';
import { HUD_BAKE, HUD_SIZE } from '../three/fx/hudCharms3d.ts';

const UI = path.resolve(import.meta.dirname, '../assets/ui');
const PAL = new Set(PALETTE.map((c) => c.toLowerCase()));
const list = (dir: string): string[] => fs.readdirSync(path.join(UI, dir)).filter((f) => f.endsWith('.png')).map((f) => `${dir}/${f}`);
const files = [
  ...HUD_BAKE.filter((b) => b.size === HUD_SIZE).map((b) => b.out.replace('ui/', '')),
  ...['frown', 'shrug', 'level', 'star', 'refused', 'help', 'chat', 'map', 'sort'].map((n) => `icons/${n}.png`),
  ...list('pixel/icons'), ...list('pixel/tabs'), ...list('pixel/skills'),
];

describe('button pictures are real pixels', () => {
  it('every skill node, branch and baked tab has one', () => {
    const { nodes, branches } = skills as { nodes: { icon: string }[]; branches: { id: string }[] };
    for (const id of [...nodes.map((n) => n.icon), ...branches.map((b) => `branch_${b.id}`)]) expect(files, id).toContain(`pixel/skills/${id}.png`);
    for (const f of list('tabs')) expect(files, f).toContain(`pixel/${f}`);
  });
  it.each(files)('%s', (f) => {
    const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(UI, f)));
    expect([width, height]).toEqual([32, 32]);
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x > 31 || y > 31 ? 0 : data[(y * 32 + x) * 4 + 3]!);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      if (!at(x, y)) continue;
      const i = (y * 32 + x) * 4;
      expect(at(x, y), `soft pixel ${x},${y}`).toBe(255);
      expect(PAL.has(`#${data.subarray(i, i + 3).toString('hex')}`), `colour ${x},${y}`).toBe(true);
      if (!at(x + 1, y) || !at(x - 1, y) || !at(x, y + 1) || !at(x, y - 1)) expect(data[i]! + data[i + 1]! + data[i + 2]!, `rim ${x},${y}`).toBeLessThan(100);
    }
  });
  it('the bag is the chosen 50 px picture, every pixel a clean 4 x 4 block', () => {
    const read = (f: string): PNG => PNG.sync.read(fs.readFileSync(f));
    const big = read(path.join(UI, 'icons/bag.png'));
    const art = read(path.resolve(import.meta.dirname, '../../../art-src/ui-icons/knoppen-26dec/bag-a.png'));
    expect([art.width, art.height, big.width, big.height]).toEqual([50, 50, 200, 200]);
    let wrong = 0;
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
      if (big.data.readUInt32BE((y * 200 + x) * 4) !== art.data.readUInt32BE(((y >> 2) * 50 + (x >> 2)) * 4)) wrong++;
    }
    expect(wrong).toBe(0);
  });
});
