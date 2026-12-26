// EVERY DISH AS ITSELF (24 Dec, sheet Bladen/gerechten.png): what lies in the pan while it cooks (drawn), and the finished dish: a real 64 px pixel
// picture (assets/sprites/dishes, put there by art-src/ui-icons/dishes-24dec/build.py; pixelPic.ts). A dish is one row: kind of food, and two or three colours, those of its picture.
// LOOK ONLY. The food is drawn round a point, on an ellipse `R` wide (the pan's or the vessel's mouth); 1 unit = the drawing's unit.
import { slotOfDish, type Cook } from '@pixel-hotel/shared';
import { dice, ell, ink, inside, mix, ramp, rbox, shape, type Pen } from './ink.ts';

export type Food = 'stew' | 'fishstew' | 'soup' | 'rings' | 'caps' | 'roast' | 'fish' | 'saltfish' | 'pie' | 'slice' | 'tart' | 'pudding' | 'slices' | 'skewers' | 'fishskewers' | 'cakes' | 'pasty' | 'grains' | 'rolls' | 'mash' | 'dumplings' | 'steak' | 'fritters' | 'potatoes';
export interface DishArt { id: string; food: Food; main: string; second: string; third: string }

const GREEN = '#6f9a4c';
const CRUST = '#d9a05e';
/** food, main, second, third. */
export const DISHES: Readonly<Record<string, readonly [Food, string, string, string?]>> = {
  roasted_turnip: ['roast', '#a83a2c', '#f0c890'],
  potato_stew: ['stew', '#b5522a', '#f0b040', '#e0702c'],
  carrot_soup: ['soup', '#e58a35', '#f6bd72'],
  pumpkin_pie: ['slice', '#d9772c', CRUST],
  glowcap_broth: ['caps', '#a8683c', '#ead4b4', '#7a4a30'],
  grilled_perch: ['fish', '#c99a5e', '#f2cf52'],
  carp_stew: ['fishstew', '#b5562e', '#d8b088', '#efc9a0'],
  eel_pie: ['pie', '#8a4a28', '#d9a05e'],
  pickled_beets: ['slices', '#8e2238', '#b83048'],
  beet_stew: ['stew', '#8e2a2e', '#c23a44', '#6f9a4c'],
  leek_broth: ['rings', '#8fae52', '#f0cc5a', '#4f9a44'],
  onion_tart: ['tart', '#e4b45e', '#f2e3c0', '#a5688a'],
  pepper_roast: ['steak', '#a8603c', '#d8402c'],
  berry_pudding: ['pudding', '#c8324a', '#34304f', '#d8445a'],
  cap_skewers: ['skewers', '#a8603a', '#d89a5a'],
  hearty_hotpot: ['stew', '#9a4a2a', '#e8a040', '#9dbb62'],
  sunmelon_tart: ['tart', '#e8c850', '#f0e070', '#8cc060'],
  honeyed_roots: ['potatoes', '#e0782e', '#f4b850', '#a8322c'],
  mudfin_fritters: ['fritters', '#c98f4c', '#ead7a4'],
  minnow_skewers: ['fishskewers', '#b5713c', '#e8c088'],
  goby_crisps: ['fritters', '#d98a3c', '#f0c880'],
  smoked_dace: ['fish', '#b5622e', '#f0e0cc'],
  loach_leek_pot: ['fishstew', '#9a5228', '#8a5a3c', '#dfe08a'],
  catfish_chowder: ['fishstew', '#e2c498', '#f0e0c4', '#f8ecd8'],
  glowgill_broth: ['fishstew', '#a85a30', '#ecc8a0', '#f0dcc0'],
  frostfin_on_leeks: ['fish', '#e6dcc6', '#8cc060'],
  peppered_pike: ['fish', '#b0683c', '#f2a83c'],
  sturgeon_roast: ['fish', '#a8764e', '#f2a83c'],
  barley_broth: ['grains', '#d0823c', '#f0c890', '#86ab52'],
  parsnip_mash: ['mash', '#f0e4c0', '#e6d4a4'],
  stuffed_cabbage: ['rolls', '#a9bf5e', '#b0482e'],
  squash_bake: ['slices', '#e0863a', '#f0b050'],
  plum_dumplings: ['dumplings', '#efe0c2', '#7a3a6c'],
  emberroot_roast: ['potatoes', '#c8502c', '#f0a850', '#e08a34'],
  sunspot_fry: ['potatoes', '#e0903c', '#fbe6b0', '#fbf3e0'],
  shiner_glaze: ['fishskewers', '#b5622e', '#e8a860'],
  mistveil_soup: ['fishstew', '#cfa878', '#f0dcc0', '#e6d7b4'],
  tench_pie: ['pie', '#5f9a48', '#d9a05e'],
  stormwhisker_stew: ['fishstew', '#98422a', '#d0a080', '#efc9a0'],
  gar_steak: ['steak', '#c07a48', '#c23f3a'],
  koi_glaze: ['steak', '#d8663a', '#f0b0a0'],
  northlight_supper: ['fishstew', '#a85c34', '#e8cfa8', '#f3e0c4'],
  hearth_porridge: ['grains', '#e2c795', '#f3e6c4', '#7a4a34'],
  root_hash: ['potatoes', '#d0803c', '#f0b860', '#a8402c'],
  winter_roots_bake: ['slices', '#d8703a', '#ecd0a0'],
  spiced_plum_pudding: ['pudding', '#5a3028', '#3a2024', '#c8322c'],
  pepper_pot: ['stew', '#8e3424', '#b5603c', '#d8502c'],
  ember_hearth_pie: ['pie', '#c04a28', '#d9a05e'],
  salt_crust_potatoes: ['potatoes', '#e4c78a', '#ffffff', '#ffffff'],
  kelp_barley_broth: ['grains', '#a07848', '#e0c090', '#4f9a44'],
  minted_mash: ['mash', '#e8e0a0', '#6fb050'],
  bone_broth: ['soup', '#a85c30', '#d08a50'],
  salt_baked_dace: ['saltfish', '#a7b0b4', '#ffffff'],
  miners_pasty: ['pasty', '#dda14e', '#f0c47c'],
  honey_cakes: ['cakes', '#c97f3c', '#ffffff', '#f0b440'],
  smoked_trout: ['fish', '#b5743c', '#f2cf52'],
  puddocks_stew: ['stew', '#8e4428', '#b5703c', '#e0863a'],
  full_garden_pie: ['tart', '#e08a3c', '#d84a30', '#8cb450'],
  lantern_feast: ['potatoes', '#e0b060', '#f6e4b0', '#a8323c'],
  long_table_roast: ['steak', '#b5503c', '#e89040'],
  // The kitchen chain (bread and Sukerbole bake in the oven, never in a pan)
  bread: ['cakes', '#d9773c', '#ead4aa'],
  sukerbole: ['cakes', '#c0562c', '#ffffff', '#ead4aa'],
  kroket: ['fritters', '#c8622a', '#f0a03c'],
};
/** In the pan a free-slot dish cooks like its base dish; its finished picture is its own (art-src/ui-icons/dishes27-26dec/maak-pixels-27.py). */
const BASE: Readonly<Record<string, string>> = { root_pot: 'potato_stew', root_roast: 'roasted_turnip', fruit_glaze: 'honeyed_roots', fish_pie: 'eel_pie' };

