// 3D avatar parts: one builder per clothing id (shared/data/clothing.json ids, unchanged) per slot, plus the few 3D role-only
// pieces (ROLE_ONLY, used by people/roles3d.ts). Chunky, original shapes that read the role from the game camera.
// Every builder draws into the bones of the one rig (people/rig3d.ts). Colours: Look ramps [light, base, shade, deep].
import type { PaletteName } from '@pixel-hotel/shared';
import type { FigureBuilder } from './rig3d.ts';
import { fixedColors, type Look, type Ramp4 } from './look3d.ts';

type F = FigureBuilder;
type Part = (f: F, L: Look) => void;
/** Hair gets `capped` when a hat sits on it (tall tufts are left out). */
type HairPart = (f: F, H: Ramp4, capped: boolean, L: Look) => void;

// ---------- body and face (always) ----------
export function buildBody(f: F, L: Look): void {
  const S = L.skin;
  // Head: a big soft block (a third of the figure), ears, nose, cheeks.
  f.box('head', 0.58, 0.54, 0.52, S[1], 0, 0, 0, 0.17);
  f.cyl('chest', 0.1, 0.11, 0.08, S[2], 0, 0.42, 0, 8);
  for (const sx of [-1, 1]) {
    f.ball('head', 0.07, S[1], sx * 0.29, 0.23, 0, 0.55, 1, 0.8);
    f.ball('head', 0.05, 'rose', sx * 0.17, 0.15, 0.245, 1.1, 0.75, 0.35);
  }
  f.ball('head', 0.045, S[2], 0, 0.19, 0.265, 1, 0.9, 0.7);
  // Eyes (blink = the eyes bone squashed), happy arcs, brows, four mouths (one shown at a time).
  for (const sx of [-1, 1]) {
    f.box('eyes', 0.075, 0.12, 0.04, 'ink', sx * 0.12, -0.06, 0, 0.025);
    f.box('eyes', 0.028, 0.03, 0.02, 'white', sx * 0.12 - 0.015, 0.015, 0.02, 0);
    f.box('eyesJoy', 0.05, 0.024, 0.03, 'ink', sx * 0.12 - 0.02, -0.01, 0, 0, { rz: 0.6 });
    f.box('eyesJoy', 0.05, 0.024, 0.03, 'ink', sx * 0.12 + 0.02, -0.01, 0, 0, { rz: -0.6 });
  }
  f.box('browL', 0.1, 0.026, 0.03, L.hair[3], 0, -0.013, 0, 0);
  f.box('browR', 0.1, 0.026, 0.03, L.hair[3], 0, -0.013, 0, 0);
  f.box('mouth', 0.07, 0.022, 0.02, 'outline', 0, -0.011, 0, 0);
  f.box('mouthSmile', 0.06, 0.024, 0.02, 'outline', 0, -0.02, 0, 0);
  for (const sx of [-1, 1]) f.box('mouthSmile', 0.04, 0.022, 0.02, 'outline', sx * 0.04, -0.012, 0, 0, { rz: sx * 0.6 });
  f.ball('mouthO', 0.042, 'outline', 0, 0, 0, 1, 1.1, 0.35);
  f.ball('mouthO', 0.022, 'crimson', 0, -0.01, 0.008, 1, 1, 0.4);
  f.box('mouthSad', 0.05, 0.022, 0.02, 'outline', 0, -0.005, 0, 0);
  for (const sx of [-1, 1]) f.box('mouthSad', 0.035, 0.022, 0.02, 'outline', sx * 0.035, -0.016, 0, 0, { rz: -sx * 0.6 });
  // Hands.
  f.ball('handL', 0.085, S[1], 0, -0.02, 0, 1, 1, 1, { detail: 1 });
  f.ball('handR', 0.085, S[1], 0, -0.02, 0, 1, 1, 1, { detail: 1 });
}

