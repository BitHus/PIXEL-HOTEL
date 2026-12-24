// THE WEATHER BEHIND THE DRAWINGS (24 Dec): the sky of the tap's window, the kitchen's window and the pond follows the hour and the snow of the
// town. Calm steps, no glow: only a lit window is warm. Pure; the game says which one it is (game/outsideNow.ts).
import { dice, ell, ink, inside, ramp, type Pen } from './ink.ts';

export type Hours = 'day' | 'dawn' | 'dusk' | 'night';
export interface Outside { hours: Hours; snow: boolean }
export const FAIR: Outside = { hours: 'day', snow: false };

/** The part of the day at a local hour (0..24). */
export function hoursAt(hour: number): Hours {
  const h = ((hour % 24) + 24) % 24;
  return h < 5.5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk';
}
interface Row { sky: readonly [string, string, string]; /** Laid over what stands outside. */ shade: string | null; far: string; near: string }
export const SKY: Record<Hours, Row> = {
  day: { sky: ['#7fa6c4', '#aec7d6', '#d5dfe2'], shade: null, far: '#93aeb0', near: '#7b9a83' },
  dawn: { sky: ['#8c9fc4', '#bfbcd3', '#e2d3d6'], shade: 'rgba(104,98,150,.12)', far: '#a3aabb', near: '#85988f' },
  dusk: { sky: ['#5f649f', '#9786b4', '#cfabb6'], shade: 'rgba(58,52,112,.27)', far: '#8a86a8', near: '#6d7f85' },
  night: { sky: ['#17234a', '#293a66', '#455781'], shade: 'rgba(14,24,66,.52)', far: '#3d5075', near: '#33496a' },
};
/** A small window's view: sky, two bushes, stars or snow. (x, y, w, h) = the glass; the caller clips and draws the lead. */
export function view(g: Pen, x: number, y: number, w: number, h: number, o: Outside): void {
  const row = SKY[o.hours];
  g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, row.sky[0]], [0.6, row.sky[1]], [1, row.sky[2]]]);
  g.fillRect(x, y, w, h);
  const r = dice(23);
  if (o.hours === 'night') for (let i = 0; i < 9; i++) ink(g, ell(x + r() * w, y + r() * h * 0.62, 2.6), '#dfe6f4', 0);
  for (const [dx, dy, s, tone] of [[0.2, 1, 0.4, row.near], [0.62, 1.08, 0.3, row.near], [0.95, 0.94, 0.38, row.near]] as const) {
    g.fillStyle = tone;
    g.fill(ell(x + w * dx, y + h * dy, w * s, h * s * 0.7));
    if (o.snow) {
      const p = ell(x + w * dx, y + h * dy, w * s, h * s * 0.7);
      inside(g, p, () => {
        g.fillStyle = o.hours === 'night' ? '#a9b7d3' : '#eef3f6';
        g.fill(ell(x + w * dx, y + h * (dy - s * 0.44), w * s, h * s * 0.42));
      });
    }
  }
  if (o.snow) for (let i = 0; i < 16; i++) ink(g, ell(x + r() * w, y + r() * h, 3.2), 'rgba(255,255,255,.85)', 0);
}
