// THE TAP CLOSE BY (owner 24 Dec: "make the tap like activity-ui.png, with the meter in the tap itself"; drawn after the sheets v2-tap-*): while a pour waits, this drawing comes up: a
// brass tap with the sight glass built INTO its pillar, a lever that goes over with your finger, a mug on the drip tray that fills, foams and runs
// over, the cosy bar behind it and the guest who waits. Drawn in code (drawn/ink.ts) in the units of the sheet (1024 wide).
// On a phone it is the whole screen under the HUD, on a wide screen a framed picture beside the room. The tap on the bar itself
// has the same build (models/tavernCraft.ts tapStand). Look only: every number comes from pour3d.ts.
import { boards, brass, brassAcross, bubbles, cloud, drinkTones, ell, ink, INK, inside, mix, ramp, rbox, rivet, shape, sheet, Still, wood, type Pen } from '../drawn/ink.ts';
import type { PourPhase } from './pourLook.ts';

export interface TapLook {
  /** Which of the stand's two taps (its lever's colour). */
  slot: number;
  /** The drink's colour. */
  drink: string;
  /** Everything 0..1 of the glass. */
  level: number;
  /** % of the glass (pourLook.ts pourBand). */
  band: { bottom: number; height: number };
  /** Where the last missed pour ended, or null. */
  previous: number | null;
  phase: PourPhase;
  /** The tap runs (the stream falls); `spit` = the last mugs, air in the pipe. */
  run: boolean;
  spit: boolean;
  /** After the release: how it came out. */
  result: 'under' | 'perfect' | 'over' | null;
  /** The one you pour for: skin and shirt; null = left. */
  guest: { skin: string; shirt: string } | null;
}

/** The part of the sheet that must be seen: the tray from side to side, the lever's top to the tray's foot. */
const VIEW = { mid: 493, wide: 850, top: 352, foot: 1306 };
/** The scenery runs on past the sheet's edges, for every shape of screen. */
const [LEFT, RIGHT] = [-700, 1700];
const ALL = RIGHT - LEFT;
/** The tap's own parts are measured from here. */
const TAP = { x: 106, y: 28 };

const TUBE = { x: 140, y: 650, w: 97, h: 392, r: 34 };
const MUG = { x: 338, w: 216, top: 884, foot: 1178 };
const NOZZLE = { x: 440, y: 716 };
const VALVE = { x: 328, y: 618 };
const LEVERS = [['#e5464a', '#c1252b', '#84121c'], ['#4fb765', '#2c8a49', '#155a30']] as const;
const LINE = '#48301f';

type Band = { bottom: number; height: number };
/** The mug's fill for a level of the gauge: the green lies at a full mug with its head on the rim. Pure. */
export function mugLevel(level: number, band: Band): number {
  return Math.min(1, level / Math.max(0.05, (band.bottom + band.height / 2) / 100));
}
/** How far the foam has run over (0..1): from the top of the green to a brim-full glass. Pure. */
export function spill(level: number, band: Band): number {
  const top = (band.bottom + band.height) / 100;
  return Math.min(1, Math.max(0, (level - top) / Math.max(0.02, 1 - top)));
}
export interface TapPlace {
  /** The picture on screen (CSS px). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Px per unit, and the unit at the picture's top left. */
  k: number;
  ux: number;
  uy: number;
  /** The whole screen (a phone), or a framed picture. */
  full: boolean;
}
/** Where the drawing lies: the whole screen of a phone with the tap between the top bar and the order card, a framed picture on a wide screen. Pure. */
export function tapPlace(w: number, h: number, cardTop: number): TapPlace {
  const full = w < 700;
  const bottom = Math.min(cardTop - 14, h - 24);
  const tall = VIEW.foot - VIEW.top;
  if (full) {
    const k = Math.min(w / VIEW.wide, Math.max(120, bottom - 84) / tall);
    return { x: 0, y: 0, w, h, k, ux: VIEW.mid - w / k / 2, uy: VIEW.foot - bottom / k, full };
  }
  const th = Math.round(Math.max(200, Math.min(620, bottom - 84)));
  const tw = Math.round(th * 0.68);
  const k = Math.min(tw / VIEW.wide, (th - 30) / tall);
  return { x: Math.round(Math.min(w - tw - 90, w * 0.72 - tw / 2)), y: bottom - th, w: tw, h: th, k, ux: VIEW.mid - tw / k / 2, uy: VIEW.foot - (th - 34) / k, full };
}

