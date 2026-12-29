// THE CASTLE from its file: the budget of its triangles, that its pieces stand where the town's data expects them, that it closes the north side, and
// that a sunk castle is not drawn.
import { statSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SQUARE_W, TOWN } from '@pixel-hotel/shared';
import { DRUM } from './castleFront3d.ts';
import { buildCastleModel, CASTLE_PLACES, CASTLE_TOP } from './castleModel3d.ts';
import { windowCamera } from './squareQuadrants.ts';
import { readCastle } from './castleModel.testkit.ts';

const gateX = TOWN.exits.find((e) => e.id === 'north')!.col;
const tris = (m: THREE.Mesh): number => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;

async function castle(): Promise<{ group: THREE.Group; model: ReturnType<typeof buildCastleModel>; of(n: string): THREE.Mesh; all: THREE.Mesh[] }> {
  const group = new THREE.Group();
  const model = buildCastleModel(group, { gateX, w: SQUARE_W, snow: null }, () => {});
  expect(group.getObjectByName('castle-stand-in')).toBeDefined(); // the north is never open while the file is on its way
  model.arrive(await readCastle());
  expect(group.getObjectByName('castle-stand-in')).toBeUndefined();
  group.updateMatrixWorld(true);
  return { group, model, of: (n) => group.getObjectByName(n) as THREE.Mesh, all: group.children as THREE.Mesh[] };
}

describe('the castle model', () => {
  it('stays inside its own budget', async () => {
    const { all } = await castle();
    const sum = Object.fromEntries(all.map((m) => [m.name, tris(m)]));
    console.info('castle tris', sum);
    // The old castle's cap was 2,300 (boxes and 8-sided rounds). The owner chose this one from the sheet: round towers, timber galleries with real
    // windows, slates on every top. It costs about 10k in all, cut in parts that are culled apart; the phone's window keeps its own cap (squareTris.test.ts).
    const near = all.filter((m) => m.name !== 'castle-small');
    expect(near.reduce((n, m) => n + tris(m), 0)).toBeLessThan(10_500);
    expect(near.length).toBeLessThanOrEqual(Object.keys(CASTLE_PLACES).length + 1);
    expect(tris(all.find((m) => m.name === 'castle-small')!)).toBeLessThan(3_600);
    expect(statSync(new URL('../../assets/models/castle.glb', import.meta.url)).size).toBeLessThan(950_000);
  });

  it('is built in small steps, a mesh a frame, and swaps in at once', async () => {
    const group = new THREE.Group();
    const model = buildCastleModel(group, { gateX, w: SQUARE_W, snow: null }, () => {});
    const file = await readCastle();
    const waits: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => waits.push(f));
    const done = model.arriveSlowly(file);
    const ms: number[] = [];
    while (waits.length) {
      expect(group.children.map((o) => o.name)).toEqual(['castle-stand-in']); // never half a castle
      const t = performance.now();
      waits.shift()!();
      await new Promise((r) => setTimeout(r));
      ms.push(Math.round((performance.now() - t) * 10) / 10);
    }
    await done;
    vi.unstubAllGlobals();
    console.info('castle steps ms', ms);
    expect(ms.length).toBeGreaterThanOrEqual(Object.keys(CASTLE_PLACES).length);
    expect(group.getObjectByName('castle-keep')).toBeDefined();
    expect(group.getObjectByName('castle-stand-in')).toBeUndefined();
  });

  it('stands round the gate of the data, and its wall closes the whole north side', async () => {
    const { of } = await castle();
    const box = (n: string): THREE.Box3 => new THREE.Box3().setFromObject(of(n));
    const gate = box('castle-gate-west');
    expect(gate.max.x).toBeGreaterThan(gateX + DRUM.off + DRUM.r);
    expect(gate.max.x).toBeLessThan(gateX + DRUM.off + DRUM.r + 0.6);
    expect(gate.max.z).toBeLessThan(1.35); // the round feet only: walking is in the free middle, the first row under the towers is blocked
    expect(gate.min.x).toBeLessThan(box('castle-west-tower').max.x); // the wall runs into its corner tower
    expect(box('castle-west-tower').min.x).toBeLessThan(0);
    expect(box('castle-east').max.x).toBeGreaterThan(SQUARE_W);
    expect(box('castle-east').min.x).toBeLessThan(gate.max.x); // wall and tower meet
    for (const n of Object.keys(CASTLE_PLACES)) expect(box(n).max.y, n).toBeLessThan(CASTLE_TOP);
  });

  it('a phone that is zoomed out draws the light twin, never both', async () => {
    const { model, all } = await castle();
    const at = (zoom: number, aspect: number): string[] => {
      for (const m of all) m.visible = true;
      model.afterCull(windowCamera({ x: 24, z: 10 }, 0, zoom, aspect));
      return all.filter((m) => m.visible && /gate|keep|small/.test(m.name)).map((m) => m.name);
    };
    expect(at(1, 360 / 780)).toEqual(['castle-gate-west', 'castle-keep']);
    expect(at(0.54, 360 / 780)).toEqual(['castle-small']);
    expect(at(0.54, 16 / 9)).toEqual(['castle-gate-west', 'castle-keep']);
  });

  it('is not drawn while it is sunk: only its low foot stays', async () => {
    const { model, all, of } = await castle();
    const shown = (): string[] => all.filter((m) => m.visible).map((m) => m.name);
    expect(shown()).not.toContain('castle-foot');
    for (const m of all) m.visible = true; // the box cull shows what the camera could see
    model.sink(0);
    model.afterCull();
    expect(shown()).toEqual(['castle-foot']);
    for (const m of all) m.visible = true;
    model.sink(1);
    model.afterCull();
    expect(of('castle-gate-west').visible).toBe(true);
    expect(of('castle-foot').visible).toBe(false);
  });
});
