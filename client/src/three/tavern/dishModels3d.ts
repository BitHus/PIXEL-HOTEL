// THE DISHES ON THE TABLES (24 Dec, vault 'Modellen opnieuw' group B1): every dish has its OWN model, the same dish as its bag icon
// (fx/dishCharms3d.ts: same crockery, same ingredient, same rim colour), light enough for a full house (500 triangles at most). Before,
// 57 dishes were five shapes in another colour. The vessel stays when the dish is eaten; everything marked `contents` goes with the food.
// A new dish needs a line here (carryModels3d.test.ts fails otherwise).
import * as THREE from 'three';
import { netGeometry } from '../models/smallNet.ts';
import { DISH_NETS } from './dishNets.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { itemColor } from '../core/itemColor.ts';
import { C as CHARM, taper, withCharmDetail } from '../fx/charmGeo.ts';
import { CRUMB, cutBread, cutLoaf, doughHeap, kroketRoll, TONE } from './bakedFood3d.ts';
import { cy, glassShell, put, skin, solid, sp, type C } from './carryKit.ts';
import {
  blob, board, BOARD_Y, boneIn, bowl, BROTH, chunk, crust, CRUST_Y, curl, dome, ears, fish, fishPicture, flecks, herb, hoop, leaf, lying, openCrust, OVEN_Y, ovenDish, PIE_Y, pieDish, pieWedge, plate, PLATE_Y, pot, set, SOUP_Y, sunk, turnipHalf, veg, type Veg,
} from './dishParts3d.ts';

type G = THREE.Group;
type Dish = (g: G) => void;
const Y = PLATE_Y;
const S = SOUP_Y;
/** Drops of glaze on top of something. */
const glaze = (g: G, spots: readonly (readonly [number, number, number])[], c: C = 'butter'): void => spots.forEach(([x, y, z]) => void blob(g, 0.018, c, x, y, z, [1.5, 0.6, 1], 5, 3));
/** A fish on its platter with a coloured rim. */
const fishPlate = (g: G, id: string, rim: C, size = 0.37, z = -0.01, body?: C): void => {
  plate(g, rim, body, true);
  lying(g, id, size, 0, Y, z, 0.12);
};
/** A small cube of salt. */
const cube = (g: G, s: number, c: C, x: number, y: number, z: number, turn: number): void => void (put(g, new THREE.BoxGeometry(s, s, s), c, x, y, z, true).rotation.y = turn);
const FLAT = Math.PI / 2;

