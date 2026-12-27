// THE HOUR'S LIGHT (split out of townNight3d.ts, 27 Dec): the sky, sky / ground light and sun of the hour, for the square and for every
// other place outdoors (the park, the yard round the tavern). Apart from the town, so the tavern does not bring the whole town's code along.
// The notes TN1, SQ6 and MW1 at the top of townNight3d.ts count here too. Looks only; no rules here.
import * as THREE from 'three';
import { localHourOf, townGradeAt, type TownGrade, type TownRgb } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { hourOverrideFrom } from '../realm/skyLook.ts';
import './outdoorEdge.css';

/** TRUE COLOURS (25 Dec): a lamp pool that LIGHTS the ground (ground x (1 + pool)) instead of painting its colour over it: grass stays green, snow turns
 * a soft warm white, never a white blob. For materials with a dark-to-light map; the opacity still fades it. */
export function asLight(m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.DstColorFactor;
  m.blendDst = THREE.OneFactor;
  m.premultipliedAlpha = true; // the blend has no alpha of its own
  m.toneMapped = false;
  return m;
}

/** True for the stage's NIGHT sky. SQ5 fix: three keeps colours in LINEAR space, so the day sky '#8fc9ee' has r = 0.27 there (it is 0.56
 * only in sRGB): the old test r < 0.3 called the day 'night' and the glow pools burned on sunlit stone all day. Night '#141a33' = 0.007. */
export const isNightSky = (bg: unknown): boolean => bg instanceof THREE.Color && bg.r < 0.1;

/** SQ6: the hour the town shows (null = no clock: the stage's day / night toggle picks the honey day or the night). `?hour=H` (debug,
 * screenshots) or, with the sky clock on (`?life=1`, the land's LW7 switch), the real local hour. */
export function townHour(): number | null {
  if (typeof location === 'undefined') return null;
  const forced = hourOverrideFrom(pageSearch());
  if (forced !== null) return forced;
  return lifeFlags().sky ? localHourOf(Date.now(), -new Date().getTimezoneOffset()) : null;
}

/** MW1 (owner 9 Dec): the square follows the CLOCK like the land: with an hour (the sky clock, on by default, or ?hour=H) the hour picks
 * dawn / day / dusk / night, whatever the stage's own night toggle says (the stage starts at night for the approved indoor look). Only
 * without a clock (?life=0) the stage's toggle picks the honey day or the night. */
export function townTarget(stageNight: boolean, hour: number | null, snow = false): TownGrade {
  if (hour === null) return townGradeAt(0, stageNight ? 'night' : 'day', snow);
  return townGradeAt(hour, null, snow);
}

/** How dark the hour is outdoors, 0 day .. 1 night: the same clock as the light, for everything that must agree with it (the sound). */
export const townDark = (stageNight: boolean): number => Math.min(1, townTarget(stageNight, townHour()).pools);

/** MW1: the stage's tone-mapping exposure by its toggle (stage.ts setNight: 1.25 night, 1 day). The town grade's day rows are tuned for
 * exposure 1 and its night row for 1.25, so the light intensities are scaled by want / have (no renderer access needed). */
export const STAGE_EXPOSURE = { night: 1.25, day: 1 } as const;
/** The exposure a grade wants: day 1, night 1.25, in between by how dark it is (its pool strength). */
export const gradeExposure = (pools: number): number => STAGE_EXPOSURE.day + (STAGE_EXPOSURE.night - STAGE_EXPOSURE.day) * Math.max(0, Math.min(1, pools));
/** The root of the scene graph above `from`. */
function rootOf(from: THREE.Object3D): THREE.Object3D {
  let o = from;
  while (o.parent) o = o.parent;
  return o;
}

/** How fast the shown grade follows a new target (seconds to most of the way: a night toggle fades, the clock drifts). */
const EASE_S = 0.7;

/** SQ6 HOUR GRADE as its own piece (TOWN 10 DEC: the square and the town park share it). While updated it puts the hour's sky, sky /
 *  ground light and sun over the stage's (found from `anchor`'s scene once it is in one), eased in; restore() gives the stage its own back.
 *  The stage writes a NEW sky colour object on every day / night switch, so a sky that is not ours means "the stage switched": read night or
 *  day from it, keep its values for the way out, put ours in. */
export interface HourGrade {
  /** 0 day .. 1 night (the grade's pool strength) as shown now; before the first update the stage's toggle. */
  readonly dark: number;
  /** The grade shown now (null before the first update). */
  readonly grade: TownGrade | null;
  update(dt: number): void;
  restore(): void;
}