/** What lies in the pan: the kind and the colours of the finished picture. */
export function dishArt(id: Cook['food']): DishArt {
  const [food, main, second, third] = DISHES[id] ?? DISHES[BASE[slotOfDish(id)?.template.id ?? ''] ?? 'potato_stew']!;
  return { id, food, main, second, third: third ?? GREEN };
}
/** Food that swims: the pan is full to the rim. The rest lies on a little fat. */
const WET: readonly Food[] = ['stew', 'fishstew', 'soup', 'rings', 'caps', 'pudding', 'slices', 'grains', 'dumplings'];
export const isWet = (a: DishArt): boolean => WET.includes(a.food);

const edge = (tone: string): string => mix(tone, '#2a1208', 0.62);
const lit = (g: Pen, y0: number, y1: number, tone: string): CanvasGradient => ramp(g, 0, y0, 0, y1, [[0, mix(tone, '#ffffff', 0.3)], [0.5, tone], [1, mix(tone, '#3a1a0c', 0.24)]]);
function sprig(g: Pen, x: number, y: number, s: number): void {
  for (const [dx, dy] of [[-7, 1], [6, 0], [0, -6]] as const) ink(g, ell(x + dx * s, y + dy * s, 7 * s, 5 * s), '#6da24a', 2.5, '#34562c');
}
function leaves(g: Pen, x: number, y: number, s: number): void {
  for (const [a, l] of [[-0.7, 62], [0.5, 58], [-0.1, 76]] as const) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    ink(g, shape(`M-5 ${4 * s} L-4 ${-l * 0.4 * s} C${-26 * s} ${-l * 0.5 * s} ${-22 * s} ${-l * s} 0 ${-l * s} C${22 * s} ${-l * s} ${26 * s} ${-l * 0.5 * s} 4 ${-l * 0.4 * s} L5 ${4 * s} Z`), lit(g, -l * s, 0, '#6da24a'), 4, '#34562c');
    ink(g, shape(`M0 ${-l * 0.3 * s} V${-l * 0.85 * s}`), null, 3, '#a8cc7c');
    g.restore();
  }
}
function fish(g: Pen, x: number, y: number, len: number, tone: string, grill: boolean): void {
  g.save();
  g.translate(x, y);
  g.scale(len / 200, len / 200);
  const line = edge(tone);
  const fin = mix(tone, '#d8703a', 0.45);
  ink(g, shape('M70 0 C92 -34 116 -40 124 -36 C114 -14 114 14 124 34 C112 38 92 28 70 6 Z'), lit(g, -36, 34, fin), 6, line);
  ink(g, shape('M-24 -36 C-4 -62 34 -56 44 -30 Z'), fin, 6, line);
  const body = shape('M-104 6 C-92 -30 -44 -46 0 -42 C40 -40 66 -16 84 -4 V8 C62 24 36 42 -6 42 C-52 42 -90 30 -104 6 Z');
  ink(g, body, ramp(g, 0, -44, 0, 44, [[0, mix(tone, '#2a2420', 0.3)], [0.34, tone], [0.72, mix(tone, '#ffffff', 0.55)], [1, mix(tone, '#ffffff', 0.3)]]), 0);
  inside(g, body, () => {
    if (grill) for (let i = 0; i < 4; i++) ink(g, shape(`M${-34 + i * 28} -44 L${-46 + i * 28} 34`), null, 8, 'rgba(66,34,20,.62)');
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fill(ell(-10, -28, 54, 6));
  });
  ink(g, body, null, 7, line);
  ink(g, shape('M-60 -36 C-44 -16 -44 16 -60 34'), null, 5, line);
  ink(g, shape('M-26 14 C-4 12 4 24 -4 34 C-18 34 -26 26 -26 14 Z'), fin, 5, line);
  ink(g, ell(-78, -6, 9), '#ffffff', 4, line);
  ink(g, ell(-79, -6, 4), '#1b1412', 0);
  g.restore();
}
/** A dome of pastry with a crimped edge; `open` = the filling shows. */
function pie(g: Pen, R: number, r: number, a: DishArt, open: boolean): void {
  const n = 20;
  for (let i = 0; i < n; i++) {
    // Far crimps first, near ones last.
    const q = -Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * ((Math.PI * 2) / n);
    ink(g, ell(Math.cos(q) * R * 0.94, Math.sin(q) * r * 0.92, R * 0.13, r * 0.3), lit(g, -r, r, CRUST), 5, edge(CRUST));
  }
  if (open) return ink(g, ell(0, -2, R * 0.86, r * 0.78), lit(g, -r, r, a.main), 5, edge(a.main));
  const top = shape(`M${-R * 0.88} 0 C${-R * 0.8} ${-r * 1.9} ${R * 0.8} ${-r * 1.9} ${R * 0.88} 0 C${R * 0.8} ${r * 0.98} ${-R * 0.8} ${r * 0.98} ${-R * 0.88} 0 Z`);
  ink(g, top, lit(g, -r * 1.4, r, CRUST), 6, edge(CRUST));
  for (const [x, y, t] of [[-0.34, -0.36, 0.4], [0.32, -0.36, -0.4], [0, 0.12, 0]] as const) {
    g.save();
    g.translate(x * R, y * r);
    g.rotate(t);
    ink(g, ell(0, 0, R * 0.13, r * 0.17), a.main, 5, edge(CRUST));
    g.restore();
  }
  ink(g, ell(-R * 0.3, -r * 0.98, R * 0.26, r * 0.1), 'rgba(255,255,255,.4)', 0);
}