const DISHES: Readonly<Record<string, Dish>> = {
  // ---- the kitchen's first dishes ----
  roasted_turnip: (g) => {
    // three cut halves in their own juice, the seared faces up to you, one sprig on top (sheet gerechten3d-1)
    plate(g);
    put(g, new THREE.CircleGeometry(0.118, 12), solid('#a5602b', 0.85), 0, Y + 0.002, 0.012, true).rotation.x = -FLAT;
    set(turnipHalf(g, 0.083), -0.082, Y + 0.074, 0.04, -0.75, 0, 0.36);
    set(turnipHalf(g, 0.083), 0.082, Y + 0.074, 0.04, 0.75, 0, 0.36);
    set(turnipHalf(g, 0.083), 0, Y + 0.088, -0.075, 0, 0, 0.42);
    for (const [turn, lean, l, c] of [[0.35, 0.45, 0.05, 'green'], [2.8, 0.45, 0.05, 'green'], [1.55, 1.1, 0.046, 'lime'], [4.7, 0.3, 0.046, 'forest']] as const)
      leaf(g, c, 0.034 * Math.cos(turn) * Math.cos(lean), Y + 0.1 + 0.034 * Math.sin(lean), 0.012 - 0.034 * Math.sin(turn) * Math.cos(lean), turn, lean, l, 0.68);
  },
  // ---- the kitchen chain (dough and raw krokets lie on the prep table until you collect them) ----
  dough: (g) => {
    // a sagged heap, folded over once, two finger dents, on a floured board
    board(g, TONE.wood, TONE.woodDark);
    put(g, new THREE.CircleGeometry(0.176, 9), TONE.flour, 0.004, BOARD_Y + 0.003, 0.004, true).rotation.x = -FLAT;
    set(doughHeap(g), 0, BOARD_Y + 0.002, -0.004, 0.2);
  },
  raw_kroket: (g) => {
    // breaded, not fried yet: two rolls and one across them
    board(g, TONE.wood, TONE.woodDark);
    for (const [z, y, turn, seed] of [[-0.066, 0.048, 0.06, 1], [0.066, 0.048, -0.05, 2], [0, 0.126, 0.5, 3]] as const)
      set(kroketRoll(g, 0.215, 0.051, CRUMB.raw, seed, 8), 0, BOARD_Y + y, z, turn);
  },
  bread: (g) => {
    // a rustic loaf on a board: three deep cuts, pale inside
    board(g, TONE.wood, TONE.woodDark);
    set(cutLoaf(g, 0.34, 0.2, 0.135), 0, BOARD_Y, 0, 0.12);
  },
  sukerbole: (g) => {
    // the round-topped sugar loaf cut open, its swirl to the front, lumps of sugar on the crust; one slice lies before it
    plate(g);
    const loaf = set(new THREE.Group(), 0.035, Y + 0.066, -0.14, 0.3);
    g.add(loaf);
    cutBread(loaf, 0.2, 0.155, 0.17, { foot: [[0, 0.72], [0.025, 0.96]], swirl: true }).rotation.x = FLAT;
    put(loaf, mergeGeometries(([[-0.05, 0.079, 0.14, 1], [0.012, 0.09, 0.125, 1.15], [0.062, 0.073, 0.145, 0.9], [-0.022, 0.09, 0.075, 1.1], [0.044, 0.083, 0.07, 1], [-0.066, 0.07, 0.06, 0.95], [0.01, 0.082, 0.03, 0.9]] as const).map(([x, y, z, s]) => new THREE.SphereGeometry(0.021 * s, 5, 2, 0, Math.PI * 2, 0, FLAT).scale(1.15, 0.85, 1).rotateY(x * 40).translate(x, y - 0.005, z))), TONE.sugar, 0, 0, 0, true);
    set(cutBread(g, 0.175, 0.128, 0.032, { swirl: true, n: 12 }), -0.04, Y, 0.1, 0.3);
  },
  kroket: (g) => {
    // a fat crisp kroket on a thick slice of bread, a dollop of mustard before it
    plate(g);
    set(cutBread(g, 0.31, 0.235, 0.043), 0, Y, 0.01, 0.15);
    set(kroketRoll(g, 0.27, 0.0605, CRUMB.fried), -0.008, Y + 0.043 + 0.056, -0.035, 0.22, 0.02);
    skin(g, [[0.041, 0], [0.036, 0.016], [0.018, 0.026], [0.014, 0.036], [0, 0.048]], 8, () => TONE.mustard, true, 0.05).position.set(0.075, Y + 0.042, 0.066);
  },
  potato_stew: (g) => {
    bowl(g, BROTH.potato);
    for (const [x, z, s] of [[-0.05, -0.04, 0.085], [0.055, 0.0, 0.075], [-0.03, 0.065, 0.065]] as const) set(veg(g, 'potato', s), x, S - 0.022, z, x * 30, 0.4);
    chunk(g, 0.045, BROTH.root, 0.045, S + 0.004, 0.078, 0.5);
    chunk(g, 0.04, 'clay', -0.085, S + 0.004, 0.025, 1.7);
    leaf(g, 'forest', 0.03, S + 0.012, -0.075, 0.6, 0.2);
    curl(g, S + 0.045);
  },
  carrot_soup: (g) => {
    bowl(g, BROTH.carrot);
    hoop(g, 0.055, 'cream', 0.035, S - 0.002, 0.05, 0.008);
    // rounds and a split end of carrot, browned, no whole carrot with its leaves on
    for (const [x, z, r, a] of [[-0.065, 0.055, 0.036, 0.3], [-0.02, 0.085, 0.029, 1.2], [-0.07, -0.02, 0.031, 2]] as const) put(g, new THREE.CylinderGeometry(r, r * 0.92, 0.022, 8), 'clay', x, S + 0.006, z, true).rotation.set(0.22, a, 0.16);
    set(veg(g, 'carrot', 0.1, false), 0.0, S + 0.01, -0.06, 0.4, -1.35);
    leaf(g, 'green', 0.075, S + 0.006, -0.05, 0.6, 0.1, 0.045);
    curl(g, S + 0.02, 0.02, 0.0);
  },
  pumpkin_pie: (g) => {
    // one thick slice, its tip to the front left (sheet gerechten3d-1)
    plate(g);
    set(pieWedge(g), 0, Y, 0, 0.62);
  },
  glowcap_broth: (g) => {
    // a brown broth in a cup with two ears, three spotted glowcaps standing in it (sheet gerechten3d-1)
    const cup = new THREE.Group();
    g.add(cup);
    bowl(cup, solid('#8a4f24', 0.85), undefined, undefined, 12);
    ears(cup);
    cup.scale.set(0.9, 1.12, 0.9);
    set(veg(g, 'glowcap', 0.155), 0, S - 0.012, -0.04);
    set(veg(g, 'glowcap', 0.115), -0.068, S - 0.008, 0.04, 1.1, 0.05);
    set(veg(g, 'glowcap', 0.115), 0.068, S - 0.008, 0.044, 2.3, -0.05);
  },
  grilled_perch: (g) => {
    fishPlate(g, 'pebble_perch', 'tan');
    for (const [x, y] of [[-0.07, 0.095], [-0.025, 0.094], [0.02, 0.087]] as const) put(g, new THREE.BoxGeometry(0.011, 0.012, 0.055), 'outline', x, Y + y, -0.01, true).rotation.y = 0.35;
    dome(g, 0.032, 'butter', 0.1, Y, 0.085, [1.2, 0.6, 1], 7, 2);
    herb(g, -0.08, Y + 0.012, 0.1, 0.2);
  },
  carp_stew: (g) => {
    bowl(g, 'butter');
    sunk(g, 'lantern_carp', S);
    chunk(g, 0.04, 'cream', 0.06, S + 0.008, 0.08, 0.5);
  },
  eel_pie: (g) => fishPie(g, 'moonscale_eel'),
  pickled_beets: (g) => {
    // a jar, not a bowl: glass full of beet slices, a cloth cap tied with string
    for (const m of skin(g, [[0.09, 0], [0.108, 0.02], [0.11, 0.15], [0.09, 0.178]], 12, 'plum').children as THREE.Mesh[]) m.userData.glass = { full: m.material, empty: glassShell() };
    skin(g, [[0.098, 0.172], [0.106, 0.182], [0.094, 0.196]], 12, () => 'silver');
    skin(g, [[0.118, 0.182], [0.1, 0.2], [0.096, 0.226], [0, 0.238]], 12, (b) => (b === 0 ? 'crimson' : b === 1 ? 'red' : 'white'), false, 0.03);
    for (const [a, y] of [[0.6, 0.05], [1.9, 0.09], [3.1, 0.055], [4.4, 0.1], [5.5, 0.06]] as const) {
      const m = put(g, new THREE.CylinderGeometry(0.036, 0.036, 0.012, 8), 'orchid', 0.107 * Math.cos(a), y + 0.02, -0.107 * Math.sin(a), true);
      m.rotation.set(0, a, FLAT, 'YXZ');
    }
  },
  beet_stew: (g) => {
    bowl(g, BROTH.beet);
    set(veg(g, 'beet', 0.1), -0.045, S - 0.02, -0.03, 0.4, 0.3);
    for (const [x, z] of [[0.06, -0.03], [0.03, 0.07]] as const) chunk(g, 0.052, 'crimson', x, S + 0.01, z, x * 20);
    blob(g, 0.036, 'cream', -0.055, S + 0.002, 0.065, [1.2, 0.45, 1], 7, 3);
    leaf(g, 'forest', 0.085, S + 0.012, 0.045, 0.6, 0.2);
    curl(g, S + 0.03, 0.03);
  },
  leek_broth: (g) => {
    bowl(g, BROTH.leek);
    set(veg(g, 'leek', 0.17), 0.03, S - 0.03, -0.045, 0.2, 0.6);
    for (const [x, z] of [[0.06, 0.03], [-0.02, 0.07], [-0.08, 0.02]] as const) hoop(g, 0.032, 'cream', x, S - 0.002, z);
    curl(g, S + 0.02, 0.06, 0.02);
  },
  onion_tart: (g) => {
    board(g);
    openCrust(g, BOARD_Y - 0.002, 'butter');
    for (const [x, z, r] of [[0.0, 0.0, 0.045], [0.085, 0.02, 0.036], [-0.07, 0.055, 0.04], [-0.06, -0.065, 0.036], [0.035, -0.085, 0.034], [0.03, 0.085, 0.034]] as const) hoop(g, r, 'orchid', x, BOARD_Y + 0.034, z, 0.014);
  },
  pepper_roast: (g) => {
    plate(g);
    set(veg(g, 'pepper', 0.2), -0.12, Y + 0.05, -0.02, 0.3, -FLAT + 0.12);
    set(veg(g, 'pepper', 0.16), -0.06, Y + 0.036, 0.09, -0.25, -FLAT);
    set(veg(g, 'turnip', 0.075), 0.07, Y - 0.002, -0.09, 0.5, 0.2);
    herb(g, 0.12, Y + 0.012, 0.075, 0.5);
  },
  berry_pudding: (g) => {
    // a turned-out pudding with cream running down its sides
    plate(g);
    skin(g, [[0.135, Y - 0.002], [0.138, Y + 0.02], [0.112, Y + 0.115], [0.09, Y + 0.138], [0, Y + 0.142]], 12, 'orchid', true, 0.03);
    dome(g, 0.092, 'cream', 0, Y + 0.13, 0, [1, 0.32, 1], 10, 2);
    for (const [a, l] of [[0.5, 0.07], [2.0, 0.045], [3.5, 0.075], [5.0, 0.055]] as const) blob(g, 0.022, 'cream', 0.103 * Math.cos(a), Y + 0.136 - l / 2, -0.103 * Math.sin(a), [0.9, l / 0.036, 0.9], 5, 3);
    set(veg(g, 'berry', 0.055), 0, Y + 0.148, 0);
  },
  cap_skewers: (g) => {
    plate(g);
    for (const z of [-0.06, 0.06]) {
      put(g, new THREE.CylinderGeometry(0.007, 0.007, 0.4, 4), 'tan', 0, Y + 0.045, z, true).rotation.set(0, 0.12, FLAT, 'YXZ');
      [-0.1, -0.033, 0.034, 0.1].forEach((x, i) => {
        const at = [x * 0.99, Y + 0.012, z - x * 0.12] as const;
        if (i % 2) blob(g, 0.034, 'orchid', at[0], Y + 0.04, at[2], [0.8, 1, 1.1], 6, 4);
        else skin(g, [[0.018, 0], [0.047, 0.018], [0.036, 0.05], [0, 0.066]], 7, (b) => (b ? 'walnut' : 'cream'), true).position.set(...at);
      });
    }
    herb(g, 0.02, Y + 0.012, 0.135, 0.4);
  },
  hearty_hotpot: (g) => {
    pot(g, BROTH.hotpot);
    set(veg(g, 'brown_cap', 0.1), -0.05, S - 0.02, 0.03, 0, 0.2);
    set(veg(g, 'leek', 0.15), 0.05, S - 0.03, -0.05, 0.3, -0.5);
    chunk(g, 0.045, 'clay', 0.055, S + 0.008, 0.05, 0.6);
    chunk(g, 0.045, 'sand', -0.04, S + 0.008, -0.065, 0.2);
    curl(g, S + 0.03);
  },
  sunmelon_tart: (g) => {
    board(g);
    openCrust(g, BOARD_Y - 0.002, 'butter');
    for (let i = 0; i < 5; i++) { // wedges of melon, rind out, like a sun
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const w = put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.02, 3, 1, false, -0.42, 0.84), 'gold', 0.028 * Math.cos(a), BOARD_Y + 0.042, -0.028 * Math.sin(a), true);
      w.rotation.y = a + FLAT;
      put(g, new THREE.BoxGeometry(0.014, 0.026, 0.07), 'green', 0.108 * Math.cos(a), BOARD_Y + 0.043, -0.108 * Math.sin(a), true).rotation.y = a;
    }
    blob(g, 0.024, 'crimson', 0, BOARD_Y + 0.058, 0, [1, 1, 1], 7, 4);
  },
  honeyed_roots: (g) => {
    plate(g);
    set(veg(g, 'honey_root', 0.19), -0.1, Y + 0.045, -0.05, 0.2, -FLAT);
    set(veg(g, 'carrot', 0.2), -0.11, Y + 0.034, 0.06, -0.1, -FLAT);
    glaze(g, [[0.0, Y + 0.095, -0.06], [0.03, Y + 0.06, 0.07]], solid(CHARM.butter, 0.35));
    dome(g, 0.07, solid(CHARM.amber, 0.35), 0.03, Y - 0.001, 0.115, [1.3, 0.1, 0.6], 9, 2);
  },
  // ---- the fish kitchen: each dish shows its own fish ----
  mudfin_fritters: (g) => {
    plate(g);
    for (const [x, z] of [[-0.1, 0.06], [0.0, 0.105], [0.1, 0.05]] as const) blob(g, 0.052, 'gold', x, Y + 0.028, z, [1.1, 0.7, 0.9], 7, 4);
    lying(g, 'mudfin', 0.27, 0, Y + 0.012, -0.055, 0.12);
    dome(g, 0.028, 'butter', 0.13, Y, -0.03, [1, 0.6, 1], 6, 2);
  },
  minnow_skewers: (g) => {
    plate(g, 'green');
    for (const z of [-0.055, 0.055]) {
      put(g, new THREE.CylinderGeometry(0.007, 0.007, 0.4, 4), 'tan', 0, Y + 0.022, z, true).rotation.z = FLAT;
      set(fish(g, 'reed_minnow', 0.28), 0, Y + 0.03, z, z > 0 ? 0 : Math.PI, 0, -FLAT);
    }
  },
  goby_crisps: (g) => {
    bowl(g, 'butter');
    dome(g, 0.128, 'gold', 0, S - 0.004, 0, [1, 0.35, 1], 10, 2);
    for (const [x, z, a] of [[0.075, 0.05, 0.4], [-0.06, 0.08, 1.4], [0.06, -0.07, 2.3], [-0.085, -0.03, 3]] as const) put(g, new THREE.CylinderGeometry(0.036, 0.036, 0.01, 6), a > 2 ? 'sand' : 'butter', x, S + 0.045, z, true).rotation.set(0.6, a, 0.5);
    sunk(g, 'dune_goby', S + 0.045);
  },
  smoked_dace: (g) => {
    fishPlate(g, 'silver_dace', 'rust');
    for (const x of [-0.04, 0.06]) hoop(g, 0.032, 'orchid', x, Y, 0.1);
    leaf(g, 'forest', -0.11, Y + 0.01, 0.085, 0.5);
    curl(g, Y + 0.09, 0.02, -0.02);
  },
  loach_leek_pot: (g) => {
    pot(g, BROTH.loach);
    sunk(g, 'pond_loach', S);
    set(veg(g, 'leek', 0.13, false), -0.05, S + 0.004, -0.085, 0.1, -1.45);
  },
  catfish_chowder: (g) => {
    bowl(g, BROTH.chowder);
    sunk(g, 'moss_catfish', S);
    chunk(g, 0.045, 'sand', 0.05, S + 0.008, 0.075, 0.6);
    chunk(g, 0.04, 'sand', -0.02, S + 0.006, -0.09, 0.2);
  },
  glowgill_broth: (g) => {
    bowl(g, BROTH.glowgill);
    sunk(g, 'glowgill', S);
    set(veg(g, 'brown_cap', 0.075), 0.045, S - 0.016, 0.075, 0, 0.25);
  },
  frostfin_on_leeks: (g) => {
    plate(g, 'sky', undefined, true);
    for (const x of [-0.095, -0.03, 0.035, 0.1]) put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), x > 0 ? 'lime' : 'green', x, Y + 0.017, 0.012, true).rotation.set(FLAT, 0, 0.12);
    lying(g, 'frostfin_char', 0.36, 0, Y + 0.026, -0.01, 0.1);
  },
  peppered_pike: (g) => {
    fishPlate(g, 'stripe_pike', 'tan', 0.39, 0.0);
    set(veg(g, 'pepper', 0.13), -0.02, Y + 0.036, -0.1, 0.1, -FLAT);
    for (const [x, z] of [[-0.09, 0.08], [0.02, 0.095], [0.1, 0.07]] as const) blob(g, 0.012, 'outline', x, Y + 0.006, z, [1, 1, 1], 4, 3);
  },
  sturgeon_roast: (g) => {
    fishPlate(g, 'glass_sturgeon', 'plum', 0.4, -0.015);
    set(veg(g, 'honey_root', 0.12), -0.07, Y + 0.032, 0.085, 0.1, -FLAT);
    leaf(g, 'green', 0.09, Y + 0.012, 0.075, 0.6, 0.2);
  },
  // ---- field and cask ----
  barley_broth: (g) => {
    bowl(g, 'sand');
    set(veg(g, 'barley', 0.19), -0.03, S - 0.03, -0.04, 0.3, 0.35);
    set(veg(g, 'barley', 0.16), 0.01, S - 0.03, -0.05, 0.3, -0.35);
    for (const [x, z] of [[0.05, 0.05], [-0.04, 0.07]] as const) hoop(g, 0.03, 'green', x, S - 0.002, z);
    for (const [x, z] of [[0.0, 0.03], [0.09, 0.0], [-0.085, 0.02]] as const) blob(g, 0.017, 'butter', x, S + 0.002, z, [1.3, 0.7, 1], 5, 3);
  },
  parsnip_mash: (g) => {
    bowl(g, 'cream', 'gold');
    dome(g, 0.128, 'cream', 0, S - 0.006, 0, [1, 0.5, 1], 10, 3);
    const pat = put(g, new THREE.BoxGeometry(0.06, 0.024, 0.06), 'gold', 0.01, S + 0.062, 0.015, true);
    pat.rotation.set(0.08, 0.5, -0.06);
    dome(g, 0.05, 'butter', 0.015, S + 0.042, 0.025, [1.3, 0.3, 1.3], 8, 2);
    set(veg(g, 'parsnip', 0.13), -0.055, S + 0.0, -0.01, 0.4, 0.45);
    curl(g, S + 0.07, 0.05, -0.03, 0.12);
  },
  stuffed_cabbage: (g) => {
    plate(g, 'forest');
    for (const [z, c] of [[-0.085, 'lime'], [0.0, 'green'], [0.085, 'lime']] as const) {
      skin(g, [[0, -0.1], [0.036, -0.085], [0.046, 0], [0.036, 0.085], [0, 0.1]], 7, c, true).children.forEach((m) => { m.rotation.set(0, 0.1, FLAT, 'YXZ'); m.position.set(0, Y + 0.038, z); });
      dome(g, 0.045, 'red', 0, Y + 0.068, z, [1.2, 0.42, 0.72], 7, 2);
    }
    leaf(g, 'forest', -0.13, Y + 0.014, 0.05, 1.2, 0.2, 0.055, 0.8);
    leaf(g, 'forest', 0.135, Y + 0.014, -0.045, 1.6, -0.1, 0.055, 0.8);
  },
  squash_bake: (g) => {
    pieDish(g);
    put(g, new THREE.CircleGeometry(0.142, 12), 'butter', 0, PIE_Y + 0.002, 0, true).rotation.x = -FLAT;
    set(veg(g, 'butter_squash', 0.18), -0.085, PIE_Y + 0.045, -0.015, 0.35, -FLAT);
    for (const [x, z] of [[-0.05, 0.085], [0.045, 0.085], [0.05, -0.095]] as const) dome(g, 0.038, 'gold', x, PIE_Y, z, [1.2, 0.7, 1], 7, 2);
    herb(g, 0.1, PIE_Y + 0.014, 0.02, 0.4);
    curl(g, PIE_Y + 0.08, 0.02, -0.02);
  },
  plum_dumplings: (g) => {
    bowl(g, 'plum');
    for (const [x, z] of [[-0.062, 0.03], [0.055, 0.045], [0.005, -0.06]] as const) skin(g, [[0.045, -0.02], [0.06, 0.012], [0.032, 0.05], [0.012, 0.062], [0, 0.056]], 8, 'white', true, 0.05).position.set(x, S, z);
    set(veg(g, 'hedge_plum', 0.075), 0.082, S - 0.008, -0.05, 0.3, 0.1);
    curl(g, S + 0.05, -0.02, 0.0, 0.14);
  },
  emberroot_roast: (g) => {
    plate(g, 'crimson');
    set(veg(g, 'emberroot', 0.2), -0.12, Y + 0.072, -0.03, 0.12, -FLAT + 0.1);
    set(veg(g, 'parsnip', 0.2), -0.1, Y + 0.034, 0.095, -0.05, -FLAT);
    for (const [x, y, z] of [[-0.09, 0.05, 0.05], [0.12, 0.04, 0.05], [0.03, 0.16, -0.05]] as const) put(g, new THREE.OctahedronGeometry(0.014), solid(CHARM.amber, 0.5, 0.6), x, Y + y, z, true);
  },
  // ---- shore supper (the last three are ultra rare: a gold rim and gold flecks) ----
  sunspot_fry: (g) => {
    fishPlate(g, 'sunspot_bream', 'tan', 0.33);
    for (const [x, z, a] of [[-0.1, 0.08, 0.3], [-0.045, 0.105, 1.2], [0.015, 0.09, 0.2], [0.07, 0.1, 2]] as const) put(g, new THREE.BoxGeometry(0.07, 0.022, 0.022), 'gold', x, Y + 0.012, z, true).rotation.y = a;
    cy(g, 0.03, 0.03, 0.012, 'butter', Y + 0.004, 8, 0.12, -0.07, true);
  },
  shiner_glaze: (g) => {
    plate(g, 'rust', undefined, true);
    dome(g, 0.12, solid(CHARM.amber, 0.35), 0, Y - 0.001, 0, [1.25, 0.05, 0.9], 10, 2);
    lying(g, 'ember_shiner', 0.29, -0.015, Y + 0.004, -0.055, 0.12);
    lying(g, 'ember_shiner', 0.29, 0.015, Y + 0.004, 0.055, Math.PI + 0.12);
  },
  mistveil_soup: (g) => {
    bowl(g, 'silver');
    sunk(g, 'mistveil_roach', S);
    hoop(g, 0.032, 'lime', 0.045, S - 0.002, 0.075);
    leaf(g, 'green', -0.02, S + 0.01, -0.09, 0.4, 0.2);
  },
  tench_pie: (g) => fishPie(g, 'clover_tench'),
  stormwhisker_stew: (g) => {
    bowl(g, 'sky', 'navy', 'gold');
    sunk(g, 'stormwhisker', S);
    chunk(g, 0.042, 'cream', 0.05, S + 0.008, 0.075, 0.5);
    flecks(g, S + 0.1);
  },
  gar_steak: (g) => {
    fishPlate(g, 'lodestone_gar', 'gold', 0.4, -0.02);
    for (const [x, y] of [[-0.055, 0.07], [-0.015, 0.07], [0.025, 0.065]] as const) put(g, new THREE.BoxGeometry(0.011, 0.012, 0.045), 'outline', x, Y + y, -0.02, true).rotation.y = 0.4;
    set(veg(g, 'parsnip', 0.15), -0.06, Y + 0.024, 0.085, 0.05, -FLAT);
    flecks(g, Y + 0.12);
  },
  koi_glaze: (g) => {
    fishPlate(g, 'mirage_koi', 'gold', 0.36, -0.015);
    set(veg(g, 'berry', 0.05), -0.05, Y - 0.002, 0.095);
    flecks(g, Y + 0.12);
  },
  northlight_supper: (g) => {
    plate(g, 'gold', 'white', true);
    lying(g, 'northlight_char', 0.37, 0, Y, 0.02, 0.1);
    // the aurora: two bent ribbons over the fish
    for (const [r, c, z] of [[0.145, solid(CHARM.cyan, 0.5, 0.55), -0.03], [0.118, 'orchid', -0.02]] as const) put(g, new THREE.TorusGeometry(r, 0.009, 3, 9, Math.PI), c, 0, Y - 0.004, z, true);
    flecks(g, Y + 0.16);
  },
  // ---- hearth supper ----
  hearth_porridge: (g) => {
    bowl(g, 'cream', 'orange');
    dome(g, 0.124, 'sand', 0, S - 0.004, 0, [1, 0.22, 1], 10, 2);
    skin(g, [[0.05, 0.0], [0.042, 0.012], [0, 0.014]], 9, () => solid(CHARM.amber, 0.35), true).position.set(0.02, S + 0.018, 0.03); // a pool of honey
    set(veg(g, 'carrot', 0.14), 0.05, S - 0.02, -0.04, 0.3, -0.45);
    set(veg(g, 'barley', 0.17), -0.055, S - 0.02, -0.03, 0.2, 0.3);
    curl(g, S + 0.03, 0.02, 0.03);
  },
  root_hash: (g) => {
    plate(g, 'rust');
    for (const [x, z, c, a] of [[-0.09, 0.05, 'gold', 0.3], [0.09, -0.04, 'sand', 1], [0.02, 0.11, 'orchid', 0.7], [-0.1, -0.05, 'cream', 2], [0.1, 0.07, 'gold', 1.6], [-0.02, -0.11, 'clay', 0.2], [-0.04, 0.05, 'sand', 1.2], [0.05, 0.03, 'orchid', 0.4]] as const) chunk(g, 0.052, c, x, Y + 0.022, z, a, 0.12);
    set(veg(g, 'turnip', 0.09), -0.035, Y + 0.02, -0.01, 0.4, 0.2);
    set(veg(g, 'onion', 0.075), 0.05, Y + 0.026, 0.01, 0.4, -0.25);
    leaf(g, 'lime', 0.0, Y + 0.055, 0.065, 0.4, 0.2);
  },
  winter_roots_bake: (g) => {
    pieDish(g);
    put(g, new THREE.CircleGeometry(0.142, 12), 'butter', 0, PIE_Y + 0.002, 0, true).rotation.x = -FLAT;
    // rows of sliced roots, fanned: beet, parsnip, carrot
    [['crimson', -0.075], ['cream', 0], ['orange', 0.075]].forEach(([c, z]) => {
      for (const x of [-0.06, 0, 0.06]) put(g, new THREE.CylinderGeometry(0.042, 0.042, 0.016, 7), c as C, x * (z ? 0.95 : 1.35), PIE_Y + 0.016, z as number, true).rotation.z = 0.7;
    });
    leaf(g, 'green', 0.0, PIE_Y + 0.05, 0.0, 0.6, 0.2);
    curl(g, PIE_Y + 0.05, 0.02);
  },
  spiced_plum_pudding: (g) => {
    plate(g, 'plum');
    blob(g, 0.115, 'plum', 0, Y + 0.078, 0, [1, 0.82, 1], 11, 7);
    skin(g, [[0.092, -0.016], [0.086, 0.006], [0.05, 0.026], [0, 0.032]], 10, 'cream', true, 0.13).position.y = Y + 0.142;
    for (const [x, y, z] of [[0.1, 0.07, 0.05], [-0.08, 0.06, 0.082], [-0.09, 0.08, -0.06], [0.05, 0.05, -0.105]] as const) blob(g, 0.013, 'gold', x, Y + y, z, [1, 1, 1], 5, 3);
    blob(g, 0.02, 'red', 0, Y + 0.185, 0, [1, 1, 1], 6, 4);
    leaf(g, 'green', 0.036, Y + 0.18, 0.012, 0.3, 0.2, 0.034);
    leaf(g, 'green', -0.032, Y + 0.18, -0.012, 0.6, -0.2, 0.034);
  },
  pepper_pot: (g) => {
    pot(g, BROTH.pepper);
    set(veg(g, 'pepper', 0.17), -0.055, S - 0.02, 0.0, 0.3, 0.45);
    set(veg(g, 'pepper', 0.12), 0.07, S - 0.02, 0.03, 0.2, -0.5);
    chunk(g, 0.045, 'cream', 0.01, S + 0.008, 0.08, 0.6);
    chunk(g, 0.04, 'sand', 0.02, S + 0.008, -0.075, 0.2);
    curl(g, S + 0.03);
  },
  ember_hearth_pie: (g) => {
    pieDish(g);
    crust(g, 'gold', 'orange', solid(CHARM.red, 0.5, 0.7));
    set(veg(g, 'emberroot', 0.13), -0.02, CRUST_Y - 0.03, -0.01, 0.4, 0.15);
    set(veg(g, 'pumpkin', 0.06, false), 0.085, CRUST_Y - 0.02, -0.045, 0.3, -0.2);
    flecks(g, CRUST_Y + 0.08);
  },
  // ---- learning recipes: each has ONE thing no other dish has ----
  salt_crust_potatoes: (g) => {
    const y = Y;
    plate(g, 'sky');
    cy(g, 0.145, 0.155, 0.02, 'silver', y, 8, 0, 0, true);
    for (const [x, z, a] of [[-0.06, 0.05, 0.5], [0.07, 0.04, -0.6], [0, -0.07, 0.1]] as const) {
      blob(g, 0.056, 'clay', x, y + 0.05, z, [1.45, 0.9, 1]).rotation.y = a;
      dome(g, 0.054, 'white', x, y + 0.064, z, [1.36, 0.88, 0.98], 7, 2).rotation.y = a;
    }
    for (const [x, z, a] of [[0.01, 0.13, 0.4], [-0.13, -0.05, 0.9], [0.13, -0.06, 0.2]] as const) cube(g, 0.026, 'white', x, y + 0.032, z, a);
    leaf(g, 'green', 0, y + 0.115, -0.07, 0.6, 0.2);
  },
  kelp_barley_broth: (g) => {
    bowl(g, BROTH.kelp);
    for (const [x, z, h, c] of [[-0.05, -0.03, 0.15, 'forest'], [0.0, 0.05, 0.1, 'green']] as const) {
      put(g, withCharmDetail(0.4, () => taper([[0, -0.02, 0, 0.022], [-0.03, h * 0.35, 0.01, 0.026], [0.025, h * 0.7, -0.01, 0.022], [-0.01, h, 0, 0.006]], 16, 14)), c, x, 0.12, z, true);
    }
    for (const [x, z] of [[0.07, 0.0], [0.05, -0.06], [-0.07, 0.06]] as const) sp(g, 0.02, 'butter', x, 0.124, z, true, 5, 3);
    set(veg(g, 'barley', 0.16), 0.05, S - 0.02, 0.04, 0.2, -0.5);
  },
  minted_mash: (g) => {
    bowl(g, 'cream');
    dome(g, 0.128, 'cream', 0, S - 0.006, 0, [1, 0.45, 1], 10, 3);
    dome(g, 0.075, 'white', 0, 0.152, 0, [1, 0.5, 1], 8, 2);
    for (const a of [0, 2.1, 4.2]) leaf(g, a ? 'green' : 'lime', 0.045 * Math.cos(a), 0.205, -0.045 * Math.sin(a), a, 0.55, 0.07, 0.6);
    for (const [x, z] of [[0.08, 0.05], [-0.07, 0.07], [0.01, -0.095]] as const) sp(g, 0.013, 'green', x, 0.155, z, true, 5, 3);
  },
  bone_broth: (g) => {
    bowl(g, 'sand');
    boneIn(g, -0.01, 0.17, -0.01, 0.5);
    set(veg(g, 'cabbage', 0.07), 0.065, S - 0.018, 0.05, 0.3, 0.1);
    leaf(g, 'lime', 0.03, 0.135, 0.09, 0.8, 0.2);
    leaf(g, 'lime', -0.08, 0.132, 0.05, 2.2);
  },
  salt_baked_dace: (g) => {
    plate(g, 'steel', undefined, true);
    dome(g, 0.12, 'white', 0, Y, 0, [1.3, 0.3, 0.95], 10, 3);
    lying(g, 'silver_dace', 0.35, 0, Y + 0.022, -0.005, 0.12);
    for (const [x, z, a] of [[-0.09, 0.085, 0.3], [0.03, 0.105, 0.8], [0.12, -0.075, 0.4], [-0.05, -0.1, 0.1]] as const) cube(g, 0.028, 'silver', x, Y + 0.016, z, a);
    cy(g, 0.028, 0.028, 0.012, 'butter', Y + 0.01, 8, 0.115, 0.075, true);
  },
  miners_pasty: (g) => {
    // on a round board; the half moon stands on its flat side, crimped along the top, the same from the front and the back
    board(g);
    dome(g, 0.13, 'sand', 0, BOARD_Y - 0.002, 0, [1.04, 0.98, 0.56], 10, 4);
    put(g, new THREE.TorusGeometry(0.13, 0.021, 4, 10, Math.PI), 'tan', 0, BOARD_Y, 0, true);
    for (let i = 0; i < 7; i++) sp(g, 0.029, i % 2 ? 'sand' : 'oak', 0.136 * Math.cos(((i + 0.25) / 6.5) * Math.PI), BOARD_Y + 0.006 + 0.13 * Math.sin(((i + 0.25) / 6.5) * Math.PI), 0, true, 5, 3);
    for (const s of [-1, 1]) for (const x of [-0.035, 0.035]) put(g, new THREE.BoxGeometry(0.01, 0.04, 0.014), 'walnut', x, 0.095, s * 0.056, true).rotation.set(-s * 0.4, 0, -0.4);
    cube(g, 0.024, 'white', 0.1, 0.045, 0.1, 0.4);
    sp(g, 0.026, 'walnut', -0.09, 0.048, 0.115, true, 5, 3);
  },
  honey_cakes: (g) => {
    const y = Y;
    plate(g, 'oak');
    cy(g, 0.092, 0.092, 0.13, 'sand', y, 10, 0, 0, true); // the pale sides show between three browned cakes
    [0.006, -0.008, 0.004].forEach((x, i) => cy(g, 0.1, 0.104, 0.032, 'clay', y + i * 0.046, 10, x, 0, true));
    cy(g, 0.085, 0.102, 0.016, 'gold', y + 0.126, 10, 0, 0, true);
    for (const [a, h] of [[0.4, 0.06], [1.9, 0.1], [3.4, 0.055], [4.9, 0.09]] as const) cy(g, 0.016, 0.019, h, 'gold', y + 0.136 - h, 4, 0.1 * Math.cos(a), -0.1 * Math.sin(a), true);
    cy(g, 0.042, 0.042, 0.028, 'orange', y + 0.14, 6, 0, 0, true);
    cy(g, 0.027, 0.027, 0.004, 'butter', y + 0.168, 6, 0, 0, true);
  },
  smoked_trout: (g) => {
    // a driftwood plank instead of a plate
    put(g, new THREE.BoxGeometry(0.4, 0.035, 0.2), 'walnut', 0, 0.0175, 0);
    for (const z of [-0.055, 0.055]) put(g, new THREE.BoxGeometry(0.37, 0.008, 0.05), 'tan', 0, 0.039, z);
    for (const [x, z, a, c] of [[-0.09, 0.05, 0.4, 'green'], [0.03, -0.065, 2.8, 'lime'], [0.07, 0.055, 1.0, 'green']] as const) leaf(g, c, x, 0.05, z, a, 0.05, 0.08, 0.6);
    lying(g, 'copper_trout', 0.38, 0, 0.044, 0, 0.08);
    curl(g, 0.13, -0.02);
  },
  puddocks_stew: (g) => {
    // Puddock's frog pot: green, two eyes on the rim, a grin; the bone and potatoes in the stew
    pot(g, 'walnut', 'green', 'lime', null);
    for (const x of [-0.07, 0.07]) {
      sp(g, 0.044, 'lime', x, 0.142, 0.12, false, 6, 3);
      sp(g, 0.031, 'white', x, 0.15, 0.142, false, 6, 3);
      sp(g, 0.017, 'night', x, 0.152, 0.164, false, 5, 3);
    }
    for (const x of [-0.045, 0, 0.045]) put(g, new THREE.BoxGeometry(0.034, 0.012, 0.012), 'pine', x, 0.066 + x * x * 5, 0.15 - x * x * 5).rotation.z = x * 11;
    sp(g, 0.034, 'sand', 0.05, 0.13, 0.03, true, 6, 3);
    boneIn(g, -0.01, 0.18, -0.04, 0.2);
  },
  full_garden_pie: (g) => {
    pieDish(g);
    openCrust(g, PIE_Y - 0.012, 'orange');
    for (const d of [-0.05, 0.05]) {
      put(g, new THREE.BoxGeometry(0.24, 0.014, 0.026), 'sand', 0, PIE_Y + 0.03, d, true);
      put(g, new THREE.BoxGeometry(0.026, 0.014, 0.24), 'tan', d, PIE_Y + 0.036, 0, true);
    }
    set(veg(g, 'pumpkin', 0.075, false), -0.01, PIE_Y + 0.03, 0.015, 0.2);
    set(veg(g, 'cabbage', 0.07), 0.085, PIE_Y + 0.026, -0.05, 0.3);
    set(veg(g, 'carrot', 0.12), -0.055, PIE_Y, -0.055, 0.2, 0.3);
  },
  lantern_feast: (g) => {
    plate(g, 'gold', 'navy', true);
    for (const [x, z, a] of [[-0.1, -0.075, 0.5], [0.1, 0.07, 2.4]] as const) leaf(g, 'green', x, Y + 0.014, z, a, 0.05, 0.052, 0.7);
    lying(g, 'lantern_carp', 0.33, 0, Y + 0.004, -0.02, 0.12);
    for (const [x, z, s] of [[-0.1, 0.085, 0.075], [0.0, 0.11, 0.08]] as const) set(veg(g, 'glowcap', s), x, Y - 0.002, z);
    flecks(g, Y + 0.14);
  },
  long_table_roast: (g) => {
    const y = Y;
    plate(g, 'butter');
    dome(g, 0.1, 'crimson', 0, y + 0.075, 0, [1.4, 0.8, 1]).rotation.x = Math.PI;
    dome(g, 0.104, 'orange', 0, y + 0.075, 0, [1.4, 0.88, 1.01]);
    for (const [x, z] of [[-0.06, 0.092], [0.05, 0.096], [0.01, -0.1]] as const) cy(g, 0.015, 0.018, 0.055, 'gold', y + 0.04, 4, x, z, true);
    blob(g, 0.032, 'butter', -0.03, y + 0.162, 0.01, [2, 0.4, 1], 5, 3);
    for (const lean of [-0.5, 0, 0.5]) put(g, new THREE.ConeGeometry(0.022, 0.09, 4), lean ? 'green' : 'lime', 0.155, y + 0.1, lean * 0.07, true).rotation.set(lean, 0, -1.0);
    for (const [x, z] of [[-0.12, 0.115], [0.1, -0.13]] as const) {
      blob(g, 0.04, 'orange', x, y + 0.034, z, [1.1, 0.85, 1.1]);
      cy(g, 0.005, 0.009, 0.018, 'forest', y + 0.062, 3, x, z, true);
    }
    flecks(g, y + 0.19);
  },
};

