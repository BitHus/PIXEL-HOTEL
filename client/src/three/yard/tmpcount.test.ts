import { it } from 'vitest';
import { bake } from '../square/squareBake.ts';
import { planYard, type YardRoom } from './yardPlan.ts';
import { yardPieces } from './yard3d.ts';
const hall = (w: number) => (c: number, r: number): boolean => c >= 0 && r >= 0 && c < w && (r >= 6 || c >= w - 8);
const ROOMS: [string, YardRoom][] = [['tavern 1', { theme: 'village', w: 18, h: 16, doorX: 9, inside: hall(18) }], ['tavern 3', { theme: 'village', w: 26, h: 20, doorX: 13, inside: hall(26) }], ['room 1', { theme: 'garden', w: 18, h: 12, doorX: 9, inside: () => true }], ['room 3', { theme: 'garden', w: 26, h: 18, doorX: 13, inside: () => true }]];
it('count', () => {
  for (const [n, room] of ROOMS) for (const snow of [true, false]) {
    const c: Record<string, number> = {}; let t = 0;
    for (const g of yardPieces(planYard(room), room, { snow, season: snow ? 'winter' : 'summer' }).children) { const b = bake(g); const k = g.name.split(' ')[0]! + (g.name.startsWith('home Yard far') ? ' far' : ''); const v = ((b.solid?.getAttribute('position').count ?? 0) + (b.glow?.getAttribute('position').count ?? 0)) / 3; c[k] = (c[k] ?? 0) + v; t += v; }
    console.info(n, snow, t, JSON.stringify(c));
  }
});
it('homes', () => {
  const room = ROOMS[0]![1]; const c: Record<string, number[]> = {};
  for (const snow of [true, false]) for (const g of yardPieces(planYard(room), room, { snow, season: snow ? 'winter' : 'summer' }).children) { const b = bake(g); (c[g.name] ??= []).push(((b.solid?.getAttribute('position').count ?? 0) + (b.glow?.getAttribute('position').count ?? 0)) / 3); }
  console.info('HOMES ' + JSON.stringify(c));
});
