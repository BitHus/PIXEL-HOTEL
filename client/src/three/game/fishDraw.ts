// THE FISHING BOX (owner 24 Dec, sheet v2-vis): the pond with the angler, and under it ONE oak box with brass corners. The meter is in the box: a
// window of water with the fish and the green catch frame, a glass tube that fills, and the reel crank you hold. Waiting, bite, reeling, caught
// and got away are states of the same picture. Drawn in code (drawn/ink.ts) in the units of the sheet (1024 wide). LOOK ONLY: the rules are
// shared/src/fishing.ts, the touch targets and the words are the fishing bar's own (ui/fishBar.ts), laid over this drawing (fishDraw.css).
import { FAIR, SKY, type Outside } from '../drawn/sky.ts';
import { boards, brass, bubbles, dice, ell, ink, inside, mix, ramp, rbox, rivet, shape, sheet, Still, wood, type Pen } from '../drawn/ink.ts';

export interface FishLook {
  phase: 'wait' | 'bite' | 'reel' | 'done';
  nibble: boolean;
  /** All 0..1 along the window; null = no fish on the line. */
  reel: { fish: number; box: number; size: number; fill: number } | null;
  /** The rank colour (null = common). */
  rank: string | null;
  /** A chest on the line: its colour. */
  chest: string | null;
  tension: number;
  catching: boolean;
  /** The crank is held. */
  held: boolean;
  /** 'find' = what came up is no fish. */
  end: 'caught' | 'find' | 'away' | null;
  angler: { skin: string; shirt: string; legs: string };
  out?: Outside;
}

const LINE = '#48301f';
const [LEFT, RIGHT] = [-900, 1924];
const ALL = RIGHT - LEFT;
/** The parts of the box that the bar's own touch targets lie on: [x, y, w, h]. */
export const WINDOW = [100, 968, 534, 206] as const;
export const TUBE = [160, 1228, 432, 94] as const;
export const REEL = { x: 806, y: 1156, r: 138 } as const;
/** The box's top edge and foot. */
const TOP = 842;
const FOOT = 1420;
const HORIZON = 130;

export interface FishPlace {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Px per unit, and the unit at the picture's top. */
  k: number;
  ux: number;
  uy: number;
  full: boolean;
}
/** Where the picture lies: the whole screen of a phone with the box over the thumb's place, a framed picture on a wide screen. Pure. */
export function fishPlace(w: number, h: number): FishPlace {
  if (w < 700) {
    const k = Math.min(w, 480) / 1024;
    const foot = h - Math.max(44, Math.min(96, h * 0.11));
    return { x: 0, y: 0, w, h, k, ux: 512 - w / k / 2, uy: FOOT - foot / k, full: true };
  }
  const th = Math.round(Math.max(220, Math.min(660, h - 130)));
  const tw = Math.round(Math.max(230, th * 0.6));
  const k = tw / 1024;
  return { x: Math.round(Math.min(w - tw - 90, w * 0.72 - tw / 2)), y: Math.round((h - th) / 2 + 14), w: tw, h: th, k, ux: 0, uy: 1500 - th / k, full: false };
}

const landed = (k: FishLook): boolean => k.end === 'caught' || k.end === 'find';
const ease = (a: number, b: number, dt: number, speed: number): number => a + (b - a) * Math.min(1, dt * speed);

const crown = (g: Pen, tone: string, list: readonly (readonly [number, number, number])[]): void => {
  g.fillStyle = tone;
  const p = new Path2D();
  for (const [x, y, r] of list) {
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, Math.PI * 2);
  }
  g.fill(p, 'nonzero');
};