// ---- the free-slot dishes: the member IS the dish ----
/** One root in an iron pot of its own colour. */
function rootPot(g: G, id: Veg): void {
  const [soup, bit] = ({ turnip: ['orchid', 'cream'], potato: ['tan', 'sand'], carrot: ['orange', 'gold'], onion: ['sand', 'cream'], beet: ['crimson', 'orchid'], leek: ['green', 'lime'], honey_root: ['gold', 'butter'] } as Record<string, [C, C]>)[id] ?? ['oak', 'sand'];
  pot(g, soup);
  const long = id === 'carrot' || id === 'leek' || id === 'honey_root';
  // a long root dives in head first (its greens up), a round one floats
  if (id === 'carrot') set(veg(g, id, 0.15), -0.03, S - 0.05, 0, 0.3, 0.35);
  else set(veg(g, id, long ? 0.16 : 0.13), -0.03, S - (long ? 0.04 : 0.03), 0, 0.3, long ? 0.4 : 0.15);
  chunk(g, 0.05, bit, 0.07, S + 0.01, 0.045, 0.5);
  chunk(g, 0.045, bit, 0.055, S + 0.008, -0.065, 1.2);
  curl(g, S + 0.03, 0.05);
}
/** The same root roasted, whole and in pieces, on a rust-rimmed plate. */
function rootRoast(g: G, id: Veg): void {
  plate(g, 'rust');
  const bit = ({ turnip: 'orchid', potato: 'tan', carrot: 'orange', onion: 'sand', beet: 'crimson', leek: 'green', honey_root: 'gold' } as Record<string, C>)[id] ?? 'clay';
  const thin = ({ carrot: 0.036, leek: 0.024, honey_root: 0.05 } as Record<string, number>)[id];
  if (id === 'turnip') {
    // cut and seared like roasted_turnip, two halves
    set(turnipHalf(g, 0.088), -0.088, Y + 0.078, -0.015, -0.6, 0, 0.36);
    set(turnipHalf(g, 0.088), 0.092, Y + 0.078, -0.02, 0.6, 0, 0.36);
  } else if (thin) {
    set(veg(g, id, 0.2), -0.11, Y + thin, -0.07, 0.1, -FLAT);
    set(veg(g, id, 0.16), -0.1, Y + thin * 0.8, 0.045, -0.1, -FLAT);
  } else {
    set(veg(g, id, 0.145), -0.035, Y - 0.004, -0.03, 0.3, 0.12);
    set(veg(g, id, 0.1, false), 0.09, Y - 0.002, 0.035, 1.2, 0.35);
  }
  for (const [x, z, a] of [[-0.055, 0.128, 0.3], [0.03, 0.122, 1]] as const) chunk(g, 0.042, bit, x, Y + 0.018, z, a, 0.12);
  herb(g, 0.115, Y + 0.012, -0.06, 0.4);
}
/** A bent piece of fruit: a torus arc with both ends closed (an open tube shows its inside from the side). */
function bentPiece(r: number, t: number, len: number): THREE.BufferGeometry {
  const cap = (end: number): THREE.BufferGeometry => new THREE.CircleGeometry(t, 4).rotateX(end === 0 ? Math.PI / 2 : -Math.PI / 2).translate(r, 0, 0).rotateZ(end);
  return mergeGeometries([new THREE.TorusGeometry(r, t, 4, 3, len), cap(0), cap(len)], false)!;
}
/** A long oven dish with two ears and a painted line, full of glazed fruit: the dish of the bag picture (26 Dec; it was a whole fruit on a
 *  round plate). The fill differs per fruit: berries in a heap, strips of pepper, pumpkin wedges, melon slices with their rind. */
