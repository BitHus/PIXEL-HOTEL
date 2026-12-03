import { describe, expect, it } from 'vitest';
import { BUILD_CELL } from './config.ts';
import { SWEEP_LINE } from './config/sweep.ts';
import { forgePiece, nextPiece } from './forge.ts';
import { getBlockType } from './blockTypes.ts';
import { placeBlock, type BlockContext } from './blocks.ts';
import { plantSeed } from './farm.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { blockInCell, type Room } from './room.ts';
import { sweepLength, sweepLine2, sweepLine3, sweepTierOf, swingDir2, toolHardness } from './sweep.ts';
import { roomSweepPreview, sweepHitBlock } from './sweepHit.ts';
import type { Rng } from './types.ts';

const free: BlockContext = { standing: [], from: null };
const zero: Rng = () => 0;

describe('tool sweep tiers (GP3-5)', () => {
  it('the forge chain is copper -> iron -> steel pickaxe; each sets its tier', () => {
    expect(sweepTierOf([])).toBe('hand');
    expect(nextPiece([], 'pickaxe')?.id).toBe('copper_pickaxe');
    expect(nextPiece(['copper_pickaxe'], 'pickaxe')?.id).toBe('iron_pickaxe');
    expect(nextPiece(['iron_pickaxe'], 'pickaxe')?.id).toBe('steel_pickaxe');
    expect(sweepTierOf(['copper_pickaxe'])).toBe('copper');
    expect(sweepTierOf(['iron_pickaxe'])).toBe('iron');
    expect(sweepTierOf(['steel_pickaxe'])).toBe('steel');
    let s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { copper_bar: 9, iron_bar: 9 } }, 0)!;
    s = forgePiece(s, 'copper_pickaxe', 1)!;
    s = forgePiece(s, 'iron_pickaxe', 2)!;
    expect(s.player.gear.filter((g) => g.endsWith('pickaxe'))).toEqual(['iron_pickaxe']);
  });

  it('copper and up need fewer hits (ceil 75%), a 1-hit block stays 1; the line is 1 / 1 / 2 / 3, no square', () => {
    expect([1, 2, 3, 4, 5, 8].map((h) => toolHardness(h, 'hand'))).toEqual([1, 2, 3, 4, 5, 8]);
    expect([1, 2, 3, 4, 5, 8].map((h) => toolHardness(h, 'copper'))).toEqual([1, 2, 3, 3, 4, 6]);
    expect([sweepLength('hand'), sweepLength('copper'), sweepLength('iron'), sweepLength('steel')]).toEqual([1, 1, 2, 3]);
    expect(sweepLength('steel', false)).toBe(1);
    expect(Math.max(...Object.values(SWEEP_LINE))).toBe(3);
  });

  it('the line runs away from the avatar on the dominant axis; the same cell has no direction', () => {
    expect(swingDir2({ c: 2, r: 2 }, { c: 2, r: 2 })).toBeNull();
    expect(swingDir2({ c: 2, r: 2 }, { c: 4, r: 3 })).toEqual({ c: 1, r: 0 });
    expect(swingDir2({ c: 2, r: 2 }, { c: 1, r: 0 })).toEqual({ c: 0, r: -1 });
    expect(sweepLine2({ c: 2, r: 2 }, { c: 3, r: 2 }, 3)).toEqual([{ c: 4, r: 2 }, { c: 5, r: 2 }]);
    expect(sweepLine2({ c: 2, r: 2 }, { c: 3, r: 2 }, 1)).toEqual([]);
    const feet = { x: 5, y: 4, z: 5 };
    expect(sweepLine3(feet, { x: 5, y: 3, z: 7 }, 3)).toEqual([{ x: 5, y: 3, z: 8 }, { x: 5, y: 3, z: 9 }]);
    expect(sweepLine3(feet, { x: 5, y: 3, z: 5 }, 3)).toEqual([]); // digging down in the feet column: never swept
  });
});