/** What stands on the far bank: sky, woods, two houses, trees, bushes, stones. */
function bank(g: Pen, top: number, o: Outside): void {
  const row = SKY[o.hours];
  const dark = o.hours === 'night' || o.hours === 'dusk';
  g.fillStyle = ramp(g, 0, Math.max(top, -900), 0, HORIZON, [[0, row.sky[0]], [0.6, row.sky[1]], [1, row.sky[2]]]);
  g.fillRect(LEFT, top, ALL, HORIZON - top + 40);
  const r = dice(41);
  if (o.hours === 'night') for (let i = 0; i < 70; i++) ink(g, ell(LEFT + r() * ALL, HORIZON - 160 - r() * 620, 2 + r() * 2.4), 'rgba(224,232,248,.85)', 0);
  // Clouds: a soft body with a lit back.
  const cloudy = o.hours === 'night' ? ['rgba(90,108,150,.5)', 'rgba(120,138,178,.4)'] : ['rgba(214,226,234,.85)', 'rgba(250,252,252,.9)'];
  for (const [x, y, s] of [[210, -210, 1], [760, -290, 1.3], [560, -112, 0.7], [-260, -300, 1.2], [1330, -190, 1.1]] as const) {
    const puffs = [[-84, 6, 26], [-46, -10, 36], [0, -22, 46], [50, -8, 36], [88, 8, 24]] as const;
    inside(g, new Path2D(`M${x - 160 * s} ${y - 90 * s} H${x + 160 * s} V${y + 16 * s} H${x - 160 * s} Z`), () => {
      crown(g, cloudy[0]!, puffs.map(([a, b, c]) => [x + a * s, y + b * s, c * s] as const));
      crown(g, cloudy[1]!, puffs.map(([a, b, c]) => [x + (a - 5) * s, y + (b - 9) * s, c * 0.76 * s] as const));
    });
  }
  const snowy = o.hours === 'night' ? '#c3cde2' : '#f1f5f7';
  // Two rows of woods, each with a lit side.
  for (const [tone, n, y, size] of [[row.far, 34, HORIZON - 34, 58], [row.near, 30, HORIZON - 8, 48]] as const) {
    const list = Array.from({ length: n }, (_, i) => [LEFT + i * (ALL / n) + r() * 26, y - r() * 34, size * (0.8 + r() * 0.5)] as const);
    crown(g, tone, list);
    crown(g, mix(tone, o.snow ? '#ffffff' : '#e8f0d8', o.snow ? 0.55 : 0.16), list.map(([x, yy, q]) => [x - q * 0.18, yy - q * 0.3, q * 0.6] as const));
  }
  g.fillStyle = ramp(g, 0, HORIZON - 40, 0, HORIZON + 30, [[0, 'rgba(255,255,255,0)'], [1, dark ? 'rgba(160,170,205,.16)' : 'rgba(255,255,255,.3)']]);
  g.fillRect(LEFT, HORIZON - 60, ALL, 90);
  // The grass bank.
  const grass = o.snow ? ['#f4f7f8', '#cfdbe2', '#93a7b2'] : ['#93b074', '#7a9a5f', '#58754b'];
  g.fillStyle = ramp(g, 0, HORIZON - 4, 0, HORIZON + 30, [[0, grass[0]!], [1, grass[1]!]]);
  g.fillRect(LEFT, HORIZON - 4, ALL, 34);
  // Two houses.
  const house = (x: number, y: number, s: number): void => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    const line = '#5c4a40';
    ink(g, shape('M52 -104 V-150 H78 V-90 Z'), ramp(g, 52, 0, 78, 0, [[0, '#ab998c'], [1, '#7a695f']]), 4, line);
    ink(g, shape('M-78 0 V-66 L0 -132 L78 -66 V0 Z'), ramp(g, -78, 0, 78, 0, [[0, '#e2dbd0'], [0.55, '#cfc6b9'], [1, '#aca297']]), 4, line);
    g.fillStyle = 'rgba(70,52,44,.3)';
    g.fill(shape('M-76 -52 L78 -52 V-40 H-76 Z'));
    const roof = shape('M-96 -52 L-6 -140 H8 L98 -52 L84 -44 H-82 Z');
    ink(g, roof, ramp(g, 0, -140, 0, -44, [[0, '#b36a5b'], [1, '#8a463d']]), 0);
    inside(g, roof, () => {
      g.strokeStyle = 'rgba(70,30,26,.4)';
      g.lineWidth = 3;
      g.stroke(shape('M-100 -66 H100 M-90 -84 H90 M-70 -102 H70 M-50 -120 H50 M-60 -44 V-66 M-20 -44 V-66 M20 -44 V-66 M60 -44 V-66 M-40 -66 V-84 M0 -66 V-84 M40 -66 V-84 M-20 -84 V-102 M20 -84 V-102'));
      g.fillStyle = 'rgba(40,16,14,.2)';
      g.fill(shape('M8 -140 L98 -52 L84 -44 H30 Z'));
      if (o.snow) ink(g, shape('M-110 -52 L-6 -154 H8 L112 -52 L78 -66 L52 -58 L20 -76 L-14 -62 L-46 -74 L-74 -58 Z'), snowy, 0);
    });
    ink(g, roof, null, 4, line);
    const lit = dark ? '#ecca82' : '#93b3c4';
    ink(g, rbox(-46, -38, 28, 30, 3), lit, 4, line);
    ink(g, shape('M-32 -38 V-8 M-46 -24 H-18'), null, 3, line);
    ink(g, rbox(16, -38, 30, 38, 3), '#7a5a45', 4, line);
    ink(g, ell(39, -18, 2.6), '#d9b25a', 0);
    g.restore();
  };
  house(700, HORIZON + 10, 0.8);
  house(890, HORIZON + 14, 1.2);
  const tree = (x: number, y: number, s: number, tone: string): void => {
    ink(g, shape(`M${x - 17 * s} ${y} C${x - 9 * s} ${y - 30 * s} ${x - 9 * s} ${y - 90 * s} ${x - 9 * s} ${y - 130 * s} H${x + 9 * s} C${x + 9 * s} ${y - 90 * s} ${x + 9 * s} ${y - 30 * s} ${x + 17 * s} ${y} Z`), ramp(g, x - 14 * s, 0, x + 14 * s, 0, [[0, '#8d705a'], [1, '#57432f']]), 4, '#4a3a2e');
    const list = [[-56, -138, 44], [56, -134, 42], [-30, -186, 46], [34, -188, 44], [0, -146, 56], [2, -222, 36], [-70, -168, 26], [70, -166, 24]] as const;
    crown(g, '#34502f', list.map(([a, b, c]) => [x + a * s, y + b * s, (c + 5) * s] as const));
    crown(g, mix(tone, '#26402a', 0.3), list.map(([a, b, c]) => [x + a * s, y + b * s, c * s] as const));
    crown(g, tone, list.map(([a, b, c]) => [x + (a - 6) * s, y + (b - 8) * s, c * 0.82 * s] as const));
    if (!o.snow) return crown(g, mix(tone, '#f0f6d8', 0.26), list.map(([a, b, c]) => [x + (a - 13) * s, y + (b - 19) * s, c * 0.5 * s] as const));
    // Snow lies as one cap on the crown, scalloped along its foot.
    const all = new Path2D();
    for (const [a, b, c] of list) all.addPath(ell(x + a * s, y + b * s, c * s));
    inside(g, all, () => crown(g, snowy, [[-74, -200, 26], [-44, -222, 40], [2, -248, 44], [46, -222, 38], [78, -196, 24]].map(([a, b, c]) => [x + a! * s, y + b! * s, c! * s] as const)));
  };
  tree(84, HORIZON + 14, 1.25, '#6f9660');
  tree(-90, HORIZON + 14, 1.5, '#648a58');
  tree(1090, HORIZON + 14, 1.4, '#6f9660');
  // Bushes and stones along the water.
  for (const [x, s] of [[352, 1], [590, 0.8], [806, 0.9], [990, 1.1], [-240, 1.2], [1260, 1.1]] as const) {
    const list = [[-34, -6, 22], [-8, -18, 28], [24, -8, 24]] as const;
    crown(g, '#3d5a3a', list.map(([a, b, c]) => [x + a * s, HORIZON + 26 + b * s, (c + 3.5) * s] as const));
    crown(g, '#67895a', list.map(([a, b, c]) => [x + a * s, HORIZON + 26 + b * s, c * s] as const));
    crown(g, o.snow ? snowy : '#86a672', list.map(([a, b, c]) => [x + (a - 5) * s, HORIZON + 18 + b * s, c * 0.6 * s] as const));
  }
  g.fillStyle = ramp(g, 0, HORIZON + 24, 0, HORIZON + 36, [[0, grass[2]!], [1, mix(grass[2]!, '#1e3038', 0.45)]]);
  g.fillRect(LEFT, HORIZON + 24, ALL, 12);
  for (const [x, w] of [[270, 56], [326, 34], [470, 44], [736, 62], [784, 38], [1130, 50], [-160, 60]] as const) {
    const p = shape(`M${x - w / 2} ${HORIZON + 40} C${x - w / 2} ${HORIZON + 40 - w * 0.62} ${x + w / 2} ${HORIZON + 40 - w * 0.62} ${x + w / 2} ${HORIZON + 40} Z`);
    ink(g, p, ramp(g, 0, HORIZON + 6, 0, HORIZON + 40, [[0, o.snow ? '#f1f5f7' : '#b9b6b0'], [1, '#7c7a78']]), 4, '#56534f');
  }
  if (row.shade) {
    g.fillStyle = ramp(g, 0, HORIZON - 520, 0, HORIZON - 250, [[0, row.shade.replace(/[\d.]+\)$/, '0)')], [1, row.shade]]);
    g.fillRect(LEFT, HORIZON - 520, ALL, 562);
    if (o.hours === 'night') for (const [x, y, s] of [[700, HORIZON + 10, 0.8], [890, HORIZON + 14, 1.2]] as const) ink(g, rbox(x - 46 * s, y - 38 * s, 28 * s, 30 * s, 3), '#ecca82', 3, '#3a2f2c');
  }
}

