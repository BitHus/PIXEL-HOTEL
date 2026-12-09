// SEED PIPS 9 DEC: THE seed. One original shape for every block / splice seed: a plump, glossy PIP (an egg that sits wide on its base and
// leans a little) with a two-leaf sprout curling out of its crown, so it reads as "a seed that grows" at 32 px. Its body wears the seed's
// two colours as a PATTERN (fx/seedLooks.ts patternAt, a small DataTexture: no canvas, so it also builds in Node tests). The same pattern
// texture dresses the pip in the soil and the crown of the tree it grows (blocks/seedTrees3d.ts): bag, field and harvest agree.
// Food seeds keep their burlap sacks (fx/seedSackCharm3d.ts): the two families never share a silhouette.
import * as THREE from 'three';
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { patternAt, type SeedLook } from './seedLooks.ts';

const TEX_W = 128;
const TEX_H = 64;
const textures = new Map<string, THREE.DataTexture>();

/** Linear luminance of a palette colour (0..1). */
export function lumOf(name: PaletteName): number {
  const c = new THREE.Color(paletteColor(name));
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}
/** One step lighter for the very dark colours, so a pip never sinks into the dark bag slot or the night field. */
const LIFT: Partial<Record<PaletteName, PaletteName>> = { ink: 'night', outline: 'plum', night: 'dusk', dusk: 'slate', walnut: 'oak', pine: 'forest', forest: 'green', navy: 'sky', plum: 'orchid' };
export function lifted(c: PaletteName, min: number): PaletteName {
  let out = c;
  for (let i = 0; i < 3 && lumOf(out) < min && LIFT[out]; i++) out = LIFT[out]!;
  return out;
}
/** The two colours a pip is drawn in (dark ones lifted one step). */
export function pipColours(look: SeedLook): { a: PaletteName; b: PaletteName } {
  return { a: lifted(look.a, 0.035), b: lifted(look.b, 0.03) };
}

/** The pattern texture of a look (u around, v along; shared by every pip, sprout and crown of that look). */
export function patternTexture(look: SeedLook): THREE.DataTexture {
  let t = textures.get(look.key);
  if (t) return t;
  const { a, b } = pipColours(look);
  const ca = new THREE.Color(paletteColor(a)).convertLinearToSRGB();
  const cb = new THREE.Color(paletteColor(b)).convertLinearToSRGB();
  const data = new Uint8Array(TEX_W * TEX_H * 4);
  for (let j = 0; j < TEX_H; j++) {
    for (let i = 0; i < TEX_W; i++) {
      // 2 x 2 samples: a soft edge without blur
      let on = 0;
      for (const [di, dj] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) if (patternAt(look.pattern, (i + di) / TEX_W, 1 - (j + dj) / TEX_H)) on++;
      const k = on / 4;
      const o = (j * TEX_W + i) * 4;
      data[o] = Math.round((ca.r * (1 - k) + cb.r * k) * 255);
      data[o + 1] = Math.round((ca.g * (1 - k) + cb.g * k) * 255);
      data[o + 2] = Math.round((ca.b * (1 - k) + cb.b * k) * 255);
      data[o + 3] = 255;
    }
  }
  t = new THREE.DataTexture(data, TEX_W, TEX_H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  textures.set(look.key, t);
  return t;
}

/** The pip body: a lathe egg, widest a little below the middle, about 1.05 tall and 0.9 wide at size 1 (y = 0 at its middle). */
export function pipGeometry(around = 32, along = 18): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const R = 0.46;
  const H = 0.53;
  for (let i = 0; i <= along; i++) {
    const t = (i / along) * Math.PI;
    const r = R * Math.sin(t) * (1 + 0.24 * Math.cos(t));
    pts.push(new THREE.Vector2(Math.max(r, i === 0 || i === along ? 0 : 0.001), -Math.cos(t) * H));
  }
  return new THREE.LatheGeometry(pts, around);
}