function wall(g: Pen, top: number): void {
  g.fillStyle = ramp(g, 0, 0, 0, 560, [[0, '#c8c1b7'], [0.5, '#d2ccc3'], [1, '#d9d4cc']]);
  g.fillRect(LEFT, top, ALL, 620 - top);
  // A shade above the panelling.
  g.fillStyle = ramp(g, 0, 470, 0, 560, [[0, 'rgba(70,52,40,0)'], [1, 'rgba(70,52,40,.3)']]);
  g.fillRect(LEFT, 470, ALL, 90);
  // Beams: the two posts with their braces and collars.
  const beam = (d: string, tone: string, seed: number, box: readonly [number, number, number, number], down: boolean): void => {
    const p = shape(d);
    inside(g, p, () => {
      wood(g, ...box, tone, seed, down);
      g.fillStyle = 'rgba(255,236,214,.28)';
      g.fillRect(box[0], box[1], down ? 9 : box[2], down ? box[3] : 9);
      g.fillStyle = 'rgba(44,28,20,.22)';
      g.fillRect(down ? box[0] + box[2] - 16 : box[0], down ? box[1] : box[1] + box[3] - 14, down ? 16 : box[2], down ? box[3] : 14);
    });
    ink(g, p, null, 5, LINE);
  };
  beam('M60 150 L250 -30 L330 -30 L96 196 Z', '#79563f', 4, [40, -30, 300, 230], false);
  beam('M926 150 L736 -30 L656 -30 L890 196 Z', '#79563f', 3, [650, -30, 300, 230], false);
  g.fillStyle = '#6b4d3a';
  g.fillRect(LEFT, -900, ALL, 868);
  beam(`M${LEFT} -100 H${RIGHT} V-30 H${LEFT} Z`, '#7f5a42', 8, [LEFT, -100, ALL, 70], false);
  for (const [x, s] of [[4, 5], [904, 6]] as const) {
    beam(`M${x} -900 H${x + 78} V720 H${x} Z`, '#7f5a42', s, [x, -900, 78, 1620], true);
    beam(`M${x - 14} 124 H${x + 92} V190 H${x - 14} Z`, '#8a6449', s + 2, [x - 14, 124, 106, 66], false);
  }
  // The window: dusk outside.
  g.fillStyle = 'rgba(60,44,34,.18)';
  g.fill(shape('M182 486 V290 C182 146 440 146 440 290 V486 Z'));
  const arch = shape('M171 446 V290 C171 142 421 142 421 290 V446 Z');
  inside(g, arch, () => wood(g, 160, 170, 270, 290, '#7f5a42', 9, true));
  ink(g, arch, null, 5, LINE);
  const pane = shape('M210 438 V300 C210 192 384 192 384 300 V438 Z');
  ink(g, pane, ramp(g, 0, 215, 0, 438, [[0, '#7c98c9'], [1, '#cfdbe6']]), 0);
  inside(g, pane, () => {
    g.fillStyle = '#6d8478';
    for (const [x, y, r] of [[372, 372, 34], [340, 402, 34], [386, 410, 40], [226, 416, 26], [250, 432, 20], [310, 430, 24]] as const) g.fill(ell(x, y, r));
    g.strokeStyle = '#5c514b';
    g.lineWidth = 7;
    g.beginPath();
    for (let i = -4; i < 8; i++) {
      g.moveTo(210 + i * 68, 200);
      g.lineTo(210 + i * 68 + 200, 445);
      g.moveTo(210 + i * 68, 445);
      g.lineTo(210 + i * 68 + 200, 200);
    }
    g.stroke();
  });
  ink(g, pane, null, 5, LINE);
  const board = (x: number, y: number, w: number, h: number, seed: number): void => {
    const p = rbox(x, y, w, h, 7);
    inside(g, p, () => {
      wood(g, x, y, w, h, '#8c664b', seed);
      g.fillStyle = 'rgba(255,236,214,.4)';
      g.fillRect(x, y, w, 8);
      g.fillStyle = 'rgba(44,28,20,.3)';
      g.fillRect(x, y + h - 9, w, 9);
    });
    ink(g, p, null, 5, LINE);
  };
  board(161, 438, 270, 37, 10);
  // Shelf, jar and bottle.
  g.fillStyle = 'rgba(60,44,34,.18)';
  g.fill(rbox(654, 392, 250, 24, 8));
  for (const x of [674, 838]) ink(g, shape(`M${x} 388 H${x + 38} L${x + 35} 434 Q${x + 34} 440 ${x + 28} 440 H${x + 10} Q${x + 4} 440 ${x + 3} 434 Z`), '#72513c', 5, LINE);
  board(643, 351, 260, 41, 11);
  ink(g, shape('M706 351 V312 C706 296 720 292 722 284 H752 C754 292 768 296 768 312 V351 Z'), ramp(g, 706, 0, 768, 0, [[0, '#a4481a'], [0.28, '#d6793a'], [0.5, '#bb5a24'], [1, '#8a3c14']]), 5, LINE);
  ink(g, rbox(717, 267, 40, 19, 7), '#a05a2a', 5, LINE);
  ink(g, shape('M803 232 V258 C803 272 781 276 781 298 V351 H854 V298 C854 276 832 272 832 258 V232 Z'), ramp(g, 781, 0, 854, 0, [[0, '#41622a'], [0.26, '#7c9d4a'], [0.45, '#557a35'], [1, '#33501f']]), 5, '#2c2a14');
  ink(g, rbox(797, 213, 41, 23, 7), '#a3682c', 5, LINE);
  g.fillStyle = 'rgba(245,255,215,.65)';
  g.fill(ell(804, 294, 9, 6));
  g.fill(ell(728, 306, 7, 5));
  // The panelling under the plaster.
  boards(g, LEFT, 600, ALL, 130, 47, '#75533d', 20);
  wood(g, LEFT, 556, ALL, 50, '#8a6449', 21);
  g.fillStyle = 'rgba(255,236,214,.35)';
  g.fillRect(LEFT, 556, ALL, 7);
  g.fillStyle = 'rgba(44,28,20,.5)';
  g.fillRect(LEFT, 552, ALL, 4);
  g.fillStyle = ramp(g, 0, 604, 0, 640, [[0, 'rgba(44,28,20,.55)'], [1, 'rgba(44,28,20,0)']]);
  g.fillRect(LEFT, 604, ALL, 36);
}

