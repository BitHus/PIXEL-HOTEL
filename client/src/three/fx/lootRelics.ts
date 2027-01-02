// Small treasures, following the colours and silhouettes of their bag pictures.
import { Bits, mix, type P } from './lootBits.ts';
import { ball, circle, col, hoop, plate, tip, tube, turn } from './lootShapesMore.ts';

function throne(): Bits[] {
  const wood = new Bits('wood'), velvet = new Bits('plain'), gold = new Bits('brass');
  wood.move = velvet.move = gold.move = tip(0, 0, 0, 0, 49);
  for (const x of [-0.105, 0.105]) {
    for (const z of [-0.08, 0.08]) {
      tube(wood, [[x, 0, z], [x, 0.09, z], [x, z < 0 ? 0.35 : 0.195, z]], [0.016, 0.028, 0.02], col('plum'));
      ball(gold, [x, z < 0 ? 0.35 : 0.195, z], 0.025, col('gold'), 1.3, 6);
    }
    tube(wood, [[x, 0.18, 0.09], [x, 0.18, -0.08]], 0.022, col('magenta'));
  }
  ball(velvet, [0, 0.109, 0], 0.144, col('magenta'), 0.33, 12);
  velvet.move = gold.move = wood.move.clone().multiply(tip(0, 0.226, -0.082, 82));
  ball(velvet, [0, 0, 0], 0.126, mix('#be2471', '#ff87ad', 0.55), 0.34);
  tube(gold, [[-0.108, 0, -0.094], [0, 0, -0.148], [0.108, 0, -0.094]], 0.018, col('gold'));
  return [wood, velvet, gold];
}

function lock(): Bits[] {
  const brass = new Bits('brass'), dark = new Bits('iron');
  brass.move = tip(0, 0, 0, 0, 52);
  tube(brass, [[-0.09, 0.15, 0], [-0.09, 0.25, 0], [-0.063, 0.311, 0], [0, 0.335, 0],
    [0.063, 0.311, 0], [0.09, 0.25, 0], [0.09, 0.15, 0]], 0.032, col('butter'), 9);
  const body = circle(0.166, 8, 0, 0, 0.095);
  plate(brass, body, 0.018, 0.165, col('gold'), mix('#eb820c', '#ffc332', 0.5));
  for (const y of [0, 0.174]) plate(brass, circle(0.18, 8, 0, 0, 0.104), y, 0.029, col('butter'), col('gold'));
  for (const side of [0, 180]) {
    dark.move = brass.move.clone().multiply(tip(0, 0.113, side ? -0.094 : 0.094, 90, side));
    plate(dark, circle(0.031, 10), -0.01, 0.015, col('dusk'));
    plate(dark, [[0, 0], [-0.022, 0.064], [0.022, 0.064]], -0.01, 0.016, col('dusk'));
  }
  return [brass, dark];
}

// A jagged broken length of crown, with the tallest tine towards one end.
function shard(): Bits[] {
  const gold = new Bits('brass'), ruby = new Bits('gem');
  gold.move = ruby.move = tip(0, 0, 0, 65, 53, -9);
  plate(gold, [[-0.17, 0], [-0.145, -0.047], [-0.18, -0.086], [-0.166, -0.207],
    [-0.089, -0.112], [-0.015, -0.28], [0.049, -0.119], [0.135, -0.211],
    [0.105, -0.104], [0.172, -0.075], [0.14, -0.042], [0.168, 0]], -0.025, 0.05, col('gold'), col('butter'));
  tube(gold, [[-0.163, 0, -0.018], [0.162, 0, -0.018]], 0.034, col('butter'), 8);
  for (const x of [-0.1, 0, 0.1]) ball(ruby, [x, 0, -0.073], x ? 0.033 : 0.05, x ? col('cyan') : col('crimson'), 1, 6);
  return [gold, ruby];
}