// ---------- shared body pieces ----------
const torso = (f: F, c: PaletteName, w = 0.52, d = 0.36): void => {
  f.box('chest', w, 0.46, d, c, 0, -0.02, 0, 0.11);
  for (const sx of [-1, 1]) f.ball('chest', 0.11, c, sx * 0.25, 0.37, 0, 1, 0.9, 1.05);
};
/** Sleeves: `upper` and `fore` colours (skin = bare). */
const arms = (f: F, upper: PaletteName, fore: PaletteName, cuff?: PaletteName, wide = 0): void => {
  for (const s of ['L', 'R'] as const) {
    f.box(`arm${s}`, 0.15 + wide, 0.24, 0.16 + wide, upper, 0, -0.22, 0, 0.06);
    f.box(`fore${s}`, 0.13 + wide, 0.2, 0.14 + wide, fore, 0, -0.2, 0, 0.05);
    if (cuff) f.box(`fore${s}`, 0.15 + wide, 0.045, 0.16 + wide, cuff, 0, -0.2, 0, 0.02);
  }
};
const shortSleeves = (f: F, c: PaletteName, skin: PaletteName, trim?: PaletteName): void => {
  for (const s of ['L', 'R'] as const) {
    f.box(`arm${s}`, 0.17, 0.13, 0.18, c, 0, -0.12, 0, 0.06);
    if (trim) f.box(`arm${s}`, 0.175, 0.03, 0.185, trim, 0, -0.13, 0, 0.012);
    f.box(`arm${s}`, 0.12, 0.14, 0.13, skin, 0, -0.22, 0, 0.05);
    f.box(`fore${s}`, 0.12, 0.2, 0.13, skin, 0, -0.2, 0, 0.05);
  }
};
const pelvis = (f: F, c: PaletteName): void => f.box('hips', 0.5, 0.17, 0.35, c, 0, -0.12, 0, 0.07);
const legsOf = (f: F, thigh: PaletteName, shin: PaletteName, w = 0, cuff?: PaletteName): void => {
  for (const s of ['L', 'R'] as const) {
    f.box(`thigh${s}`, 0.2 + w, 0.26, 0.21 + w, thigh, 0, -0.25, 0, 0.06);
    f.box(`shin${s}`, 0.17 + w, 0.22, 0.18 + w, shin, 0, -0.22, 0, 0.05);
    if (cuff) f.box(`shin${s}`, 0.19 + w, 0.05, 0.2 + w, cuff, 0, -0.17, 0, 0.02);
  }
};
const belt = (f: F, c: PaletteName, buckle: PaletteName = 'gold'): void => {
  f.box('hips', 0.53, 0.07, 0.38, c, 0, 0.0, 0, 0.03);
  f.box('hips', 0.09, 0.08, 0.03, buckle, 0, -0.005, 0.19, 0.01, { kind: 'metal' });
};
const buttons = (f: F, c: PaletteName, n = 3, z = 0.185): void => {
  for (let i = 0; i < n; i++) f.ball('chest', 0.022, c, 0, 0.32 - i * 0.11, z, 1, 1, 0.6, { detail: 0 });
};
/** A hem hanging from the hips (tunics, skirts, robes): it sways with the skirt bone. */
const hem = (f: F, c: PaletteName, len: number, rb: number, trim?: PaletteName, sides = 12): void => {
  f.cyl('skirt', 0.27, rb, len, c, 0, -len - 0.02, 0, sides);
  if (trim) f.ring('skirt', rb - 0.005, 0.025, trim, 0, -len - 0.01, 0, sides + 4);
};

