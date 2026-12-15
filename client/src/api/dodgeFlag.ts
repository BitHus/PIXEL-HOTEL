// L7 DODGE ENEMIES flag for this page (the carnivalFlag pattern): the config kill switch DODGE_ENEMIES_ENABLED (on since D11) or the trial
// switch in the address, ?dodge=1 (on) / ?dodge=0 (off). Read ONCE; no Settings row yet, no save field. With it on, a NEW crypt run
// gets Ash Bowmen, Laser Sentinels and a laser room (shared dungeon/dodgeSpawn.ts); a run already going keeps what it started with.
// ?tells=slow = the accessibility 'slower telegraphs' option (config TELEGRAPH_SLOW_MULT) for the runs started on this page.
import { dodgeEnemiesOnOf } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: { on: boolean; slow: boolean } | null = null;

function read(): { on: boolean; slow: boolean } {
  if (cached === null) {
    let q: string | null = null;
    let tells: string | null = null;
    try {
      const params = new URLSearchParams(pageSearch());
      q = params?.get('dodge') ?? null;
      tells = params?.get('tells') ?? null;
    } catch {
      q = null;
    }
    cached = { on: dodgeEnemiesOnOf(q), slow: tells === 'slow' };
  }
  return cached;
}

/** What startRun gets: false = a run as always; else the flag with the slow option. */
export function dodgeRunOption(): false | { slow: boolean } {
  const f = read();
  return f.on ? { slow: f.slow } : false;
}

/** Tests only: forget the cached read (or set one). */
export function setDodgeFlagForTest(v: { on: boolean; slow: boolean } | null): void {
  cached = v;
}