/** The bar: the far edge, its front, and the worktop you pour on, with the drip tray. */
function counter(g: Pen): void {
  const shade = (y: number, h: number, a: number): void => {
    g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, `rgba(44,28,20,${a})`], [1, 'rgba(44,28,20,0)']]);
    g.fillRect(LEFT, y, ALL, h);
  };
  const edge = (y: number, h: number, seed: number): void => {
    wood(g, LEFT, y, ALL, h, '#845f46', seed);
    g.fillStyle = 'rgba(255,236,214,.55)';
    g.fillRect(LEFT, y, ALL, 7);
    g.fillStyle = 'rgba(44,28,20,.35)';
    g.fillRect(LEFT, y + h - 9, ALL, 9);
  };
  boards(g, LEFT, 812, ALL, 300, 56, '#75533d', 30);
  shade(812, 80, 0.6);
  shade(1060, -50, 0.3);
  wood(g, LEFT, 711, ALL, 56, '#a67d5d', 31);
  edge(764, 47, 32);
  wood(g, LEFT, 1111, ALL, 240, '#a67d5d', 33);
  shade(1111, 40, 0.3);
  edge(1348, 76, 34);
  boards(g, LEFT, 1424, ALL, 900, 178, '#75533d', 35);
  shade(1424, 50, 0.65);
  // Tray: shadow, body, top with its slots.
  g.fillStyle = 'rgba(44,28,20,.3)';
  g.fill(rbox(104, 1238, 780, 68, 28));
  const tray = shape('M190 1150 H790 C812 1150 822 1158 830 1172 L866 1240 V1274 C866 1290 858 1297 842 1297 H142 C126 1297 118 1290 118 1274 V1240 L152 1172 C160 1158 170 1150 190 1150 Z');
  inside(g, tray, () => {
    wood(g, 118, 1148, 750, 112, '#b08863', 36);
    wood(g, 118, 1254, 750, 46, '#846048', 37);
    g.fillStyle = 'rgba(255,240,222,.75)';
    g.fillRect(118, 1152, 750, 6);
    g.fillRect(118, 1252, 750, 6);
  });
  ink(g, tray, null, 7);
  ink(g, shape('M176 1230 L190 1174 H434 L432 1232 Z'), ramp(g, 0, 1174, 0, 1230, [[0, '#3f2a1d'], [1, '#6a4a34']]), 4, LINE);
  for (let i = 0; i < 6; i++) {
    const x = 486 + i * 58;
    const lean = i * 7;
    ink(g, shape(`M${x} 1174 H${x + 24} L${x + 28 + lean} 1230 Q${x + 26 + lean} 1234 ${x + 20 + lean} 1234 H${x + 8 + lean} Z`), ramp(g, 0, 1174, 0, 1230, [[0, '#3f2a1d'], [1, '#6a4a34']]), 4, LINE);
  }
}

/** The pillar with its open glass, foot and head. */
function pillar(g: Pen): void {
  g.fillStyle = 'rgba(48,18,4,.4)';
  g.fill(ell(196, 1192, 138, 18));
  // Two brass sides, dark between them where the glass sits.
  ink(g, rbox(104, 620, 168, 440, 6), ramp(g, 104, 0, 272, 0, [[0, '#a4690f'], [0.05, '#f0c451'], [0.13, '#c58a24'], [0.19, '#7e4d12'], [0.8, '#7e4d12'], [0.86, '#d9a236'], [0.93, '#b27416'], [1, '#7c4a0a']]), 7);
  brass(g, rbox(106, 1036, 164, 92, 8), 106, 1036, 164, 92, 7);
  brass(g, shape('M90 1110 H288 C296 1110 300 1118 302 1128 L312 1172 C314 1186 304 1190 290 1193 C230 1204 146 1204 88 1193 C74 1190 64 1186 66 1172 L76 1128 C78 1118 82 1110 90 1110 Z'), 66, 1106, 248, 94, 7);
  rivet(g, 110, 1154, 17);
  rivet(g, 262, 1154, 17);
  // Head: a cap on a wide collar, a steel screw.
  brass(g, shape('M112 562 C112 532 140 516 188 516 C236 516 264 532 264 562 Z'), 112, 516, 152, 46, 7);
  brass(g, rbox(268, 580, 40, 68, 10), 268, 580, 40, 68, 6);
  brass(g, rbox(84, 554, 206, 86, 14), 84, 554, 206, 86, 7);
  rivet(g, 231, 596, 17, true);
}

