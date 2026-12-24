// THE FISHING BOX (owner 24 Dec, sheet v2-vis): the pond with the angler, and under it ONE oak box with brass corners. The meter is in the box: a
// window of water with the fish and the green catch frame, a glass tube that fills, and the reel crank you hold. Waiting, bite, reeling, caught
// and got away are states of the same picture. Drawn in code (drawn/ink.ts) in the units of the sheet (1024 wide). LOOK ONLY: the rules are
// shared/src/fishing.ts, the touch targets and the words are the fishing bar's own (ui/fishBar.ts), laid over this drawing (fishDraw.css).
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

/** Sky, far trees, two houses, the pond with its lilies and reeds, and the jetty. */
function pond(g: Pen, top: number): void {
  g.fillStyle = ramp(g, 0, top, 0, HORIZON, [[0, '#7fa6c4'], [0.6, '#aec7d6'], [1, '#d5dfe2']]);
  g.fillRect(LEFT, top, ALL, HORIZON - top + 40);
  g.fillStyle = 'rgba(255,255,255,.5)';
  for (const [x, y, s] of [[210, -210, 1], [760, -290, 1.3], [560, -120, 0.7]] as const) {
    g.fill(rbox(x - 110 * s, y, 220 * s, 34 * s, 17 * s));
    g.fill(rbox(x - 60 * s, y - 26 * s, 130 * s, 44 * s, 22 * s));
  }
  const crown = (tone: string, list: readonly (readonly [number, number, number])[]): void => {
    g.fillStyle = tone;
    const p = new Path2D();
    for (const [x, y, r] of list) {
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, Math.PI * 2);
    }
    g.fill(p, 'nonzero');
  };
  const r = dice(41);
  crown('#93aeb0', Array.from({ length: 40 }, (_, i) => [LEFT + i * 72, HORIZON - 30 - r() * 34, 46 + r() * 22] as const));
  crown('#7b9a83', Array.from({ length: 40 }, (_, i) => [LEFT + 30 + i * 72, HORIZON - 6 - r() * 16, 36 + r() * 18] as const));
  g.fillStyle = '#87a56c';
  g.fillRect(LEFT, HORIZON - 4, ALL, 34);
  g.fillStyle = '#5f7c50';
  g.fillRect(LEFT, HORIZON + 24, ALL, 9);
  // Two houses on the far bank.
  const house = (x: number, y: number, s: number): void => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    ink(g, shape('M52 -104 V-150 H78 V-90 Z'), '#97857a', 4, '#5c4a40');
    ink(g, shape('M-78 0 V-66 L0 -132 L78 -66 V0 Z'), '#d3cbbf', 4, '#5c4a40');
    ink(g, shape('M-96 -52 L-6 -140 H8 L98 -52 L84 -44 H-82 Z'), '#a0584c', 4, '#5c4a40');
    g.strokeStyle = 'rgba(70,30,26,.35)';
    g.lineWidth = 3;
    g.stroke(shape('M-62 -72 H66 M-38 -96 H42'));
    ink(g, rbox(-46, -36, 28, 30, 3), '#8fb2c4', 4, '#5c4a40');
    ink(g, rbox(16, -38, 30, 38, 3), '#7a5a45', 4, '#5c4a40');
    g.restore();
  };
  house(700, HORIZON + 10, 0.8);
  house(890, HORIZON + 14, 1.2);
  const tree = (x: number, y: number, s: number, tone: string): void => {
    ink(g, shape(`M${x - 13 * s} ${y} L${x - 8 * s} ${y - 120 * s} H${x + 8 * s} L${x + 13 * s} ${y} Z`), '#735a47', 4, '#4a3a2e');
    const list = [[-52, -140, 44], [52, -136, 42], [-26, -186, 48], [30, -188, 46], [0, -146, 56], [2, -222, 36]] as const;
    crown('#3f5a3f', list.map(([a, b, c]) => [x + a * s, y + b * s, (c + 5) * s] as const));
    crown(tone, list.map(([a, b, c]) => [x + a * s, y + b * s, c * s] as const));
    crown(mix(tone, '#ffffff', 0.16), list.map(([a, b, c]) => [x + (a - 9) * s, y + (b - 13) * s, c * 0.62 * s] as const));
  };
  tree(84, HORIZON + 14, 1.25, '#6f9660');
  tree(-90, HORIZON + 14, 1.5, '#648a58');
  tree(1090, HORIZON + 14, 1.4, '#6f9660');
  // The water.
  g.fillStyle = ramp(g, 0, HORIZON + 30, 0, TOP + 30, [[0, '#8db9c6'], [0.35, '#5b97b2'], [1, '#33708f']]);
  g.fillRect(LEFT, HORIZON + 32, ALL, 1500);
  g.strokeStyle = 'rgba(232,246,250,.4)';
  g.lineCap = 'round';
  for (let i = 0; i < 64; i++) {
    const v = r();
    const y = HORIZON + 50 + v * v * 620;
    const x = LEFT + r() * ALL;
    const n = 26 + v * 74;
    g.lineWidth = 2.5 + v * 3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + n, y);
    g.stroke();
  }
  // Lily pads.
  for (const [x, y, s, turn] of [[560, 330, 0.8, 0], [470, 392, 1, 1], [930, 380, 0.9, 1]] as const) {
    g.save();
    g.translate(x, y);
    g.scale(turn ? -s : s, s);
    g.fillStyle = 'rgba(20,60,80,.3)';
    g.fill(ell(3, 9, 58, 19));
    ink(g, shape('M10 0 L56 -9 C60 12 30 22 0 22 C-34 22 -58 12 -58 0 C-58 -14 -32 -22 0 -22 C22 -22 42 -18 50 -14 Z'), '#7ba05c', 4, '#41603a');
    ink(g, shape('M8 0 L-40 -4 M8 0 L-26 13 M8 0 L-18 -14'), null, 2.5, '#5f8249');
    g.restore();
  }
}

