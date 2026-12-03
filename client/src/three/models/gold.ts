// GOLD AS FURNITURE (owner 2 Dec, shared/src/goldFurni.ts): the display pieces of wallet gold, Habbo-like coin furni in our own chunky
// family look. Small pieces (coins on a little stand, the coin bag, the ingot) sit anywhere on a bar or table top; the gold stack and the
// vault chest stand on the floor. Warm metal from the EMBER ramp (gold), the BRICK ramp (bronze) and the STONE ramp (silver); every
// metal is one shared material, so a model bakes to a handful of draw calls.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { bl, bx, cy, iron, rod, type Build } from './common.ts';
import { sph } from './chunky.ts';

/** Polished metal: one shared material per palette step. */
const metal = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.32, metal: 0.55 });
const GOLD = (): THREE.Material => metal('gold');
const GOLD_LIGHT = (): THREE.Material => metal('butter');
const GOLD_DARK = (): THREE.Material => metal('orange');

interface CoinLook {
  face: PaletteName;
  rim: PaletteName;
  emblem: PaletteName;
}
const BRONZE: CoinLook = { face: 'clay', rim: 'rust', emblem: 'sand' };
const SILVER: CoinLook = { face: 'silver', rim: 'steel', emblem: 'white' };
const GOLDEN: CoinLook = { face: 'gold', rim: 'orange', emblem: 'butter' };

/** A coin standing on its edge facing +z (centre at x, y, z): the face disc, a raised rim and an emblem on the front. */
function uprightCoin(p: THREE.Object3D, r: number, look: CoinLook, emblem: 'dot' | 'star' | 'crown', x: number, y: number, z: number): void {
  const coin = new THREE.Group();
  coin.position.set(x, y, z);
  const face = cy(coin, r, r, 0.08, metal(look.face), 0, -0.04, 0, 16);
  face.rotation.x = Math.PI / 2;
  face.position.set(0, 0, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.03, 6, 16), metal(look.rim));
  rim.position.set(0, 0, 0.04);
  coin.add(rim);
  const back = rim.clone();
  back.position.z = -0.04;
  coin.add(back);
  const e = metal(look.emblem);
  if (emblem === 'dot') bx(coin, r * 0.62, r * 0.62, 0.03, e, 0, -r * 0.31, 0.045, 0.012);
  else if (emblem === 'star') {
    const a = bx(coin, r * 0.3, r * 1.0, 0.03, e, 0, -r * 0.5, 0.045, 0);
    const b = bx(coin, r * 0.3, r * 1.0, 0.03, e, 0, -r * 0.5, 0.045, 0);
    a.rotation.z = Math.PI / 4;
    b.rotation.z = -Math.PI / 4;
  } else {
    bx(coin, r * 0.9, r * 0.28, 0.03, e, 0, -r * 0.38, 0.045, 0);
    for (const dx of [-0.33, 0, 0.33]) bx(coin, r * 0.24, r * (dx === 0 ? 0.55 : 0.4), 0.03, e, dx * r, -r * 0.1, 0.045, 0);
  }
  p.add(coin);
}

/** A coin lying flat (y = its bottom). */
function flatCoin(p: THREE.Object3D, r: number, look: CoinLook, x: number, y: number, z: number): void {
  cy(p, r, r, 0.045, metal(look.face), x, y, z, 12);
  cy(p, r * 0.6, r * 0.6, 0.012, metal(look.emblem), x, y + 0.045, z, 10);
}

/** One coin on a little oak display stand. */
const coinOnStand = (look: CoinLook, emblem: 'dot' | 'star' | 'crown', r: number): Build => (m) => {
  bx(m, r * 2.1, 0.06, 0.3, 'oak', 0, 0, 0, 0.025);
  bx(m, r * 1.4, 0.03, 0.16, 'crimson', 0, 0.06, 0, 0.01);
  uprightCoin(m, r, look, emblem, 0, 0.075 + r, 0);
  flatCoin(m, r * 0.62, look, r * 1.25, 0, 0.2);
  flatCoin(m, r * 0.62, look, -r * 1.2, 0, 0.22);
};

/** A tied cloth bag of coins with a few spilled in front. */
// ICONS R12 (it read as a clay pot): a tan cloth sack, a pinched neck under a FAT crimson cord with a bow tail, a ragged frill, gold
// coins standing up out of the mouth and a big gold coin stamp on the front. Still under 0.5 high (gold.test.ts).
const coinBag: Build = (m) => {
  const body = bl(m, 0.18, 'tan', 0, 0.16, 0, 2);
  body.scale.set(1.05, 0.9, 1);
  cy(m, 0.06, 0.11, 0.08, 'tan', 0, 0.27, 0, 10);
  cy(m, 0.075, 0.075, 0.04, 'crimson', 0, 0.3, 0, 10);
  rod(m, [0.05, 0.32, 0.06], [0.1, 0.2, 0.15], 0.022, 'crimson', 5);
  // The open mouth: a ragged frill and coins standing in it.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    sph(m, 0.045, 'tan', Math.cos(a) * 0.09, 0.37, Math.sin(a) * 0.09);
  }
  for (const [x, rz] of [[-0.04, 0.3], [0.04, -0.25]] as const) {
    const c = cy(m, 0.06, 0.06, 0.025, GOLD(), x, 0, 0, 12);
    c.rotation.set(Math.PI / 2, 0, rz);
    c.position.set(x, 0.42, 0);
  }
  // A big stamped gold coin on the front.
  const mark = cy(m, 0.07, 0.07, 0.02, GOLD(), 0, 0, 0, 12);
  mark.rotation.x = Math.PI / 2;
  mark.position.set(0, 0.15, 0.185);
  bx(m, 0.04, 0.04, 0.012, GOLD_DARK(), 0, 0.13, 0.198, 0);
  flatCoin(m, 0.09, GOLDEN, 0.24, 0, 0.14);
  flatCoin(m, 0.085, GOLDEN, 0.08, 0, 0.27);
  flatCoin(m, 0.085, GOLDEN, 0.17, 0.045, 0.2);
};