/** The pond under the bank: the bank lies in it upside down, broken by the ripples; light far away, deep close by. */
function pond(g: Pen, top: number, o: Outside): void {
  bank(g, top, o);
  const at = HORIZON + 38;
  const m = g.getTransform();
  const y0 = Math.round(m.f + m.d * at);
  const c = g.canvas;
  const tall = Math.min(Math.round(m.d * 330), c.height - y0, y0);
  const night = o.hours === 'night';
  g.fillStyle = ramp(g, 0, at, 0, TOP + 30, night ? [[0, '#3c5478'], [0.4, '#263d63'], [1, '#16284a']] : o.hours === 'dusk' ? [[0, '#8f8fb0'], [0.35, '#5c7099'], [1, '#2f4a72']] : o.snow ? [[0, '#a9c3cf'], [0.35, '#6b9bb0'], [1, '#3a6c86']] : [[0, '#93bcc8'], [0.35, '#5b95ae'], [1, '#2c6684']]);
  g.fillRect(LEFT, at, ALL, 1500);
  if (tall > 4) {
    const step = Math.max(1, Math.round(m.d * 5));
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < tall; i += step) {
      const v = i / tall;
      g.globalAlpha = 0.6 * (1 - v) ** 1.25;
      const dx = Math.sin(i * 0.33) * (1 + 7 * v) * m.a * 1.3;
      g.drawImage(c, 0, Math.max(0, y0 - Math.round((i + step) * 1.12)), c.width, step, dx, y0 + i, c.width, step);
    }
    g.restore();
  }
  // Ripples: a dark hollow under every light back, small far away, wide close by.
  const r = dice(53);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const v = r();
    const y = at + 10 + v * v * 660;
    const x = LEFT + r() * ALL;
    const n = 20 + v * 92;
    g.lineWidth = 2 + v * 3.4;
    for (const [dy, tone] of [[3 + v * 3, 'rgba(22,62,88,.24)'], [0, night ? 'rgba(170,192,230,.26)' : 'rgba(236,247,250,.46)']] as const) {
      g.strokeStyle = tone;
      g.beginPath();
      g.moveTo(x, y + dy);
      g.quadraticCurveTo(x + n / 2, y + dy - 3 - v * 4, x + n, y + dy);
      g.stroke();
    }
  }
  g.fillStyle = 'rgba(20,48,60,.35)';
  g.fillRect(LEFT, at - 3, ALL, 5);
  // Lily pads (none in the snow).
  if (!o.snow) for (const [x, y, s, turn, flower] of [[560, 330, 0.8, 0, 0], [470, 392, 1, 1, 1], [930, 380, 0.9, 1, 0]] as const) {
    g.save();
    g.translate(x, y);
    g.scale(turn ? -s : s, s);
    g.fillStyle = 'rgba(14,48,68,.36)';
    g.fill(ell(4, 11, 60, 20));
    const p = shape('M10 0 L56 -9 C60 12 30 22 0 22 C-34 22 -58 12 -58 0 C-58 -14 -32 -22 0 -22 C22 -22 42 -18 50 -14 Z');
    ink(g, p, ramp(g, 0, -22, 0, 22, [[0, '#94b872'], [1, '#5c8249']]), 4, '#38562f');
    ink(g, shape('M8 0 L-40 -4 M8 0 L-26 13 M8 0 L-18 -14 M8 0 L14 17'), null, 2.5, 'rgba(56,86,47,.6)');
    if (flower) for (const [a, b] of [[-26, -10], [-14, -18], [-2, -10], [-14, -6]] as const) ink(g, ell(a, b, 9, 8), '#f3e6ea', 3, '#a88792');
    g.restore();
  }
  if (SKY[o.hours].shade) {
    g.fillStyle = night ? 'rgba(14,24,66,.16)' : 'rgba(58,52,112,.1)';
    g.fillRect(LEFT, at, ALL, 1500);
  }
}

/** The jetty the angler stands on, with the reeds beside it. */
function jetty(g: Pen, o: Outside): void {
  const reeds = (x: number, y: number, s: number): void => {
    for (const [dx, h, lean] of [[-46, 150, -46], [-24, 210, -26], [0, 250, 8], [22, 200, 34], [44, 140, 58], [-10, 170, -56]] as const)
      ink(g, shape(`M${x + dx * s - 9 * s} ${y} Q${x + dx * s} ${y - h * 0.6 * s} ${x + (dx + lean) * s} ${y - h * s} Q${x + (dx + 12) * s} ${y - h * 0.5 * s} ${x + (dx + 9) * s} ${y} Z`), ramp(g, 0, y - h * s, 0, y, [[0, o.snow ? '#dfe6d6' : dx % 4 ? '#9ab76c' : '#86a55c'], [0.5, dx % 4 ? '#7d9c55' : '#6b8a4a'], [1, '#48683a']]), 4, '#35502c');
  };
  reeds(-12, 560, 1.15);
  reeds(1010, TOP + 40, 1.25);
  const post = (x: number, y: number, w: number, h: number): void => {
    const p = shape(`M${x} ${y} V${y + h} H${x + w} V${y} Z`);
    inside(g, p, () => {
      wood(g, x, y, w, h, '#836551', 61, true);
      g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, 'rgba(255,240,222,.05)'], [0.28, 'rgba(255,240,222,.3)'], [0.55, 'rgba(30,18,12,0)'], [1, 'rgba(30,18,12,.5)']]);
      g.fillRect(x, y, w, h);
    });
    ink(g, p, null, 5, LINE);
    ink(g, ell(x + w / 2, y, w / 2, 13), o.snow ? '#eef3f6' : '#b8977d', 5, LINE);
    if (!o.snow) ink(g, ell(x + w / 2, y, w / 4, 6), null, 2.5, 'rgba(72,48,31,.6)');
  };
  g.fillStyle = 'rgba(20,50,70,.35)';
  g.fill(shape('M-400 690 H560 L590 860 H-400 Z'));
  post(20, 640, 60, 120);
  const deck = shape(`M${LEFT} 690 H500 L548 900 H${LEFT} Z`);
  inside(g, deck, () => {
    for (const [y, h, s] of [[690, 42, 71], [732, 54, 72], [786, 114, 73]] as const) {
      wood(g, LEFT, y, 1500, h, '#a3846b', s);
      g.fillStyle = 'rgba(40,26,18,.5)';
      g.fillRect(LEFT, y - 2, 1500, 5);
      g.fillStyle = 'rgba(255,240,222,.4)';
      g.fillRect(LEFT, y + 3, 1500, 5);
      g.fillStyle = ramp(g, 0, y + h - 20, 0, y + h, [[0, 'rgba(40,26,18,0)'], [1, 'rgba(40,26,18,.34)']]);
      g.fillRect(LEFT, y + h - 20, 1500, 20);
    }
    if (o.snow) for (const [x, y, rx, ry] of [[-10, 704, 130, 14], [360, 708, 90, 12], [120, 754, 60, 9], [430, 806, 110, 13]] as const) ink(g, ell(x, y, rx, ry), '#f1f5f7', 0);
  });
  ink(g, deck, null, 5, LINE);
  for (const [x, y] of [[60, 712], [448, 712], [40, 760], [462, 760]] as const) ink(g, ell(x, y, 7, 5), '#7f7a74', 3, LINE);
  post(486, 700, 74, 180);
}