/** The jetty the angler stands on, with the reeds beside it. */
function jetty(g: Pen): void {
  const reeds = (x: number, y: number, s: number): void => {
    for (const [dx, h, lean] of [[-46, 150, -46], [-24, 210, -26], [0, 250, 8], [22, 200, 34], [44, 140, 58], [-10, 170, -56]] as const)
      ink(g, shape(`M${x + dx * s - 9 * s} ${y} Q${x + dx * s} ${y - h * 0.6 * s} ${x + (dx + lean) * s} ${y - h * s} Q${x + (dx + 12) * s} ${y - h * 0.5 * s} ${x + (dx + 9) * s} ${y} Z`), dx % 4 ? '#7d9c55' : '#6b8a4a', 4, '#3f5a33');
  };
  reeds(-12, 560, 1.15);
  reeds(1010, TOP + 40, 1.25);
  const post = (x: number, y: number, w: number, h: number): void => {
    const p = shape(`M${x} ${y} V${y + h} H${x + w} V${y} Z`);
    inside(g, p, () => wood(g, x, y, w, h, '#836551', 61, true));
    ink(g, p, null, 5, LINE);
    ink(g, ell(x + w / 2, y, w / 2, 13), '#ab8b72', 5, LINE);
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
      g.fillStyle = 'rgba(255,240,222,.35)';
      g.fillRect(LEFT, y + 3, 1500, 5);
    }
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
  // The lid seen from above, the front with its frame.
  const lid = shape(`M122 ${TOP} H902 L990 894 V930 H36 V894 Z`);
  inside(g, lid, () => {
    wood(g, 30, TOP - 4, 970, 52, '#b08a6a', 82);
    wood(g, 30, 886, 970, 50, '#8a6449', 83);
    g.fillStyle = 'rgba(255,240,222,.5)';
    g.fillRect(30, 884, 970, 6);
  });
  ink(g, lid, null, 6);
  const front = rbox(36, 926, 954, 464, 10);
  inside(g, front, () => {
    wood(g, 36, 920, 954, 480, '#846048', 84);
    for (const [x, y, w, h, down] of [[36, 920, 40, 480, true], [950, 920, 40, 480, true], [36, 1350, 954, 44, false]] as const) {
      wood(g, x, y, w, h, '#946e53', 85, down);
      g.strokeStyle = 'rgba(40,26,18,.6)';
      g.lineWidth = 4;
      g.strokeRect(x, y, w, h);
    }
    g.fillStyle = ramp(g, 0, 926, 0, 960, [[0, 'rgba(30,18,12,.5)'], [1, 'rgba(30,18,12,0)']]);
    g.fillRect(36, 926, 954, 34);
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
  g.fillStyle = 'rgba(30,18,12,.35)';
  g.fill(rbox(wx - 20, wy - 8, ww + 44, wh + 40, 52));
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
  brass(g, ell(x, y, r - 9, r - 9), x - r, y - r, r * 2, r * 2, 4);
  for (let i = 0; i < 6; i++) rivet(g, x + Math.cos((i / 6) * Math.PI * 2 + 0.52) * 92, y + Math.sin((i / 6) * Math.PI * 2 + 0.52) * 92, 11);
  ink(g, ell(x, y, 60), '#6b4d3a', 5);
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
    this.far.lay(g, where, (p) => {
      pond(p, at.uy - 10);
      jetty(p);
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
      g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, '#5fa3b8'], [0.3, '#3b7f9a'], [1, '#235a75']]);
      g.fillRect(x, y, w, h);
      for (const [rx, ry, rw, rh] of [[210, 24, 70, 40], [300, 20, 44, 26], [560, 22, 64, 36]] as const) ink(g, ell(rx, y + h + 8, rw, rh + ry * 0.3), '#5d717a', 5, '#2b444f');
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
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fill(rbox(x + 14, y + 26, 13, h - 74, 7));
      g.fill(rbox(x + w - 26, y + 30, 8, h - 110, 4));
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
      g.fillStyle = 'rgba(255,255,255,.42)';
      g.fillRect(x, y + 10, w, 13);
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