function fruitGlaze(g: G, id: Veg): void {
  ovenDish(g, solid(id === 'berry' ? '#4a1c3a' : '#8a3416', 0.4));
  const arc = (r: number, t: number, len: number, c: C, x: number, y: number, z: number, turn: number, lean = 0): void =>
    void put(g, bentPiece(r, t, len), c, x, y, z, true).rotation.set(-FLAT + lean, 0, turn);
  const T = OVEN_Y + (id === 'berry' ? 0 : 0.01);
  if (id === 'berry')
    for (const [x, z, y, c] of [[-0.115, 0.02, 0, 'navy'], [-0.07, -0.045, 0, 'crimson'], [-0.062, 0.05, 0, 'plum'], [-0.01, -0.052, 0, 'navy'], [0, 0.055, 0, 'crimson'], [0.055, -0.045, 0, 'plum'], [0.065, 0.045, 0, 'navy'], [0.118, 0, 0, 'red'], [-0.06, 0.002, 0.03, 'red'], [-0.002, 0.004, 0.036, 'plum'], [0.056, 0.002, 0.03, 'navy']] as const)
      put(g, new THREE.IcosahedronGeometry(0.034), c, x, T + 0.012 + y, z, true).rotation.set(x * 30, z * 40, 0);
  else if (id === 'pepper')
    for (const [x, z, turn, c, y] of [[-0.1, 0.045, 0.3, 'red', 0], [-0.03, -0.03, 2.6, 'crimson', 0], [0.05, 0.05, 0.9, 'red', 0], [0.11, -0.02, 2.2, 'crimson', 0], [-0.07, -0.02, 1.2, 'orange', 0.014], [0.03, 0.02, 0.2, 'orange', 0.02], [-0.11, 0.01, 1.8, 'green', 0.016], [0.09, 0.03, 1.5, 'green', 0.02]] as const)
      arc(0.045, 0.013, 2, c, x, T + 0.008 + y, z, turn);
  else if (id === 'pumpkin')
    for (const [x, z, turn, c, y] of [[-0.1, 0.03, 0.4, 'orange', 0], [-0.045, -0.03, 0.9, 'rust', 0], [0.015, 0.035, 0.3, 'orange', 0.004], [0.065, -0.03, 1, 'orange', 0], [0.115, 0.03, 0.5, 'rust', 0], [-0.03, 0.01, 1.3, 'orange', 0.026], [0.06, 0.012, 0.2, 'orange', 0.026]] as const)
      arc(0.04, 0.024, 2.1, c, x, T + 0.012 + y, z, turn, 0.25);
  else
    for (let i = 0; i < 5; i++) {
      const x = -0.115 + i * 0.05;
      arc(0.05, 0.021, 2.6, i % 2 ? 'orange' : 'butter', x, T + 0.004, 0.02, -0.75, 0.55);
      if (i % 2 === 0) arc(0.076, 0.009, 2.6, 'green', x, T + 0.004, 0.02, -0.75, 0.55);
    }
}
/** Every fish pie is the SAME golden pie (owner 24 Dec: no whole fish on a crust). Which fish is in it shows on the round pastry badge in the
 *  middle: a small flat picture of that fish in its own colours, lying flat so it reads from every side. The bag icon has the same badge. */
