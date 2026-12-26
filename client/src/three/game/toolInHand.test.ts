import { describe, expect, it, vi } from 'vitest';
import { HAND_KIT, type ToolKit } from '@pixel-hotel/shared';
import type { HeldId } from '../people/look3d.ts';
import { toolInHand } from './toolInHand.ts';

const kit: ToolKit = { pickaxe: 'iron', axe: 'copper', shovel: 'copper' };

describe('WG10 tool in hand', () => {
  it('picks the tool of the block family; the fist shows nothing', () => {
    expect(toolInHand('dirt', kit)).toBe('shovel');
    expect(toolInHand('grass', kit)).toBe('shovel');
    expect(toolInHand('t:stone', kit)).toBe('pickaxe');
    expect(toolInHand('planks', kit)).toBe('axe');
    expect(toolInHand('obsidian', kit)).toBe('pickaxe');
    expect(toolInHand('stone', HAND_KIT)).toBeNull();
    expect(toolInHand('air', kit)).toBeNull();
  });
  it('swings a held starter only on matching room or island blocks, keeping forged tools first', () => {
    expect(toolInHand('t:stone', HAND_KIT, 'pickaxe')).toBe('pickaxe');
    expect(toolInHand('copper_plate', HAND_KIT, 'pickaxe')).toBe('pickaxe');
    expect(toolInHand('planks', HAND_KIT, 'axe')).toBe('axe');
    expect(toolInHand('glass', HAND_KIT, 'axe')).toBe('axe');
    expect(toolInHand('stone', HAND_KIT, 'axe')).toBeNull();
    expect(toolInHand('planks', HAND_KIT, 'pickaxe')).toBeNull();
    expect(toolInHand('grass', HAND_KIT, 'pickaxe')).toBeNull();
    expect(toolInHand('stone', HAND_KIT, 'rod')).toBeNull();
    expect(toolInHand('glass', { ...HAND_KIT, pickaxe: 'iron' }, 'axe')).toBe('pickaxe');
  });
});
