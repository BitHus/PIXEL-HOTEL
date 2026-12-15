// D23 CRYPT SHRINE (shrine.ts): one shrine per floor (chance), 2 boons offered, 1 taken, at most 4 a run, never gold or gems.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import boonData from '../../data/shrineBoons.json';
import { DODGE_COOLDOWN_MS, DUNGEON_BLOCK, LANDMARK_PICK_BLOCKS, SHRINE_PICK_BLOCKS, SHRINE_FIRST_STRIKE_PLUS, SHRINE_MAX_BOONS, SHRINE_MEND_HEAL, SHRINE_ROLL_MULT, SHRINE_STAIR_HEAL_PLUS, STAIRS_HEAL } from '../config.ts';
import { seededRng } from '../rng.ts';
import { applySmash } from './cryptLife.ts';
import { generateFloor } from './generate.ts';
import { floorLandmark } from './landmarkWake.ts';
import { newRun, type DungeonRun } from './run.ts';
import {
  BOON_IDS,
  firstStrikePlus,
  floorShrine,
  ironSkinCut,
  planShrine,
  shrineChance,
  shrineChoiceOpen,
  stairsHealShare,
  torchMult,
  type BoonId,
} from './shrine.ts';
import { step } from './step.ts';

const U = DUNGEON_BLOCK;
const lifeRun = (seed: number): DungeonRun => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true });
/** A life run with a shrine, the player standing on it. */
function atShrine(seed = 1): DungeonRun {
  for (let s = seed; s < seed + 50; s++) {
    const r = lifeRun(s);
    if (r.shrine) return { ...r, player: { ...r.player, x: r.shrine.x, y: r.shrine.y, hp: 5 } };
  }
  throw new Error('no shrine');
}

describe('D23 shrine data', () => {
  it('the boon list in data matches the ids, each with a name, picture and a short note', () => {
    expect(boonData.boons.map((b) => b.id)).toEqual([...BOON_IDS]);
    for (const b of boonData.boons) {
      expect(b.name.length).toBeGreaterThan(0);
      expect(b.icon.length).toBeGreaterThan(0);
      expect(b.note.length).toBeLessThanOrEqual(30); // picture cards, no long text
    }
  });
});

describe('D23 shrine placement', () => {
  it('only a life run has a shrine; floor 1 always has one', () => {
    expect(newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0 }).shrine).toBeUndefined();
    expect(shrineChance(1)).toBe(1);
    let with1 = 0;
    for (let seed = 1; seed <= 30; seed++) if (lifeRun(seed).shrine) with1++;
    expect(with1).toBe(30);
  });

  it('is deterministic from the seed and floor (the same run twice = the same shrine)', () => {
    for (const seed of [4, 77, 1234]) expect(lifeRun(seed).shrine).toEqual(lifeRun(seed).shrine);
  });

  it('never changes the layout: enemies, chests and breakables are the same as a life run without it', () => {
    const r = lifeRun(9);
    const s = applySmash(generateFloor(9, 1, 2), 9, 1);
    expect(r.smash).toEqual(s.smash);
    expect(r.chests).toEqual(s.plan.chests);
  });

  it('property: on a free floor block of a main room (not the spawn room), never on a chest, prop, breakable, enemy or by the exit; 2 different boons', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.integer({ min: 1, max: 3 }), (seed, n) => {
        const s = applySmash(generateFloor(seed, n, 2), seed, n);
        const sh = floorShrine(seed, n, s.plan, s.smash, []);
        if (!sh) return n > 1; // only floor 1 must have one
        const m = s.plan.map;
        const c = Math.floor(sh.x / U);
        const r = Math.floor(sh.y / U);
        const cell = (p: { x: number; y: number }): string => `${Math.floor(p.x / U)},${Math.floor(p.y / U)}`;
        expect(m.blocks[r * m.cols + c]).toBe('floor');
        const room = m.rooms.findIndex((q) => c >= q.x && c < q.x + q.w && r >= q.y && r < q.y + q.h);
        expect(room).toBeGreaterThan(0);
        expect(Math.max(Math.abs(c - m.exit.c), Math.abs(r - m.exit.r))).toBeGreaterThan(1);
        const busy = new Set<string>([...s.plan.chests, ...s.plan.enemies, ...s.smash.items].map(cell));
        for (const d of m.decor ?? []) busy.add(`${d.c},${d.r}`);
        expect(busy.has(`${c},${r}`)).toBe(false);
        const lm = floorLandmark(m);
        if (lm) expect(Math.hypot(c - lm.c, r - lm.r)).toBeGreaterThan(LANDMARK_PICK_BLOCKS + SHRINE_PICK_BLOCKS);
        expect(sh.offer).toHaveLength(2);
        expect(new Set(sh.offer).size).toBe(2);
        return true;
      }),
      { numRuns: 40 },
    );
  });

  it('never offers a boon the run holds; none once the run holds the cap or fewer than 2 are left', () => {
    const plan = generateFloor(5, 1, 2);
    const owned: BoonId[] = ['mend', 'iron_skin', 'long_torch'];
    for (let k = 0; k < 20; k++) {
      const sh = planShrine(plan, undefined, owned, 1, seededRng(k));
      expect(sh).not.toBeNull();
      for (const b of sh!.offer) expect(owned).not.toContain(b);
    }
    expect(planShrine(plan, undefined, BOON_IDS.slice(0, SHRINE_MAX_BOONS), 1, seededRng(1))).toBeNull();
    expect(planShrine(plan, undefined, BOON_IDS.slice(0, BOON_IDS.length - 1), 1, seededRng(1))).toBeNull();
  });

  it('a missed chance gives no shrine (floor 2+ is not always)', () => {
    const plan = generateFloor(5, 2, 2);
    expect(planShrine(plan, undefined, [], 2, () => 0.99)).toBeNull();
    expect(planShrine(plan, undefined, [], 2, () => 0.1)).not.toBeNull();
  });
});

