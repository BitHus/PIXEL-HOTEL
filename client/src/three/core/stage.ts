// 3D stage: the WebGL renderer, the scene, the lights (night / day) and the canvas size. No game rules here.
import * as THREE from 'three';
import { lampWarmth, warmShare } from '../tavern/hearthWarmth.ts';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { LightPool3d } from './lightPool3d.ts';
import { type QualitySettings, SHADOW_ON_CHANGE_ENABLED, shadowRedrawNow } from './quality3d.ts';
import { createQualityControl, type QualityControl } from './qualityStage3d.ts';
import { ShadowDirty3d } from './shadowDirty3d.ts';
import { followStep, shadowTexel, snapShadowCentre, SUN_FOLLOW_COARSE } from './sunFollow.ts';

/** A lamp-lit room: true = the tavern's dusk (LAMPLIT), 'vault' = under the ground (VAULT), 'hall' = the castle's great hall (HALL). */
export type Lamplit = boolean | 'vault' | 'hall';

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  /** Night (warm lamps, blue sky) or day. */
  setNight(on: boolean): void;
  readonly night: boolean;
  /** The hall fire's warmth in this room (tavern/hearthWarmth.ts; 1 = the light as it is, every room without a hearth). Cheap to call every frame. */
  setWarmth(k: number): void;
  readonly warmth: number;
  /** Lights that follow the warmth (called when it changes). */
  onWarmth(f: (k: number) => void): void;
  /** T13C-5 (artist 17 Dec): a room's own sky colour (the cellar's dark earth) over night and day; null = the night / day sky. */
  setBackdrop?(color: string | null): void;
  /** TAVERN 24 DEC: true = a lamp-lit room (LAMPLIT below): dusk, with the light coming from the candles and the fire (outdoors keeps the blue moon). */
  setLamplit?(on: Lamplit, spots?: readonly (readonly [number, number])[]): void;
  /** The room's own places for the three lamps (world x, z), or undefined (addLamps' usual ones). */
  readonly lampSpots?: readonly (readonly [number, number])[];
  /** Out of doors (the park): the room's three ceiling lamps are off, light comes only from what stands there. */
  setOpenAir?(on: boolean): void;
  readonly openAir?: boolean;
  readonly lamplit?: Lamplit;
  /** The chunky low-resolution look (a toggle, not the default). */
  setPixel(on: boolean): void;
  readonly pixel: boolean;
  /** Called after every resize with the new CSS size. */
  onResize(f: (w: number, h: number) => void): void;
  /** Extra lights or glass that follow night and day (the world's windows, lamps). */
  onNight(f: (night: boolean) => void): void;
  /** PHONE QUALITY TIER (2.9, core/quality3d.ts): the tier in use, the Settings row's control. */
  readonly quality: QualityControl;
  /** TM3 (the big town): the sun and its shadow box follow this ground point (world units), snapped to whole shadow-map texels
   * (core/sunFollow.ts: no shimmer); null = back to the room's middle (every other room). */
  sunFollow(at: { x: number; z: number } | null): void;
  /** 4.7: room frames drawn and how many of them redrew the sun's shadow map (debug / e2e/_perf3d.mjs). */
  readonly shadowStats: { frames: number; redraws: number };
}

/**
 * The light of a LAMP-LIT room at night (the tavern). The room itself is dusk; the candles and the hearth do the work, so there is warm light in
 * pools and brown shadow between them. 24 Dec, owner ("as if the fluorescent tubes were on"): the sky light had been set to near white (#c3bfd0),
 * the moon too, and the lamps and the fire to half. Warmth belongs here, never in the materials.
 */
