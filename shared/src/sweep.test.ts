import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, BUILD_CELL } from './config.ts';
import { HOE_ENABLED, SWEEP_ENABLED, SWEEP_LINE } from './config/sweep.ts';
import { getPiece, type AxeType, type PickaxeType } from './gear.ts';
import { forgePiece, nextPiece } from './forge.ts';
import { getBlockType } from './blockTypes.ts';
import { placeBlock, type BlockContext } from './blocks.ts';
import { plantSeed } from './farm.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { blockInCell, type Room } from './room.ts';
import { axeEffect, pickaxeEffect, sweepLength, sweepLine2, sweepLine3, sweepTierOf, swingDir2, toolHardness } from './sweep.ts';
import { roomSweepPreview, sweepHitBlock } from './sweepHit.ts';
import type { Rng } from './types.ts';
import { giveBasicTools } from './toolNeed.ts';

const free: BlockContext = { standing: [], from: null };
const zero: Rng = () => 0;

describe('tool sweep tiers (GP3-5)', () => {
  it('the forge chain is copper -> iron -> steel pickaxe; each sets its tier', () => {
    expect(sweepTierOf([])).toBe('hand');
    expect(nextPiece([], 'pickaxe')?.id).toBe('basic_pickaxe'); // TOOLS 21 DEC: the free first tier
    expect(nextPiece(['basic_pickaxe'], 'pickaxe')?.id).toBe('copper_pickaxe');
    expect(nextPiece(['copper_pickaxe'], 'pickaxe')?.id).toBe('iron_pickaxe');
    expect(nextPiece(['iron_pickaxe'], 'pickaxe')?.id).toBe('steel_pickaxe');
    expect(sweepTierOf(['copper_pickaxe'])).toBe('copper');
    expect(sweepTierOf(['iron_pickaxe'])).toBe('iron');
    expect(sweepTierOf(['steel_pickaxe'])).toBe('steel');
    let s = applyChange(giveBasicTools(createNewPlayer(undefined, 0)), { reason: 'debug', materials: { copper_bar: 9, iron_bar: 9 } }, 0)!;
    s = forgePiece(s, 'copper_pickaxe', 1)!;
    s = forgePiece(s, 'iron_pickaxe', 2)!;
    expect(s.player.gear.filter((g) => g.endsWith('pickaxe'))).toEqual(['iron_pickaxe']);
  });

  it('owner 3 Dec: every tier hits ONE block; better pickaxes need fewer hits (copper 75%, iron 60%, steel 50%, ceil), a 1-hit block stays 1', () => {
    const hs = [1, 2, 3, 4, 5, 8];
    expect(hs.map((h) => toolHardness(h, 'hand'))).toEqual([1, 2, 3, 4, 5, 8]);
    expect(hs.map((h) => toolHardness(h, 'copper'))).toEqual([1, 2, 3, 3, 4, 6]);
    expect(hs.map((h) => toolHardness(h, 'iron'))).toEqual([1, 2, 2, 3, 3, 5]);
    expect(hs.map((h) => toolHardness(h, 'steel'))).toEqual([1, 1, 2, 2, 3, 4]);
    // each tier is never slower than the one before, on every hardness
    const order = ['hand', 'copper', 'iron', 'steel'] as const;
    for (const h of hs) for (let i = 1; i < order.length; i++) expect(toolHardness(h, order[i]!)).toBeLessThanOrEqual(toolHardness(h, order[i - 1]!));
    expect(order.map((t) => sweepLength(t))).toEqual([1, 1, 1, 1]);
    expect(SWEEP_ENABLED).toBe(false);
    expect(HOE_ENABLED).toBe(false);
    expect(Math.max(...Object.values(SWEEP_LINE))).toBe(1);
  });

  it('workshop texts name the speed, never a line or a row', () => {
    expect(pickaxeEffect(getPiece('steel_pickaxe') as PickaxeType)).toBe('Stone and metal blocks break in 50% fewer hits. In the mine iron ore takes 2 swings. Mines mithril.');
    expect(pickaxeEffect(getPiece('iron_pickaxe') as PickaxeType)).toContain('40% fewer hits');
    expect(axeEffect(getPiece('iron_axe') as AxeType)).toBe('Trees fall in 3 swings (5 by hand). Wood blocks break in 40% fewer hits.');
    for (const id of ['copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe'] as const) expect(pickaxeEffect(getPiece(id) as PickaxeType)).not.toMatch(/line|row|behind/);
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
  const rich = (): GameState => applyChange(giveBasicTools(createNewPlayer(undefined, 0)), { reason: 'debug', materials: { dirt: 30, dirt_seed: 3 } }, 0)!;
  const hotelId = (s: GameState): number => s.player.hotelRoomId;
  const room = (s: GameState): Room => s.rooms.find((r) => r.id === hotelId(s))!;
  const put = (s: GameState, c: number, r: number): GameState => {
    const res = placeBlock(s, hotelId(s), c, r, 'dirt', 10, free);
    if (!res.ok) throw new Error(res.problem);
    return res.state;
  };
  const from = { x: 2.5 * BUILD_CELL, y: 3.5 * BUILD_CELL }; // the avatar in cell (2, 3)
  const row = (): GameState => put(put(put(rich(), 3, 3), 4, 3), 5, 3);

  it('owner 3 Dec: every tier (also steel with Sweep on) breaks ONLY the hit block: one block_break, one set of drops', () => {
    const s = row();
    for (const tier of ['hand', 'copper', 'iron', 'steel'] as const) {
      // dirt is 2 hits by hand (WG10 follow-up): a first hit may only crack it
      const first = sweepHitBlock(s, hotelId(s), 3, 3, 1000, 0, zero, from, { tier, sweep: true });
      const res = first.ok && first.kind === 'cracked' ? sweepHitBlock(first.state, hotelId(s), 3, 3, 1000 + BLOCK_HIT_COOLDOWN_MS, 1000, zero, from, { tier, sweep: true }) : first;
      if (!res.ok || res.kind !== 'broken') throw new Error(`not broken: ${tier}`);
      expect(res.swept, tier).toBeFalsy();
      expect(blockInCell(room(res.state), 3, 3)).toBeNull();
      for (const c of [4, 5]) expect(blockInCell(room(res.state), c, 3), `${tier} ${c}`).not.toBeNull();
      expect(res.state.ledger.filter((e) => e.reason === 'block_break').length - s.ledger.filter((e) => e.reason === 'block_break').length).toBe(1);
      // drops per block, no multiplier: rng 0 = block + seed for the one dirt
      expect(res.state.player.materials.dirt).toBe(s.player.materials.dirt! + 1);
      expect(res.state.player.materials.dirt_seed).toBe(s.player.materials.dirt_seed! + 1);
    }
  });

  it('a plant beside the hit block is untouched; a refused hit changes nothing', () => {
    const s = row();
    const planted = plantSeed(s, hotelId(s), 4, 3, 'dirt_seed', 20, free);
    if (!planted.ok) throw new Error(planted.problem);
    const res = sweepHitBlock(planted.state, hotelId(s), 3, 3, 1000, 0, zero, from, { tier: 'steel', sweep: true });
    expect(res.ok && res.swept).toBeFalsy();
    expect(blockInCell(room(res.ok ? res.state : s), 4, 3)).not.toBeNull();
    expect(sweepHitBlock(s, hotelId(s), 3, 3, 1000, 990, zero, from, { tier: 'steel', sweep: true })).toEqual({ ok: false, problem: 'cooldown' });
  });

  it('a hard block cracks per swing; each tier needs fewer swings than the one before (stone)', () => {
    const swingsToBreak = (tier: 'hand' | 'copper' | 'iron' | 'steel'): number => {
      let s = applyChange(giveBasicTools(createNewPlayer(undefined, 0)), { reason: 'debug', materials: { stone: 2 } }, 0)!;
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
    expect(swingsToBreak('iron')).toBe(toolHardness(getBlockType('stone').hardness, 'iron'));
    expect(swingsToBreak('steel')).toBe(toolHardness(getBlockType('stone').hardness, 'steel'));
    expect(swingsToBreak('steel')).toBeLessThanOrEqual(swingsToBreak('iron'));
    expect(swingsToBreak('iron')).toBeLessThanOrEqual(swingsToBreak('copper'));
  });

  it('the ghost preview shows no extra outlines for any tier (one block per swing)', () => {
    const s = row();
    for (const tier of ['hand', 'copper', 'iron', 'steel'] as const) for (const on of [true, false]) expect(roomSweepPreview(room(s), 3, 3, from, tier, on, 99)).toEqual([]);
  });
});

