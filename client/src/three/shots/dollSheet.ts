// DEV ONLY (client/three-shots.html): one dressed doll in a pose, seen from any side, as a picture with a see-through ground. Which body: ?doll=D|E.
//   window.__shots.dollShot({ look, pose, yaw, size }) -> a data URL; dollCost(look) -> triangles, draw calls.
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { guestLook, type PaletteName } from '@pixel-hotel/shared';
import { Character, type Look } from '../character.ts';
import { blockyFigureOf } from '../people/blocky/figure.ts';
import { trayAt } from '../people/blocky/proportions.ts';
import { lookOf, ramp4 } from '../people/look3d.ts';
import { itemModel, trayModel } from '../room/itemModel.ts';

export interface DollShot {
  /** An outfit of people/rugged/wardrobe.ts, or a full 3D look; none = a plain guest. */
  look?: string | Look;
  /** Pieces put over a plain doll (or over `look`): slot -> clothing id, and its cloth colours (palette names). Works in an old tree too. */
  wear?: Partial<Record<'top' | 'bottoms' | 'hat' | 'outer' | 'back' | 'hand' | 'face' | 'shoesStyle', string>>;
  shirt?: PaletteName;
  legs?: PaletteName;
  skin?: PaletteName;
  pose?: 'stand' | 'walk' | 'walk2' | 'sit' | 'carry' | 'tool' | 'strike' | 'sword' | 'wave';
  yaw?: number;
  pitch?: number;
  w?: number;
  h?: number;
  /** World height of the picture, and of its middle. */
  span?: number;
  mid?: number;
}
let gl: THREE.WebGLRenderer | null = null;
const lookNamed = async (l: DollShot['look']): Promise<Look> => {
  const { OUTFITS, register } = await import('../people/rugged/wardrobe.ts');
  register();
  return typeof l === 'string' ? OUTFITS[l]! : l ?? lookOf(guestLook(3));
};
export async function dollShot(o: DollShot): Promise<string> {
  const base = await lookNamed(o.look);
  const look: Look = o.wear
    ? { ...(o.look ? base : { ...base, top: 't_shirt', bottoms: 'trousers', hat: undefined, outer: undefined, back: undefined, hand: undefined, face: undefined, shoesStyle: undefined, apron: false }), ...o.wear, ...(o.shirt ? { topColor: ramp4(o.shirt) } : {}), ...(o.legs ? { legsColor: ramp4(o.legs) } : {}), ...(o.skin ? { skin: ramp4(o.skin) } : {}) }
    : base;
  const [w, h] = [o.w ?? 420, o.h ?? 520];
  gl ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.setSize(w, h);
  gl.setClearColor(0xdedede, 1);
  gl.shadowMap.enabled = true;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  // neutral daylight, one key from the upper left
  scene.add(new THREE.HemisphereLight('#ffffff', '#a59d94', 1.9));
  const sun = new THREE.DirectionalLight('#fff6ea', 2.6);
  sun.position.set(-3, 5, 4);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.9, bottom: -1.2, near: 1, far: 14 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.22 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const pose = o.pose ?? 'stand';
  const held = pose === 'tool' || pose === 'strike' ? 'pickaxe' : pose === 'sword' ? 'sword' : undefined;
  const c = new Character({ ...look, ...(held ? { held } : {}) } as Look, { x: 0, y: 0 }, 128, 5);
  c.root.children[0]!.visible = false; // the game's round contact shadow: the sun's own is enough here
  const yaw = ((o.yaw ?? 0) * Math.PI) / 180;
  if (pose === 'sit') {
    c.sit({ x: 0, y: 0 }, 0, 0.46);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.56), new THREE.MeshStandardMaterial({ color: '#9a7550', roughness: 0.9 }));
    seat.position.set(0, 0.23, 0.0);
    seat.castShadow = seat.receiveShadow = true;
    c.root.add(seat);
  }
  if (pose === 'carry') {
    c.carry(true);
    const tray = new THREE.Group();
    tray.position.set(0, trayAt().y, trayAt().z);
    tray.add(trayModel());
    for (const i of [-1, 0, 1]) {
      const m = itemModel('root_ale');
      m.scale.setScalar(0.8);
      m.position.set(i * 0.2, 0.03, 0);
      tray.add(m);
    }
    c.root.add(tray);
  }
  if (pose === 'wave') c.gesture('wave');
  if (pose === 'walk' || pose === 'walk2') c.walk([c.pos, { x: 0, y: 100000 }]);
  let t = 10;
  const steps = pose === 'walk' ? 64 : pose === 'walk2' ? 58 : 80;
  for (let i = 0; i < steps; i++) c.update(1 / 60, (t += 1 / 60));
  if (pose === 'strike') {
    const hit = c.strike(400);
    for (let ms = 0; ms < hit * 0.55; ms += 8) c.update(0.008, (t += 0.008));
  }
  c.pos = { x: 0, y: 0 };
  c.root.position.set(0, 0, 0);
  scene.add(c.root);
  const span = o.span ?? 1.9;
  const mid = o.mid ?? 0.72;
  const cam = new THREE.PerspectiveCamera(18, w / h, 0.1, 50);
  const far = span / 2 / Math.tan((9 * Math.PI) / 180);
  const pitch = ((o.pitch ?? 8) * Math.PI) / 180;
  // the doll turns, light and camera stay
  c.root.rotation.y = yaw;
  cam.position.set(0, mid + Math.sin(pitch) * far, Math.cos(pitch) * far);
  cam.lookAt(0, mid, 0);
  gl.render(scene, cam);
  await new Promise((r) => setTimeout(r, detailWait));
  detailWait = 0;
  gl.render(scene, cam);
  const url = gl.domElement.toDataURL('image/png');
  c.dispose();
  return url;
}
/** The first picture waits for the detail layers to load. */
let detailWait = 1500;
export async function dollCost(look: DollShot['look']): Promise<{ tris: number; draws: number }> {
  const b = blockyFigureOf(await lookNamed(look));
  return { tris: (b.geo.index ?? b.geo.getAttribute('position')).count / 3, draws: b.geo.groups.length || 1 };
}