function fishPie(g: G, id: string): void {
  pieDish(g);
  crust(g, undefined, undefined, 'walnut', false);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    put(g, new THREE.OctahedronGeometry(0.02), 'rust', 0.108 * Math.cos(a), CRUST_Y - 0.013, -0.108 * Math.sin(a), true).rotation.set(0, a, -0.55);
    g.children[g.children.length - 1]!.scale.set(1.1, 0.35, 0.36);
  }
  put(g, new THREE.CylinderGeometry(0.088, 0.094, 0.016, 16), 'rust', 0, CRUST_Y + 0.002, 0, true);
  put(g, new THREE.CircleGeometry(0.077, 16), 'cream', 0, CRUST_Y + 0.0115, 0, true).rotation.x = -Math.PI / 2;
  fishPicture(g, id, 0.147, CRUST_Y + 0.013);
}
const SLOTS: readonly (readonly [RegExp, (g: G, member: string) => void])[] = [
  [/^root_pot_(.+)$/, (g, m) => rootPot(g, m as Veg)],
  [/^root_roast_(.+)$/, (g, m) => rootRoast(g, m as Veg)],
  [/^fruit_glaze_(.+)$/, (g, m) => fruitGlaze(g, m as Veg)],
  [/^fish_pie_(.+)$/, fishPie],
];