function heart(royal: boolean): Bits[] {
  const gem = new Bits('gem'), gold = new Bits('brass');
  gem.move = gold.move = tip(0, 0, 0, -23, 58, royal ? 12 : -13);
  // Two bevels around a broad table on each side, meeting at the girdle.
  const rim: P[] = [[0, -0.17, 0], [0.156, -0.013, 0], [0.177, 0.062, 0], [0.146, 0.119, 0],
    [0.089, 0.148, 0], [0.036, 0.14, 0], [0, 0.1, 0], [-0.036, 0.14, 0], [-0.089, 0.148, 0],
    [-0.146, 0.119, 0], [-0.177, 0.062, 0], [-0.156, -0.013, 0]];
  const tone = (k: number) => royal ? mix('#850c57', '#ff61b8', k) : mix('#a00832', '#ff5341', k);
  for (const s of [-1, 1]) rim.forEach((p, i) => {
    const q = rim[(i + s + rim.length) % rim.length]!;
    const bevel = ([x, y]: P): P => [x * 0.71, y * 0.72, s * 0.071];
    gem.quad(p, q, bevel(q), bevel(p), tone(0.4 + (p[1] + q[1]) * 2));
    gem.tri([bevel(p), bevel(q), [0, 0, s * 0.095]], [tone(0.59 + p[1]), tone(0.6 + q[1]), tone(0.85)]);
  });
  if (royal) {
    turn(gold, [[0, 0.09], [0.079, 0.095], [0.083, 0.14], [0.061, 0.14], [0, 0.105]], col('gold'));
    for (const [x, z] of circle(0.069, 5)) {
      tube(gold, [[x, 0.127, z], [x * 1.27, 0.206, z * 1.27]], [0.039, 0.006], col('gold'));
      ball(gold, [x * 1.27, 0.206, z * 1.27], 0.016, col('butter'), 1, 5);
    }
  } else {
    for (const [x, y, z] of [[0.109, 0.018, 0.077], [-0.081, 0.11, 0.067], [-0.11, 0.022, -0.074]] as const) {
      gold.move = gem.move.clone().multiply(tip(x, y, z, z > 0 ? 70 : -90, x * 230));
      turn(gold, [[0, -0.013], [0.05, -0.013], [0.05, 0.012], [0.042, 0.019], [0.034, 0.012], [0, 0.012]],
        (k) => k === 3 ? col('butter') : col('gold'), [0, 0, 0], 10);
    }
  }
  return [gem, gold];
}

function seal(winter: boolean): Bits[] {
  const wax = new Bits('wax'), trim = new Bits('plain');
  wax.move = trim.move = tip(0, 0, 0, 23, 54, winter ? -14 : 9);
  const red = col('crimson'), scarlet = col('red');
  for (const s of [-1, 1]) {
    const end = winter ? 0.235 : 0.181;
    plate(trim, [[0, 0.07], [s * 0.07, 0.07], [s * 0.111, end], [s * 0.064, end - 0.026],
      [s * 0.031, end + 0.005]], -0.024, 0.026, red, col('plum'));
  }
  const edge = circle(0.16, 28).map(([x, z], i): [number, number] => i % 2 ? [x, z] : [x * 0.87, z * 0.87]);
  plate(wax, edge, -0.036, 0.062, scarlet, red);
  turn(wax, [[0.126, 0.024], [0.123, 0.047], [0.108, 0.061], [0.093, 0.047], [0, 0.047]],
    k => k === 4 ? mix('#e82249', '#ffa79a', winter ? 0.88 : 0.14) : red, [0, 0, 0], 18);
  if (winter) {
    for (const [x, z] of circle(0.133, 8)) ball(trim, [x, 0.026, z], 0.015, col('white'), 0.82, 5);
  } else {
    plate(trim, [[-0.059, 0.045], [-0.071, -0.043], [-0.031, -0.009], [0, -0.066],
      [0.031, -0.009], [0.071, -0.043], [0.059, 0.045]], 0.046, 0.022, col('butter'), col('gold'));
  }
  return [wax, trim];
}

