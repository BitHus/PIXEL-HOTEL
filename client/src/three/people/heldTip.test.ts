// FISHING 14 Dec: the rod's tip marker sits at the far end of the pole (the fishing line leaves from it).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HELD_TIP, heldModel } from './held3d.ts';

describe('held rod tip', () => {
  it('marks the far end of the pole, out in front of and above the fist', () => {
    const rod = heldModel('rod');
    const tip = rod.getObjectByName(HELD_TIP);
    expect(tip).toBeDefined();
    const box = new THREE.Box3().setFromObject(rod);
    // The pole's end is the model's furthest point forward and up (within its thin radius).
    expect(Math.abs(tip!.position.z - box.max.z)).toBeLessThan(0.02);
    expect(Math.abs(tip!.position.y - box.max.y)).toBeLessThan(0.02);
    expect(tip!.position.z).toBeGreaterThan(0.8);
    expect(tip!.position.y).toBeGreaterThan(0.6);
  });

  it('only the rod has a tip; every clone keeps its own', () => {
    expect(heldModel('mug').getObjectByName(HELD_TIP)).toBeUndefined();
    const a = heldModel('rod').getObjectByName(HELD_TIP);
    const b = heldModel('rod').getObjectByName(HELD_TIP);
    expect(a).not.toBe(b);
  });
});

describe('bendable rod (FISHING FEEL 17 DEC)', () => {
  it('its tip sits where the merged rod tip is, and only the angler asks for it', () => {
    const merged = heldModel('rod');
    const bend = heldModel('rod', true);
    const a = merged.getObjectByName(HELD_TIP)!;
    const b = bend.getObjectByName(HELD_TIP)!;
    merged.updateMatrixWorld(true);
    bend.updateMatrixWorld(true);
    expect(b.getWorldPosition(new THREE.Vector3()).distanceTo(a.getWorldPosition(new THREE.Vector3()))).toBeLessThan(1e-6);
    expect(bend.getObjectByName('rodJoint0')).toBeDefined();
    expect(merged.getObjectByName('rodJoint0')).toBeUndefined();
    expect(heldModel('mug', true).getObjectByName('rodJoint0')).toBeUndefined();
  });
  it('every copy is one skin on its own joints: bending one leaves the other straight', () => {
    const [a, b] = [heldModel('rod', true), heldModel('rod', true)];
    const skin = (g: THREE.Object3D): THREE.SkinnedMesh => g.children.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh)!;
    a.getObjectByName('rodJoint5')!.rotation.x += 0.6;
    const end = (g: THREE.Object3D): THREE.Vector3 => {
      g.updateMatrixWorld(true);
      const m = skin(g);
      m.skeleton.update();
      const at = m.geometry.getAttribute('position');
      let top = 0;
      for (let i = 0; i < at.count; i++) if (at.getY(i) > at.getY(top)) top = i;
      return m.getVertexPosition(top, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
    };
    const tip = (g: THREE.Object3D): THREE.Vector3 => g.getObjectByName(HELD_TIP)!.getWorldPosition(new THREE.Vector3());
    expect(end(a).distanceTo(end(b))).toBeGreaterThan(0.15);
    expect(end(a).distanceTo(tip(a))).toBeLessThan(0.05); // the line leaves from the end of the wood
    expect(end(b).distanceTo(tip(b))).toBeLessThan(0.05);
  });
});
