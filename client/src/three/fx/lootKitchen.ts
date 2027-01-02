// Kitchen ingredients on the ground, with the containers and boards from their bag pictures.
import { Color, Matrix4 } from 'three';
import { chip } from '../mobs/miteStone.ts';
import { Bits, mix } from './lootBits.ts';
import { ball, lump, plate, turn } from './lootShapesMore.ts';

function flour(): Bits[] {
  const sack = new Bits('plain');
  // The sides tuck in under a thick turned-back cuff.
  turn(sack, [[0, 0], [0.105, 0], [0.145, 0.035], [0.15, 0.092], [0.115, 0.203], [0.1, 0.231], [0.125, 0.24],
    [0.127, 0.263], [0.11, 0.276], [0.094, 0.258], [0, 0.25]], (k, i) =>
    mix('#b36636', '#ffe1a0', (k === 6 ? 0.18 : k >= 7 ? 0.94 : 0.56) + chip(i, 7) * 0.1), [0, 0, 0], 14, 0.05);
  turn(sack, [[0, 0.242], [0.11, 0.262], [0.08, 0.289], [0.037, 0.328], [0, 0.337]],
    (k) => mix('#ead6bd', '#fffcf0', k / 4), [0, 0, 0], 12, 0.1);
  return [sack];
}

function sugar(): Bits[] {
  const bowl = new Bits('plain');
  turn(bowl, [[0, 0], [0.09, 0], [0.102, 0.021], [0.148, 0.06], [0.165, 0.122], [0.175, 0.134],
    [0.17, 0.152], [0.154, 0.155], [0.145, 0.13], [0, 0.125]], (k) =>
    mix('#004d92', '#4df2ff', k < 5 ? k * 0.12 : k === 5 ? 0.22 : 0.87), [0, 0, 0], 16);
  const sugar = new Bits('gem');
  turn(sugar, [[0, 0.12], [0.155, 0.143], [0.115, 0.204], [0.044, 0.267], [0, 0.277]],
    (k, i) => mix('#b4cbe9', '#ffffff', 0.21 * k + chip(i, k) * 0.14), [0, 0, 0], 12, 0.065);
  for (let i = 0; i < 10; i++) {
    const r = 0.09 + 0.043 * chip(i, 12);
    lump(sugar, [Math.cos(i * 2.4) * r, 0.309 - r, Math.sin(i * 2.4) * r], 0.016, i, new Color('#96b7dd'), new Color('#ffffff'));
  }
  return [bowl, sugar];
}

function board(): Bits {
  const wood = new Bits('wood', [1, 0, 0]);
  plate(wood, [[-0.18, -0.15], [0.18, -0.15], [0.2, -0.13], [0.2, 0.13], [0.18, 0.15],
    [-0.18, 0.15], [-0.2, 0.13], [-0.2, -0.13]], 0, 0.036, new Color('#bc7143'), new Color('#81412d'));
  return wood;
}

function dough(): Bits[] {
  const dough = new Bits('plain');
  const flour = new Color('#fff8e4');
  ball(dough, [-0.056, 0.037, 0.028], 0.132, flour, 0.055);
  ball(dough, [0.077, 0.037, -0.033], 0.106, flour, 0.065);
  dough.move = new Matrix4().makeScale(1.13, 1, 0.96);
  turn(dough, [[0, 0.036], [0.102, 0.036], [0.139, 0.062], [0.141, 0.116], [0.12, 0.172],
    [0.092, 0.205], [0.048, 0.22], [0, 0.222]], (k) => mix('#df9152', '#ffebbc', k / 7), [0, 0, 0], 16, 0.067);
  // A soft fold rolled back over the ball.
  dough.move = new Matrix4().makeRotationY(-0.61).multiply(new Matrix4().makeScale(0.61, 1, 1));
  ball(dough, [-0.071, 0.161, 0], 0.117, (k) => mix('#dc8e51', '#fff2c8', k / 6), 0.6, 12);
  return [board(), dough];
}

function rawKroket(): Bits[] {
  const crumbs = new Bits('plain');
  for (const sign of [-1, 1]) {
    crumbs.move = new Matrix4().makeTranslation(-0.016 * sign, 0.1, 0.069 * sign).multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    turn(crumbs, [[0, -0.168], [0.039, -0.161], [0.057, -0.144], [0.064, -0.119], [0.064, 0.119],
      [0.057, 0.144], [0.039, 0.161], [0, 0.168]], (k, i) => mix('#de8c4a', '#ffd799', 0.6 + chip(i, k) * 0.16), [0, 0, 0], 12, 0.036);
    for (let i = 0; i < 6; i++) {
      const a = 1.14 * Math.sin(i * 2.4 + sign);
      lump(crumbs, [0.061 * Math.cos(a), i * 0.047 - 0.1175, 0.061 * Math.sin(a)], 0.012, i, new Color('#a65a25'), new Color('#ffd794'));
    }
  }
  return [board(), crumbs];
}

export const KITCHEN_LOOT: Readonly<Record<string, () => Bits[]>> = { flour, sugar, dough, raw_kroket: rawKroket };