/** The food itself, round (0,0). `t` in seconds (0 = still), `turn` = how far the spoon went round. */
export function food(g: Pen, a: DishArt, R: number, r: number, t: number, turn: number): void {
  const s = R / 170;
  const rnd = dice(9);
  const wet = isWet(a);
  /** Spots over the ellipse, far ones first. */
  const spots = (list: readonly (readonly [number, number])[], make: (x: number, y: number, i: number) => void): void => {
    const c = Math.cos(turn);
    const q = Math.sin(turn);
    list.map(([u, v], i) => [(u * c - v * q) * R, (u * q + v * c) * r, i] as const).sort((m, n) => m[1] - n[1])
      .forEach(([x, y, i]) => make(x, y + (t && wet ? Math.sin(t * 2.6 + i * 1.7) * 2 * s : 0), i));
  };
  if (wet) {
    ink(g, ell(0, 0, R, r), ramp(g, 0, -r, 0, r, [[0, mix(a.main, '#ffffff', 0.18)], [1, mix(a.main, '#3a1a0c', 0.2)]]), 0);
    ink(g, ell(0, r * 0.12, R * 0.9, r * 0.74), null, 4, mix(a.main, '#ffffff', 0.3));
  }
  switch (a.food) {
    case 'stew':
      return spots([[-0.52, -0.3], [0.05, -0.52], [0.55, -0.25], [-0.2, 0.05], [0.32, 0.22], [-0.62, 0.3], [0.7, 0.28], [-0.08, 0.6], [0.42, 0.62], [-0.36, 0.62]], (x, y, i) => {
        if (i % 3 === 2) return ink(g, ell(x, y - 3 * s, 19 * s, 13 * s), lit(g, y - 14, y + 10, a.third), 4, edge(a.third));
        const w = 29 * s;
        ink(g, shape(`M${x - w} ${y - 8 * s} L${x} ${y - 25 * s} L${x + w} ${y - 9 * s} V${y + 9 * s} L${x + 2} ${y + 20 * s} L${x - w} ${y + 9 * s} Z`), mix(a.second, '#7a4a1c', 0.2), 4.5, edge(a.second));
        ink(g, shape(`M${x - w} ${y - 8 * s} L${x} ${y - 25 * s} L${x + w} ${y - 9 * s} L${x + 2} ${y + 3 * s} Z`), mix(a.second, '#ffffff', 0.34), 0);
        if (i % 4 === 0) sprig(g, x + 4, y - 12 * s, s);
      });
    case 'fishstew':
      return spots([[-0.5, -0.2], [0.12, -0.42], [0.58, 0], [-0.1, 0.34], [-0.66, 0.42], [0.4, 0.6], [0.76, -0.42]], (x, y, i) => {
        if (i > 3) return ink(g, ell(x, y, 15 * s, 10 * s), lit(g, y - 10, y + 10, i % 2 ? '#e07b34' : GREEN), 3.5, '#4a2a16');
        ink(g, shape(`M${x - 40 * s} ${y + 6 * s} C${x - 40 * s} ${y - 28 * s} ${x + 30 * s} ${y - 34 * s} ${x + 40 * s} ${y - 6 * s} V${y + 10 * s} C${x + 20 * s} ${y + 22 * s} ${x - 30 * s} ${y + 22 * s} ${x - 40 * s} ${y + 6 * s} Z`), lit(g, y - 30 * s, y + 20 * s, a.second), 5, edge(a.second));
        ink(g, ell(x + 27 * s, y + s, 13 * s, 15 * s), mix(a.third, '#ffffff', 0.2), 4, edge(a.second));
        for (const q of [-24, -8, 8]) ink(g, shape(`M${x + q * s} ${y - 14 * s} q7 7 0 14`), null, 3, 'rgba(50,54,58,.45)');
      });
    case 'soup':
      g.strokeStyle = a.second;
      g.lineWidth = 8 * s;
      for (const k of [0.62, 0.32]) {
        g.beginPath();
        g.ellipse(0, 2, R * k, r * k, 0, turn + k * 3, turn + k * 3 + 4.6);
        g.stroke();
      }
      return spots([[-0.12, -0.1], [0.14, 0.16], [0.2, -0.24]], (x, y) => sprig(g, x, y, s));
    case 'rings':
      return spots([[-0.5, -0.2], [0, -0.42], [0.5, -0.14], [-0.2, 0.3], [0.34, 0.44], [-0.66, 0.4]], (x, y, i) => {
        const z = (i % 2 ? 30 : 38) * s;
        ink(g, ell(x, y + 7 * s, z, z * 0.52), mix(a.third, '#1c3016', 0.2), 5, edge(a.third));
        ink(g, ell(x, y, z, z * 0.52), a.third, 0);
        ink(g, ell(x, y, z * 0.76, z * 0.38), a.second, 0);
        ink(g, ell(x, y, z * 0.44, z * 0.2), null, 4 * s, a.third);
      });
    case 'caps':
      return spots([[-0.48, -0.12], [0.06, -0.36], [0.54, 0], [-0.08, 0.42], [0.46, 0.56]], (x, y, i) => {
        const z = (i > 2 ? 27 : 40) * s;
        ink(g, rbox(x - z * 0.24, y - z * 0.1, z * 0.48, z * 0.56, 5), '#efefec', 4, edge(a.third));
        ink(g, shape(`M${x - z} ${y} C${x - z} ${y - z * 1.05} ${x + z} ${y - z * 1.05} ${x + z} ${y} C${x + z * 0.5} ${y + z * 0.26} ${x - z * 0.5} ${y + z * 0.26} ${x - z} ${y} Z`), lit(g, y - z, y + z * 0.3, a.second), 5, edge(a.third));
        ink(g, ell(x - z * 0.3, y - z * 0.42, z * 0.2, z * 0.13), '#ffffff', 0);
      });
    case 'grains': {
      const at = Array.from({ length: 46 }, () => {
        const q = rnd() * 6.28;
        const d = Math.sqrt(rnd()) * 0.9;
        return [Math.cos(q) * d, Math.sin(q) * d] as const;
      });
      return spots(at, (x, y, i) => ink(g, ell(x, y, 12 * s, 8 * s), i % 9 === 4 ? a.third : mix(a.second, a.main, (i % 5) * 0.12), 3, mix(edge(a.main), a.main, 0.35)));
    }
    case 'mash': {
      const top = shape(`M${-R * 0.84} ${r * 0.14} C${-R * 0.7} ${-r * 1.5} ${-R * 0.24} ${-r * 1.3} 0 ${-r * 1.9} C${R * 0.3} ${-r * 1.3} ${R * 0.72} ${-r * 1.4} ${R * 0.84} ${r * 0.14} C${R * 0.6} ${r * 0.94} ${-R * 0.6} ${r * 0.94} ${-R * 0.84} ${r * 0.14} Z`);
      ink(g, top, lit(g, -r * 1.8, r, a.main), 5, mix(edge(a.main), a.main, 0.25));
      ink(g, shape(`M${-R * 0.5} ${-r * 0.2} Q${-R * 0.1} ${r * 0.36} ${R * 0.4} ${-r * 0.3}`), null, 6 * s, mix(a.main, '#8a6a3a', 0.3));
      ink(g, rbox(-20 * s, -r * 1.24 - 8 * s, 40 * s, 24 * s, 6), lit(g, -r * 1.4, -r * 0.8, a.second), 4, edge(a.second));
      return sprig(g, R * 0.34, -r * 0.62, s * 1.2);
    }
    case 'dumplings':
      return spots([[-0.44, -0.16], [0.42, -0.2], [0, 0.3]], (x, y, i) => {
        const z = 52 * s;
        ink(g, shape(`M${x - z} ${y + 6} C${x - z} ${y - z * 1.1} ${x + z} ${y - z * 1.1} ${x + z} ${y + 6} C${x + z * 0.6} ${y + z * 0.42} ${x - z * 0.6} ${y + z * 0.42} ${x - z} ${y + 6} Z`), lit(g, y - z, y + z * 0.4, '#efe0c2'), 5, edge(CRUST));
        ink(g, shape(`M${x - z * 0.4} ${y - z * 0.44} Q${x} ${y - z * 0.1} ${x + z * 0.4} ${y - z * 0.44} M${x} ${y - z * 0.76} V${y - z * 0.26}`), null, 4, '#b59a70');
        if (i === 2) ink(g, ell(x, y - z * 0.5, 16 * s, 12 * s), a.second, 4, edge(a.second));
      });
    case 'rolls':
      ink(g, ell(0, 0, R, r), lit(g, -r, r, a.second), 0);
      return spots([[-0.36, -0.12], [0.4, 0.12]], (x, y) => {
        const p = shape(`M${x - 62 * s} ${y + 8 * s} C${x - 70 * s} ${y - 40 * s} ${x + 40 * s} ${y - 56 * s} ${x + 62 * s} ${y - 22 * s} C${x + 72 * s} ${y + 10 * s} ${x + 40 * s} ${y + 26 * s} ${x - 20 * s} ${y + 28 * s} C${x - 50 * s} ${y + 28 * s} ${x - 60 * s} ${y + 22 * s} ${x - 62 * s} ${y + 8 * s} Z`);
        ink(g, p, lit(g, y - 50 * s, y + 28 * s, a.main), 5, edge(a.main));
        inside(g, p, () => {
          for (const q of [-30, 4, 36]) ink(g, shape(`M${x + q * s} ${y - 54 * s} Q${x + (q - 18) * s} ${y - 8 * s} ${x + (q - 8) * s} ${y + 30 * s}`), null, 5, mix(a.main, '#ffffff', 0.4));
        });
        ink(g, ell(x + 48 * s, y - 2 * s, 17 * s, 20 * s), '#c98f5a', 4.5, edge(a.main));
        sprig(g, x - 12 * s, y - 32 * s, s);
      });
    case 'slices':
      return spots([[-0.6, -0.2], [-0.2, -0.36], [0.24, -0.34], [0.62, -0.14], [-0.4, 0.3], [0.04, 0.24], [0.48, 0.34]], (x, y, i) => {
        const tone = i % 2 ? a.second : mix(a.main, '#ffffff', 0.12);
        ink(g, ell(x, y + 6 * s, 40 * s, 21 * s), mix(tone, '#3a1a0c', 0.3), 5, edge(a.main));
        ink(g, ell(x, y, 38 * s, 19 * s), lit(g, y - 20, y + 18, tone), 0);
        ink(g, ell(x, y, 22 * s, 10 * s), null, 3.5, mix(tone, '#ffffff', 0.45));
      });
    case 'pudding':
      return spots([[-0.46, -0.1], [0, -0.3], [0.44, 0.02], [-0.1, 0.32], [0.3, 0.46]], (x, y, i) => {
        const tone = i % 2 ? a.third : a.second;
        ink(g, ell(x, y - 6 * s, 21 * s, 18 * s), lit(g, y - 26 * s, y + 14 * s, tone), 4.5, edge(tone));
        ink(g, ell(x - 6 * s, y - 13 * s, 5 * s, 4 * s), 'rgba(255,255,255,.7)', 0);
      });
    case 'roast':
      leaves(g, 0, -r * 0.5, s * 0.85);
      return spots([[-0.38, 0], [0.36, 0.06]], (x, y, i) => {
        g.save();
        g.translate(x, y - 14 * s);
        g.scale((i ? -1 : 1) * s, s);
        g.rotate(-0.16);
        ink(g, shape('M-58 -4 C-60 -44 34 -62 56 -20 C70 14 40 44 8 46 C2 58 -8 60 -12 46 C-42 42 -57 22 -58 -4 Z'), lit(g, -50, 50, a.main), 5, edge(a.main));
        ink(g, shape('M-48 -10 C-46 -42 30 -52 46 -18 C52 8 26 26 0 28 C-28 28 -48 14 -48 -10 Z'), ramp(g, 0, -44, 0, 28, [[0, mix(a.second, '#ffffff', 0.35)], [1, mix(a.second, '#b5743a', 0.4)]]), 4, mix(edge(a.main), a.second, 0.2));
        for (const q of [-22, 2, 24]) ink(g, shape(`M${q} -36 L${q - 12} 16`), null, 6, 'rgba(122,66,30,.6)');
        g.restore();
      });
    case 'fish':
      ink(g, ell(R * 0.44, r * 0.42, 30 * s, 17 * s), lit(g, 0, r, a.second), 4.5, edge(a.second));
      ink(g, ell(R * 0.44, r * 0.42, 17 * s, 9 * s), null, 3, mix(a.second, '#ffffff', 0.5));
      fish(g, -4 * s, -18 * s, 270 * s, a.main, true);
      sprig(g, -R * 0.44, r * 0.5, s * 1.3);
      return sprig(g, R * 0.1, r * 0.66, s * 1.1);
    case 'saltfish':
      for (let i = 0; i < 34; i++) {
        const q = rnd() * 6.28;
        const d = 0.55 + rnd() * 0.36;
        ink(g, ell(Math.cos(q) * R * d, Math.sin(q) * r * d - 5 * s, 25 * s, 17 * s), i % 3 ? '#ffffff' : '#dcdee2', 3, '#9a9da4');
      }
      return fish(g, 0, -12 * s, 230 * s, a.main, false);
    case 'pie':
      return pie(g, R, r, a, false);
    case 'slice':
      return pie(g, R, r, a, true);
    case 'tart':
      pie(g, R, r, a, true);
      return spots([[-0.42, -0.18], [0.06, -0.34], [0.44, 0], [-0.16, 0.28], [0.3, 0.38]], (x, y, i) => {
        ink(g, shape(`M${x - 34 * s} ${y + 6 * s} C${x - 20 * s} ${y - 20 * s} ${x + 22 * s} ${y - 20 * s} ${x + 34 * s} ${y + 4 * s} C${x + 14 * s} ${y - 4 * s} ${x - 14 * s} ${y - 2 * s} ${x - 34 * s} ${y + 6 * s} Z`), i % 2 ? a.third : a.second, 4, edge(a.main));
      });
    case 'skewers':
    case 'fishskewers':
      for (const [dy, dx] of [[-0.42, 0.06], [0.3, -0.06]] as const) {
        const y = dy * r - 8 * s;
        const x0 = dx * R;
        const stick = shape(`M${x0 - 150 * s} ${y + 14 * s} L${x0 + 150 * s} ${y - 14 * s}`);
        ink(g, stick, null, 13 * s);
        ink(g, stick, null, 7 * s, '#e3bf7e');
        for (let i = 0; i < 3; i++) {
          const x = x0 + (-78 + i * 78) * s;
          const yy = y + (8 - i * 8) * s;
          if (a.food === 'fishskewers') {
            fish(g, x, yy, 78 * s, a.main, false);
            continue;
          }
          ink(g, ell(x + 8 * s, yy, 30 * s, 27 * s), lit(g, yy - 28 * s, yy + 26 * s, a.main), 5, edge(a.main));
          ink(g, ell(x - 5 * s, yy + 2 * s, 20 * s, 22 * s), a.second, 4, edge(a.main));
          ink(g, ell(x - 5 * s, yy + 2 * s, 8 * s, 11 * s), mix(a.second, a.main, 0.5), 0);
        }
      }
      return;
    case 'cakes':
      return spots([[0, -0.62], [-0.46, 0.1], [0.46, 0.14]], (x, y) => {
        const w = 58 * s;
        ink(g, shape(`M${x - w} ${y - 26 * s} V${y + 20 * s} C${x - w} ${y + 38 * s} ${x + w} ${y + 38 * s} ${x + w} ${y + 20 * s} V${y - 26 * s} Z`), ramp(g, x - w, 0, x + w, 0, [[0, mix(a.main, '#ffffff', 0.2)], [0.5, a.main], [1, mix(a.main, '#3a1a0c', 0.35)]]), 5, edge(a.main));
        ink(g, shape(`M${x - w - 2} ${y - 26 * s} C${x - w} ${y - 62 * s} ${x + w} ${y - 62 * s} ${x + w + 2} ${y - 26 * s} C${x + w} ${y - 2 * s} ${x + w * 0.62} ${y - 6 * s} ${x + w * 0.5} ${y - 14 * s} C${x + w * 0.3} ${y + 14 * s} ${x + w * 0.05} ${y + 10 * s} ${x - 4} ${y - 8 * s} C${x - w * 0.3} ${y + 6 * s} ${x - w * 0.6} ${y + 4 * s} ${x - w * 0.62} ${y - 12 * s} C${x - w * 0.8} ${y - 4 * s} ${x - w} ${y - 10 * s} ${x - w - 2} ${y - 26 * s} Z`), a.second, 4.5, edge(a.main));
        for (const [q, z] of [[-14, -42], [12, -46], [0, -34]] as const) ink(g, ell(x + q * s, y + z * s, 7 * s, 6 * s), a.third, 3, edge(a.third));
      });
    case 'pasty': {
      for (let i = 0; i <= 12; i++) {
        const q = Math.PI * (i / 12);
        ink(g, ell(-Math.cos(q) * R * 0.82, r * 0.34 - Math.sin(q) * r * 1.76, 24 * s, 19 * s), lit(g, -r * 1.8, r, a.second), 5, edge(a.main));
      }
      ink(g, shape(`M${-R * 0.84} ${r * 0.44} C${-R * 0.8} ${-r * 2.3} ${R * 0.8} ${-r * 2.3} ${R * 0.84} ${r * 0.44} C${R * 0.4} ${r * 0.94} ${-R * 0.4} ${r * 0.94} ${-R * 0.84} ${r * 0.44} Z`), lit(g, -r * 1.7, r, a.main), 5, edge(a.main));
      for (const q of [-0.3, 0, 0.3]) ink(g, shape(`M${q * R - 6} ${-r * 0.8} q14 14 8 34`), null, 11 * s, '#7a4218');
      return ink(g, ell(-R * 0.34, -r * 0.94, R * 0.2, r * 0.13), 'rgba(255,255,255,.4)', 0);
    }
    case 'steak': {
      const p = shape(`M${-R * 0.7} ${-r * 0.1} C${-R * 0.66} ${-r * 1.5} ${R * 0.3} ${-r * 1.4} ${R * 0.6} ${-r * 0.7} C${R * 0.86} ${-r * 0.1} ${R * 0.5} ${r * 0.62} ${-R * 0.1} ${r * 0.62} C${-R * 0.5} ${r * 0.62} ${-R * 0.72} ${r * 0.4} ${-R * 0.7} ${-r * 0.1} Z`);
      ink(g, p, lit(g, -r * 1.4, r * 0.6, a.main), 6, edge(a.main));
      inside(g, p, () => {
        for (let i = 0; i < 5; i++) ink(g, shape(`M${(-0.62 + i * 0.3) * R} ${-r * 1.5} l${-R * 0.2} ${r * 2.3}`), null, 10 * s, 'rgba(66,30,18,.55)');
      });
      ink(g, ell(R * 0.5, r * 0.4, 34 * s, 18 * s), lit(g, 0, r, a.second), 5, edge(a.second));
      return sprig(g, -R * 0.1, r * 0.72, s * 1.3);
    }
    case 'fritters':
      return spots([[-0.44, -0.3], [0.1, -0.46], [0.52, -0.1], [-0.18, 0.2], [0.3, 0.42], [-0.6, 0.36]], (x, y, i) => {
        const z = (34 + (i % 2) * 7) * s;
        ink(g, shape(`M${x - z} ${y} C${x - z} ${y - z * 0.9} ${x - z * 0.2} ${y - z * 0.6} ${x} ${y - z * 0.9} C${x + z * 0.5} ${y - z} ${x + z * 1.1} ${y - z * 0.5} ${x + z} ${y + 2} C${x + z} ${y + z * 0.5} ${x - z} ${y + z * 0.6} ${x - z} ${y} Z`), lit(g, y - z, y + z * 0.5, a.main), 5, edge(a.main));
        for (const [q, w] of [[-10, -12], [8, -18], [12, 0]] as const) ink(g, ell(x + q * s, y + w * s, 5 * s, 4 * s), a.second, 0);
      });
    case 'potatoes':
      return spots([[-0.5, -0.24], [0.02, -0.42], [0.5, -0.18], [-0.26, 0.2], [0.24, 0.3], [0.68, 0.36], [-0.7, 0.34]], (x, y, i) => {
        const tone = i % 3 === 1 && a.third !== '#ffffff' ? a.third : a.main;
        ink(g, ell(x, y - 6 * s, 34 * s, 25 * s), lit(g, y - 32 * s, y + 20 * s, tone), 5, edge(tone));
        for (const [q, w] of [[-12, -16], [6, -20], [-2, -8], [16, -8]] as const) ink(g, ell(x + q * s, y + w * s, 4.5 * s, 3.5 * s), a.second, 0);
      });
  }
}

const FILES = import.meta.glob('../../assets/sprites/dishes/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const dishPicture = (id: string): string | undefined => FILES[`../../assets/sprites/dishes/${id}.png`];