// ---------- tops ----------
export const TOPS: Record<string, Part> = {
  t_shirt: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    f.ring('chest', 0.12, 0.026, T[2], 0, 0.43, 0.02);
    shortSleeves(f, T[1], L.skin[1], T[2]);
  },
  long_sleeve: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    f.box('chest', 0.06, 0.32, 0.02, T[2], 0, 0.1, 0.18, 0);
    buttons(f, T[0]);
    arms(f, T[1], T[1], T[2]);
  },
  vest: (f, L) => {
    const T = L.topColor;
    torso(f, 'cream', 0.5);
    arms(f, 'cream', 'cream', 'sand');
    for (const sx of [-1, 1]) f.box('chest', 0.2, 0.42, 0.05, T[1], sx * 0.14, -0.02, 0.165, 0.03);
    f.box('chest', 0.5, 0.42, 0.05, T[1], 0, -0.02, -0.165, 0.03);
    for (const sx of [-1, 1]) f.ball('chest', 0.11, T[1], sx * 0.25, 0.37, 0, 1.05, 0.9, 1.1);
    for (let i = 0; i < 3; i++) f.ball('chest', 0.022, 'gold', 0.06, 0.28 - i * 0.1, 0.195, 1, 1, 0.6, { detail: 0, kind: 'metal' });
  },
  hoodie: (f, L) => {
    const T = L.topColor;
    torso(f, T[1], 0.55, 0.38);
    arms(f, T[1], T[1], T[2], 0.015);
    f.box('chest', 0.44, 0.22, 0.2, T[2], 0, 0.3, -0.19, 0.08);
    f.box('chest', 0.32, 0.12, 0.03, T[2], 0, 0.04, 0.19, 0.03);
    for (const sx of [-1, 1]) f.box('chest', 0.018, 0.14, 0.018, 'cream', sx * 0.07, 0.24, 0.195, 0);
  },
  apron: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    for (const s of ['L', 'R'] as const) {
      f.box(`arm${s}`, 0.15, 0.24, 0.16, T[1], 0, -0.22, 0, 0.06);
      f.box(`arm${s}`, 0.165, 0.06, 0.175, T[0], 0, -0.23, 0, 0.02);
      f.box(`fore${s}`, 0.12, 0.2, 0.13, L.skin[1], 0, -0.2, 0, 0.05);
    }
    f.box('chest', 0.36, 0.42, 0.03, 'white', 0, -0.03, 0.185, 0.012);
    f.box('chest', 0.04, 0.12, 0.03, 'white', -0.12, 0.38, 0.17, 0, { rz: 0.35 });
    f.box('chest', 0.04, 0.12, 0.03, 'white', 0.12, 0.38, 0.17, 0, { rz: -0.35 });
    f.box('hips', 0.44, 0.34, 0.03, 'white', 0, -0.36, 0.195, 0.012);
    f.box('hips', 0.12, 0.08, 0.02, 'cream', 0, -0.2, 0.21, 0.01);
  },
  tunic: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], T[2]);
    f.box('chest', 0.035, 0.16, 0.02, T[0], -0.045, 0.28, 0.18, 0, { rz: -0.4 });
    f.box('chest', 0.035, 0.16, 0.02, T[0], 0.045, 0.28, 0.18, 0, { rz: 0.4 });
    hem(f, T[1], 0.2, 0.31, T[2]);
    belt(f, 'walnut');
  },
  jerkin: (f, L) => {
    const T = L.topColor;
    torso(f, 'cream', 0.5);
    arms(f, 'cream', 'cream', 'sand');
    f.box('chest', 0.54, 0.4, 0.38, T[1], 0, -0.02, 0, 0.09);
    for (const sx of [-1, 1]) f.ball('chest', 0.12, T[2], sx * 0.26, 0.37, 0, 1, 0.75, 1.05);
    for (let i = 0; i < 3; i++) {
      f.box('chest', 0.08, 0.018, 0.02, T[3], 0, 0.3 - i * 0.1, 0.195, 0, { rz: 0.5 });
      f.box('chest', 0.08, 0.018, 0.02, T[3], 0, 0.3 - i * 0.1, 0.195, 0, { rz: -0.5 });
    }
    hem(f, T[1], 0.1, 0.29, T[3], 8);
    belt(f, T[3]);
  },
  wayfarer_cloak: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], T[2]);
    hem(f, T[1], 0.16, 0.3);
    belt(f, 'walnut');
    f.cyl('chest', 0.2, 0.37, 0.17, T[2], 0, 0.3, 0, 14);
    f.box('cape', 0.6, 0.86, 0.05, T[2], 0, -0.86, 0, 0.03);
    f.box('chest', 0.38, 0.14, 0.16, T[3], 0, 0.42, -0.2, 0.06);
    f.ball('chest', 0.045, 'gold', 0, 0.38, 0.2, 1, 1, 0.6, { kind: 'metal' });
  },
  ember_robe: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], 'gold', 0.04);
    hem(f, T[1], 0.44, 0.38, T[0], 14);
    f.ring('skirt', 0.375, 0.022, 'gold', 0, -0.43, 0, 18, { kind: 'glow' });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      f.ball('skirt', 0.022, i % 2 ? 'butter' : 'orange', Math.sin(a) * 0.35, -0.36 + (i % 3) * 0.06, Math.cos(a) * 0.35, 1, 1, 1, { detail: 0, kind: 'glow' });
    }
    f.box('chest', 0.06, 0.44, 0.02, 'gold', 0, -0.02, 0.185, 0, { kind: 'metal' });
    f.box('hips', 0.54, 0.07, 0.4, 'gold', 0, -0.01, 0, 0.03, { kind: 'metal' });
  },
  // 3D role-only (roles3d.ts): a brown robe with a rope belt and a hood down the back.
  monk_robe: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], undefined, 0.04);
    hem(f, T[1], 0.44, 0.37, T[2], 12);
    f.ring('hips', 0.27, 0.025, 'sand', 0, 0.02, 0, 14);
    f.box('hips', 0.03, 0.26, 0.03, 'sand', 0.1, -0.24, 0.24, 0);
    f.box('chest', 0.42, 0.22, 0.18, T[2], 0, 0.3, -0.2, 0.08);
  },
};