/** Ball and spout, over the lever's neck. */
function spout(g: Pen): void {
  const pipe = shape('M362 594 C438 596 470 640 472 700 L412 706 C410 676 394 656 356 656 Z');
  ink(g, pipe, ramp(g, 372, 668, 440, 612, [[0, '#a2640b'], [0.25, '#d39a1f'], [0.55, '#fbe07a'], [0.68, '#fff2a8'], [0.8, '#e5ae2c'], [1, '#a2640b']]), 7);
  brass(g, rbox(406, 692, 70, 28, 9), 406, 692, 70, 28, 7);
  const c = g.createRadialGradient(VALVE.x - 18, VALVE.y - 22, 4, VALVE.x, VALVE.y, 56);
  for (const [a, k] of [[0, '#fff6b8'], [0.25, '#f8d458'], [0.65, '#d1941b'], [1, '#93590b']] as const) c.addColorStop(a, k);
  ink(g, ell(VALVE.x, VALVE.y, 51, 53), c, 7);
  g.fillStyle = 'rgba(120,66,6,.35)';
  g.fill(shape('M336 632 C352 624 362 612 366 596 C380 640 340 668 304 660 C320 656 330 646 336 632 Z'));
}

function lever(g: Pen, slot: number, turn: number): void {
  const [light, mid, dark] = LEVERS[slot === 1 ? 1 : 0]!;
  g.save();
  g.translate(VALVE.x, VALVE.y);
  g.rotate(turn);
  brass(g, shape('M-26 -58 L-34 -96 H34 L26 -58 V-34 H-26 Z'), -34, -96, 68, 62, 7);
  const grip = shape('M-32 -98 L-48 -248 C-54 -322 54 -322 48 -248 L32 -98 C30 -92 -30 -92 -32 -98 Z');
  ink(g, grip, ramp(g, -48, 0, 48, 0, [[0, dark], [0.14, mid], [0.36, light], [0.5, mid], [0.78, dark], [1, dark]]), 7);
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.fill(ell(-7, -276, 12, 7));
  g.fillStyle = 'rgba(255,220,210,.35)';
  g.fill(shape('M-26 -250 L-16 -250 L-14 -120 L-20 -120 Z'));
  g.restore();
}

function gauge(g: Pen, k: TapLook, t: number): void {
  const { x, y, w, h, r } = TUBE;
  const glass = rbox(x, y, w, h, r);
  const tone = drinkTones(k.drink);
  const at = (v: number): number => y + h - v * h;
  inside(g, glass, () => {
    g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, '#a99c86'], [0.2, '#ded3bd'], [0.55, '#efe6d4'], [1, '#b3a58d']]);
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,96,64,.6)';
    for (let i = 1; i < 6; i++) g.fillRect(x + 12, y + (h * i) / 6, 56, 3.5);
    if (k.level > 0) {
      const top = at(k.level) + (k.run ? Math.sin(t * 9) * 2 : 0);
      g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, tone.deep], [0.25, tone.mid], [0.5, tone.light], [0.75, tone.mid], [1, tone.deep]]);
      g.fillRect(x, top, w, y + h - top);
      g.fillStyle = ramp(g, 0, top, 0, y + h, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(110,40,0,.35)']]);
      g.fillRect(x, top, w, y + h - top);
      bubbles(g, x, top + 12, w, y + h, t, 3, 11, 8);
      g.fillStyle = mix(tone.light, '#fff6d0', 0.7);
      g.fillRect(x, top, w, 11);
      g.fillStyle = tone.light;
      g.fillRect(x, top + 11, w, 5);
    }
    // The green: where to let go. It shines while you are in it.
    const lit = k.phase === 'window' || k.result === 'perfect';
    const [b0, b1] = [at((k.band.bottom + k.band.height) / 100), at(k.band.bottom / 100)];
    g.globalAlpha = lit ? 0.62 : 1; // in it the drink shows through
    g.fillStyle = ramp(g, x, 0, x + w, 0, lit ? [[0, '#38c71f'], [0.4, '#a8ff6a'], [1, '#38c71f']] : [[0, '#1f9a1c'], [0.4, '#4fd83a'], [1, '#1c8c1a']]);
    g.fillRect(x, b0, w, b1 - b0);
    g.fillStyle = 'rgba(230,255,200,.6)';
    g.fillRect(x, b0 + 4, w, 4);
    g.strokeStyle = '#126312';
    g.lineWidth = 5;
    g.strokeRect(x - 4, b0, w + 8, b1 - b0);
    g.globalAlpha = 1;
    if (k.previous !== null) {
      g.fillStyle = '#c1252b';
      g.fillRect(x + w - 34, at(k.previous) - 3, 34, 6);
    }
    // Glass: a streak of light, dark sides.
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.fill(rbox(x + 14, y + 22, 13, h - 60, 7));
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fill(rbox(x + w - 20, y + 30, 6, h - 90, 3));
    g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, 'rgba(60,30,8,.4)'], [0.12, 'rgba(60,30,8,0)'], [0.88, 'rgba(60,30,8,0)'], [1, 'rgba(60,30,8,.4)']]);
    g.fillRect(x, y, w, h);
    g.fillStyle = ramp(g, 0, y, 0, y + 34, [[0, 'rgba(60,40,20,.45)'], [1, 'rgba(60,40,20,0)']]);
    g.fillRect(x, y, w, 34);
  });
  ink(g, glass, null, 7);
  const rim = k.phase === 'window' || k.result === 'perfect' ? '#5dec3c' : k.phase === 'over' || k.result === 'over' ? '#f0473c' : null;
  if (rim) ink(g, rbox(x - 7, y - 7, w + 14, h + 14, r + 7), null, 8 + 3 * Math.sin(t * 16), rim);
}

