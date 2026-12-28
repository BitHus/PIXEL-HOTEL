// OLD SAVES AS THEY REALLY WERE (28 Dec): each text in oldSaves.fixture.json was written by the code of its own version (a new game of that
// day), so a list that did not exist yet is really missing. Tests that build an old save from today's new player cannot see that: saves 13
// to 39 were refused as damaged while those were green (returnOrphanWorks read TavernState.works, which exists from SAVE 75 on).
import { describe, expect, it } from 'vitest';
import old from './oldSaves.fixture.json';
import { readSave, toSaveText } from './save.ts';

interface OldState {
  tavern: Record<string, unknown>;
  items: { uid: number; typeId: string; roomId: number | null; x: number; y: number; facing: string; onItemUid: number | null }[];
  player: { name: string; materials: Record<string, number> };
  nextUid: number;
}
const saves = (old as unknown as { version: number; savedAt: number; state: OldState }[]).map((f) => [f.version, f] as const);
const load = (file: unknown) => {
  const r = readSave(JSON.stringify(file));
  if (!r.ok) throw new Error(`refused: ${r.problem}`);
  return r;
};

describe('a real save of an old version', () => {
  it.each(saves)('version %i opens, with nothing dropped, and stays the same after saving', (_v, file) => {
    expect(file.state.tavern).not.toHaveProperty('works');
    const r = load(file);
    expect(r.dropped).toBe(0);
    expect(r.state.tavern.works).toEqual([]);
    expect(r.state.player.name).toBe(file.state.player.name);
    for (const [id, n] of Object.entries(file.state.player.materials)) expect(r.state.player.materials[id as never] ?? 0, id).toBeGreaterThanOrEqual(n);
    const again = readSave(toSaveText(r.state, 5));
    expect(again.ok && again.state).toEqual(r.state);
  });
  it.each(saves.filter(([v]) => v >= 35))('version %i with a keg rack and batches in progress keeps them', (_v, file) => {
    const s = JSON.parse(JSON.stringify(file.state)) as OldState;
    const uid = (type: string): number => s.items.find((i) => i.typeId === type)!.uid;
    const rack = s.nextUid++;
    s.items.push({ uid: rack, typeId: 'keg_rack', roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null, ownerId: 1 } as never);
    Object.assign(s.tavern, {
      brews: [{ barrelUid: uid('brewing_barrel'), drink: 'root_ale', readyAt: 123_456 }],
      cooks: [{ stoveUid: uid('stove'), food: 'roasted_turnip', qty: 2, readyAt: 77_000 }],
      casks: [{ rackUid: rack, slot: 0, drink: 'root_ale', mugs: 7, startedAt: 1000 }],
    });
    const t = load({ ...file, state: s }).state.tavern;
    expect(t.brews).toMatchObject([{ drink: 'root_ale', readyAt: 123_456 }]);
    expect(t.cooks).toMatchObject([{ food: 'roasted_turnip', qty: 2, readyAt: 77_000 }]);
    expect(t.casks).toMatchObject([{ rackUid: rack, drink: 'root_ale', mugs: 7 }]);
  });
});