// ---------- bottoms ----------
export const BOTTOMS: Record<string, Part> = {
  trousers: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0, B[2]);
  },
  shorts: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.21, 0.17, 0.22, B[1], 0, -0.16, 0, 0.06);
      f.box(`thigh${s}`, 0.22, 0.035, 0.23, B[2], 0, -0.17, 0, 0.012);
      f.box(`thigh${s}`, 0.15, 0.14, 0.16, L.skin[1], 0, -0.25, 0, 0.05);
      f.box(`shin${s}`, 0.15, 0.2, 0.16, L.skin[1], 0, -0.2, 0, 0.05);
      f.box(`shin${s}`, 0.17, 0.06, 0.18, 'cream', 0, -0.2, 0, 0.02);
    }
  },
  skirt: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.28, 0.36, B[2], 10);
    legsOf(f, L.skin[1], L.skin[1], -0.04);
  },
  baggy: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0.04);
    for (const s of ['L', 'R'] as const) f.box(`shin${s}`, 0.2, 0.06, 0.21, B[2], 0, -0.18, 0, 0.025);
  },
  overalls: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0, B[2]);
    f.box('chest', 0.36, 0.28, 0.04, B[1], 0, -0.02, 0.18, 0.02);
    f.box('chest', 0.14, 0.08, 0.02, B[2], 0, 0.08, 0.2, 0.01);
    for (const sx of [-1, 1]) {
      f.box('chest', 0.06, 0.24, 0.04, B[1], sx * 0.13, 0.22, 0.17, 0.01);
      f.box('chest', 0.06, 0.4, 0.04, B[1], sx * 0.13, 0.05, -0.18, 0.01);
      f.ball('chest', 0.026, 'gold', sx * 0.13, 0.25, 0.2, 1, 1, 0.6, { detail: 0, kind: 'metal' });
    }
  },
  kilt: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.28, 0.34, B[3], 12);
    f.ring('skirt', 0.315, 0.018, 'crimson', 0, -0.12, 0, 16);
    f.ring('skirt', 0.33, 0.014, 'cream', 0, -0.2, 0, 16);
    f.box('hips', 0.12, 0.12, 0.05, 'walnut', 0, -0.2, 0.25, 0.03);
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.16, 0.24, 0.17, L.skin[1], 0, -0.25, 0, 0.05);
      f.box(`shin${s}`, 0.17, 0.22, 0.18, 'cream', 0, -0.22, 0, 0.05);
      f.box(`shin${s}`, 0.185, 0.04, 0.195, 'crimson', 0, -0.03, 0, 0.015);
    }
  },
  breeches: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.23, 0.27, 0.24, B[1], 0, -0.26, 0, 0.09);
      f.box(`shin${s}`, 0.19, 0.05, 0.2, B[2], 0, -0.04, 0, 0.02);
      f.box(`shin${s}`, 0.16, 0.2, 0.17, 'white', 0, -0.22, 0, 0.05);
    }
  },
  moonweave: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.44, 0.37, B[0], 14);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      f.ball('skirt', 0.018, 'white', Math.sin(a) * (0.3 + (i % 2) * 0.03), -0.18 - (i % 3) * 0.08, Math.cos(a) * (0.3 + (i % 2) * 0.03), 1, 1, 1, { detail: 0, kind: 'glow' });
    }
    legsOf(f, L.skin[1], L.skin[1], -0.04);
  },
};

/** Shoes (look.shoes colour): chunky boots with a dark sole. */
export function buildShoes(f: F, L: Look): void {
  const S = L.shoes;
  for (const s of ['L', 'R'] as const) {
    f.box(`shin${s}`, 0.2, 0.11, 0.28, S[1], 0, -0.24, 0.04, 0.045);
    f.box(`shin${s}`, 0.21, 0.03, 0.29, S[3], 0, -0.25, 0.045, 0.01);
  }
}

// ---------- hair ----------
const cap = (f: F, H: Ramp4, h = 0.22, w = 0.62, y = 0.36): void => f.box('head', w, h, 0.56, H[1], 0, y, -0.01, Math.min(0.1, h / 2.3));
const fringe = (f: F, H: Ramp4, w = 0.5, h = 0.09): void => f.box('head', w, h, 0.06, H[1], 0, 0.45 - h, 0.25, 0.03);
const backHair = (f: F, H: Ramp4, h: number, w = 0.6): void => f.box('head', w, h, 0.14, H[1], 0, 0.5 - h, -0.22, 0.06);