/** The box, without what moves in it. */
function box(g: Pen, bottom: number): void {
  boards(g, LEFT, TOP + 40, ALL, Math.max(700, bottom - TOP), 178, '#75533d', 81);
  g.fillStyle = 'rgba(30,18,12,.4)';
  g.fill(rbox(22, 1330, 984, 104, 22));
  for (const x of [78, 832]) ink(g, rbox(x, 1376, 116, 44, 8), '#6b4d3a', 5, LINE);
  // The lid seen from above, the front with its raised frame round a sunken board.
  const lid = shape(`M122 ${TOP} H902 L990 894 V930 H36 V894 Z`);
  inside(g, lid, () => {
    wood(g, 30, TOP - 4, 970, 52, '#b1865f', 82);
    g.fillStyle = ramp(g, 0, TOP, 0, 890, [[0, 'rgba(40,24,14,.34)'], [0.5, 'rgba(255,240,222,.12)'], [1, 'rgba(255,240,222,.3)']]);
    g.fillRect(30, TOP - 4, 970, 52);
    wood(g, 30, 886, 970, 50, '#8d5f41', 83);
    g.fillStyle = 'rgba(255,240,222,.6)';
    g.fillRect(30, 885, 970, 6);
    g.fillStyle = 'rgba(30,18,12,.32)';
    g.fillRect(30, 918, 970, 16);
  });
  ink(g, lid, null, 6);
  const front = rbox(36, 926, 954, 464, 10);
  inside(g, front, () => {
    wood(g, 36, 920, 954, 480, '#83553a', 84);
    for (const y of [1036, 1152, 1268]) {
      g.fillStyle = 'rgba(34,18,10,.5)';
      g.fillRect(36, y, 954, 5);
      g.fillStyle = 'rgba(255,236,214,.2)';
      g.fillRect(36, y + 5, 954, 4);
    }
    // The board lies deeper than the frame: shade under the top rail and beside the left post, light at the foot.
    g.fillStyle = ramp(g, 0, 926, 0, 1010, [[0, 'rgba(26,14,8,.62)'], [1, 'rgba(26,14,8,0)']]);
    g.fillRect(36, 926, 954, 84);
    g.fillStyle = ramp(g, 76, 0, 130, 0, [[0, 'rgba(26,14,8,.5)'], [1, 'rgba(26,14,8,0)']]);
    g.fillRect(76, 926, 54, 464);
    g.fillStyle = ramp(g, 890, 0, 950, 0, [[0, 'rgba(26,14,8,0)'], [1, 'rgba(26,14,8,.34)']]);
    g.fillRect(890, 926, 60, 464);
    for (const [x, y, w, h, down] of [[36, 920, 40, 480, true], [950, 920, 40, 480, true], [36, 1350, 954, 44, false]] as const) {
      wood(g, x, y, w, h, '#9b6c4b', 85, down);
      g.fillStyle = 'rgba(255,240,222,.42)';
      g.fillRect(x + (down ? 3 : 0), y + (down ? 0 : 3), down ? 6 : w, down ? h : 6);
      g.fillStyle = 'rgba(34,18,10,.36)';
      g.fillRect(down ? x + w - 10 : x, down ? y : y + h - 12, down ? 10 : w, down ? h : 12);
      g.strokeStyle = 'rgba(40,22,12,.8)';
      g.lineWidth = 4;
      g.strokeRect(x, y, w, h);
    }
  });
  ink(g, front, null, 6);
  for (const [x, y, sx, sy] of [[34, 884, 1, 1], [992, 884, -1, 1], [34, 1392, 1, -1], [992, 1392, -1, -1]] as const) {
    g.save();
    g.translate(x, y);
    g.scale(sx, sy);
    brass(g, shape('M8 0 H88 Q96 0 96 8 V30 Q96 40 86 44 Q52 58 46 90 Q44 98 36 98 H8 Q0 98 0 90 V8 Q0 0 8 0 Z'), 0, 0, 96, 98, 5);
    rivet(g, 36, 40, 13);
    g.restore();
  }
  // Window and tube: their brass, and the dark behind the glass.
  const [wx, wy, ww, wh] = WINDOW;
  g.fillStyle = 'rgba(24,12,6,.42)';
  g.fill(rbox(wx - 24, wy - 10, ww + 56, wh + 48, 54));
  brass(g, rbox(wx - 18, wy - 18, ww + 36, wh + 36, 50), wx - 18, wy - 18, ww + 36, wh + 36, 6);
  ink(g, rbox(wx, wy, ww, wh, 34), '#23566f', 5);
  const [tx, ty, tw, th] = TUBE;
  g.fillStyle = 'rgba(30,18,12,.35)';
  g.fill(rbox(tx - 54, ty + 4, tw + 110, th + 14, 24));
  ink(g, rbox(tx - 8, ty - 4, tw + 16, th + 8, 10), '#4a3d36', 6);
  for (const x of [tx - 52, tx + tw - 2]) {
    brass(g, rbox(x, ty - 12, 54, th + 24, 14), x, ty - 12, 54, th + 24, 5);
    rivet(g, x + 27, ty + th / 2, 12);
  }
  // The reel's plate.
  const { x, y, r } = REEL;
  g.fillStyle = 'rgba(30,18,12,.4)';
  g.fill(ell(x + 4, y + 14, r + 6, r + 4));
  brass(g, ell(x, y + 6, r, r), x - r, y - r, r * 2, r * 2 + 8, 6);
  // Turned metal: the light runs round it in rays.
  const plate = ell(x, y, r - 10, r - 10);
  const rays = g.createConicGradient(-2.4, x, y);
  for (const [a, tone] of [[0, '#fbe68e'], [0.1, '#e0ad36'], [0.24, '#b9801c'], [0.36, '#e9bd4a'], [0.47, '#c48c22'], [0.6, '#a0690f'], [0.72, '#d29a2b'], [0.86, '#f3ce5e'], [1, '#fbe68e']] as const) rays.addColorStop(a, tone);
  ink(g, plate, rays, 4);
  inside(g, plate, () => {
    for (let q = 70; q < r - 14; q += 9) ink(g, ell(x, y, q, q), null, 1.6, 'rgba(110,62,8,.2)');
    ink(g, ell(x + 3, y + 3, r - 13, r - 13), null, 6, 'rgba(255,250,214,.55)');
  });
  ink(g, ell(x + 2, y + 3, 66), 'rgba(80,42,6,.45)', 0);
  for (let i = 0; i < 6; i++) rivet(g, x + Math.cos((i / 6) * Math.PI * 2 + 0.52) * 92, y + Math.sin((i / 6) * Math.PI * 2 + 0.52) * 92, 11);
  inside(g, ell(x, y, 60), () => wood(g, x - 60, y - 60, 120, 120, '#75492f', 88));
  g.fillStyle = 'rgba(24,12,6,.35)';
  g.fill(shape(`M${x - 60} ${y} A60 60 0 0 1 ${x + 60} ${y} A72 60 0 0 0 ${x - 60} ${y} Z`));
  ink(g, ell(x, y, 60), null, 5);
}

