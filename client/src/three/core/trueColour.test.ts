// OWNER 25 DEC: models must never look yellow. What a white thing gets from the light over a whole place (sky + sun, no lamps), per place and hour.
// Blue evenings and nights are free; yellow and orange are not: warmth comes from small lamps. The real picture: tools/true-colour.mjs.
import * as THREE from 'three';
import { FLOOR_MOODS, paletteColor, townGradeAt } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { calmLight, MOOD_LIGHT_KEEP } from '../crypt/moodCalm.ts';
import { LAND_LAMP } from '../realm/landLamp3d.ts';
import { hexRgb, skyLook, type Rgb } from '../realm/skyLook.ts';
import type { SkyKey } from '@pixel-hotel/shared';
import { MINE_BAND_LOOKS } from '../mine/mineBand.ts';
import { MINE_LIGHT_KEEP } from '../mine/mineDepth3d.ts';
import { FLAME_LIGHT, hex } from '../kit.ts';
import { DOLL_LIGHT } from './dollLight.ts';
import { DAYLIGHT, HALL, LAMPLIT, ROOM, VAULT } from './stage.ts';

const lin = (c: Rgb): THREE.Color => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
/** CIELAB a and b of white at a fixed lightness (L 75) under a light colour (linear). */
function cast(light: THREE.Color): { a: number; b: number } {
  const y0 = 0.2126 * light.r + 0.7152 * light.g + 0.0722 * light.b;
  const [r, g, b] = [light.r, light.g, light.b].map((v) => (v / y0) * 0.483) as [number, number, number];
  const f = Math.cbrt;
  const [x, y, z] = [f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), f(0.2126 * r + 0.7152 * g + 0.0722 * b), f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)];
  return { a: 500 * (x - y), b: 200 * (y - z) };
}
const over = (sky: THREE.Color, ground: THREE.Color, skyI: number, sun: THREE.Color, sunI: number): THREE.Color =>
  sky.clone().multiplyScalar(0.7 * skyI).add(ground.clone().multiplyScalar(0.3 * skyI)).add(sun.clone().multiplyScalar(0.6 * sunI));
const YELLOW = 7;
const RED = 6;

describe('true colours: white stays white', () => {
  it('town, park, beach and carnival, every half hour, plain and under snow', () => {
    for (const snow of [false, true]) for (let h = 0; h < 24; h += 0.5) {
      const g = townGradeAt(h, null, snow);
      const c = cast(over(lin(g.hemi), lin(g.ground), g.hemiI, lin(g.sun), g.sunI));
      expect(c.b, `${h} snow ${snow}`).toBeLessThan(YELLOW);
      expect(c.a, `${h} snow ${snow}`).toBeLessThan(RED);
    }
  });
  it('your own land at every hour of the sky, plain and under snow', () => {
    for (const snow of [false, true]) for (const k of ['night', 'dawn', 'day', 'golden', 'dusk'] as SkyKey[]) {
      const s = skyLook({ phase: k, ambient: { from: k, to: k, t: 0 }, light: 1, sunElevationDeg: 30, sunAzimuthDeg: 200, weather: 'clear', weatherAmount: 0 }, null, snow);
      const c = cast(over(lin(s.hemi), lin(s.ground), s.hemiI, lin(s.sun), s.sunI));
      expect(c.b, `${k} snow ${snow}`).toBeLessThan(YELLOW);
      expect(c.a, `${k} snow ${snow}`).toBeLessThan(RED);
    }
  });
  it('indoors and in every crypt mood the light over everything is not yellow', () => {
    const col = (h: string): THREE.Color => new THREE.Color(h);
    for (const l of [LAMPLIT, VAULT, HALL, ROOM]) expect(cast(over(col(l.sky), col(l.ground), l.skyPower, col(l.moon), l.moonPower)).b).toBeLessThan(YELLOW);
    for (const m of FLOOR_MOODS) expect(cast(over(calmLight(col(m.sky), MOOD_LIGHT_KEEP), calmLight(col(m.ground), MOOD_LIGHT_KEEP), 1, col('#b9b8d0'), 0.4)).b, m.id).toBeLessThan(YELLOW);
  });
  it('the way lantern on your land is warm white, not gold; the check does see gold', () => {
    expect(cast(new THREE.Color(LAND_LAMP)).b).toBeLessThan(25);
    expect(cast(lin(hexRgb(paletteColor('gold')))).b).toBeGreaterThan(50);
  });
  it('rooms by day, the close-ups of the dolls and every mine band: neither yellow nor red', () => {
    const col = (h: string): THREE.Color => new THREE.Color(h);
    const calm = (n: Parameters<typeof hex>[0]): THREE.Color => calmLight(col(hex(n)), MINE_LIGHT_KEEP);
    const lights: [string, THREE.Color][] = [
      ['day', over(col(DAYLIGHT.sky), col(DAYLIGHT.ground), DAYLIGHT.skyPower, col(DAYLIGHT.sun), DAYLIGHT.sunPower)],
      ['doll', over(col(DOLL_LIGHT.sky), col(DOLL_LIGHT.ground), 1.6, col(DOLL_LIGHT.key), 2.4)],
      ['room', over(col(ROOM.sky), col(ROOM.ground), ROOM.skyPower, col(ROOM.moon), ROOM.moonPower)],
      ...MINE_BAND_LOOKS.map((b): [string, THREE.Color] => [b.id, over(calm(b.sky), calm(b.ground), b.hemi, calm(b.lantern), 1)]),
    ];
    for (const [id, l] of lights) {
      expect(cast(l).b, id).toBeLessThan(YELLOW);
      expect(cast(l).a, id).toBeLessThan(RED);
    }
  });
  it('room lamps and candles are warm white, not orange or gold', () => {
    for (const c of [ROOM.lamp, DAYLIGHT.lamp, FLAME_LIGHT]) expect(cast(new THREE.Color(c)).b, c).toBeLessThan(35);
    expect(cast(new THREE.Color(hex('orange'))).b).toBeGreaterThan(50);
  });
  it('the outdoor night is blue in the sky; on things it stays moderate', () => {
    for (const snow of [false, true]) {
      const g = townGradeAt(0, null, snow);
      expect(cast(over(lin(g.hemi), lin(g.ground), g.hemiI, lin(g.sun), g.sunI)).b).toBeGreaterThan(-15);
    }
  });
});