/** 24 DEC (sheet kelder): under the ground, day and night: a cool, even grey, so stone is grey and wood brown; the warmth is the lanterns'. */
export const VAULT = { sky: '#98a0b8', ground: '#57545a', skyPower: 1.55, moon: '#c9d0e2', moonPower: 0.9, lamp: '#ffdfc0', lampPower: 3.6, lampHeight: 1.9 } as const;
// 25 Dec (never yellow, wood stays wood): the same evening, the sky a step less violet, the floor's bounce less red, the candles a step whiter.
export const LAMPLIT = { sky: '#7f7e94', ground: '#42362f', skyPower: 1.5, moon: '#8f9ce8', moonPower: 0.85, lamp: '#ffca9a', lampPower: 8.4 } as const;

/** 25 DEC (sheet zaal): the castle's great hall: an even, nearly neutral dusk, so dressed stone stays warm grey and the wool red; the hearth and the torches are the warm spots. */
// Owner 25 Dec: never yellow models. The even light is pure grey, day and night; warmth is only a small pool at a torch (lampReach) and the hearth's own fire.
export const HALL = { sky: '#c6c6c6', ground: '#777777', skyPower: 2.3, moon: '#dcdcdc', moonPower: 1.5, lamp: '#ffc592', lampPower: 1.8, lampReach: 3 } as const;

/** TRUE COLOURS 25 DEC: every other room in the evening (your hotel room, the Grand Hotel): a calm, nearly neutral dusk with small warm white lamps. A blue sky under gold
 *  lamps painted a white doll pink (tools/true-colour.mjs: a 12.8). */
export const ROOM = { sky: '#9497a8', ground: '#4a4646', skyPower: 1.7, moon: '#a9b0d2', moonPower: 0.95, lamp: '#ffdfc0', lampPower: 5 } as const;
/** TRUE COLOURS 25 DEC: indoor daylight (the stage's day toggle): white sun, a hint of warmth; it was cream over a brown bounce (b 9). */
export const DAYLIGHT = { sky: '#f4f5f8', ground: '#77716c', skyPower: 1.7, sun: '#fff7ec', sunPower: 2.4, lamp: '#ffdfc0', lampPower: 1.5 } as const;

/** What stays of the sky light and of each room lamp while the hall hearth is cold. */
const COLD_SKY = 0.85;
const COLD_LAMP = 0.2;
/** addLamps' lamps in the order the fire wakes them: the one by the hearth, the one by the door, the far one. */
const LAMP_RANK = [1, 2, 0] as const;

const dusk = (l: Lamplit) => (l === 'hall' ? HALL : l ? LAMPLIT : ROOM);

/** `framesSince` for "draw the shadows on the very next frame". */
const SHADOW_NOW = 99;
/** The room was not drawn for this long: its shadow map is old (ms). */
const SHADOW_GAP_MS = 200;