/** A round little fish, nose to the right, about 130 long. */
function fishShape(g: Pen, wag: number, tone = '#e07f38'): void {
  const line = mix(tone, '#2a1208', 0.68);
  const dark = mix(tone, '#7a2408', 0.35);
  g.save();
  g.translate(-44, 0);
  g.scale(1 - 0.28 * Math.abs(wag), 1);
  ink(g, shape('M6 0 C-10 -8 -24 -30 -40 -30 C-34 -14 -34 14 -40 30 C-24 30 -10 8 6 0 Z'), dark, 5, line);
  g.restore();
  ink(g, shape(`M-14 -26 C-4 -50 24 -46 28 -22 Z`), dark, 5, line);
  const body = shape('M-50 0 C-32 -34 30 -42 62 -6 Q68 0 62 6 C30 38 -32 32 -50 0 Z');
  ink(g, body, ramp(g, 0, -32, 0, 32, [[0, mix(tone, '#ffffff', 0.18)], [0.5, tone], [1, dark]]), 0);
  inside(g, body, () => {
    g.fillStyle = mix(tone, '#fff4e0', 0.55);
    g.fill(shape('M-46 8 C-20 20 30 26 60 4 L60 40 H-46 Z'));
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.fill(ell(12, -21, 34, 6));
    g.strokeStyle = dark;
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) g.stroke(shape(`M${-24 + i * 15} -14 q9 8 0 16 M${-31 + i * 15} 4 q9 8 0 16`));
  });
  ink(g, body, null, 5, line);
  ink(g, shape(`M4 12 C-8 ${22 + wag * 5} -12 34 -4 36 C8 34 16 22 14 14 Z`), mix(tone, '#ffffff', 0.12), 4, line);
  ink(g, ell(44, -7, 6.5, 8.5), '#1b1412', 0);
  ink(g, ell(42, -10, 2.4), '#fff', 0);
}
function chestShape(g: Pen, tone: string): void {
  ink(g, rbox(-42, -8, 84, 42, 6), '#7f5a42', 6);
  ink(g, shape('M-46 -6 V-14 C-46 -42 46 -42 46 -14 V-6 Z'), '#946e53', 6);
  for (const x of [-34, 22]) ink(g, rbox(x, -36, 13, 70, 3), tone, 4);
  ink(g, rbox(-11, -14, 22, 24, 4), tone, 4);
}
/** Something in a knot of waterweed: the card says what it is. */
function find(g: Pen): void {
  ink(g, rbox(-38, -30, 76, 62, 26), '#8d7763', 6);
  ink(g, shape('M-40 -8 C-20 6 18 -22 40 -10 L38 6 C16 -6 -18 22 -40 8 Z M-14 -30 C-24 -6 6 8 -8 32 L8 32 C22 6 -8 -8 2 -30 Z'), '#6b8f58', 5);
  ink(g, shape('M12 28 C20 44 14 56 26 64 M-16 30 C-18 44 -28 48 -24 62'), null, 9, '#4e7044');
}
const drop = (g: Pen, x: number, y: number, r: number): void => ink(g, ell(x, y, r * 0.85, r), '#eef7fa', 3, '#5d8ea4');

export class FishDrawing {
  readonly canvas = document.createElement('canvas');
  private readonly far = new Still();
  private readonly near = new Still();
  private last = 0;
  /** The crank's turn, the rod's bend, the fish's way and tail, the frame's green, seconds since the cast, the bite, the end. */
  private turn = -0.9;
  private spin = 0;
  private bend = 0.12;
  private bendV = 0;
  private face = 1;
  private fishAt = -1;
  private wag = 0;
  private green = 0;
  private cast = 0;
  private bite = 0;
  private over = 0;
  private fill = 0;

  /** A new cast. */
  reset(): void {
    this.turn = -0.9;
    this.spin = this.bendV = this.green = this.cast = this.bite = this.over = this.fill = 0;
    this.bend = 0.12;
    this.face = 1;
    this.fishAt = -1;
  }