interface MugState { fill: number; head: number; over: number }
/** The mug with what is in it. `fill` = the drink, `head` = the foam on it (0..1). */
function mug(g: Pen, k: TapLook, t: number, m: MugState): void {
  const { x, w, top, foot } = MUG;
  const mid = x + w / 2;
  const tone = drinkTones(k.drink);
  g.fillStyle = 'rgba(48,18,4,.35)';
  g.fill(ell(mid + 8, foot - 2, w / 2 + 14, 15));
  // Handle.
  const grip = shape('M548 946 H592 C634 946 640 972 640 996 V1040 C640 1080 622 1096 588 1096 H548');
  g.lineCap = 'butt';
  for (const [c, wd] of [[INK, 48], ['#a7aac0', 35], ['#c9cddd', 23]] as const) {
    g.strokeStyle = c;
    g.lineWidth = wd;
    g.stroke(grip);
  }
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.stroke(shape('M560 936 H594 C618 936 632 948 638 966'));
  const cup = shape(`M${x} ${top} V${foot - 34} C${x} ${foot} ${x + w} ${foot} ${x + w} ${foot - 34} V${top} C${x + w} ${top + 26} ${x} ${top + 26} ${x} ${top} Z`);
  const whole = shape(`M${x} ${top} V${foot - 34} C${x} ${foot} ${x + w} ${foot} ${x + w} ${foot - 34} V${top} C${x + w} ${top - 26} ${x} ${top - 26} ${x} ${top} Z`);
  ink(g, whole, 'rgba(196,204,222,.5)', 0);
  // The dark opening of an empty mug.
  if (m.fill < 0.98) ink(g, ell(mid, top, w / 2 - 16, 17), 'rgba(88,70,66,.72)', 0);
  const [ix, iw, low, high] = [x + 17, w - 34, foot - 46, top + 24];
  const y = low - m.fill * (low - high);
  if (m.fill > 0.005) {
    const ale = new Path2D();
    ale.moveTo(ix, y);
    ale.lineTo(ix, low - 6);
    ale.bezierCurveTo(ix, low + 18, ix + iw, low + 18, ix + iw, low - 6);
    ale.lineTo(ix + iw, y);
    ale.ellipse(mid, y, iw / 2, 15, 0, 0, Math.PI, false);
    ink(g, ale, ramp(g, ix, 0, ix + iw, 0, [[0, tone.deep], [0.14, tone.mid], [0.3, tone.light], [0.46, tone.mid], [0.86, tone.mid], [1, tone.deep]]), 0);
    inside(g, ale, () => {
      g.fillStyle = ramp(g, 0, y, 0, low, [[0, 'rgba(255,240,170,.18)'], [1, 'rgba(130,50,0,.32)']]);
      g.fillRect(ix, y, iw, low - y + 20);
      g.fillStyle = 'rgba(255,238,150,.4)';
      g.fill(ell(mid, low + 4, iw / 2 - 10, 8));
      bubbles(g, ix, y + 14, iw, low, t, 8, k.run ? 16 : 11, 9);
    });
    // The surface: bright drink first, cream when the head is up.
    ink(g, ell(mid, y, iw / 2, 15), mix(tone.light, '#fff3d6', 0.25 + 0.75 * Math.min(1, m.head * 2)), 0);
    if (m.head > 0.02) {
      const up = y - 14 - 30 * m.head;
      const cream = new Path2D();
      cream.ellipse(mid, y, iw / 2, 15, 0, 0, Math.PI, false);
      cream.lineTo(ix, up);
      cream.lineTo(ix + iw, up);
      cream.closePath();
      inside(g, whole, () => {
        const c = ramp(g, ix, 0, ix + iw, 0, [[0, '#dcc8a0'], [0.3, '#fff8e6'], [1, '#e6d3ae']]);
        ink(g, cream, c, 0);
        ink(g, ell(mid, up, iw / 2, 14), '#fff8e6', 0);
      });
    }
    if (k.run) {
      const q = (t * 2.4) % 1;
      ink(g, ell(NOZZLE.x, y - 14 - 30 * m.head, 16 + 40 * q, 4 + 7 * q), null, 4, 'rgba(255,255,255,.7)');
    }
  }
  // Glass: thick foot, light streaks, cold blue-grey rims.
  inside(g, cup, () => {
    g.fillStyle = 'rgba(214,222,238,.6)';
    g.fill(shape(`M${x} ${foot - 46} C${x + 20} ${foot - 22} ${x + w - 20} ${foot - 22} ${x + w} ${foot - 46} V${foot} H${x} Z`));
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fill(ell(mid - 22, foot - 14, 54, 5));
    for (const [sx, sw, a] of [[x + 3, 11, 0.8], [x + 44, 27, 0.4], [x + 79, 8, 0.32], [x + w - 13, 9, 0.72]] as const) {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(sx, top + 8, sw, foot - top - 42);
    }
  });
  if (m.head < 0.6) ink(g, ell(mid, top, w / 2 - 8, 18), null, 9, '#eef3fb');
  ink(g, whole, null, 7);
}