export const HAIR: Record<string, HairPart> = {
  short: (f, H) => {
    cap(f, H);
    fringe(f, H, 0.46);
    backHair(f, H, 0.32);
    for (const sx of [-1, 1]) f.box('head', 0.05, 0.14, 0.12, H[1], sx * 0.29, 0.26, 0.1, 0.02);
  },
  buzz: (f, H) => {
    cap(f, H, 0.14, 0.6, 0.42);
    backHair(f, H, 0.24, 0.59);
    f.box('head', 0.5, 0.05, 0.04, H[2], 0, 0.42, 0.25, 0.015);
  },
  long: (f, H) => {
    cap(f, H);
    fringe(f, H, 0.5, 0.1);
    f.box('head', 0.66, 0.66, 0.18, H[1], 0, -0.18, -0.22, 0.08);
    for (const sx of [-1, 1]) f.box('head', 0.08, 0.5, 0.18, H[1], sx * 0.3, -0.06, 0.08, 0.04);
  },
  ponytail: (f, H, capped) => {
    cap(f, H);
    fringe(f, H, 0.48);
    backHair(f, H, 0.3);
    f.ball('head', 0.06, H[3], 0, 0.36, -0.3, 1, 1, 1);
    f.cyl('head', 0.08, 0.05, capped ? 0.26 : 0.36, H[1], 0, capped ? 0.08 : 0.0, -0.34, 8, { rx: -0.25 });
  },
  braids: (f, H) => {
    cap(f, H);
    fringe(f, H, 0.48);
    backHair(f, H, 0.3);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) f.ball('head', 0.065 - i * 0.006, H[i % 2 ? 2 : 1], sx * 0.27, 0.12 - i * 0.11, 0.06, 1, 1.1, 1);
      f.ball('head', 0.03, 'crimson', sx * 0.27, -0.32, 0.06, 1, 1, 1, { detail: 0 });
    }
  },
  bob: (f, H) => {
    cap(f, H, 0.26, 0.66, 0.32);
    fringe(f, H, 0.54, 0.11);
    f.box('head', 0.68, 0.36, 0.5, H[1], 0, 0.08, -0.05, 0.12);
  },
  curly: (f, H, capped) => {
    cap(f, H, 0.18, 0.6, 0.38);
    const n = capped ? 8 : 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 0.25;
      f.ball('head', 0.1, H[i % 3 === 0 ? 2 : 1], Math.sin(a) * r, capped ? 0.3 : 0.38 + (i % 2) * 0.06, Math.cos(a) * r - 0.03, 1, 1, 1);
    }
    if (!capped) f.ball('head', 0.15, H[1], 0, 0.52, -0.02, 1.3, 0.8, 1.3);
    backHair(f, H, 0.34, 0.62);
  },
  mohawk: (f, H, capped) => {
    cap(f, H, 0.1, 0.59, 0.44);
    backHair(f, H, 0.22, 0.58);
    if (!capped) for (let i = 0; i < 5; i++) f.box('head', 0.1, 0.24 - Math.abs(i - 1.5) * 0.04, 0.12, H[i % 2 ? 2 : 1], 0, 0.48, 0.2 - i * 0.11, 0.03);
  },
  spiky: (f, H, capped) => {
    cap(f, H, 0.2, 0.62, 0.36);
    backHair(f, H, 0.3);
    const spikes: [number, number, number, number][] = [[0, 0.06, 0, 0], [-0.17, 0.05, -0.5, 0.1], [0.17, 0.05, 0.5, 0.1], [-0.1, -0.12, -0.3, -0.4], [0.1, -0.12, 0.3, -0.4], [0, 0.22, 0, 0.55]];
    for (const [x, z, rz, rx] of spikes) f.cone('head', 0.09, capped ? 0.12 : 0.26, H[1], x, 0.48, z, 5, { rz, rx });
  },
  top_knot: (f, H, capped) => {
    cap(f, H, 0.18, 0.6, 0.38);
    fringe(f, H, 0.44, 0.06);
    backHair(f, H, 0.3);
    if (!capped) {
      f.ball('head', 0.14, H[1], 0, 0.66, -0.04, 1, 0.9, 1);
      f.ring('head', 0.07, 0.025, 'crimson', 0, 0.57, -0.04, 10);
    }
  },
  crown_braid: (f, H, capped) => {
    cap(f, H, 0.18, 0.6, 0.38);
    fringe(f, H, 0.46, 0.07);
    backHair(f, H, 0.3);
    if (!capped) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        f.ball('head', 0.06, H[i % 2 ? 0 : 1], Math.sin(a) * 0.29, 0.5, Math.cos(a) * 0.27 - 0.01, 1, 0.8, 1);
      }
      f.ball('head', 0.04, 'white', 0.2, 0.55, 0.18, 1, 1, 1, { detail: 0 });
    }
  },
  // 3D role-only (roles3d.ts): the monk's tonsure, a ring of hair and a bare crown.
  tonsure: (f, H) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.cos(a) > 0.75) continue;
      f.ball('head', 0.09, H[1], Math.sin(a) * 0.27, 0.36, Math.cos(a) * 0.24 - 0.01, 1, 0.9, 1);
    }
  },
};

