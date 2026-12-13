// GW-1 (13 Dec): measures how close tavern guests come to each other (body overlap). `npx tsx tools/guestOverlap.ts`
// Runs the real new-game tavern (and the legacy test tavern with the long table) with the door line on, the player serving every few
// seconds, and reports, per kind of moment, how many ticks two bodies were closer than GUEST_BODY_PX and the closest distance.
import { GUEST_BODY_PX } from '../shared/src/config.ts';
import { SHOP_TICK_MS } from '../shared/src/config.ts';
import type { GameState } from '../shared/src/gameState.ts';
import { stepTavern } from '../shared/src/guests.ts';
import { applyChange } from '../shared/src/ledger.ts';
import { createNewPlayer } from '../shared/src/newPlayer.ts';
import { seededRng } from '../shared/src/rng.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from '../shared/src/tavernTest.ts';
import type { Guest } from '../shared/src/tavern.ts';

const MIN = 60_000;
const where = (g: Guest): string => (g.path.length > 0 ? `walk:${g.phase}` : g.phase);

function measure(name: string, start: GameState, seeds: number[], minutes: number, opts: { doorLine: boolean; bar: boolean }): void {
  const hits = new Map<string, { ticks: number; min: number }>();
  let pairTicks = 0;
  let closest = Infinity;
  const sample: string[] = [];
  for (const seed of seeds) {
    let s = applyChange(start, { reason: 'debug', materials: { root_ale: 400, glowcap_tonic: 400 } }, 0)!;
    s = { ...s, tavern: { ...s.tavern, renown: 400 } };
    const rng = seededRng(seed);
    for (let t = SHOP_TICK_MS; t <= minutes * MIN; t += SHOP_TICK_MS) {
      const w = { ...tavernWorld(s, true), doorLine: opts.doorLine, barGuests: opts.bar };
      s = stepTavern(s, w, SHOP_TICK_MS, rng, t).state;
      if (t % 3000 === 0) s = tidy(serveAll(refillTaps(s, t), seededRng(t)), t);
      const gs = s.tavern.guests;
      for (let i = 0; i < gs.length; i++)
        for (let j = i + 1; j < gs.length; j++) {
          const a = gs[i]!;
          const b = gs[j]!;
          if (a.seated && b.seated) continue;
          pairTicks++;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d >= GUEST_BODY_PX) continue;
          closest = Math.min(closest, d);
          const key = [where(a), where(b)].sort().join(' + ');
          const h = hits.get(key) ?? { ticks: 0, min: Infinity };
          h.ticks++;
          h.min = Math.min(h.min, d);
          hits.set(key, h);
          if (d < 12 && sample.length < 6) sample.push(`seed ${seed} t ${(t / 1000).toFixed(1)}s ${a.id}(${where(a)} ${a.x.toFixed(0)},${a.y.toFixed(0)}) ${b.id}(${where(b)} ${b.x.toFixed(0)},${b.y.toFixed(0)}) d ${d.toFixed(1)}`);
        }
    }
  }
  const total = [...hits.values()].reduce((a, h) => a + h.ticks, 0);
  console.log(`\n== ${name}: ${seeds.length} runs x ${minutes} min; pair ticks ${pairTicks}; overlapping (< ${GUEST_BODY_PX} px) ${total} (${((total / Math.max(1, pairTicks)) * 100).toFixed(2)}%), closest ${closest === Infinity ? '-' : closest.toFixed(1)} px`);
  for (const [k, h] of [...hits.entries()].sort((a, b) => b[1].ticks - a[1].ticks)) console.log(`  ${k.padEnd(40)} ${String(h.ticks).padStart(6)} ticks, min ${h.min.toFixed(1)} px`);
  for (const l of sample) console.log(`  e.g. ${l}`);
}

const runs = Number(process.argv[2] ?? 8);
const minutes = Number(process.argv[3] ?? 20);
const seeds = Array.from({ length: runs }, (_v, k) => k + 1);
measure('new game tavern, door line on', createNewPlayer(undefined, 0), seeds, minutes, { doorLine: true, bar: false });
measure('legacy tavern + long table, door line on', withLongTable(withAle()), seeds, minutes, { doorLine: true, bar: false });
measure('legacy tavern + long table, bar guests on', withLongTable(withAle()), seeds, minutes, { doorLine: true, bar: true });