export function createHourGrade(anchor: THREE.Object3D, hour: () => number | null = townHour, snow = false): HourGrade {
  let sc: THREE.Scene | null = null;
  let hemi: THREE.HemisphereLight | null = null;
  let sun: THREE.DirectionalLight | null = null;
  const sky = new THREE.Color();
  let stageNight = true;
  let saved: { bg: THREE.Scene['background']; hemi: THREE.Color; ground: THREE.Color; hemiI: number; sun: THREE.Color; sunI: number } | null = null;
  let cur: TownGrade | null = null;

  function find(): void {
    if (sc) return;
    const root = rootOf(anchor);
    if (!(root as THREE.Scene).isScene) return;
    sc = root as THREE.Scene;
    sc.traverse((o) => {
      if (!hemi && (o as THREE.HemisphereLight).isHemisphereLight) hemi = o as THREE.HemisphereLight;
      if (!sun && (o as THREE.DirectionalLight).isDirectionalLight) sun = o as THREE.DirectionalLight;
    });
  }

  function adopt(): void {
    find();
    const bg = sc?.background;
    if (!sc || bg === sky || !(bg instanceof THREE.Color) || !hemi || !sun) return;
    const h = hemi as THREE.HemisphereLight;
    const s = sun as THREE.DirectionalLight;
    stageNight = isNightSky(bg);
    saved = { bg, hemi: h.color.clone(), ground: h.groundColor.clone(), hemiI: h.intensity, sun: s.color.clone(), sunI: s.intensity };
    sc.background = sky;
  }

  // SOFT EDGE OUTDOORS (23 Dec, outdoorEdge.css): the page darkens the corners a little wherever this clock light is on (square, park, wood).
  const edge = (on: boolean): void => {
    if (typeof document !== 'undefined' && document.body.classList.contains('hour-lit') !== on) document.body.classList.toggle('hour-lit', on);
  };

  const ease = (a: TownRgb, b: TownRgb, k: number): TownRgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  return {
    get dark() {
      return Math.max(0, Math.min(1, cur ? cur.pools : stageNight ? 1 : 0));
    },
    get grade() {
      return cur;
    },
    update(dt) {
      adopt();
      const target = townTarget(stageNight, hour(), snow);
      const k = cur ? 1 - Math.exp(-Math.max(0, dt) / EASE_S) : 1;
      const c: TownGrade = cur
        ? { ...target, sky: ease(cur.sky, target.sky, k), hemi: ease(cur.hemi, target.hemi, k), ground: ease(cur.ground, target.ground, k), sun: ease(cur.sun, target.sun, k), hemiI: cur.hemiI + (target.hemiI - cur.hemiI) * k, sunI: cur.sunI + (target.sunI - cur.sunI) * k, pools: cur.pools + (target.pools - cur.pools) * k }
        : target;
      cur = c;
      const dark = Math.max(0, Math.min(1, c.pools));
      if (saved && hemi && sun) {
        edge(true);
        const h = hemi as THREE.HemisphereLight;
        const s = sun as THREE.DirectionalLight;
        // MW1: the stage keeps its own exposure (night 1.25 by default); the lights make up the difference to what this grade wants.
        const ex = gradeExposure(dark) / (stageNight ? STAGE_EXPOSURE.night : STAGE_EXPOSURE.day);
        sky.setRGB(c.sky[0], c.sky[1], c.sky[2], THREE.SRGBColorSpace);
        h.color.setRGB(c.hemi[0], c.hemi[1], c.hemi[2], THREE.SRGBColorSpace);
        h.groundColor.setRGB(c.ground[0], c.ground[1], c.ground[2], THREE.SRGBColorSpace);
        h.intensity = c.hemiI * ex;
        s.color.setRGB(c.sun[0], c.sun[1], c.sun[2], THREE.SRGBColorSpace);
        s.intensity = c.sunI * ex;
      }
    },
    restore() {
      if (!saved || !hemi || !sun || !sc) return;
      edge(false);
      if (sc.background === sky) sc.background = saved.bg;
      (hemi as THREE.HemisphereLight).color.copy(saved.hemi);
      (hemi as THREE.HemisphereLight).groundColor.copy(saved.ground);
      (hemi as THREE.HemisphereLight).intensity = saved.hemiI;
      (sun as THREE.DirectionalLight).color.copy(saved.sun);
      (sun as THREE.DirectionalLight).intensity = saved.sunI;
      saved = null;
    },
  };
}