// ---------- hats (fixed colours: the clothing icon colours) ----------
type HatPart = (f: F, a: PaletteName, b: PaletteName) => void;
interface HatDef {
  build: HatPart;
  /** Hair under it: 'all' hides the hair, 'front' keeps it low (no tall tufts). */
  hides: 'front' | 'all';
  fallback: [PaletteName, PaletteName];
}
const brim = (f: F, r: number, c: PaletteName, y = 0.42, h = 0.035): void => f.cyl('head', r, r, h, c, 0, y, 0, 18);

export const HATS: Record<string, HatDef> = {
  straw_hat: { hides: 'front', fallback: ['tan', 'sand'], build: (f, a, b) => {
    brim(f, 0.5, a, 0.42);
    f.cyl('head', 0.22, 0.28, 0.2, b, 0, 0.44, 0, 14);
    f.cyl('head', 0.285, 0.285, 0.05, 'crimson', 0, 0.45, 0, 14);
  } },
  wool_cap: { hides: 'front', fallback: ['crimson', 'clay'], build: (f, a, b) => {
    f.ball('head', 0.33, a, 0, 0.42, -0.01, 1, 0.72, 0.96, { detail: 2 });
    f.cyl('head', 0.315, 0.315, 0.09, b, 0, 0.36, -0.01, 16);
    f.ball('head', 0.09, b, 0, 0.67, -0.02, 1, 1, 1);
  } },
  cook_cap: { hides: 'front', fallback: ['white', 'cream'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.3, 0.12, a, 0, 0.38, 0, 16);
    f.ball('head', 0.3, a, 0, 0.66, 0, 1.08, 0.75, 1.05, { detail: 2 });
    for (const sx of [-1, 1]) f.ball('head', 0.17, b, sx * 0.17, 0.62, 0.04, 1, 0.9, 1);
  } },
  feather_cap: { hides: 'front', fallback: ['forest', 'green'], build: (f, a, b) => {
    f.cyl('head', 0.22, 0.31, 0.15, a, 0, 0.41, -0.01, 14);
    f.box('head', 0.4, 0.035, 0.16, a, 0, 0.42, 0.27, 0.01, { rx: 0.15 });
    f.cyl('head', 0.31, 0.31, 0.04, b, 0, 0.42, -0.01, 14);
    f.box('head', 0.05, 0.36, 0.02, 'red', -0.2, 0.48, -0.06, 0.02, { rz: 0.75, rx: -0.2 });
    f.box('head', 0.016, 0.3, 0.025, 'crimson', -0.2, 0.5, -0.06, 0, { rz: 0.75, rx: -0.2 });
  } },
  hood_coif: { hides: 'all', fallback: ['green', 'pine'], build: (f, a, b) => {
    f.box('head', 0.68, 0.3, 0.6, a, 0, 0.3, -0.03, 0.13);
    for (const sx of [-1, 1]) f.box('head', 0.07, 0.42, 0.52, a, sx * 0.32, 0.02, -0.05, 0.03);
    f.box('head', 0.64, 0.46, 0.08, a, 0, 0.04, -0.29, 0.04);
    f.box('head', 0.5, 0.06, 0.05, b, 0, 0.44, 0.27, 0.02);
    f.cone('head', 0.13, 0.3, a, 0, 0.16, -0.36, 6, { rx: -2.0 });
    f.cyl('head', 0.27, 0.4, 0.16, b, 0, -0.12, -0.02, 14);
  } },
  tavern_keeper_hat: { hides: 'front', fallback: ['walnut', 'gold'], build: (f, a, b) => {
    brim(f, 0.42, a, 0.41, 0.04);
    f.cyl('head', 0.21, 0.27, 0.2, a, 0, 0.44, 0, 14);
    f.box('head', 0.08, 0.04, 0.34, 'outline', 0, 0.62, 0, 0.015);
    f.cyl('head', 0.275, 0.275, 0.05, b, 0, 0.45, 0, 14, { kind: 'metal' });
  } },
  fisher_hat: { hides: 'front', fallback: ['navy', 'sky'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.44, 0.07, a, 0, 0.37, 0, 16);
    f.cyl('head', 0.24, 0.3, 0.2, a, 0, 0.43, 0, 14);
    f.cyl('head', 0.302, 0.302, 0.045, b, 0, 0.45, 0, 14);
    f.ball('head', 0.04, 'crimson', 0.25, 0.5, 0.12, 1, 1, 0.5, { detail: 0 });
  } },
  skull_cap: { hides: 'front', fallback: ['night', 'slate'], build: (f, a, b) => {
    f.ball('head', 0.32, a, 0, 0.38, -0.01, 1, 0.6, 0.94, { detail: 2 });
    f.cyl('head', 0.305, 0.305, 0.05, b, 0, 0.36, -0.01, 16);
    f.ball('head', 0.07, 'cream', 0, 0.5, 0.25, 1, 0.9, 0.4);
    for (const sx of [-1, 1]) f.ball('head', 0.017, 'ink', sx * 0.025, 0.505, 0.275, 1, 1, 0.5, { detail: 0 });
  } },
  flower_crown: { hides: 'front', fallback: ['pine', 'orchid'], build: (f, a, b) => {
    f.ring('head', 0.3, 0.035, a, 0, 0.47, -0.01, 18);
    const cols: PaletteName[] = [b, 'butter', 'rose', 'white'];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      f.ball('head', 0.055, cols[i % 4]!, Math.sin(ang) * 0.3, 0.5, Math.cos(ang) * 0.3 - 0.01, 1, 0.8, 1);
    }
  } },
  knight_helm: { hides: 'all', fallback: ['steel', 'silver'], build: (f, a, b) => {
    f.box('head', 0.66, 0.62, 0.6, a, 0, -0.04, -0.01, 0.17, { kind: 'metal' });
    f.box('head', 0.44, 0.045, 0.04, 'ink', 0, 0.25, 0.29, 0.01);
    f.box('head', 0.04, 0.2, 0.04, 'ink', 0, 0.06, 0.29, 0.01);
    f.box('head', 0.08, 0.14, 0.58, b, 0, 0.54, -0.01, 0.03, { kind: 'metal' });
    for (const sx of [-1, 1]) f.ball('head', 0.03, b, sx * 0.32, 0.2, 0.05, 1, 1, 1, { detail: 0, kind: 'metal' });
  } },
  gold_crown: { hides: 'front', fallback: ['gold', 'butter'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.29, 0.11, a, 0, 0.44, 0, 16, { kind: 'metal' });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      f.cone('head', 0.06, 0.14, a, Math.sin(ang) * 0.27, 0.54, Math.cos(ang) * 0.27, 5, { kind: 'metal' });
      f.ball('head', 0.025, b, Math.sin(ang) * 0.27, 0.69, Math.cos(ang) * 0.27, 1, 1, 1, { detail: 0, kind: 'metal' });
    }
    f.ball('head', 0.04, 'crimson', 0, 0.5, 0.3, 1, 1, 0.6, { detail: 0 });
  } },
  sunken_crown_hat: { hides: 'front', fallback: ['forest', 'silver'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.29, 0.1, a, 0, 0.44, 0, 16, { kind: 'metal' });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.3;
      f.cone('head', 0.055, 0.12 + (i % 2) * 0.05, b, Math.sin(ang) * 0.27, 0.53, Math.cos(ang) * 0.27, 5, { kind: 'metal' });
    }
    for (const x of [-0.22, 0.05, 0.26]) f.box('head', 0.03, 0.18, 0.02, 'pine', x, 0.3, 0.27, 0.01, { rz: x });
    f.ball('head', 0.04, 'rose', -0.12, 0.49, 0.29, 1, 0.8, 0.5, { detail: 0 });
  } },
  miner_lamp_cap: { hides: 'front', fallback: ['orange', 'butter'], build: (f, a, b) => {
    f.ball('head', 0.33, a, 0, 0.4, -0.01, 1, 0.66, 0.96, { detail: 2 });
    f.box('head', 0.44, 0.035, 0.14, a, 0, 0.38, 0.28, 0.01);
    f.cyl('head', 0.08, 0.08, 0.1, 'slate', 0, 0.48, 0.28, 10, { rx: Math.PI / 2, kind: 'metal' });
    f.cyl('head', 0.06, 0.06, 0.02, b, 0, 0.48, 0.38, 10, { rx: Math.PI / 2, kind: 'glow' });
  } },
  // 3D role-only hats (roles3d.ts).
  kettle_helm: { hides: 'front', fallback: ['steel', 'silver'], build: (f, a, b) => {
    f.cyl('head', 0.47, 0.47, 0.04, a, 0, 0.42, 0, 18, { kind: 'metal' });
    f.ball('head', 0.31, a, 0, 0.44, 0, 1, 0.72, 1, { detail: 2, kind: 'metal' });
    f.ring('head', 0.47, 0.018, b, 0, 0.44, 0, 20, { kind: 'metal' });
  } },
  merchant_hat: { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
    brim(f, 0.48, a, 0.4, 0.05);
    f.ball('head', 0.32, a, 0.04, 0.58, -0.03, 1.1, 0.6, 1.0, { detail: 2 });
    f.cyl('head', 0.33, 0.33, 0.05, b, 0, 0.42, 0, 16, { kind: 'metal' });
    f.box('head', 0.06, 0.34, 0.02, 'cream', 0.26, 0.5, -0.12, 0.02, { rz: -0.7 });
  } },
  circlet: { hides: 'front', fallback: ['gold', 'sky'], build: (f, a, b) => {
    f.ring('head', 0.295, 0.025, a, 0, 0.44, 0, 20, { kind: 'metal' });
    f.ball('head', 0.04, b, 0, 0.45, 0.3, 1, 1, 0.6, { detail: 0, kind: 'metal' });
  } },
};

