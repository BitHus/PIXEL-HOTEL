// The doll at work in the drawn close looks (stove, brewing corner, forge): the player's own skin and shirt, an apron over it. No hair, no brows.
import { ell, ink, mix, ramp, rbox, shape, type Pen } from './ink.ts';

export interface Worker { skin: string; shirt: string }
export type Mood = 'busy' | 'glad' | 'startled';
/** The doll behind its work, seen to the waist at y 566; `hand` = where its fist holds the tool (the fist itself is drawn over the tool: fist()). */
export function workDoll(g: Pen, who: Worker, mood: Mood, t: number, hand: readonly [number, number], apron = '#eeeef0'): void {
  const { skin, shirt } = who;
  const line = '#57331d';
  const glad = mood === 'glad';
  g.save();
  g.translate(262, 566 + (glad && t ? -Math.abs(Math.sin(t * 6)) * 7 : Math.sin(t * 1.8) * 2));
  ink(g, shape('M-74 40 V-86 C-74 -136 -46 -154 -8 -154 H14 C52 -154 78 -136 78 -86 V40 Z'), ramp(g, -74, 0, 78, 0, [[0, mix(shirt, '#2a1a10', 0.18)], [0.35, mix(shirt, '#ffffff', 0.12)], [1, mix(shirt, '#2a1a10', 0.24)]]), 6, line);
  // The apron.
  ink(g, shape('M-46 40 V-92 C-46 -104 -38 -110 -28 -110 H34 C44 -110 52 -104 52 -92 V40 Z'), apron, 5, line);
  ink(g, shape('M-34 -110 C-34 -134 -26 -150 -22 -154 M40 -110 C40 -134 32 -150 28 -154'), null, 9, mix(apron, '#3a3036', 0.16));
  const head = shape('M-32 -350 H38 C84 -350 108 -326 108 -280 V-226 C108 -182 84 -160 38 -160 H-32 C-78 -160 -102 -182 -102 -226 V-280 C-102 -326 -78 -350 -32 -350 Z');
  ink(g, head, ramp(g, 0, -350, 0, -160, [[0, mix(skin, '#ffffff', 0.25)], [0.4, skin], [1, mix(skin, '#8a4a22', 0.24)]]), 6, line);
  g.fillStyle = 'rgba(255,255,255,.3)';
  g.fill(ell(-30, -334, 44, 8));
  for (const ex of [16, 72]) {
    if (glad) ink(g, shape(`M${ex - 15} -236 Q${ex} -260 ${ex + 15} -236`), null, 9, '#1b1412');
    else if (mood === 'startled') {
      ink(g, ell(ex, -248, 16, 17), '#1b1412', 0);
      ink(g, ell(ex - 5, -255, 5), '#fff', 0);
    } else if (t && t % 4.1 < 0.12) ink(g, shape(`M${ex - 9} -240 H${ex + 9}`), null, 8, '#1b1412');
    else ink(g, rbox(ex - 9, -266, 18, 40, 9), '#1b1412', 0);
  }
  g.restore();
  // The arm to the spoon.
  const [hx, hy] = hand;
  const arm = new Path2D(`M306 452 Q${(306 + hx) / 2} ${Math.max(452, hy) + 34} ${hx - 12} ${hy + 4}`);
  ink(g, arm, null, 58, line);
  ink(g, arm, null, 46, shirt);
}
export function fist(g: Pen, who: Worker, x: number, y: number): void {
  ink(g, ell(x, y, 31, 29), who.skin, 6, '#57331d');
}