type Lump = [number, number, number];
/** The foam over the rim: a dome of lumps that wobbles; `over` = it swells, runs down the glass and lies in a pool on the tray. */
function foam(g: Pen, t: number, m: MugState, live: number): void {
  if (m.head < 0.5) return;
  const up = Math.min(1, (m.head - 0.5) / 0.5);
  const { x, w, top, foot } = MUG;
  const mid = x + w / 2;
  const o = m.over;
  const wob = (i: number): number => Math.sin(t * 6 + i * 1.7) * (1.2 + 2.4 * o) * live;
  // All of it is one cloud with one line round it: the pool, what runs down to it, and the head.
  const lumps: Lump[] = [];
  const flow = Math.min(1, Math.max(0, (o - 0.12) / 0.6));
  if (o > 0.55) {
    const s = Math.min(1, (o - 0.55) / 0.45);
    for (let i = -9; i <= 9; i++) {
      const v = i / 9;
      lumps.push([mid - 10 + v * 172 * s, foot + 10 + 4 * Math.sin(i * 2.4), (24 - 12 * v * v + 3 * Math.sin(i * 1.7)) * s + 1]);
      if (Math.abs(i) < 6) lumps.push([mid - 6 + v * 150 * s, foot + 25 + 5 * Math.sin(i * 3.1), (17 - 14 * v * v) * s + 1]);
    }
  }
  const half = w / 2 - 14 + 22 * o;
  if (flow > 0)
    for (const [dx, len, r0] of [[-14, 262, 26], [-78, 92, 17], [74, 112, 17], [36, 58, 22], [-46, 50, 22]] as const) {
      const long = Math.min(len * flow, foot - top);
      const n = Math.max(2, Math.round(long / 5));
      for (let i = 0; i <= n; i++) {
        const v = i / n;
        // Wide where it leaves the head, thin on the way, a drop at the end.
        const thin = 0.52 + 0.48 * Math.max(0, 1 - v * 2.6) + 0.34 * Math.max(0, v - 0.72) / 0.28;
        lumps.push([mid + dx + Math.sin(v * 5 + dx) * 4, top + 14 + v * long, r0 * thin + 1.5 * Math.sin(i * 0.9)]);
      }
    }
  // The head: three rows of lumps, higher in the middle.
  const rise = (6 + 26 * up) * (1 + 0.5 * o);
  for (const [row, n, wide, r0] of [[0, 9, 1, 19], [1, 7, 0.78, 21], [2, 4, 0.42, 21]] as const)
    for (let i = 0; i < n; i++) {
      const v = (i / (n - 1)) * 2 - 1;
      lumps.push([mid + v * half * wide, top + 8 + 14 * o * Math.abs(Math.sin(i * 2.3)) - row * rise * 0.8 * (1 - 0.25 * v * v) + wob(i + row * 5), (r0 + 4 * o + 2.5 * Math.sin(i * 2.1 + row)) * (0.72 + 0.28 * up)]);
    }
  cloud(g, lumps);
  if (o < 0.12) ink(g, shape(`M${x + 10} ${top + 7} C${x + 50} ${top + 25} ${x + w - 50} ${top + 25} ${x + w - 10} ${top + 7}`), null, 6, '#e6e9f2');
}