const NET_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const nets = new Map<string, THREE.BufferGeometry>();

/**
 * Builds the dish into `g`; false = an unknown id, which gets a plain helping in its own colour. 29 Dec: a dish with a model of its own (dishNets.ts) is that model;
 * its empty plate is still the recipe's below, made only when somebody has eaten it (carryModels3d.ts setCarryEmpty).
 */
export function buildDish(g: G, item: string): boolean {
  const net = DISH_NETS[item];
  if (!net) return buildRecipe(g, item);
  let geo = nets.get(item);
  if (!geo) nets.set(item, (geo = netGeometry(net, 0.9)));
  const m = new THREE.Mesh(geo, NET_MAT);
  m.castShadow = true;
  m.userData.contents = true;
  g.add(m);
  g.userData.leftover = (into: G) => buildRecipe(into, item);
  return true;
}
function buildRecipe(g: G, item: string): boolean {
  const own = DISHES[item];
  if (own) {
    own(g);
    return true;
  }
  for (const [re, make] of SLOTS) {
    const m = re.exec(item);
    if (m) {
      make(g, m[1]!);
      return true;
    }
  }
  plate(g);
  dome(g, 0.11, solid(itemColor(item as Parameters<typeof itemColor>[0]), 0.7), 0, Y, 0, [1, 0.7, 1], 10, 3);
  return false;
}
