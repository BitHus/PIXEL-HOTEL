// EAR FIX (owner 3 Dec: "one ear is bigger than the other"): the head parts are mirror-symmetric at ear height, and under a
// hat the hair shell lies flush on the head's sides (a shell wider than the head stuck out under the hat band as a flap;
// any turn showed the near flap big and hid the far one).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { roleLook } from '../roles3d.ts';
import { BlockyBuilder } from './builder.ts';
import { buildBlocky } from './figure.ts';
import { HAIR, HAT_SHELL_SIDE } from './hair.ts';
import { hatLow, HATS } from './hats.ts';
import { BLOCKY, DOLLS, faceLines, HEAD_BOTTOM, type Proportions, VARIANTS } from './proportions.ts';
import type { Look } from '../look3d.ts';

const OVER_HATS = Object.keys(HATS).filter((h) => HATS[h]!.hides === 'front' && !HATS[h]!.onHair);
const BODIES: Proportions[] = [BLOCKY, DOLLS.A, DOLLS.B, DOLLS.C, VARIANTS.B];

function headPieces(P: Proportions, L: Look): { verts: THREE.Vector3[]; color: string; tx: number }[] {
  const f = new BlockyBuilder(P);
  buildBlocky(f, L);
  const out: { verts: THREE.Vector3[]; color: string; tx: number }[] = [];
  const v = new THREE.Vector3();
  for (const p of f.pieces) {
    if (p.bone !== 'head') continue;
    const pos = p.geo.getAttribute('position');
    const verts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) verts.push(v.fromBufferAttribute(pos, i).applyMatrix4(p.m).clone());
    out.push({ verts, color: p.color, tx: p.m.elements[12]! });
  }
  return out;
}

const look = (hairStyle: string, hat?: string): Look => ({ ...roleLook('waiter'), hairStyle, hat, outer: undefined, held: undefined });

describe('head symmetry (ears)', () => {
  it.each(BODIES.map((P) => [P.id, P] as const))('%s: left and right reach the same width at ear height, every hair with and without a hat', (_id, P) => {
    const eyeY = faceLines(P).eyeY;
    for (const style of Object.keys(HAIR)) {
      for (const hat of [undefined, ...OVER_HATS]) {
        const f = new BlockyBuilder(P);
        const band = hat ? hatLow(f, HATS[hat]!) : HEAD_BOTTOM + P.headH - 0.12;
        let left = 0;
        let right = 0;
        for (const piece of headPieces(P, look(style, hat))) {
          for (const p of piece.verts) {
            if (p.y < eyeY || p.y > band) continue;
            left = Math.max(left, -p.x);
            right = Math.max(right, p.x);
          }
        }
        expect(Math.abs(left - right), `${style} + ${hat ?? 'no hat'}: left ${left.toFixed(3)} right ${right.toFixed(3)}`).toBeLessThan(0.002);
      }
    }
  });

  it.each(BODIES.map((P) => [P.id, P] as const))('%s: under a hat the hair shell lies flush on the head sides (no ear flap)', (_id, P) => {
    const hw = P.headW / 2;
    for (const style of Object.keys(HAIR)) {
      for (const hat of OVER_HATS) {
        // A hair colour no hat uses, so only hair pieces count.
        const L: Look = { ...look(style, hat), hair: ['lime', 'lime', 'lime', 'lime'] };
        const band = hatLow(new BlockyBuilder(P), HATS[hat]!);
        const hair = new Set<string>(L.hair);
        let reach = 0;
        // Centred hair pieces (shell, fringe): side pieces of a style (puffs, plaits, pigtails, the long falls) are its look.
        for (const piece of headPieces(P, L)) {
          if (!hair.has(piece.color) || Math.abs(piece.tx) > 1e-9) continue;
          for (const p of piece.verts) if (p.y <= band) reach = Math.max(reach, Math.abs(p.x));
        }
        expect(reach, `${style} + ${hat}`).toBeLessThanOrEqual(hw + HAT_SHELL_SIDE + 1e-6);
      }
    }
  });
});