describe('room sweeps (sweepHitBlock)', () => {
  const rich = (): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { dirt: 30, dirt_seed: 3 } }, 0)!;
  const hotelId = (s: GameState): number => s.player.hotelRoomId;
  const room = (s: GameState): Room => s.rooms.find((r) => r.id === hotelId(s))!;
  const put = (s: GameState, c: number, r: number): GameState => {
    const res = placeBlock(s, hotelId(s), c, r, 'dirt', 10, free);
    if (!res.ok) throw new Error(res.problem);
    return res.state;
  };
  const from = { x: 2.5 * BUILD_CELL, y: 3.5 * BUILD_CELL }; // the avatar in cell (2, 3)
  const row = (): GameState => put(put(put(rich(), 3, 3), 4, 3), 5, 3);

  it('steel breaks the line of 3 dirt in one swing: each block its own drops and block_break entry', () => {
    const s = row();
    const res = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: true });
    if (!res.ok || res.kind !== 'broken') throw new Error('not broken');
    expect(res.swept).toEqual([{ c: 4, r: 3 }, { c: 5, r: 3 }]);
    for (const c of [3, 4, 5]) expect(blockInCell(room(res.state), c, 3)).toBeNull();
    const breaks = res.state.ledger.filter((e) => e.reason === 'block_break');
    expect(breaks).toHaveLength(3);
    // drops per block, no multiplier: rng 0 = block + seed per dirt
    expect(res.state.player.materials.dirt).toBe(s.player.materials.dirt! + 3);
    expect(res.state.player.materials.dirt_seed).toBe(s.player.materials.dirt_seed! + 3);
  });

  it('iron = 2, hand and copper = 1, Sweep off = 1', () => {
    const s = row();
    const iron = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'iron', sweep: true });
    expect(iron.ok && iron.swept).toEqual([{ c: 4, r: 3 }]);
    for (const tier of ['hand', 'copper'] as const) {
      const one = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier, sweep: true });
      expect(one.ok && one.swept).toBeFalsy();
    }
    const off = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: false });
    expect(off.ok && off.swept).toBeFalsy();
  });

  it('a gap or a plant stops the line (plants are never swept); a refused first hit sweeps nothing', () => {
    let s = put(put(rich(), 3, 3), 5, 3); // gap at 4
    let res = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: true });
    expect(res.ok && res.swept).toBeFalsy();
    expect(blockInCell(room(res.ok ? res.state : s), 5, 3)).not.toBeNull();
    s = row();
    const planted = plantSeed(s, hotelId(s), 4, 3, 'dirt_seed', 20, free);
    if (!planted.ok) throw new Error(planted.problem);
    res = sweepHitBlock(planted.state, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: true });
    expect(res.ok && res.swept).toBeFalsy();
    expect(blockInCell(room(res.ok ? res.state : s), 4, 3)).not.toBeNull();
    expect(sweepHitBlock(s, hotelId(s), 3, 3, 1000, 990, zero, from, { tier: 'steel', sweep: true })).toEqual({ ok: false, problem: 'cooldown' });
  });

  it('a hard block takes one hit per swing in the line (cracks), copper needs fewer swings than the hand', () => {
    const swingsToBreak = (tier: 'hand' | 'copper'): number => {
      let s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { stone: 2 } }, 0)!;
      const p = placeBlock(s, hotelId(s), 3, 3, 'stone', 10, free);
      if (!p.ok) throw new Error(p.problem);
      s = p.state;
      for (let i = 1; i < 20; i++) {
        const r = sweepHitBlock(s, hotelId(s), 3, 3, 1000 * i, 1000 * (i - 1), zero, from, { tier, sweep: true });
        if (!r.ok) throw new Error(r.problem);
        if (r.kind === 'broken') return i;
        s = r.state;
      }
      return -1;
    };
    expect(swingsToBreak('hand')).toBe(getBlockType('stone').hardness);
    expect(swingsToBreak('copper')).toBe(toolHardness(getBlockType('stone').hardness, 'copper'));
    expect(swingsToBreak('copper')).toBeLessThan(swingsToBreak('hand'));
  });

  it('the ghost preview names the cells a swing would sweep (reach and gaps stop it; a plant on the hit cell = none)', () => {
    const s = row();
    expect(roomSweepPreview(room(s), 3, 3, from, 'steel', true, 99)).toEqual([{ c: 4, r: 3 }, { c: 5, r: 3 }]);
    expect(roomSweepPreview(room(s), 3, 3, from, 'iron', true, 99)).toEqual([{ c: 4, r: 3 }]);
    expect(roomSweepPreview(room(s), 3, 3, from, 'steel', false, 99)).toEqual([]);
    expect(roomSweepPreview(room(s), 3, 3, from, 'steel', true, 2.2)).toEqual([{ c: 4, r: 3 }]);
    const res = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: true });
    if (!res.ok) throw new Error(res.problem);
    expect(res.swept).toEqual(roomSweepPreview(room(s), 3, 3, from, 'steel', true, 99));
  });
});

