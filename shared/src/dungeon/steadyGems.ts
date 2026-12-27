import { GEMS } from '../config.ts';

/**
 * For tests only. The mine's layout gates compare the ore gems of two kinds of floor; that ratio does not depend on the chance of a gem.
 * At the live chance (1 ore in 5) a short bot run holds too few piles and the ratio is noise, so these gates play with the chance they
 * were written for (0.6), with the same bounds. What the live chance pays an hour has its own gate in balance.test.ts.
 */
export function withSteadyGems<T>(play: () => T): T {
  const rock = GEMS.rock as { chance: number };
  const live = rock.chance;
  rock.chance = 0.6;
  try {
    return play();
  } finally {
    rock.chance = live;
  }
}