/** One gold ingot along z: a bevelled bar (narrower top), a stamp on the top face. y = its bottom. */
function ingot(p: THREE.Object3D, x: number, y: number, z: number, len = 0.42, wid = 0.2, h = 0.11): void {
  // A 4-sided cylinder turned 45 degrees is a square frustum (half side = radius x 0.707); scaled in the geometry to the bar's size.
  const geo = new THREE.CylinderGeometry(0.58, 0.707, h, 4);
  geo.rotateY(Math.PI / 4);
  geo.scale(wid, 1, len);
  const bar = new THREE.Mesh(geo, GOLD());
  bar.position.set(x, y + h / 2, z);
  p.add(bar);
  bx(p, wid * 0.5, 0.008, len * 0.4, GOLD_DARK(), x, y + h, z, 0);
  bx(p, wid * 0.3, 0.01, len * 0.15, GOLD_LIGHT(), x, y + h, z, 0);
}

/** The ingot alone: one bar on a small felt cloth. */
const goldIngot: Build = (m) => {
  bx(m, 0.36, 0.02, 0.56, 'crimson', 0, 0, 0, 0.008);
  ingot(m, 0, 0.02, 0);
};

/** The gold stack: a pyramid of ingots (3, 2, 1) on a low oak pallet. */
const goldStack: Build = (m, w, d) => {
  const W = Math.min(w, d) * 0.86;
  bx(m, W, 0.08, W * 0.8, 'oak', 0, 0, 0, 0.02);
  for (const x of [-0.3, 0.3]) bx(m, 0.08, 0.05, W * 0.82, 'walnut', x, 0.01, 0, 0.01);
  const step = 0.24;
  const rows = [3, 2, 1];
  let y = 0.08;
  for (const n of rows) {
    for (let i = 0; i < n; i++) ingot(m, (i - (n - 1) / 2) * step, y, 0, 0.5, 0.21, 0.12);
    y += 0.12;
  }
  flatCoin(m, 0.06, GOLDEN, W * 0.42, 0.08, W * 0.32);
};

/** The vault chest: iron-banded oak, the lid thrown back, heaped with gold coins. */
const vaultChest: Build = (m, w, d) => {
  const W = w * 0.84;
  const D = d * 0.62;
  const H = 0.42;
  bx(m, W, H, D, 'oak', 0, 0, 0, 0.03);
  bx(m, W * 1.02, 0.05, D * 1.02, 'walnut', 0, 0, 0, 0.01);
  // Iron bands round the body and the corners.
  for (const x of [-W * 0.32, W * 0.32]) bx(m, 0.06, H + 0.01, D + 0.02, iron('slate'), x, 0, 0, 0.01);
  bx(m, W + 0.02, 0.05, D + 0.02, iron('slate'), 0, H - 0.08, 0, 0.01);
  // Lock plate and keyhole.
  bx(m, 0.14, 0.14, 0.03, GOLD_DARK(), 0, H - 0.22, D / 2 + 0.01, 0.01);
  bx(m, 0.03, 0.06, 0.02, 'outline', 0, H - 0.19, D / 2 + 0.025, 0);
  // The heap of coins: a low gold dome with loose coins on it.
  const heap = bl(m, 0.3, GOLD(), 0, H - 0.04, 0.02, 2);
  heap.scale.set(W / 0.66, 0.42, D / 0.66);
  for (const [x, z, y] of [[-0.18, 0.06, 0.08], [0.12, -0.04, 0.1], [0.24, 0.1, 0.05], [-0.05, 0.12, 0.1]] as const) flatCoin(m, 0.06, GOLDEN, x, H + y, z);
  // The lid, open and leaning back on its hinge.
  const lid = new THREE.Group();
  lid.position.set(0, H, -D / 2);
  lid.rotation.x = -1.95;
  bx(lid, W, 0.07, D, 'oak', 0, 0, D / 2, 0.025);
  for (const x of [-W * 0.32, W * 0.32]) bx(lid, 0.06, 0.09, D + 0.02, iron('slate'), x, -0.01, D / 2, 0.01);
  m.add(lid);
};

export const GOLD_MODELS: Record<string, Build> = {
  coin_bronze: coinOnStand(BRONZE, 'dot', 0.175),
  coin_silver: coinOnStand(SILVER, 'star', 0.185),
  coin_gold: coinOnStand(GOLDEN, 'crown', 0.195),
  coin_bag: coinBag,
  gold_ingot: goldIngot,
  gold_stack: goldStack,
  vault_chest: vaultChest,
};
