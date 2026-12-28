import { BOSS_ARMOR_PIECES, TIER_KING_MIX_FROM } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { createMob } from '../mobs/createMob.ts';
import { BOSS_FINISHES } from '../mobs/mobTypes.ts';
import { bossLookOf } from './bossLook.ts';
import { armorJoint } from './crypt3Look.ts';
import { bossBar } from './cryptBeats.ts';

describe('the boss look of a trip (draw only)', () => {
  it('comes from the seed alone, about half and half, and every finish is met', () => {
    const looks = Array.from({ length: 2000 }, (_, i) => bossLookOf({ seed: i * 7919 }));
    expect(bossLookOf({ seed: 42 })).toEqual(bossLookOf({ seed: 42 }));
    const pours = looks.filter((l) => l.kind === 'last_pour');
    expect(pours.length / looks.length).toBeGreaterThan(0.44);
    expect(pours.length / looks.length).toBeLessThan(0.56);
    expect(new Set(pours.map((l) => l.finish))).toEqual(new Set(BOSS_FINISHES));
    expect(bossLookOf({}).kind).toBe('bone_king');
  });

  it('the Watcher only promises an order where the rule keeps one (below crypt tier IV)', () => {
    const hint = (tier: number): string => bossLookOf({ seed: 5, watcher: true, tier }).hints[0];
    expect(hint(TIER_KING_MIX_FROM - 1)).toBe('Two sweeps, then the slam!');
    expect(hint(TIER_KING_MIX_FROM)).toBe('Sweep or slam: watch his arms!');
  });

  it('both looks carry every armour piece the rules let fall', () => {
    for (const kind of ['bone_king', 'last_pour'] as const) {
      const m = createMob(kind);
      for (const p of [...BOSS_ARMOR_PIECES[2], ...BOSS_ARMOR_PIECES[3]]) expect(m.root.getObjectByName(armorJoint(p))?.children.length, `${kind} ${p}`).toBeGreaterThan(0);
      m.dispose();
    }
  });

  it('the boss bar names who is drawn', () => {
    const seed = Array.from({ length: 50 }, (_, i) => i).find((i) => bossLookOf({ seed: i }).kind === 'last_pour')!;
    const enemies = [{ id: 2, kind: 'bone_king', hp: 30, maxHp: 60 }] as Parameters<typeof bossBar>[0]['enemies'];
    expect(bossBar({ enemies, seed }, () => true)?.name).toBe('The Last Pour');
  });
});
