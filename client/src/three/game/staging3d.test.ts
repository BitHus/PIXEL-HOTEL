// T13C-4 (tester 13 Dec C): a New card that hid for a panel came back beside the NEXT guide step at once (it skipped the step's quiet time).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAGE_CARD_GUIDE_QUIET_MS, STAGE_LADDER, stageCardNow, stageStep } from '@pixel-hotel/shared';
import { holdsStepQuiet, waitsForWorlds } from './staging3d.ts';

describe('T13C-4 New card vs the guide step', () => {
  const base = { now: 100_000, lastAt: null, guideOn: true, served: 6, orderWaiting: false, busy: false };
  const may = (showing: boolean, hidden: boolean, ageMs: number): boolean =>
    stageCardNow({ ...base, ...(holdsStepQuiet(showing, hidden) ? { guideStepAgeMs: ageMs } : {}) });

  it('a card waiting off screen (it hid for the barrel panel) comes back only after the new step had its quiet time', () => {
    expect(may(true, true, 500)).toBe(false);
    expect(may(true, true, STAGE_CARD_GUIDE_QUIET_MS)).toBe(true);
  });
  it('a new card waits too; a card on screen never vanishes because the step moved on', () => {
    expect(may(false, true, 500)).toBe(false);
    expect(may(true, false, 500)).toBe(true);
  });
});

describe('T14-3 a New card that says Open Worlds waits for the Worlds disc', () => {
  it('the crypt, the mine and the park wait while the guide hides Worlds; the land (garden door, FH-B) and the board do not', () => {
    expect(waitsForWorlds(stageStep('land').how, false)).toBe(false);
    for (const id of ['crypt', 'mine', 'lake'] as const) {
      expect(waitsForWorlds(stageStep(id).how, false)).toBe(true);
      expect(waitsForWorlds(stageStep(id).how, true)).toBe(false);
    }
    expect(waitsForWorlds(stageStep('commissions').how, false)).toBe(false);
  });
});

/** FH-B: the labels the client really has, read from its source: the one Menu's tiles and the Travel map's pins. */
function clientNames(): { tiles: Set<string>; pins: Set<string> } {
  const root = new URL('../', import.meta.url);
  const tiles = new Set<string>(['Settings']);
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
    const text = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8');
    for (const m of text.matchAll(/addToMenu\([^,]+,\s*'([^']+)'/g)) tiles.add(m[1]!);
  }
  const map = readFileSync(new URL('./travelMap3d.ts', import.meta.url), 'utf8');
  const pins = new Set<string>([...map.matchAll(/name: '([^']+)'/g)].map((m) => m[1]!));
  return { tiles, pins };
}

describe('FH-B: a New card never names a button or pin that is not there', () => {
  const { tiles, pins } = clientNames();
  it('every "Menu, then X" / "Menu, X" names a real Menu tile, every "Worlds and pick X" a real Travel pin', () => {
    expect(tiles.has('Board') && tiles.has('Wardrobe') && pins.has('Your land')).toBe(true);
    for (const st of STAGE_LADDER) {
      for (const m of st.how.matchAll(/Menu, (?:then )?([A-Z][a-z]+)/g)) expect(tiles.has(m[1]!), `${st.id}: Menu tile ${m[1]}`).toBe(true);
      for (const m of st.how.matchAll(/Worlds(?:, World tab,|\. On the World tab,)? (?:and )?pick ((?:The |Your |Mine |Town )?[A-Za-z]+)/g)) expect(pins.has(m[1]!), `${st.id}: pin ${m[1]}`).toBe(true);
    }
  });
  it('keeps the first trip to one route and a short first action', () => {
    for (const id of ['lake', 'crypt', 'mine'] as const) {
      const { how } = stageStep(id);
      expect(how).toMatch(/^Open Worlds\. On the World tab, pick /);
      expect(how.length).toBeLessThanOrEqual(90);
    }
    expect(stageStep('mine').how).not.toContain('Hold pickaxe');
    expect(stageStep('lake').how).toContain('Tap water to cast.');
  });
  it('no card asks for a thing the game dropped: prices (owner 13 Dec L21) or the Avatar tile for clothes (the Wardrobe has them)', () => {
    for (const st of STAGE_LADDER) expect(`${st.line} ${st.how}`, st.id).not.toMatch(/\bprices?\b/i);
    expect(stageStep('tailor').how).toMatch(/Wardrobe/);
  });
  it('the land card names the garden door (the land door is on for everyone), never Worlds', () => {
    expect(stageStep('land').how).toMatch(/garden door/);
    expect(stageStep('land').how).not.toMatch(/Worlds/);
  });
});
