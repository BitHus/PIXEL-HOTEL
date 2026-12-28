import { describe, expect, it } from 'vitest';
import { bookProgress } from './book.ts';
import { bestOfLines } from './bookCounts.ts';
import { otherFoesLine } from './bookFoes.ts';
import { finishRun, startRun } from './dungeon/bank.ts';
import { enemyTypeOf, step } from './dungeon/step.ts';
import { B, enemyAt, testRun } from './dungeon/testRun.ts';
import { createNewPlayer } from './newPlayer.ts';
import { addSeen, enemyKey, isSeen, seenCount } from './seen.ts';

const at = { x: 3 * B + 16, y: 3 * B + 16 };

describe('the Book counts the foe you saw', () => {
  it.each([['ink_spirit', 'laser_sentinel', 'skeleton'], ['bite_book', 'slime', 'slime'], ['bite_book', 'bat', 'bat']] as const)('%s that pays as a %s: its own kill, the other foe stays as it was', (kind, paysAs, table) => {
    const foe = { ...enemyAt(1, at.x + 24, at.y, kind), hp: 1, paysAs };
    expect(enemyTypeOf(foe), 'the loot stays').toBe(table);
    let r = testRun({ at, enemies: [foe] });
    for (let i = 0; i < 10 && r.enemies.length > 0; i++) r = step(r, i === 0 ? [{ t: 'click_enemy', id: 1 }] : [], 100, () => 0.999);
    expect(r.enemies).toHaveLength(0);
    const { state, run } = startRun(createNewPlayer(undefined, 1), 5, 1);
    const { seen } = finishRun(state, { ...run, status: 'left', kills: r.kills, met: r.met }, 2)!.player;
    expect(seenCount(seen, enemyKey(kind))).toBe(1);
    expect(isSeen(seen, enemyKey(table))).toBe(false);
  });

  it('one line names them; no percent of the Enemies tab moves; the most killed foe may be one of them', () => {
    expect(otherFoesLine(addSeen({}, enemyKey('slime'), 4, 1))).toBeNull();
    let seen = addSeen(addSeen({}, enemyKey('ink_spirit'), 3, 1), enemyKey('bite_book'), 0, 1);
    expect(otherFoesLine(seen)).toBe('Other foes killed: Biting Book 0, Ink Spirit 3.');
    expect(bookProgress(seen, 'enemies').found).toBe(0);
    seen = addSeen(seen, enemyKey('skeleton'), 2, 1);
    expect(bestOfLines({ seen }, 'enemies')).toEqual(['Most killed: Ink Spirit (3)']);
  });
});
