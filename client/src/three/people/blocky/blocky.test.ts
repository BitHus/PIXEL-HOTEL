// Blocky avatars: every clothing id and role builds, stays under the triangle cap even in the heaviest mix, keeps the
// rig's bone names and order (so the poses drive it) and stands with its feet on the floor.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook, PALETTE } from '@pixel-hotel/shared';
import { lookOf, type Look } from '../look3d.ts';
import { ROLES, ROLE_ONLY, roleLook } from '../roles3d.ts';
import { BONE_INDEX, BONES } from '../rig3d.ts';
import { JOINTS, poseFor } from '../pose3d.ts';
import { BLOCKY, BLOCKY_BROW_Y, BLOCKY_MAX_TRIS, blockyFigureOf, blockyPartsMissing, blockySkinnedFigure, faceLines, VARIANTS } from './figure.ts';
import { BLOCKY_DOLL_VARIANT, DOLLS } from './proportions.ts';
import { restPositions } from './builder.ts';
import { BOTTOMS, OUTER, TOPS } from './clothes.ts';
import { HAIR } from './hair.ts';
import { HATS } from './hats.ts';

const TABLE = { hair: HAIR, top: TOPS, bottoms: BOTTOMS, hat: HATS, outer: OUTER } as const;
type Slot = keyof typeof TABLE;
const FIELD = { hair: 'hairStyle', top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer' } as const;
const SLOTS = Object.keys(TABLE) as Slot[];

const tris = (L: Look): number => blockyFigureOf(L).geo.getAttribute('position').count / 3;
const base = (): Look => ({ ...roleLook('waiter'), hat: undefined, outer: undefined, held: undefined });
const idsOf = (slot: Slot): string[] => [...CLOTHING.filter((c) => c.slot === slot).map((c) => c.id), ...((ROLE_ONLY as Record<string, readonly string[]>)[slot] ?? [])];

describe('blocky avatar', () => {
  it('has a part for every clothing id, role-only piece, role and guest', () => {
    for (const slot of SLOTS) expect(idsOf(slot).filter((id) => !(id in TABLE[slot])), slot).toEqual([]);
    for (const id of Object.keys(ROLES)) expect(blockyPartsMissing(roleLook(id)), id).toEqual([]);
    for (let i = 0; i < 40; i++) expect(blockyPartsMissing(lookOf(guestLook(i)))).toEqual([]);
  });

  it('builds every id on its own under the cap, with finite geometry and skin weights', () => {
    for (const slot of SLOTS) {
      for (const id of idsOf(slot)) {
        const L = { ...base(), [FIELD[slot]]: id } as Look;
        const g = blockyFigureOf(L).geo;
        expect(tris(L), id).toBeLessThan(BLOCKY_MAX_TRIS);
        expect(g.getAttribute('skinIndex').count).toBe(g.getAttribute('position').count);
        expect(Array.from(g.getAttribute('position').array).every(Number.isFinite), id).toBe(true);
        expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite), id).toBe(true);
      }
    }
    for (const id of Object.keys(ROLES)) expect(tris(roleLook(id)), id).toBeLessThan(BLOCKY_MAX_TRIS);
  });

  it('stays under the cap in the heaviest mix of pieces', () => {
    const cost = (slot: Slot, id: string, extra: Partial<Look> = {}): number => tris({ ...base(), ...extra, [FIELD[slot]]: id } as Look);
    const worst = (slot: Slot, extra: Partial<Look> = {}): string[] => [...idsOf(slot)].sort((a, b) => cost(slot, b, extra) - cost(slot, a, extra)).slice(0, 3);
    let max = 0;
    let at = '';
    // The three heaviest of every slot in every combination (hats also trim hair, so hair is also ranked under a hat).
    const hairs = [...new Set([...worst('hair'), ...worst('hair', { hat: 'straw_hat' })])];
    const hats = [undefined, ...worst('hat')];
    const outers = [undefined, ...worst('outer')];
    for (const top of worst('top')) {
      for (const bottoms of worst('bottoms')) {
        for (const hairStyle of hairs) {
          for (const hat of hats) {
            for (const outer of outers) {
              const n = tris({ ...base(), top, bottoms, hairStyle, hat, outer, apron: true });
              if (n > max) {
                max = n;
                at = [top, bottoms, hairStyle, hat, outer].join('+');
              }
            }
          }
        }
      }
    }
    expect(max, at).toBeLessThan(BLOCKY_MAX_TRIS);
  });

  it('uses only Endesga 32 vertex colours and shares one geometry per look', () => {
    const key = (r: number, g: number, b: number): string => [r, g, b].map((v) => v.toFixed(3)).join();
    const allowed = new Set(PALETTE.map((h) => new THREE.Color(h)).map((c) => key(c.r, c.g, c.b)));
    for (const id of Object.keys(ROLES)) {
      const c = blockyFigureOf(roleLook(id)).geo.getAttribute('color');
      for (let i = 0; i < c.count; i++) expect(allowed.has(key(c.getX(i), c.getY(i), c.getZ(i)))).toBe(true);
    }
    const a = blockyFigureOf(roleLook('knight'));
    expect(blockyFigureOf({ ...roleLook('knight') })).toBe(a);
    expect(a.mats.length).toBeLessThanOrEqual(3);
  });

  it('keeps the bone names and order of the rig, and the brow height character.ts uses', () => {
    const { geo, mats } = blockyFigureOf(roleLook('barkeep'));
    const { bones } = blockySkinnedFigure(geo, mats);
    expect(bones.map((b) => b.name)).toEqual(BONES.map((b) => b[0]));
    expect(restPositions().browL[1]).toBe(BLOCKY_BROW_Y);
    expect(faceLines(BLOCKY).browY).toBe(BLOCKY_BROW_Y);
    for (const n of JOINTS) expect(bones[BONE_INDEX[n]]!.name).toBe(n);
  });

  it('stands on the floor at about three heads, and a walk pose moves the skin', () => {
    for (const P of Object.values(VARIANTS)) {
      const g = blockyFigureOf(base(), P).geo;
      g.computeBoundingBox();
      expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.012);
      expect(g.boundingBox!.max.y).toBeGreaterThan(1.3);
      expect(g.boundingBox!.max.y).toBeLessThan(1.75);
    }
    const { geo, mats } = blockyFigureOf(base(), VARIANTS.B);
    geo.computeBoundingBox();
    const heads = geo.boundingBox!.max.y / VARIANTS.B.headH;
    expect(heads).toBeGreaterThan(2.7);
    expect(heads).toBeLessThan(3.3);
    const { mesh, bones } = blockySkinnedFigure(geo, mats, VARIANTS.B);
    const pose = poseFor({ state: 'idle', gesture: null, carry: false, phase: Math.PI / 2, t: 0, seed: 1, walkMix: 1 });
    for (const n of JOINTS) bones[BONE_INDEX[n]]!.rotation.set(pose.rot[n].x, pose.rot[n].y, pose.rot[n].z);
    mesh.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const p = geo.getAttribute('position');
    let moved = 0;
    for (let i = 0; i < p.count; i += 7) {
      v.fromBufferAttribute(p, i);
      const before = v.clone();
      mesh.applyBoneTransform(i, v);
      moved = Math.max(moved, v.distanceTo(before));
    }
    expect(moved).toBeGreaterThan(0.1);
  });

  // DOLL CHARACTERS (owner 2 Dec): three doll variants behind BLOCKY_DOLL_VARIANT; ids, bones and the triangle cap stay.
  describe('doll variants', () => {
    it('picks a doll by default and the choice constant is one of A, B, C, off', () => {
      expect(['A', 'B', 'C', 'off']).toContain(BLOCKY_DOLL_VARIANT);
      expect(BLOCKY === VARIANTS.B || Object.values(DOLLS).includes(BLOCKY)).toBe(true);
    });

    it.each(['A', 'B', 'C'] as const)('doll %s: small figure, big head, feet on the floor, every id builds under the cap', (v) => {
      const P = DOLLS[v];
      const g = blockyFigureOf(base(), P).geo;
      g.computeBoundingBox();
      const top = g.boundingBox!.max.y;
      expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.012);
      expect(top).toBeGreaterThan(1.0);
      expect(top).toBeLessThan(1.3);
      expect(P.headH / top).toBeGreaterThan(0.42);
      expect(P.headH / top).toBeLessThan(0.58);
      const bones = blockySkinnedFigure(g, blockyFigureOf(base(), P).mats, P).bones;
      expect(bones.map((b) => b.name)).toEqual(BONES.map((b) => b[0]));
      expect(restPositions(P).browL[1]).toBe(faceLines(P).browY);
      let max = 0;
      for (const slot of SLOTS) {
        for (const id of idsOf(slot)) {
          const L = { ...base(), [FIELD[slot]]: id } as Look;
          max = Math.max(max, blockyFigureOf(L, P).geo.getAttribute('position').count / 3);
        }
      }
      for (const id of Object.keys(ROLES)) max = Math.max(max, blockyFigureOf(roleLook(id), P).geo.getAttribute('position').count / 3);
      expect(max).toBeLessThan(BLOCKY_MAX_TRIS);
    });

    it('a doll has no nose and no ears: fewer triangles than the classic face', () => {
      const classic = blockyFigureOf(base(), VARIANTS.B).geo.getAttribute('position').count;
      for (const v of ['A', 'B', 'C'] as const) expect(blockyFigureOf(base(), DOLLS[v]).geo.getAttribute('position').count).toBeLessThanOrEqual(classic);
    });
  });
});