// ---------- outer pieces (fixed colours) ----------
export const OUTER: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  belt: (f, a, b) => {
    belt(f, a, b);
    f.box('hips', 0.12, 0.13, 0.08, a, 0.2, -0.13, 0.16, 0.035);
    f.ball('hips', 0.02, b, 0.2, -0.04, 0.2, 1, 1, 1, { detail: 0, kind: 'metal' });
  },
  tabard: (f, a, b) => {
    f.box('chest', 0.36, 0.5, 0.03, a, 0, -0.06, 0.195, 0.01);
    f.box('chest', 0.36, 0.5, 0.03, a, 0, -0.06, -0.195, 0.01);
    f.box('hips', 0.36, 0.26, 0.03, a, 0, -0.32, 0.2, 0.01);
    f.box('hips', 0.36, 0.26, 0.03, a, 0, -0.32, -0.2, 0.01);
    f.box('chest', 0.06, 0.26, 0.02, b, 0, 0.04, 0.215, 0, { kind: 'metal' });
    f.box('chest', 0.2, 0.06, 0.02, b, 0, 0.21, 0.215, 0, { kind: 'metal' });
    f.box('hips', 0.36, 0.03, 0.035, b, 0, -0.33, 0.2, 0, { kind: 'metal' });
    belt(f, 'walnut');
  },
  cloak: (f, a, b) => {
    f.box('cape', 0.64, 0.9, 0.05, a, 0, -0.9, 0, 0.03);
    f.cyl('chest', 0.2, 0.36, 0.14, b, 0, 0.33, 0, 14);
    f.box('chest', 0.4, 0.14, 0.16, b, 0, 0.42, -0.2, 0.06);
    f.ball('chest', 0.05, 'gold', 0, 0.4, 0.2, 1, 1, 0.6, { kind: 'metal' });
  },
};

/** The waiter's waist apron (Look.apron, when no outer piece is worn). */
export function buildWaistApron(f: F): void {
  f.box('hips', 0.44, 0.34, 0.03, 'cream', 0, -0.37, 0.2, 0.012);
  f.box('hips', 0.53, 0.05, 0.38, 'cream', 0, 0.0, 0, 0.02);
  f.box('hips', 0.14, 0.09, 0.02, 'sand', 0.08, -0.22, 0.215, 0.01);
}

export const hatDef = (id: string): HatDef | undefined => HATS[id];
export const outerColors = (id: string): [PaletteName, PaletteName] => fixedColors(id, ['walnut', 'gold']);