function scale(): Bits[] {
  const shell = new Bits('gem');
  // Nested growth ridges taper into a single narrow root.
  shell.move = tip(0, 0, 0, 17, 47);
  const edge = circle(0.169, 20, 0, 0, 0.19).map(([x, z]): [number, number] => [x * (1 + z * 2.4), z]);
  plate(shell, edge, -0.022, 0.032, col('silver'), col('navy'));
  for (let i = 0; i < 4; i++) {
    const r = 0.93 - i * 0.146;
    plate(shell, edge.map(([x, z]) => [x * r, z * r - i * 0.022]), 0.009 + i * 0.016, 0.017,
      mix('#06cfff', '#144faf', i * 0.25), col('sky'));
  }
  tube(shell, [[0, 0.066, -0.159], [0, 0.089, -0.068], [0, 0.065, 0.041], [0, 0.017, 0.169]],
    [0.007, 0.023, 0.017, 0.003], col('cyan'));
  return [shell];
}

function setting(moon: boolean): Bits[] {
  const band = new Bits(moon ? 'iron' : 'brass'), gems = new Bits('gem');
  band.move = gems.move = tip(0, 0, 0, -24, 55, moon ? 22 : -18);
  const metal = col(moon ? 'silver' : 'gold'), light = col(moon ? 'white' : 'butter');
  hoop(band, 0.116, 0.033, (_, i) => i === 1 ? light : metal);
  for (const x of [-0.087, 0, 0.087]) {
    const y = x ? 0.098 : 0.134;
    turn(band, [[0.026, -0.024], [0.06, 0.009], [0.059, 0.034], [0, 0.034]], k => k === 3 ? light : metal, [x, y, 0], 8);
    const color = x ? col(x < 0 ? (moon ? 'green' : 'orange') : (moon ? 'white' : 'butter')) : col(moon ? 'sky' : 'red');
    if (moon) turn(gems, [[0.053, 0.03], [0.061, 0.054], [0, x ? 0.11 : 0.146]], color, [x, y, 0], 6);
    else ball(gems, [x, y + 0.054, 0], x ? 0.053 : 0.071, color, 0.94, 8);
  }
  return [band, gems];
}

function lantern(): Bits[] {
  const frame = new Bits('brass'), glass = new Bits('gem');
  const bronze = mix('#82341d', '#fb942d', 0.65);
  turn(frame, [[0, 0], [0.114, 0], [0.125, 0.036], [0.1, 0.057], [0, 0.057]], k => k < 3 ? col('walnut') : bronze, [0, 0, 0], 8);
  turn(glass, [[0.092, 0.046], [0.105, 0.134], [0.092, 0.233]], (k, i) => mix('#00a1bb', '#a8fff7', k * 0.26 + (i % 2) * 0.2), [0, 0, 0], 8);
  for (const [x, z] of circle(0.102, 4)) tube(frame, [[x, 0.04, z], [x, 0.231, z]], 0.014, bronze);
  turn(frame, [[0, 0.218], [0.124, 0.218], [0.13, 0.243], [0.047, 0.298], [0.033, 0.312], [0, 0.312]],
    k => k === 2 ? col('gold') : bronze, [0, 0, 0], 8);
  hoop(frame, 0.045, 0.012, col('gold'), [0, 0.348, 0]);
  return [frame, glass];
}

export const RELICS: Readonly<Record<string, () => Bits[]>> = {
  throne_piece: throne, gilded_lock: lock, greedy_heart: () => heart(false), king_seal: () => seal(false),
  crown_shard: shard, kings_heart: () => heart(true), midwinter_stamp_2026: () => seal(true),
  old_one_scale: scale, sunward_setting: () => setting(false), moonward_setting: () => setting(true), dowsing_lantern: lantern,
};
