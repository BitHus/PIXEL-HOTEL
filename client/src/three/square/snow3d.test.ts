// D20 MIDWINTER NOW on the square, headless: off outside the season, the snowman grows in three taps (+ a hat), a throw flies and splats,
// the rate limit holds, leaving melts it all; the whole snow play stays a few draw calls and a couple of thousand triangles (square budget).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, squareScene, SNOW_BURST, type GameAPI, type Point } from '@pixel-hotel/shared';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createSnowPlay3d, snowmanGeometry } from './snow3d.ts';

type El = { hidden: boolean; className: string; style: Record<string, string>; children: El[]; append(...c: El[]): void; appendChild(c: El): void; setAttribute(): void; addEventListener(): void; classList: { add(): void; remove(): void }; type?: string; title?: string; textContent?: string };
const fakeEl = (): El => {
  const e: El = { hidden: false, className: '', style: {}, children: [], append: (...c) => void e.children.push(...c), appendChild: (c) => void e.children.push(c), setAttribute() {}, addEventListener() {}, classList: { add() {}, remove() {} } };
  return e;
};
(globalThis as { document?: unknown }).document ??= { createElement: () => fakeEl(), createElementNS: () => fakeEl() };

function tris(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry as THREE.BufferGeometry;
    const per = (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
    n += per * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1) * (m.castShadow ? 2 : 1);
  });
  return n;
}

function setup(hats: Record<string, number> = { straw_hat: 1 }) {
  const state = createNewPlayer();
  const player = { ...state.player, wardrobe: { ...state.player.wardrobe, ...hats } };
  const api = { getPlayer: async () => player } as unknown as GameAPI;
  const root = new THREE.Object3D();
  const pos: Point = { x: 0, y: 0 };
  const me = { pos, c: { root, face() {} } } as unknown as OwnAvatar3d;
  const toasts: string[] = [];
  const scene = new THREE.Scene();
  const walks: Point[] = [];
  const snow = createSnowPlay3d({
    api,
    ui: fakeEl() as unknown as HTMLElement,
    toast: ((t: string) => void toasts.push(t)) as never,
    me,
    parent: () => scene,
    walkThen: (to, then) => {
      walks.push(to);
      pos.x = to.x;
      pos.y = to.y;
      then?.();
    },
    folkAt: () => [],
  });
  return { snow, scene, toasts, walks, pos };
}

const pileRay = (snow: ReturnType<typeof setup>['snow']): THREE.Raycaster => {
  const box = new THREE.Box3().setFromObject(snow.parts.man);
  const c = box.getCenter(new THREE.Vector3());
  return new THREE.Raycaster(new THREE.Vector3(c.x, 10, c.z), new THREE.Vector3(0, -1, 0));
};

describe('D20 snow play on the square', () => {
  it('stays off outside the season (no pile, no button)', async () => {
    const { snow, scene } = setup();
    await snow.enter(squareScene(), false);
    expect(snow.state.on).toBe(false);
    expect(snow.parts.group.parent).toBeNull();
    expect(scene.children.length).toBe(0);
    expect(snow.tap(new THREE.Raycaster())).toBe(false);
  });

  it('three taps build ball, body, head; a fourth puts a hat on; leaving melts it', async () => {
    const { snow, toasts, walks } = setup();
    await snow.enter(squareScene(), true);
    expect(snow.state.on).toBe(true);
    const ray = pileRay(snow);
    const t0 = tris(snow.parts.man);
    expect(snow.claims(ray)).toBe(true);
    for (let i = 1; i <= 3; i++) {
      expect(snow.tap(ray)).toBe(true);
      expect(snow.state.stage).toBe(i);
      expect(toasts.at(-1)).toContain(`${i} of 3`);
    }
    expect(walks.length).toBe(1); // walked over once, then built in place
    expect(tris(snow.parts.man)).toBeGreaterThan(t0);
    snow.tap(ray);
    expect(snow.state.hatOn).toBe(true);
    expect(toasts.some((t) => t.includes('Straw hat'))).toBe(true);
    snow.tap(ray);
    expect(toasts.at(-1)).toContain('melts');
    snow.leave();
    expect(snow.state.stage).toBe(0);
    expect(snow.parts.group.parent).toBeNull();
  });

  it('without a hat it stands bare-headed', async () => {
    const { snow } = setup({});
    await snow.enter(squareScene(), true);
    const ray = pileRay(snow);
    for (let i = 0; i < 5; i++) snow.tap(ray);
    expect(snow.state.stage).toBe(3);
    expect(snow.state.hatOn).toBe(false);
  });

  it('a throw flies, splats and ends; the rate limit stops a burst', async () => {
    const { snow, pos } = setup();
    await snow.enter(squareScene(), true);
    pos.x = 20 * 32;
    pos.y = 20 * 32;
    snow.throwFor(500);
    expect(snow.state.flying).toBe(true);
    expect(snow.parts.ball.visible).toBe(true);
    for (let i = 0; i < 60; i++) snow.update(1 / 60);
    expect(snow.state.flying).toBe(false);
    expect(snow.parts.ball.visible).toBe(false);
    for (let i = 0; i < 60; i++) snow.update(1 / 60);
    expect(snow.parts.puffs.visible).toBe(false);
    // Throws right after each other: the gap holds them back.
    snow.throwFor(100);
    expect(snow.state.throws).toBeLessThanOrEqual(SNOW_BURST);
  });

  it('the whole snow play is a few draw calls and stays small', async () => {
    const { snow } = setup();
    await snow.enter(squareScene(), true);
    const g = snowmanGeometry(3, '#ff0000', 1);
    const full = new THREE.Mesh(g);
    full.castShadow = true;
    const meshes: THREE.Mesh[] = [];
    snow.parts.group.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
    expect(meshes.length).toBeLessThanOrEqual(4);
    const total = tris(full) + tris(snow.parts.ball) + tris(snow.parts.dots) + tris(snow.parts.puffs);
    console.log(`D20 snow play: ${meshes.length} meshes, ${total} triangles at most (snowman with hat casts a shadow)`);
    expect(total).toBeLessThanOrEqual(3000);
  });
});
