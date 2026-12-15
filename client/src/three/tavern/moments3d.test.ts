// D26 TAVERN MOMENTS in 3D: the start tavern headless (no WebGL). The jar stands on a free bar piece and costs at most 2 calls without a
// shadow; closing an empty tavern puts the chairs up as ONE small batch, hides the real chairs and costs about what they cost; opening
// brings them back. The busy peak (tavernBudget.test.ts) counts the full jar.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, type Mess } from '@pixel-hotel/shared';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { RoomView3d } from '../room/roomView.ts';
import { jarPiece, TavernMoments3d } from './moments3d.ts';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

function cost(root: THREE.Object3D): { main: number; shadow: number; tris: number } {
  let main = 0;
  let shadow = 0;
  let tris = 0;
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.dynamic === true) return; // the candle flames go out and light again by themselves
    const g = m.geometry as THREE.BufferGeometry;
    const t = (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
    if (!o.layers.isEnabled(SHADOW_ONLY_LAYER) && (m.material as THREE.Material).visible !== false) {
      main++;
      tris += t;
    }
    if (m.castShadow) {
      shadow++;
      tris += t;
    }
  });
  return { main, shadow, tris: Math.round(tris) };
}

function startTavern() {
  const state = createNewPlayer();
  const room = state.rooms.find((r) => r.id === state.player.shopRoomId)!;
  const scene = new THREE.Scene();
  const view = new RoomView3d(scene, room, state.items);
  const ui = { prepend() {} } as unknown as HTMLElement;
  let seated = false;
  let building = false;
  const m = new TavernMoments3d({ scene, room: view, ui, seated: () => seated });
  m.setBuildOn(() => building);
  return { state, scene, view, m, sit: (on: boolean) => (seated = on), build: (on: boolean) => (building = on) };
}

const tip = (id: number): Mess => ({ id, seatUid: 1, seatIndex: 0, x: 0, y: 0, coins: 5, gems: 0, dish: null, tip: 1 });

describe('D26 tavern moments 3D', () => {
  it('the jar stands on a bar piece of the start tavern and fills with tips', () => {
    const { state, view, m } = startTavern();
    const piece = jarPiece(view.items);
    expect(piece?.typeId).toBe('bar');
    // A free piece when there is one (nothing stands on it).
    if (view.items.filter((i) => i.typeId === 'bar').some((b) => !view.items.some((i) => i.onItemUid === b.uid))) expect(view.items.some((i) => i.onItemUid === piece!.uid)).toBe(false);
    m.update(1 / 60, 0, true, 3);
    expect(m.parts.jar.visible).toBe(true);
    expect(state.items.length).toBeGreaterThan(0);
    m.onEvent({ t: 'coins', guestId: 1, mess: { ...tip(1), tip: 0 } });
    expect(m.tipCount).toBe(0);
    for (let i = 0; i < 20; i++) m.onEvent({ t: 'coins', guestId: i, mess: tip(i) });
    expect(m.tipCount).toBe(20);
    for (let i = 0; i < 120; i++) m.update(1 / 60, i / 60, true, 3);
    const c = cost(m.parts.jar);
    expect(c.main).toBeLessThanOrEqual(2);
    expect(c.shadow).toBe(0);
    expect(c.tris).toBeLessThanOrEqual(200);
    // Closing rings it empty.
    m.update(1 / 60, 3, false, 3);
    expect(m.tipCount).toBe(0);
  });

  it('closing an empty tavern puts the chairs up as one small batch, opening brings them down; never while you sit or build', () => {
    const { scene, view, m, sit, build } = startTavern();
    scene.updateMatrixWorld(true);
    m.update(1 / 60, 0, true, 0);
    const before = cost(view.group);
    expect(m.parts.up.children.length).toBe(0);
    // Closed with a guest still inside: chairs stay down.
    m.update(1 / 60, 1, false, 1);
    expect(m.parts.up.children.length).toBe(0);
    m.update(1 / 60, 2, false, 0);
    m.update(1 / 60, 9, false, 0);
    let flames = 0;
    let snuffed = 0;
    view.group.traverse((o) => {
      if (o.userData.dynamic !== true) return;
      flames++;
      if (!o.visible) snuffed++;
    });
    console.log(`D26 start tavern: ${flames} flames, ${snuffed} candles out while closed`);
    expect(snuffed).toBeLessThanOrEqual(flames);
    const up = cost(m.parts.up);
    expect(up.main).toBeGreaterThan(0);
    expect(up.main + up.shadow).toBeLessThanOrEqual(6);
    const after = cost(view.group);
    // The real chairs left the room's batch; the upturned copies cost about what they did.
    expect(after.tris).toBeLessThan(before.tris);
    expect(after.tris + up.tris).toBeLessThanOrEqual(before.tris * 1.05 + 500);
    // Sitting or building brings them down.
    sit(true);
    m.update(1 / 60, 3, false, 0);
    expect(m.parts.up.children.length).toBe(0);
    sit(false);
    m.update(1 / 60, 4, false, 0);
    expect(m.parts.up.children.length).toBeGreaterThan(0);
    build(true);
    m.update(1 / 60, 5, false, 0);
    expect(m.parts.up.children.length).toBe(0);
    expect(cost(view.group).tris).toBe(before.tris);
    build(false);
    m.update(1 / 60, 6, false, 0);
    m.update(1 / 60, 7, true, 0);
    expect(m.parts.up.children.length).toBe(0);
    // Opening lights the candles one by one: all burn again a few seconds later.
    m.update(1 / 60, 30, true, 0);
    let out = 0;
    view.group.traverse((o) => void (o.userData.dynamic === true && !o.visible && out++));
    expect(out).toBe(0);
    expect(cost(view.group).tris).toBe(before.tris);
    // Leaving puts everything back.
    m.update(1 / 60, 8, false, 0);
    m.leave();
    expect(m.parts.up.children.length).toBe(0);
    expect(m.parts.jar.visible).toBe(false);
  });
});
