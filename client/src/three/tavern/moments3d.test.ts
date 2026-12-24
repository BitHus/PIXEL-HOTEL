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
  const m = new TavernMoments3d({ scene, room: view, ui });
  return { state, scene, view, m };
}

const tip = (id: number): Mess => ({ id, seatUid: 1, seatIndex: 0, x: 0, y: 0, coins: 5, gems: 0, dish: null, tip: 1 });

describe('D26 tavern moments 3D', () => {
  it('the jar stands on a bar piece of the start tavern and fills with tips', () => {
    const { state, view, m } = startTavern();
    const piece = jarPiece(view.items);
    expect(piece?.typeId).toBe('bar');
    // A free piece when there is one (nothing stands on it).
    if (view.items.filter((i) => i.typeId === 'bar').some((b) => !view.items.some((i) => i.onItemUid === b.uid))) expect(view.items.some((i) => i.onItemUid === piece!.uid)).toBe(false);
    m.update(1 / 60, 0, true);
    expect(m.parts.jar.visible).toBe(true);
    expect(state.items.length).toBeGreaterThan(0);
    m.onEvent({ t: 'coins', guestId: 1, mess: { ...tip(1), tip: 0 } });
    expect(m.tipCount).toBe(0);
    for (let i = 0; i < 20; i++) m.onEvent({ t: 'coins', guestId: i, mess: tip(i) });
    expect(m.tipCount).toBe(20);
    for (let i = 0; i < 120; i++) m.update(1 / 60, i / 60, true);
    const c = cost(m.parts.jar);
    expect(c.main).toBeLessThanOrEqual(2);
    expect(c.shadow).toBe(0);
    expect(c.tris).toBeLessThanOrEqual(200);
    // Closing rings it empty.
    m.update(1 / 60, 3, false);
    expect(m.tipCount).toBe(0);
  });

  it('closing leaves all real chairs on the floor without rendering copies', () => {
    const { scene, view, m } = startTavern();
    scene.updateMatrixWorld(true);
    m.update(1 / 60, 0, true);
    const before = cost(view.group);
    m.update(1 / 60, 2, false);
    m.update(1 / 60, 9, false);
    let flames = 0;
    let snuffed = 0;
    view.group.traverse((o) => {
      if (o.userData.dynamic !== true || o.userData.work !== undefined) return; // a workstation's hidden parts are no flames
      flames++;
      if (!o.visible) snuffed++;
    });
    console.log(`D26 start tavern: ${flames} flames, ${snuffed} candles out while closed`);
    expect(snuffed).toBeLessThanOrEqual(flames);
    expect(scene.getObjectByName('tavern-chairs-up')).toBeUndefined();
    expect(cost(view.group)).toEqual(before);
    // Opening lights the candles one by one: all burn again a few seconds later.
    m.update(1 / 60, 10, true);
    m.update(1 / 60, 30, true);
    let out = 0;
    view.group.traverse((o) => void (o.userData.dynamic === true && o.userData.work === undefined && !o.visible && out++));
    expect(out).toBe(0);
    expect(cost(view.group).tris).toBe(before.tris);
    // Leaving puts everything back.
    m.update(1 / 60, 31, false);
    m.leave();
    expect(m.parts.jar.visible).toBe(false);
  });
});
