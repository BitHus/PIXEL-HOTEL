import { describe, expect, it } from 'vitest';
import { APPROVED_WALLET_HOUR } from './balanceFaucets.ts';
import { DOG_DIG_GAP_MS, DOG_DIGS_PER_DAY, DOG_PRICE } from './config.ts';
import { adoptDog, DOG_CORNER, DOG_FINDS, dogCornerFront, dogDig, dogOf, type DogPlace, dogView, renameDog, withDogCorner } from './dog.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { rankOf } from './ranks.ts';
import { seededRng } from './rng.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { STALLS, squareArrival, squareGrid, squarePath, squareScene, squareTavernArrival, stallFront } from './square.ts';
import { folkStops } from './squareLife.ts';
import { stageStep } from './staging.ts';

const DAY = 86_400_000;
const NOW = 20_000 * DAY + 5;
/** A staged save with this renown and purse. */
const at = (renown: number, gems = 1000): GameState => {
  const s = createNewPlayer(undefined, 0);
  return { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems } }, tavern: { ...s.tavern, renown } };
};
const need = stageStep('dog').renown;
const withDog = (): GameState => {
  const r = adoptDog(at(need), 'Honey', NOW, true);
  if ('problem' in r) throw new Error(r.problem);
  return r.state;
};

describe('the dog', () => {
  it('waits at the square from its renown step on; an older save (nothing staged) finds it at once', () => {
    expect(dogView(at(need - 1), NOW, true).corner).toBe(false);
    expect(dogView(at(need), NOW, true)).toEqual({ corner: true, name: null, price: DOG_PRICE, canDig: false });
    const old = at(0);
    const { staged: _s, ...player } = old.player;
    expect(dogView({ ...old, player }, NOW, true).corner).toBe(true);
  });
  it('is adopted once, for gems through the ledger, under a good name', () => {
    const s = at(need, DOG_PRICE);
    expect(adoptDog(at(need - 1), 'Honey', NOW, true)).toEqual({ problem: 'locked' });
    expect(adoptDog(s, '  ', NOW, true)).toEqual({ problem: 'name' });
    expect(adoptDog(s, 'Bad<name>', NOW, true)).toEqual({ problem: 'name' });
    expect(adoptDog(at(need, DOG_PRICE - 1), 'Honey', NOW, true)).toEqual({ problem: 'gems' });
    const r = adoptDog(s, '  Old   Bean ', NOW, true);
    if ('problem' in r) throw new Error(r.problem);
    expect(r.name).toBe('Old Bean');
    expect(r.state.player.wallet.gems).toBe(0);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'dog', gemsDelta: -DOG_PRICE });
    expect(adoptDog(r.state, 'Two', NOW, true)).toEqual({ problem: 'have' });
    expect(dogOf(renameDog(r.state, 'Barley')!.player)!.name).toBe('Barley');
    expect(renameDog(r.state, '!')).toBeNull();
    expect(renameDog(s, 'Barley')).toBeNull();
  });
  it('digs up one common thing, a few a day with a pause between, never money', () => {
    let s = withDog();
    const purse = s.player.wallet;
    const rng = seededRng(3);
    let t = NOW;
    for (let i = 0; i < DOG_DIGS_PER_DAY; i++) {
      const before = s;
      const r = dogDig(s, 'woods', t, rng)!;
      expect(r.state.player.materials[r.item]).toBe((before.player.materials[r.item] ?? 0) + 1);
      expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'dog', materials: { [r.item]: 1 } });
      s = r.state;
      expect(dogDig(s, 'woods', t + DOG_DIG_GAP_MS - 1, rng)).toBeNull();
      t += DOG_DIG_GAP_MS;
    }
    expect(s.player.wallet).toEqual(purse);
    expect(dogDig(s, 'land', t, rng)).toBeNull(); // enough for today
    expect(dogDig(s, 'land', t + DAY, rng)).not.toBeNull();
    expect(dogDig(s, 'land', t - 3 * DAY, rng)).not.toBeNull(); // a clock that ran back does not lock it
    expect(dogDig(at(need), 'woods', NOW, rng)).toBeNull(); // no dog
    expect(dogDig(withDog(), 'moon' as DogPlace, NOW, rng)).toBeNull();
  });
  it('finds only common, cheap things: a whole day is worth less than a twentieth of an hour of play', () => {
    const items = Object.values(DOG_FINDS).flat();
    for (const id of items) expect(rankOf(id), id).toBe('common');
    const dearest = Math.max(...items.map((id) => getMaterialType(id).baseValue));
    expect(dearest * DOG_DIGS_PER_DAY).toBeLessThan(APPROVED_WALLET_HOUR.new * 0.05);
  });
  it('costs half an hour to an hour of play', () => {
    for (const h of [APPROVED_WALLET_HOUR.new, APPROVED_WALLET_HOUR.level3]) {
      expect(DOG_PRICE / h).toBeGreaterThan(0.4);
      expect(DOG_PRICE / h).toBeLessThan(0.75);
    }
  });
  it('SAVE 78 -> 79: an older save gets an empty place for the dog and keeps everything else; the dog survives a save and load', () => {
    const now = createNewPlayer(undefined, 0);
    const { dog: _d, ...player } = now.player;
    const old = { ...now, player };
    expect(MIGRATIONS[78]!(old)).toEqual(now);
    const s = withDog();
    expect(readSave(toSaveText(s, NOW))).toMatchObject({ state: { player: { dog: s.player.dog, wallet: s.player.wallet } } });
  });
  it('a damaged record keeps the dog', () => {
    expect(dogOf({ dog: { name: 7, digs: 'x' } as never })).toMatchObject({ digs: 0, day: 0, at: 0 });
    expect(dogOf({ dog: undefined as never })).toBeNull();
  });
  it("Maud's corner stands on free ground: you reach it from the gate and your tavern, and nothing else is shut off", () => {
    const bare = squareScene();
    const scene = withDogCorner(bare, true);
    expect(withDogCorner(bare, false)).toBe(bare);
    const was = squareGrid(bare);
    const grid = squareGrid(scene);
    for (let r = DOG_CORNER.row; r < DOG_CORNER.row + DOG_CORNER.d; r++)
      for (let c = DOG_CORNER.col; c < DOG_CORNER.col + DOG_CORNER.w; c++) {
        expect(was.blocked[r * was.cols + c], `${c},${r}`).toBe(false);
        expect(grid.blocked[r * grid.cols + c], `${c},${r}`).toBe(true);
      }
    for (const from of [squareArrival(), squareTavernArrival()]) {
      const to = [dogCornerFront(), ...STALLS.map((s) => stallFront(s.id)!), ...folkStops().map((s) => s.at)];
      for (const p of to) expect(squarePath(scene, from, p, grid), JSON.stringify(p)).not.toBeNull();
    }
  });
});