describe('D23 taking a boon', () => {
  it('opens only near the shrine, once; a boon not offered does nothing; never gold, gems or items', () => {
    const r = atShrine();
    expect(shrineChoiceOpen(r)).toBe(true);
    const far = { ...r, player: { ...r.player, x: r.shrine!.x + 3 * U, y: r.shrine!.y } };
    expect(shrineChoiceOpen(far)).toBe(false);
    const notOffered = BOON_IDS.find((b) => !r.shrine!.offer.includes(b))!;
    const r0 = step(r, [{ t: 'shrine', pick: notOffered }], 0, seededRng(1));
    expect(r0.boons).toBeUndefined();
    const pick = r.shrine!.offer[0]!;
    const r1 = step(r, [{ t: 'shrine', pick }], 0, seededRng(1));
    expect(r1.boons).toEqual([pick]);
    expect(r1.shrine!.taken).toBe(pick);
    expect(r1.events.some((e) => e.t === 'shrine_pick' && e.boon === pick)).toBe(true);
    expect(r1.bag).toEqual(r.bag);
    expect(r1.banked).toEqual(r.banked);
    expect(shrineChoiceOpen(r1)).toBe(false);
    const r2 = step(r1, [{ t: 'shrine', pick: r.shrine!.offer[1]! }], 0, seededRng(1));
    expect(r2.boons).toEqual([pick]);
  });

  it('mend heals at once; swift roll shortens the roll cooldown', () => {
    const base = atShrine();
    const withOffer = (b: BoonId): DungeonRun => ({ ...base, shrine: { ...base.shrine!, offer: [b, base.shrine!.offer.find((x) => x !== b) ?? 'long_torch'] } });
    const m = step(withOffer('mend'), [{ t: 'shrine', pick: 'mend' }], 0, seededRng(1));
    expect(m.player.hp).toBe(5 + Math.round(base.player.maxHp * SHRINE_MEND_HEAL));
    const s = step(withOffer('swift_roll'), [{ t: 'shrine', pick: 'swift_roll' }], 0, seededRng(1));
    expect(s.player.dodgeCooldownMs).toBe(Math.round(DODGE_COOLDOWN_MS * SHRINE_ROLL_MULT));
    const rolled = step(s, [{ t: 'dodge', dx: 1, dy: 0 }], 0, seededRng(1));
    expect(rolled.player.dodgeReadyAt).toBe(rolled.timeMs + rolled.carryMs + Math.round(DODGE_COOLDOWN_MS * SHRINE_ROLL_MULT));
  });

  it('stair rest, first strike, long torch, iron skin', () => {
    const none = lifeRun(2);
    const all = { ...none, boons: [...BOON_IDS] };
    expect(stairsHealShare(none)).toBe(STAIRS_HEAL);
    expect(stairsHealShare(all)).toBeCloseTo(STAIRS_HEAL + SHRINE_STAIR_HEAL_PLUS);
    expect(firstStrikePlus(all, { hp: 10, maxHp: 10 })).toBe(SHRINE_FIRST_STRIKE_PLUS);
    expect(firstStrikePlus(all, { hp: 9, maxHp: 10 })).toBe(0);
    expect(firstStrikePlus(none, { hp: 10, maxHp: 10 })).toBe(0);
    expect(torchMult(none)).toBe(1);
    expect(torchMult(all)).toBeGreaterThan(1);
    const r: DungeonRun = { ...all, events: [] };
    expect(ironSkinCut(r, 1, 5)).toBe(3); // first hit of the floor: halved, rounded up
    expect(ironSkinCut(r, 1, 5)).toBe(5); // later hits pass
    expect(ironSkinCut(r, 1, 1)).toBe(1);
    r.floor += 1;
    expect(ironSkinCut(r, 1, 1)).toBe(1); // never below 1
    expect(r.events.filter((e) => e.t === 'iron_skin')).toHaveLength(2);
  });

  it('going deeper: the next shrine (if any) offers only boons not held; the stairs heal the boon share', () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 5; seed++) {
      const r = atShrine(seed);
      const pick: BoonId = r.shrine!.offer.includes('stair_heal') ? 'stair_heal' : r.shrine!.offer[0]!;
      const took = step(r, [{ t: 'shrine', pick }], 0, seededRng(1));
      const d = step({ ...took, status: 'exit_choice', player: { ...took.player, hp: 1 } }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
      expect(d.floor).toBe(2);
      expect(d.boons).toEqual([pick]);
      const share = pick === 'stair_heal' ? STAIRS_HEAL + SHRINE_STAIR_HEAL_PLUS : STAIRS_HEAL;
      expect(d.player.hp).toBe(1 + Math.min(d.player.maxHp - 1, Math.round(d.player.maxHp * share)));
      if (d.shrine) {
        expect(d.shrine.floor).toBe(2);
        expect(d.shrine.offer).not.toContain(pick);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
