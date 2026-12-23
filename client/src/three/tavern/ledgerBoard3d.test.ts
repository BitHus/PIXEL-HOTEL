import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD_H, BOARD_W } from '../room/shell/cellarShell.ts';
import { BOARD_MARKS, boardMarks, LedgerBoard3d } from './ledgerBoard3d.ts';

describe('the ledger board', () => {
  it('shows one mark per cask on the slate, the ready one bigger, never outside the frame', () => {
    const marks = boardMarks([{ tier: 'vintage', best: true }, { tier: 'fresh', best: false }]);
    expect(marks).toHaveLength(BOARD_MARKS);
    expect(marks[0]!.r).toBeGreaterThan(marks[1]!.r);
    expect(marks[1]!.r).toBeGreaterThan(marks[2]!.r);
    for (const m of marks) {
      expect(Math.abs(m.x) + m.r).toBeLessThan(BOARD_W / 2 - 0.05);
      expect(Math.abs(m.y) + m.r).toBeLessThan(BOARD_H / 2 - 0.05);
    }
  });
  it('is hidden and cannot be tapped while its wall is down', () => {
    const b = new LedgerBoard3d(new THREE.Group());
    const at = new THREE.Vector3(3, 1.7, 0);
    const ray = new THREE.Raycaster(new THREE.Vector3(3, 1.7, 5), new THREE.Vector3(0, 0, -1));
    b.sync(at, []);
    expect(b.mesh.visible).toBe(true);
    expect(b.under(ray, at)).toBe(true);
    b.sync(null, []);
    expect(b.mesh.visible).toBe(false);
    expect(b.under(ray, null)).toBe(false);
  });
});