  draw(k: FishLook, at: Pick<FishPlace, 'w' | 'h' | 'k' | 'ux' | 'uy'>, now: number, still = false): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    this.step(k, dt, still);
    const where = `${at.k}|${at.ux}|${at.uy}`;
    const out = k.out ?? FAIR;
    this.far.lay(g, `${where}|${out.hours}${out.snow}`, (p) => {
      pond(p, at.uy - 10, out);
      jetty(p, out);
    });
    this.scene(g, k, t);
    this.near.lay(g, where, (p) => box(p, at.uy + at.h / at.k));
    this.window(g, k, t);
    this.tube(g, k, t);
    this.crank(g, k);
  }

  private step(k: FishLook, dt: number, still: boolean): void {
    this.cast = still ? 9 : this.cast + dt;
    this.bite = k.phase === 'bite' || k.phase === 'reel' ? this.bite + dt : 0;
    this.over = k.end ? this.over + dt : 0;
    const want = k.end === 'away' ? 0.04 : landed(k) ? 0.3 : k.phase === 'reel' ? 0.62 + 0.38 * k.tension : k.phase === 'bite' ? 0.42 : k.nibble ? 0.2 : 0.12;
    if (still) this.bend = want;
    else {
      this.bendV += ((want - this.bend) * 130 - this.bendV * 11) * dt;
      this.bend += this.bendV * dt;
    }
    this.spin = ease(this.spin, k.held && k.phase === 'reel' ? 8.5 : 0, dt, 9);
    if (!still) this.turn += this.spin * dt;
    this.green = ease(this.green, k.catching ? 1 : 0, dt, 12);
    if (k.reel) {
      const v = this.fishAt < 0 ? 0 : k.reel.fish - this.fishAt;
      if (Math.abs(v) > 0.0004) this.face = ease(this.face, v > 0 ? 1 : -1, dt, 14);
      this.wag += dt * (7 + Math.min(1, Math.abs(v) * 60) * 16);
      this.fishAt = k.reel.fish;
      this.fill = k.reel.fill;
    } else if (landed(k)) this.fill = 1;
    else if (k.end === 'away') this.fill = ease(this.fill, 0, dt, 5);
    else this.fill = 0;
  }

  /** The angler, the rod and the line, the float and the splashes. */
  private scene(g: Pen, k: FishLook, t: number): void {
    const pull = k.reel ? (k.reel.fish - 0.5) * 210 + Math.sin(t * 13) * 5 : 0;
    const lean = landed(k) ? -0.05 : k.phase === 'reel' ? -0.12 - 0.14 * k.tension : k.phase === 'bite' ? -0.03 : 0.02;
    const [fx, fy] = [226, 800];
    const S = 1.42;
    // The hands and the rod: a bent stick from the fists to its tip.
    const hx = fx + (118 * Math.cos(lean) - -128 * Math.sin(lean)) * S;
    const hy = fy + (118 * Math.sin(lean) + -128 * Math.cos(lean)) * S;
    const swing = this.cast < 0.36 ? Math.sin((this.cast / 0.36) * Math.PI) * 0.75 : 0;
    const a0 = -1.02 - swing;
    const b = Math.max(0, this.bend);
    const rod: [number, number][] = [];
    let [rx, ry] = [hx - Math.cos(a0) * 46, hy - Math.sin(a0) * 46];
    const N = 16;
    for (let i = 0; i <= N; i++) {
      rod.push([rx, ry]);
      const v = i / N;
      const a = a0 + b * 2.25 * v * v;
      rx += Math.cos(a) * 34;
      ry += Math.sin(a) * 34;
    }
    const tip = rod[N]!;
    // Float and line.
    const land = Math.min(1, Math.max(0, (this.cast - 0.22) / 0.5));
    const spotX = 760 + pull;
    const under = k.phase === 'bite' ? Math.min(1, this.bite * 9) * 34 : k.nibble ? Math.max(0, Math.sin(t * 9)) * 13 : 0;
    const spotY = 560 + Math.sin(t * 1.9) * 4;
    const bx = tip[0] + (spotX - tip[0]) * land;
    const by = tip[1] + (spotY - tip[1]) * land - Math.sin(land * Math.PI) * 120;
    const wet = land >= 1 && k.end === null;
    if (wet) {
      g.strokeStyle = 'rgba(236,247,251,.75)';
      const busy = k.phase === 'reel' || k.phase === 'bite';
      for (let i = 0; i < 3; i++) {
        const v = (t * (busy ? 0.9 : 0.35) + i / 3) % 1;
        g.globalAlpha = (1 - v) * (busy ? 1 : 0.6);
        g.lineWidth = 5 - 2 * v;
        g.stroke(ell(spotX, 566, 34 + v * (busy ? 130 : 76), 9 + v * (busy ? 34 : 20)));
      }
      g.globalAlpha = 1;
    }
    if (wet && k.phase !== 'reel') {
      inside(g, shape('M0 -900 H2000 V570 H0 Z'), () => {
        g.save();
        g.translate(spotX, spotY + under);
        g.rotate(Math.sin(t * 1.7) * 0.07);
        ink(g, shape('M0 -34 V-64'), null, 8, '#efe7da');
        ink(g, ell(0, -8, 23, 27), '#f1ece2', 5);
        inside(g, ell(0, -8, 23, 27), () => {
          g.fillStyle = '#c93f3a';
          g.fillRect(-30, -40, 60, 32);
        });
        ink(g, ell(0, -8, 23, 27), null, 5);
        ink(g, ell(-8, -20, 5, 6), 'rgba(255,255,255,.8)', 0);
        g.restore();
      });
    } else if (land < 1) ink(g, ell(bx, by, 15), '#c93f3a', 5);
    // The line: taut in the reel, a soft hang before, loose when it got away.
    if (!(landed(k) && this.over > 0.5)) {
      const loose = k.end === 'away';
      const ex = loose ? tip[0] + 60 + Math.sin(t * 5) * 16 : bx;
      const ey = loose ? tip[1] + 190 : by + (k.phase === 'reel' ? 10 : -58 + under);
      const sag = k.phase === 'reel' ? Math.sin(t * 40) * 3 * k.tension : loose ? 60 : 70;
      const path = new Path2D();
      path.moveTo(tip[0], tip[1]);
      path.quadraticCurveTo((tip[0] + ex) / 2 - sag * 0.2, (tip[1] + ey) / 2 + sag, ex, ey);
      ink(g, path, null, 8, 'rgba(38,50,60,.5)');
      ink(g, path, null, 4, k.tension > 0.65 ? '#ffb1a4' : '#fbfaf5');
    }
    if (wet && k.phase === 'reel') {
      // The splash where the line goes in.
      const s = 1 + 0.16 * Math.sin(t * 17);
      g.save();
      g.translate(spotX, 566);
      g.scale(s, s);
      ink(g, shape('M-46 0 C-58 -14 -52 -30 -44 -34 C-40 -20 -30 -16 -22 -14 C-22 -34 -8 -46 2 -56 C2 -36 8 -26 14 -16 C24 -22 36 -34 44 -36 C46 -20 44 -10 48 0 C24 12 -22 12 -46 0 Z'), '#eef7fa', 5, '#5d8ea4');
      g.restore();
      for (let i = 0; i < 5; i++) {
        const v = (t * 1.6 + i / 5) % 1;
        drop(g, spotX + (i - 2) * (26 + 22 * v), 540 - 210 * v * (1 - v) * (0.7 + 0.14 * (i % 3)), 10 - 5 * v);
      }
    }
    if (k.phase === 'bite' && !k.end) {
      // The bite: a splash ring and one clear mark over the float.
      for (let i = 0; i < 7; i++) {
        const v = Math.min(1, this.bite * 1.7);
        if (v < 1) drop(g, spotX + Math.cos((i / 6) * Math.PI) * 100 * v, 556 - Math.sin((i / 6) * Math.PI) * 50 * v - 170 * v * (1 - v), 13 * (1 - v * 0.5));
      }
      const pop = t === 0 ? 1 : 1 + 0.08 * Math.sin(t * 12);
      g.save();
      g.translate(spotX, 412);
      g.scale(pop, pop);
      ink(g, shape('M-18 44 L0 74 L18 44 Z'), '#fdfbf4', 6);
      ink(g, ell(0, 0, 58), '#fdfbf4', 6);
      g.fillStyle = '#fdfbf4';
      g.fillRect(-14, 40, 28, 14);
      ink(g, rbox(-9, -36, 18, 44, 9), '#c93f3a', 4);
      ink(g, ell(0, 26, 10), '#c93f3a', 4);
      g.restore();
    }
    this.doll(g, k, t, fx, fy, S, lean);
    this.rod(g, rod);
    // Fists over the rod.
    for (const o of [-16, 30]) ink(g, ell(hx + Math.cos(a0) * o, hy + Math.sin(a0) * o, 25, 23), k.angler.skin, 6, '#57331d');
    if (k.end) this.ending(g, k, hx, hy);
  }

  private rod(g: Pen, p: readonly (readonly [number, number])[]): void {
    const N = p.length - 1;
    for (const pass of [0, 1, 2])
      for (let i = 0; i < N; i++) {
        const w = 21 - 13 * (i / N);
        g.strokeStyle = pass === 0 ? '#26150c' : pass === 1 ? '#7f4f33' : '#a9785a';
        g.lineWidth = pass === 0 ? w + 9 : pass === 1 ? w : w * 0.3;
        g.lineCap = 'round';
        const o = pass === 2 ? -w * 0.18 : 0;
        g.beginPath();
        g.moveTo(p[i]![0] + o, p[i]![1] + o);
        g.lineTo(p[i + 1]![0] + o, p[i + 1]![1] + o);
        g.stroke();
      }
    for (const i of [4, 8, 12, N]) {
      const [x, y] = p[i]!;
      const [px, py] = p[i - 1]!;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(y - py, x - px));
      const w = 34 - 16 * (i / N);
      brass(g, rbox(-9, -w / 2, 18, w, 6), -9, -w / 2, 18, w, 4);
      g.restore();
    }
  }

  /** The angler: our own doll from the side of its back, in the player's skin, shirt and trousers. */
  private doll(g: Pen, k: FishLook, t: number, x: number, y: number, s: number, lean: number): void {
    const { skin, shirt, legs } = k.angler;
    const line = '#57331d';
    const glad = landed(k);
    g.save();
    g.translate(x, y + (glad && t ? -Math.abs(Math.sin(t * 9)) * 20 : 0));
    g.scale(s, s);
    g.fillStyle = 'rgba(40,26,18,.3)';
    g.fill(ell(6, 2, 92, 13));
    const wide = k.phase === 'reel' && !k.end ? 16 : 0;
    for (const [lx, a] of [[-26 - wide, -1], [28 + wide, 1]] as const) {
      ink(g, shape(`M${lx * 0.6 - 24} -64 L${lx - 23} -10 H${lx + 23} L${lx * 0.6 + 24} -64 Z`), mix(legs, '#2a1a10', a > 0 ? 0 : 0.16), 5, line);
      ink(g, rbox(lx - 27, -20, 60, 22, 10), '#6b4a36', 5, line);
    }
    g.rotate(lean);
    const body = shape('M-48 -44 L-46 -112 C-44 -136 -28 -144 0 -144 C30 -144 46 -134 48 -110 L50 -44 Z');
    ink(g, body, ramp(g, -48, 0, 50, 0, [[0, mix(shirt, '#2a1a10', 0.2)], [0.45, mix(shirt, '#ffffff', 0.12)], [1, shirt]]), 5, line);
    ink(g, shape('M-49 -60 H51 V-44 H-49 Z'), '#6b4a36', 4, line);
    // Head: the same soft block as the guests, turned to the water.
    const hy = -144 + (glad ? -4 : 0);
    const head = shape(`M-26 ${hy - 142} H28 C62 ${hy - 142} 82 ${hy - 122} 82 ${hy - 86} V${hy - 48} C82 ${hy - 14} 62 ${hy + 2} 28 ${hy + 2} H-26 C-62 ${hy + 2} -80 ${hy - 14} -80 ${hy - 48} V${hy - 86} C-80 ${hy - 122} -62 ${hy - 142} -26 ${hy - 142} Z`);
    ink(g, head, ramp(g, 0, hy - 142, 0, hy, [[0, mix(skin, '#ffffff', 0.25)], [0.4, skin], [1, mix(skin, '#8a4a22', 0.24)]]), 5, line);
    for (const ex of [14, 54]) {
      const ey = hy - 62;
      if (glad) ink(g, shape(`M${ex - 12} ${ey + 5} Q${ex} ${ey - 15} ${ex + 12} ${ey + 5}`), null, 7, '#1b1412');
      else if (k.end === 'away' || k.phase === 'bite') {
        ink(g, ell(ex, ey, 13, 14), '#1b1412', 0);
        ink(g, ell(ex - 4, ey - 6, 4), '#fff', 0);
      } else if (t && t % 3.9 < 0.12) ink(g, shape(`M${ex - 7} ${ey + 5} H${ex + 7}`), null, 6, '#1b1412');
      else ink(g, rbox(ex - 7, ey - 16, 14, 32, 7), '#1b1412', 0);
    }
    // Both arms to the rod.
    ink(g, shape('M8 -126 C40 -120 78 -112 112 -140 L124 -120 C92 -84 44 -82 6 -92 Z'), mix(shirt, '#2a1a10', 0.1), 5, line);
    ink(g, shape('M-28 -120 C10 -92 56 -84 104 -116 L118 -96 C76 -52 6 -58 -34 -88 Z'), mix(shirt, '#ffffff', 0.08), 5, line);
    g.restore();
  }

  /** Caught: it leaps out of the water into the hands. Got away: a last ring and a tail. */
  private ending(g: Pen, k: FishLook, hx: number, hy: number): void {
    const v = Math.min(1, this.over / 0.62);
    if (k.end !== 'away') {
      const x = 760 + (hx + 40 - 760) * v;
      const y = 560 + (hy - 150 - 560) * v - Math.sin(v * Math.PI) * 220;
      g.save();
      g.translate(x, y);
      g.scale(1.25, 1.25);
      if (k.chest) {
        g.rotate(Math.sin(v * Math.PI) * -0.3);
        chestShape(g, k.chest);
      } else if (k.end === 'find') {
        g.rotate(-1.2 + 1.2 * v);
        find(g);
      } else {
        g.scale(-1, 1);
        g.rotate(0.9 - 1.1 * v);
        fishShape(g, Math.sin(this.over * 34));
      }
      g.restore();
      for (let i = 0; i < 9 && v < 1; i++) {
        const a = (i / 8) * Math.PI;
        drop(g, 760 + Math.cos(a) * 150 * v, 560 - Math.sin(a) * 90 * v - 260 * v * (1 - v), 15 * (1 - v * 0.6));
      }
    } else {
      g.strokeStyle = 'rgba(236,247,251,.8)';
      for (const o of [0, 0.25]) {
        const q = Math.min(1, Math.max(0, v - o) * 1.2);
        if (q <= 0 || q >= 1) continue;
        g.globalAlpha = 1 - q;
        g.lineWidth = 6;
        g.stroke(ell(820, 566, 30 + 170 * q, 8 + 44 * q));
      }
      g.globalAlpha = 1;
    }
  }

  /** The water window: the fish, and the frame you keep on it. */
  private window(g: Pen, k: FishLook, t: number): void {
    const [x, y, w, h] = WINDOW;
    const glass = rbox(x, y, w, h, 34);
    inside(g, glass, () => {
      g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, '#6fb0c2'], [0.3, '#3d829d'], [0.72, '#23607d'], [1, '#164660']]);
      g.fillRect(x, y, w, h);
      // Light falls in from above; far weeds in the haze.
      for (const [a, b, c] of [[90, 60, 0.16], [230, 34, 0.12], [330, 74, 0.15], [470, 40, 0.1]] as const) {
        const s = Math.sin(t * 0.5 + a) * 10;
        g.fillStyle = `rgba(222,244,248,${c})`;
        g.fill(new Path2D(`M${x + a} ${y} H${x + a + b} L${x + a + b * 1.3 - 70 + s} ${y + h} H${x + a - 90 + s} Z`));
      }
      g.fillStyle = 'rgba(24,84,98,.5)';
      for (const [a, b] of [[60, 60], [118, 92], [262, 70], [330, 104], [420, 66], [512, 96]] as const) g.fill(new Path2D(`M${x + a - 12} ${y + h} Q${x + a - 4} ${y + h - b * 0.6} ${x + a + Math.sin(t + a) * 5} ${y + h - b} Q${x + a + 12} ${y + h - b * 0.5} ${x + a + 14} ${y + h} Z`));
      for (const [rx, ry, rw, rh] of [[210, 24, 70, 40], [300, 20, 44, 26], [560, 22, 64, 36]] as const) ink(g, ell(rx, y + h + 8, rw, rh + ry * 0.3), ramp(g, 0, y + h - 40, 0, y + h, [[0, '#84969c'], [1, '#465a64']]), 5, '#243c47');
      for (const [px, s] of [[150, 1], [590, 0.85], [470, 0.5]] as const)
        for (const [dx, hh, l] of [[-18, 74, -26], [0, 112, 8], [18, 82, 30]] as const) {
          const sway = Math.sin(t * 1.4 + px + dx) * 6;
          ink(g, shape(`M${px + dx * s - 8 * s} ${y + h} Q${px + dx * s} ${y + h - hh * 0.6 * s} ${(px + (dx + l) * s + sway).toFixed(0)} ${y + h - hh * s} Q${px + (dx + 13) * s} ${y + h - hh * 0.5 * s} ${px + (dx + 9) * s} ${y + h} Z`), '#5f9060', 4, '#2c5442');
        }
      bubbles(g, x, y + 26, w, y + h, t, 5, 7, 7, 'rgba(214,240,248,.45)');
      if (k.reel) {
        const { fish, box: at, size } = k.reel;
        const [bw, cx] = [size * w, x + at * w];
        const frame = rbox(cx - bw / 2 + 4, y + 36, bw - 8, h - 60, 24);
        const red = k.tension > 0.65;
        const tone = red ? '#e4574a' : mix('#dfe9ea', '#4fd23c', this.green);
        g.globalAlpha = 0.14 + 0.12 * this.green;
        g.fillStyle = tone;
        g.fill(frame);
        g.globalAlpha = 1;
        ink(g, frame, null, 17, 'rgba(14,40,46,.75)');
        ink(g, frame, null, 10, tone);
        g.save();
        g.translate(Math.min(x + w - 54, Math.max(x + 54, x + fish * w)), y + h / 2 + 5 + Math.sin(t * 3.1) * 5);
        if (k.chest) chestShape(g, k.chest);
        else {
          g.scale((this.face < 0 ? -1 : 1) * Math.max(0.25, Math.abs(this.face)) * 0.92, 0.92);
          fishShape(g, Math.sin(this.wag));
        }
        g.restore();
      } else if (k.end === null) {
        // Nothing on yet: its shadow comes by, close when it bites.
        const near = k.phase === 'bite' ? 1 : k.nibble ? 0.75 : 0.35;
        const sx = x + w / 2 + Math.sin(t * 0.7) * 170 * (1 - near);
        g.globalAlpha = 0.28 + 0.4 * near;
        g.save();
        g.translate(sx, y + h / 2 + 22);
        g.scale(Math.cos(t * 0.7) >= 0 || near === 1 ? 1 : -1, 1);
        g.fillStyle = '#143c50';
        g.fill(shape('M-46 0 C-30 -30 30 -36 60 0 C30 34 -30 28 -46 0 Z M-38 0 L-78 -26 C-70 -8 -70 8 -78 26 Z'));
        g.restore();
        g.globalAlpha = 1;
      }
      // The surface.
      g.fillStyle = '#cfe6ec';
      const p = new Path2D();
      p.moveTo(x, y);
      for (let i = 0; i <= 20; i++) p.lineTo(x + (i / 20) * w, y + 20 + Math.sin(i * 0.95 + t * 2.2) * 5);
      p.lineTo(x + w, y);
      g.fill(p);
      if (k.tension > 0.05 && k.phase === 'reel') {
        g.fillStyle = `rgba(214,66,54,${(k.tension * 0.26).toFixed(2)})`;
        g.fillRect(x, y, w, h);
      }
      // The glass: round at its edges, with the sky in it.
      ink(g, rbox(x, y, w, h, 34), null, 26, 'rgba(10,34,50,.3)');
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.fill(new Path2D(`M${x + 40} ${y} H${x + 128} L${x + 52} ${y + h} H${x + 4} V${y + 70} Z`));
      g.fill(new Path2D(`M${x + 150} ${y} H${x + 172} L${x + 96} ${y + h} H${x + 76} Z`));
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fill(rbox(x + 16, y + 30, 11, h - 92, 6));
      g.fill(rbox(x + w - 25, y + 34, 7, h - 120, 4));
    });
    ink(g, glass, null, 5);
    if (k.rank && k.reel) ink(g, rbox(x + 6, y + 6, w - 12, h - 12, 28), null, 6, k.rank);
  }

  /** How far it is caught. */
  private tube(g: Pen, k: FishLook, t: number): void {
    const [x, y, w, h] = TUBE;
    const glass = rbox(x, y, w, h, 6);
    inside(g, glass, () => {
      g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, '#b9b4ac'], [1, '#d8d3ca']]);
      g.fillRect(x, y, w, h);
      const n = this.fill * w;
      if (n > 1) {
        g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, '#86df5a'], [0.4, '#58bd37'], [1, '#358a29']]);
        g.fillRect(x, y, n, h);
        inside(g, rbox(x, y, n, h, 0), () => bubbles(g, x, y + 8, w, y + h, t, 9, 9, 8, 'rgba(228,255,210,.55)'));
        g.fillStyle = '#c8f5a4';
        g.fillRect(x + n - 6, y, 6, h);
      }
      g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, 'rgba(30,22,18,.4)'], [0.16, 'rgba(30,22,18,0)'], [0.74, 'rgba(20,30,16,0)'], [1, 'rgba(20,30,16,.36)']]);
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fill(rbox(x + 10, y + 16, w - 20, 12, 6));
      g.fillStyle = 'rgba(255,255,255,.25)';
      g.fillRect(x, y + h - 16, w, 5);
    });
    ink(g, glass, null, 5);
    if (k.rank && k.reel) ink(g, rbox(x + 5, y + 5, w - 10, h - 10, 4), null, 5, k.rank);
  }

  private crank(g: Pen, k: FishLook): void {
    const { x, y } = REEL;
    g.save();
    g.translate(x, y);
    g.rotate(this.turn);
    g.fillStyle = 'rgba(30,18,12,.3)';
    g.fill(rbox(0, -6, 150, 50, 24));
    brass(g, shape('M-4 -17 H88 V17 H-4 Z'), -4, -17, 92, 34, 6);
    const grip = shape('M80 -21 C104 -26 130 -42 150 -36 C172 -28 172 28 150 36 C130 42 104 26 80 21 Z');
    ink(g, grip, ramp(g, 0, -38, 0, 38, k.held ? [[0, '#c8403c'], [1, '#7e1927']] : [[0, '#e2605a'], [0.4, '#c42f35'], [1, '#8a1b29']]), 7);
    ink(g, rbox(104, -23, 44, 9, 5), 'rgba(255,255,255,.4)', 0);
    g.restore();
    rivet(g, x, y, 27);
  }
}