/** centre: the middle of the room in world units (the sun aims there). */
export function createStage(host: HTMLElement, centre: THREE.Vector3): Stage {
  const quality = createQualityControl();
  const renderer = new THREE.WebGLRenderer({ antialias: quality.contextAntialias, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'none';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.position.set(centre.x - 14, 24, centre.z + 10);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  // GH-NEXT: the sun's shadow also sees the SHADOW-ONLY layer (coarse shadow proxies of a lite merge, room/mergeStatic.ts); the camera does not.
  sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER);
  scene.add(hemi, sun, sun.target);
  // TM3: where the sun stands from its target, the box's size, and the centre it is on now.
  const SUN_OFFSET = { x: -14, y: 24 - centre.y, z: 10 };
  const SHADOW_BOX = 40;
  const sunHome = { x: centre.x, y: centre.y, z: centre.z };
  const sunTo = (c: { x: number; y: number; z: number }): void => {
    if (sun.target.position.x === c.x && sun.target.position.y === c.y && sun.target.position.z === c.z) return;
    sun.target.position.set(c.x, c.y, c.z);
    sun.position.set(c.x + SUN_OFFSET.x, c.y + SUN_OFFSET.y, c.z + SUN_OFFSET.z);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  };

  const resizeHooks: ((w: number, h: number) => void)[] = [];
  const nightHooks: ((n: boolean) => void)[] = [];
  const warmthHooks: ((k: number) => void)[] = [];
  let night = true;
  let warmth = 1;
  const hemiLight = (): void => void (hemi.intensity = (lamplit === 'vault' ? VAULT.skyPower : !night ? DAYLIGHT.skyPower : openAir ? 1.5 : dusk(lamplit).skyPower) * warmShare(warmth, COLD_SKY));
  let backdrop: string | null = null;
  let lamplit: Lamplit = false;
  let lampSpots: readonly (readonly [number, number])[] | undefined;
  let openAir = false;
  const sky = (): string => backdrop ?? (night ? '#141a33' : '#8fc9ee');
  let pixel = false;

  // LIGHT POOL (4.6): on Medium / Low N pooled lights stand in for the room lights that matter most to the middle of the view; the probe times the first frames.
  const pool = new LightPool3d(scene);
  const camAt = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  // SHADOWS ONLY ON CHANGE (4.7, core/shadowDirty3d.ts): the room's shadow pass runs only when a caster changed; other scenes
  // (realm, mine, crypt) share the renderer and keep the automatic update (restored after the room's draw).
  const dirty = new ShadowDirty3d();
  const shadowStats = { frames: 0, redraws: 0 };
  let shadowPending = true;
  let framesSince = SHADOW_NOW;
  let drawnAt = 0;
  scene.onAfterRender = () => {
    renderer.shadowMap.autoUpdate = true;
  };
  scene.onBeforeRender = (_r, _s, camera) => {
    const now = performance.now();
    quality.probeFrame(now);
    if (SHADOW_ON_CHANGE_ENABLED || quality.settings.shadowEvery > 1) updateShadowGate(now);
    if (!pool.size) return;
    camera.getWorldPosition(camAt);
    camera.getWorldDirection(camDir);
    const k = camDir.y < -1e-3 ? -camAt.y / camDir.y : 0;
    pool.update(camAt.x + camDir.x * k, camAt.z + camDir.z * k, now);
  };
  const updateShadowGate = (now: number): void => {
    renderer.shadowMap.autoUpdate = false;
    shadowStats.frames++;
    // FIRST LOAD 6: with the change check off (it reads every caster) every frame counts as a change: Medium draws the shadows every 2nd frame.
    shadowPending = !SHADOW_ON_CHANGE_ENABLED || dirty.changed(scene) || shadowPending;
    framesSince++;
    if (now - drawnAt > SHADOW_GAP_MS) framesSince = SHADOW_NOW; // back from a run or a full panel: the old map shows another moment
    drawnAt = now;
    if (shadowRedrawNow(shadowPending, framesSince, quality.settings.shadowEvery)) {
      renderer.shadowMap.needsUpdate = true;
      shadowStats.redraws++;
      shadowPending = false;
      framesSince = 0;
    }
  };
  const applyQuality = (q: QualitySettings): void => {
    sun.castShadow = q.shadows;
    if (sun.shadow.mapSize.x !== q.shadowMapSize) {
      sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      dirty.force();
      framesSince = SHADOW_NOW; // the new (empty) map is drawn on the very next frame
    }
    pool.setSize(q.lightPool);
  };
  applyQuality(quality.settings);

  const resize = (): void => {
    renderer.setPixelRatio(pixel ? 1 / 3 : Math.min(devicePixelRatio, quality.settings.maxPixelRatio));
    renderer.setSize(innerWidth, innerHeight);
    canvas.style.imageRendering = pixel ? 'pixelated' : 'auto';
    for (const f of resizeHooks) f(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);
  quality.onChange((q) => {
    applyQuality(q);
    resize();
  });

  const stage: Stage = {
    renderer,
    scene,
    canvas,
    quality,
    shadowStats,
    sunFollow(at) {
      if (!at) return sunTo(sunHome);
      const step = followStep(shadowTexel(SHADOW_BOX, sun.shadow.mapSize.x), SUN_FOLLOW_COARSE);
      sunTo(snapShadowCentre({ x: at.x, y: sunHome.y, z: at.z }, sunHome, SUN_OFFSET, step));
    },
    get night() {
      return night;
    },
    get pixel() {
      return pixel;
    },
    setNight(on) {
      night = on;
      scene.background = new THREE.Color(sky());
      const vault = lamplit === 'vault';
      hemi.color.set(vault ? VAULT.sky : lamplit === 'hall' ? HALL.sky : !on ? DAYLIGHT.sky : openAir ? '#6f7fc4' : dusk(lamplit).sky);
      hemi.groundColor.set(vault ? VAULT.ground : lamplit === 'hall' ? HALL.ground : !on ? DAYLIGHT.ground : openAir ? '#2a1a24' : dusk(lamplit).ground);
      hemiLight();
      renderer.toneMappingExposure = on || vault ? 1.25 : 1;
      sun.color.set(vault ? VAULT.moon : lamplit === 'hall' ? HALL.moon : !on ? DAYLIGHT.sun : openAir ? '#8ea4ff' : dusk(lamplit).moon);
      sun.intensity = vault ? VAULT.moonPower : !on ? DAYLIGHT.sunPower : openAir ? 1.1 : dusk(lamplit).moonPower;
      for (const f of nightHooks) f(on);
    },
    get warmth() {
      return warmth;
    },
    setWarmth(k) {
      if (k === warmth) return;
      warmth = k;
      hemiLight();
      for (const f of warmthHooks) f(k);
    },
    onWarmth: (f) => void warmthHooks.push(f),
    setOpenAir(on) {
      if (on === openAir) return;
      openAir = on;
      stage.setNight(night);
    },
    get openAir() {
      return openAir;
    },
    setLamplit(on, spots) {
      framesSince = SHADOW_NOW; // main.ts lightRoom sends this after every change of room: no frame with the last room's shadows
      if (on === lamplit && spots === lampSpots) return;
      lamplit = on;
      lampSpots = spots;
      stage.setNight(night);
    },
    get lamplit() {
      return lamplit;
    },
    get lampSpots() {
      return lampSpots;
    },
    setBackdrop(color) {
      if (color === backdrop) return;
      backdrop = color;
      scene.background = new THREE.Color(sky());
    },
    setPixel(on) {
      pixel = on;
      resize();
    },
    onResize(f) {
      resizeHooks.push(f);
      f(innerWidth, innerHeight);
    },
    onNight(f) {
      nightHooks.push(f);
      f(night);
    },
  };
  resize();
  stage.setNight(true);
  return stage;
}

/** Warm lamp lights over the room (fractions of its size), dimmed by day. */
export function addLamps(stage: Stage, wUnits: number, hUnits: number): void {
  const lamps = ([[0.28, 0.72], [0.72, 0.72], [0.34, 0.42]] as const).map(([fx, fz]) => {
    const l = new THREE.PointLight(ROOM.lamp, ROOM.lampPower, 11, 1.2);
    l.position.set(wUnits * fx, 2.9, hUnits * fz);
    stage.scene.add(l);
    return l;
  });
  const home = lamps.map((l) => l.position.clone());
  // Candle amber in the tavern, warm white elsewhere; pure gold painted every wall, board and doll the same orange.
  const power = (): number => (stage.openAir ? 0 : stage.lamplit === 'vault' ? VAULT.lampPower : !stage.night ? DAYLIGHT.lampPower : dusk(stage.lamplit ?? false).lampPower);
  const light = (): void => lamps.forEach((l, i) => {
    const spot = stage.lampSpots?.[i];
    if (spot) l.position.set(spot[0], VAULT.lampHeight, spot[1]);
    else l.position.copy(home[i]!);
    l.color.set(stage.lamplit === 'vault' ? VAULT.lamp : !stage.night ? DAYLIGHT.lamp : dusk(stage.lamplit ?? false).lamp);
    l.distance = stage.lamplit === 'hall' ? HALL.lampReach : 11;
    l.intensity = power() * warmShare(lampWarmth(stage.warmth, LAMP_RANK[i]!, lamps.length), COLD_LAMP);
  });
  stage.onNight(light);
  stage.onWarmth(light);
}
