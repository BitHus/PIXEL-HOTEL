import { describe, expect, it } from 'vitest';
import { MIDWINTER_END_MS, MIDWINTER_START_MS, SAVE_VERSION } from '../config.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { readSave, toSaveText } from '../save.ts';
import { claimMidwinter, midwinterView, type MidwinterProgress } from './midwinter.ts';
import { openMidwinterChest } from './midwinterChest.ts';

const AT = MIDWINTER_START_MS + 1000;
const at = (p: Partial<MidwinterProgress>): GameState => ({ ...createNewPlayer(undefined, 0), events: { midwinter: { served: 5, lit: [0, 1, 2], boughs: 1, claimed: false, ...p } } });

describe('the event chest (Midwinter)', () => {
  it('waits only once all three tasks are done', () => {
    for (const p of [{ served: 4 }, { lit: [0, 1] }, { boughs: 0 }]) {
      expect(midwinterView(at(p), AT).chest).toBe('later');
      expect(openMidwinterChest(at(p), seededRng(1), AT)).toBeNull();
    }
    expect(midwinterView(at({}), AT).chest).toBe('waits');
  });

  it('one gold chest an event: useful things and always one festival piece, no money, never twice', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const s = at({});
      const r = openMidwinterChest(s, seededRng(seed), AT)!;
      expect(r.opened).toMatchObject({ source: 'event_chest', tier: 'gold' });
      expect(r.opened.loot.filter((l) => l.kind === 'decor')).toHaveLength(1);
      expect(r.state.player.wallet).toEqual(s.player.wallet);
      expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: 'surprise event_chest gold' });
      expect(midwinterView(r.state, AT).chest).toBe('opened');
      expect(openMidwinterChest(r.state, seededRng(seed), AT)).toBeNull();
    }
  });

  it('is apart from the fixed reward, and still waits after the event and for who took the reward before', () => {
    const claimed = claimMidwinter(at({}), AT)!;
    expect(midwinterView(claimed, AT).chest).toBe('waits');
    const opened = openMidwinterChest(at({}), seededRng(1), MIDWINTER_END_MS + 9e9)!;
    expect(claimMidwinter(opened.state, AT)).not.toBeNull();
  });

  it('no SAVE bump: an opened chest stays opened after a reload', () => {
    const text = toSaveText(openMidwinterChest(at({}), seededRng(1), AT)!.state, AT);
    const back = readSave(text);
    if (!back.ok) throw new Error('save');
    expect(JSON.parse(text).version).toBe(SAVE_VERSION);
    expect(midwinterView(back.state, AT).chest).toBe('opened');
  });
});
