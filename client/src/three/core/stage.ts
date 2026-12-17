// 3D stage: the WebGL renderer, the scene, the lights (night / day) and the canvas size. No game rules here.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { LightPool3d } from './lightPool3d.ts';
import { type QualitySettings, SHADOW_ON_CHANGE_ENABLED, shadowRedrawNow } from './quality3d.ts';
import { createQualityControl, type QualityControl } from './qualityStage3d.ts';
import { ShadowDirty3d } from './shadowDirty3d.ts';
import { followStep, shadowTexel, snapShadowCentre, SUN_FOLLOW_COARSE } from './sunFollow.ts';

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  /** Night (warm lamps, blue sky) or day. */
  setNight(on: boolean): void;
  readonly night: boolean;
  /** T13C-5 (artist 17 Dec): a room's own sky colour (the cellar's dark earth) over night and day; null = the night / day sky. */
  setBackdrop?(color: string | null): void;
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
  let night = true;
  let backdrop: string | null = null;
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
  let framesSince = 0;
  scene.onAfterRender = () => {
    renderer.shadowMap.autoUpdate = true;
  };
  scene.onBeforeRender = (_r, _s, camera) => {
    const now = performance.now();
    quality.probeFrame(now);
    if (SHADOW_ON_CHANGE_ENABLED) updateShadowGate();
    if (!pool.size) return;
    camera.getWorldPosition(camAt);
    camera.getWorldDirection(camDir);
    const k = camDir.y < -1e-3 ? -camAt.y / camDir.y : 0;
    pool.update(camAt.x + camDir.x * k, camAt.z + camDir.z * k, now);
  };
  const updateShadowGate = (): void => {
    renderer.shadowMap.autoUpdate = false;
    shadowStats.frames++;
    shadowPending = dirty.changed(scene) || shadowPending;
    framesSince++;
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
      framesSince = 99; // the new (empty) map is drawn on the very next frame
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
      hemi.color.set(on ? '#6f7fc4' : '#fff4e0');
      hemi.groundColor.set(on ? '#2a1a24' : '#8a6a4a');
      hemi.intensity = on ? 1.5 : 1.7;
      renderer.toneMappingExposure = on ? 1.25 : 1;
      sun.color.set(on ? '#8ea4ff' : '#ffe9c2');
      sun.intensity = on ? 1.1 : 2.4;
      for (const f of nightHooks) f(on);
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
    const l = new THREE.PointLight(hex('gold'), 9, 11, 1.2);
    l.position.set(wUnits * fx, 2.9, hUnits * fz);
    stage.scene.add(l);
    return l;
  });
  stage.onNight((n) => {
    for (const l of lamps) l.intensity = n ? 9 : 2;
  });
}