/** The guest behind the bar: a plain doll in their own skin and shirt colour. */
function guest(g: Pen, k: TapLook, t: number, still: boolean): void {
  if (!k.guest) return;
  const { skin, shirt } = k.guest;
  const glad = k.result === 'perfect';
  const shock = k.phase === 'over' || k.result === 'over';
  const line = '#57331d';
  g.save();
  g.translate(786, 712 + (still ? 0 : glad ? -Math.abs(Math.sin(t * 9)) * 16 : Math.sin(t * 1.9) * 2.5));
  ink(g, shape('M-64 30 V-34 C-64 -78 -40 -98 -6 -98 H10 C44 -98 64 -78 64 -34 V30 Z'), ramp(g, -64, 0, 64, 0, [[0, mix(shirt, '#5a3216', 0.24)], [0.3, mix(shirt, '#ffffff', 0.14)], [1, mix(shirt, '#5a3216', 0.3)]]), 6, line);
  ink(g, shape('M-60 -76 C-84 -60 -96 -26 -98 -10 C-98 6 -72 8 -66 -6 C-60 -22 -56 -40 -52 -52 Z'), mix(shirt, '#5a3216', 0.08), 6, line);
  ink(g, shape('M60 -76 C84 -60 96 -26 98 -10 C98 6 72 8 66 -6 C60 -22 56 -40 52 -52 Z'), mix(shirt, '#5a3216', 0.16), 6, line);
  ink(g, shape('M-64 -22 H64 V-4 H-64 Z'), '#7d4420', 4, line);
  ink(g, rbox(-98, -16, 34, 30, 13), skin, 5, line);
  ink(g, rbox(64, -16, 34, 30, 13), skin, 5, line);
  const face = shape('M-22 -252 H22 C60 -252 80 -232 80 -194 V-160 C80 -122 62 -104 22 -104 H-22 C-62 -104 -80 -122 -80 -160 V-194 C-80 -232 -60 -252 -22 -252 Z');
  ink(g, face, ramp(g, 0, -252, 0, -104, [[0, mix(skin, '#ffffff', 0.25)], [0.4, skin], [1, mix(skin, '#8a4a22', 0.26)]]), 0);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fill(ell(-22, -238, 40, 7));
  ink(g, face, null, 6, line);
  const dark = '#1b1412';
  // It waits, blinks, is glad of a perfect mug and stares at one that runs over.
  for (const ex of [-37, 17]) {
    if (glad) ink(g, shape(`M${ex - 14} -166 Q${ex} -188 ${ex + 14} -166`), null, 8, dark);
    else if (shock) {
      ink(g, ell(ex - 1, -176, 16, 17), dark, 0);
      ink(g, ell(ex - 5, -183, 5), '#fff', 0);
    } else if (!still && t % 3.7 < 0.12) ink(g, shape(`M${ex - 7} -164 H${ex + 7}`), null, 7, dark);
    else ink(g, rbox(ex - 8, -186, 16, 38, 8), dark, 0);
  }
  g.restore();
}

/** The living drawing: it keeps the spring of the lever, the falling stream and the settling foam between frames. */
export class TapDrawing {
  readonly canvas = document.createElement('canvas');
  private readonly far = new Still();
  private readonly near = new Still();
  private last = 0;
  private pull = 0;
  private speed = 0;
  /** The stream's tail and head, 0 = the spout, 1 = the drink. */
  private from = 0;
  private to = 0;
  private head = 0;
  private settle = 0;
  private drip = -1;

  reset(): void {
    this.pull = this.speed = this.from = this.to = this.head = this.settle = 0;
    this.drip = -1;
  }

