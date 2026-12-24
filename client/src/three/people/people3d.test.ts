// 3D people: every clothing id has a 3D part (no silent fallback), every role resolves, poses stay sane.
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook } from '@pixel-hotel/shared';
import { BOTTOMS, HAIR, HATS, OUTER, TOPS } from './parts3d.ts';
import { partsMissing, figureOf } from './figure3d.ts';
import { lookOf } from './look3d.ts';
import { ROLES, roleLook } from './roles3d.ts';
import { faceFor, poseFor } from './pose3d.ts';

const TABLE = { hair: HAIR, top: TOPS, bottoms: BOTTOMS, hat: HATS, outer: OUTER } as const;

describe('worn lute', () => {
  const idle = { state: 'idle', gesture: null, carry: false, phase: 0, t: 0.3, seed: 0, walkMix: 0 } as const;

  it('holds the neck steady and strums with the free hand', () => {
    const rest = poseFor({ ...idle, lute: true, t: 2 }).rot;
    const stroke = poseFor({ ...idle, lute: true }).rot;
    expect(Math.abs(poseFor(idle).rot.handL.z)).toBeLessThan(0.3); // only turned level again under the free arm
    expect(stroke.handL.z).toBeGreaterThan(1);
    expect(stroke.handL).toEqual(rest.handL);
    expect(Math.abs(stroke.handR.z - rest.handR.z)).toBeGreaterThan(0.2);
  });

  it.each([
    ['tray', { carry: true }],
    ['walking', { state: 'walk', walkMix: 1 }],
    ['slowing down', { walkMix: 0.3 }],
    ['gesture', { gesture: 'wave' }],
    ['seated', { state: 'sit' }],
    ['tool', { tool: true }],
  ] as const)('leaves the %s pose unchanged', (_, action) => {
    const input = { ...idle, ...action };
    expect(poseFor({ ...input, lute: true })).toEqual(poseFor(input));
  });
});

describe('3D avatar parts', () => {
  it('has a 3D part for every clothing id', () => {
    // EI-R2: the old body has no back / hand / face / shoes slot (it is off: BLOCKY_CHARACTERS); the blocky doll draws those.
    const missing = CLOTHING.filter((c) => c.slot in TABLE && !(c.id in TABLE[c.slot as keyof typeof TABLE])).map((c) => `${c.slot}:${c.id}`);
    expect(missing).toEqual([]);
  });

  it('builds every role and many guests with no missing part', () => {
    for (const id of Object.keys(ROLES)) expect(partsMissing(roleLook(id))).toEqual([]);
    for (let i = 0; i < 40; i++) expect(partsMissing(lookOf(guestLook(i)))).toEqual([]);
  });

  it('bakes one shared geometry per look with few material groups', () => {
    const L = roleLook('knight');
    const a = figureOf(L);
    expect(figureOf({ ...L })).toBe(a);
    expect(a.mats.length).toBeLessThanOrEqual(3);
    expect(a.geo.getAttribute('skinIndex').count).toBe(a.geo.getAttribute('position').count);
  });

  it('walk swings the legs opposite and sitting bends them', () => {
    const w = poseFor({ state: 'idle', gesture: null, carry: false, phase: Math.PI / 2, t: 0, seed: 1, walkMix: 1 });
    expect(Math.sign(w.rot.thighL.x)).toBe(-Math.sign(w.rot.thighR.x));
    const s = poseFor({ state: 'sit', gesture: null, carry: false, phase: 0, t: 0, seed: 1, walkMix: 0 });
    expect(s.rot.thighL.x).toBeLessThan(-1.2);
    expect(faceFor('happy', null, false, 0).mouth).toBe('smile');
    expect(faceFor('neutral', null, true, 0).eyes).toBeLessThan(0.5);
  });
});