  draw(k: TapLook, at: Pick<TapPlace, 'w' | 'h' | 'k' | 'ux' | 'uy'>, now: number, still = false): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    this.step(k, dt, still);
    const where = `${at.k}|${at.ux}|${at.uy}`;
    this.far.lay(g, `${where}`, (p) => wall(p, at.uy - 10));
    guest(g, k, t, still);
    this.near.lay(g, where, (p) => {
      counter(p);
      p.translate(TAP.x, TAP.y);
      pillar(p);
    });
    g.translate(TAP.x, TAP.y);
    gauge(g, k, t);
    lever(g, k.slot, this.pull);
    spout(g);
    const m = { fill: k.level > 0.004 ? mugLevel(k.level, k.band) : 0, head: this.head, over: spill(k.level, k.band) };
    mug(g, k, t, m);
    this.stream(g, k, m, t);
    foam(g, t, m, still ? 0 : 0.35 + this.settle);
    this.splash(g, k, m, t);
  }

  private step(k: TapLook, dt: number, still: boolean): void {
    const want = k.run ? 0.5 : 0;
    if (still) this.pull = want;
    else {
      this.speed += ((want - this.pull) * 520 - this.speed * 27) * dt;
      this.pull += this.speed * dt;
    }
    const fill = mugLevel(k.level, k.band);
    const head = fill < 0.62 ? Math.min(0.28, fill * 0.5) : Math.min(1, 0.28 + (fill - 0.62) / 0.42);
    this.head = still ? head : this.head + (head - this.head) * Math.min(1, dt * 10);
    this.settle = k.run ? 1 : Math.max(0, this.settle - dt * 1.6);
    const fall = still ? 1 : dt * 9;
    if (k.run) {
      this.from = 0;
      this.to = Math.min(1, this.to + fall);
      this.drip = 0;
      return;
    }
    this.from = Math.min(1, this.from + fall);
    if (this.from < 1) return;
    this.to = 0;
    if (this.drip >= 0) this.drip = this.drip > 1 ? -1 : this.drip + dt * 2.4;
  }

  /** Where the stream meets the drink or its foam. */
  private surface(m: MugState): number {
    return MUG.foot - 46 - m.fill * (MUG.foot - 46 - MUG.top - 24) - 14 - 30 * m.head - (m.head > 0.5 ? 26 * m.head + 22 * m.over : 0);
  }

  /** Drops that jump where the stream lands. */
  private splash(g: Pen, k: TapLook, m: MugState, t: number): void {
    if (!k.run || this.to < 1) return;
    const y = this.surface(m) + 8;
    const tone = drinkTones(k.drink);
    const line = mix(tone.deep, '#3a1a04', 0.3);
    for (const s of [-1, 1]) {
      const a = 1 + 0.18 * Math.sin(t * 19 + s);
      g.save();
      g.translate(NOZZLE.x + 4, y);
      g.scale(a, a);
      ink(g, shape(s < 0 ? 'M-4 4 C-14 -4 -22 -12 -36 -14 C-44 -14 -42 -4 -34 -2 C-26 4 -18 10 -4 10 Z' : 'M4 4 C10 -8 18 -20 30 -26 C40 -28 38 -16 32 -10 C24 0 16 8 4 10 Z'), tone.light, 3, line);
      g.restore();
    }
    for (let i = 0; i < 6; i++) {
      const v = (t * 2.1 + i / 6) % 1;
      const s = i % 2 ? 1 : -1;
      ink(g, ell(NOZZLE.x + 4 + s * (14 + v * (34 + 7 * i)), y - 4 - 150 * v * (1 - v) * (0.6 + 0.12 * i), 5 - 2 * v, 7 - 3 * v), tone.light, 2.5, line);
    }
  }

  private stream(g: Pen, k: TapLook, m: MugState, t: number): void {
    const { x, y } = NOZZLE;
    const tone = drinkTones(k.drink);
    const line = mix(tone.deep, '#3a1a04', 0.45);
    const low = this.surface(m) + 14;
    if (this.to > this.from) {
      const [a, b] = [y + (low - y) * this.from, y + (low - y) * this.to];
      const spit = k.spit && k.run;
      const wide = (v: number): number => 22 - 6 * v + (spit ? 7 * Math.sin(t * 40 + v * 9) : 1.2 * Math.sin(t * 22 + v * 7));
      const bend = (v: number): number => x + 2 + 9 * v * (1 - v) + (spit ? 5 * Math.sin(t * 31 + v * 12) : 0);
      const p = new Path2D();
      const n = 10;
      for (let i = 0; i <= n; i++) p.lineTo(bend(i / n) - wide(i / n), a + ((b - a) * i) / n);
      for (let i = n; i >= 0; i--) p.lineTo(bend(i / n) + wide(i / n), a + ((b - a) * i) / n);
      p.closePath();
      ink(g, p, ramp(g, x - 24, 0, x + 28, 0, [[0, tone.deep], [0.2, tone.mid], [0.42, mix(tone.light, '#ffffff', 0.35)], [0.6, tone.light], [1, tone.deep]]), 4.5, line);
      inside(g, p, () => {
        g.fillStyle = 'rgba(255,255,230,.55)';
        for (let i = 0; i < 4; i++) g.fill(ell(x - 4 + 9 * Math.sin(i * 2.1), y + ((t * 1.9 + i * 0.27) % 1) * (low - y), 4, 22));
        if (!spit) return;
        g.fillStyle = 'rgba(255,250,230,.8)';
        for (let i = 0; i < 4; i++) g.fill(ell(x + 8 * Math.sin(i * 3 + t * 9), y + ((t * 2.6 + i * 0.31) % 1) * (low - y), 13, 9));
      });
      // The nozzle's lower lip lies over the stream.
      if (this.from === 0) ink(g, rbox(408, 709, 66, 10, 5), brassAcross(g, 408, 66), 5);
    } else if (this.drip >= 0 && this.drip <= 1) {
      g.save();
      g.translate(x + 2, y + 10 + (low - y - 10) * this.drip ** 2);
      ink(g, shape('M0 -14 C10 0 9 10 0 10 C-9 10 -10 0 0 -14 Z'), tone.light, 4, line);
      g.restore();
    }
  }
}
