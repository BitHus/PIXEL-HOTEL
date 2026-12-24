// THE TAP IS THE GAUGE (owner 24 Dec: "that pipe of the tap flies in the air ... it must become ONE whole"): while a pour waits, a brass and glass
// ale tower stands up out of the tap's own column, between its two levers. The big glass shows the mug you fill, with the green band (sheet activity-ui); the small
// glass in its neck shows what is left in the tap. It is round, so it reads the same from every side, and it stands in the world: no picture floats
// beside the tap. Look only: the numbers come from pour3d.ts. Three draw calls, and only while you pour.
import * as THREE from 'three';
import { Craft } from '../models/craft.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { itemColor } from '../core/itemColor.ts';
import type { PourPhase } from './pourLook.ts';

export interface TowerLook {
  standUid: number;
  item: string;
  /** Everything 0..1 of the glass. */
  level: number;
  band: { bottom: number; height: number };
  /** Where the last missed pour ended, or null. */
  previous: number | null;
  phase: PourPhase;
  /** The tap runs (the stream falls); `spit` = the last mugs, air in the pipe. */
  run: boolean;
  spit: boolean;
  /** What is left in the tap, 0..1. */
  keg: number;
}
/** The tower on screen (CSS px): its middle, its top and its foot, half its width. */
export interface TowerRect {
  x: number;
  top: number;
  bottom: number;
  half: number;
}

/** The top of the tap's column in the stand's own space (models/tavernCraft.ts tapStand). */
const COLUMN = new THREE.Vector3(0, 0.71, -0.12);
const KEG = { r: 0.105, y: 0.05, h: 0.2 };
const GLASS = { r: 0.17, y: 0.34, h: 0.92 };
export const TOWER_H = 1.4;
/** On a small screen the tower grows until it is this tall (px); wider than MAX it would touch the levers. */
const WANT_PX = 104;
const MAX = 1.4;
const RISE_S = 0.22;

const BRASS = '#c98a2c';
const VERT = `varying float vH; varying vec3 vN;
void main() { vH = uv.y; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `varying float vH; varying vec3 vN;
uniform vec3 uDrink; uniform vec3 uRim; uniform float uLevel; uniform vec2 uBand; uniform float uPrev; uniform float uRun; uniform float uTime;
void main() {
  const vec3 WELL = vec3(0.60, 0.52, 0.40);
  const vec3 FOAM = vec3(0.92, 0.80, 0.57);
  const vec3 GREEN = vec3(0.10, 0.62, 0.07);
  float side = normalize(vN.xz + vec2(1e-5)).x;
  vec3 c = WELL * (0.75 + 0.35 * (1.0 - abs(side)));
  if (uBand.y > 0.0 && abs(side) < 0.45 && fract(vH * 6.0) < 0.07) c *= 0.55; // the marks on the glass
  bool drink = vH < uLevel;
  if (drink) c = vH > uLevel - 0.075 ? FOAM : uDrink * (0.8 + 0.3 * (1.0 - abs(side)));
  else if (uRun > 0.5 && abs(side) < 0.2) c = mix(uDrink * 1.15, FOAM, step(0.62, fract(vH * 7.0 + uTime * 6.0)) * 0.6);
  if (uBand.y > uBand.x && vH > uBand.x && vH < uBand.y) {
    c = mix(c, GREEN, drink ? 0.62 : 1.0);
    if (min(vH - uBand.x, uBand.y - vH) < 0.014) c = GREEN * 0.35;
  }
  if (abs(vH - uPrev) < 0.02 && side > 0.3) c = vec3(0.45, 0.02, 0.03);
  c = mix(c, vec3(1.0), 0.3 * step(-0.66, side) * step(side, -0.4));
  if (abs(side) > 0.84) c = uRim;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

function pane(r: number, y: number, h: number): THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true), new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, toneMapped: false,
    uniforms: { uDrink: { value: new THREE.Color() }, uRim: { value: new THREE.Color(BRASS) }, uLevel: { value: 0 }, uBand: { value: new THREE.Vector2() }, uPrev: { value: -1 }, uRun: { value: 0 }, uTime: { value: 0 } },
  }));
  m.position.y = y + h / 2;
  return m;
}
const RIM: Record<PourPhase, string> = { idle: BRASS, filling: BRASS, window: '#63c74d', over: '#f6757a' };

/** Neck, collar and lid as one brass piece. */
function brass(): THREE.Mesh {
  const g = new THREE.Group();
  const c = new Craft(0);
  c.turn([[0, 0], [0.09, 0], [0.13, 0.02], [0.13, 0.05], [0, 0.05]], 16, 'brass');
  c.turn([[0, 0], [0.125, 0], [0.125, 0.025], [0.2, 0.07], [0.2, 0.1], [0, 0.1]], 16, 'brass', 0, KEG.y + KEG.h, 0, { tones: [undefined, undefined, 'brassDark'] });
  c.turn([[0, 0], [0.2, 0], [0.2, 0.035], [0.15, 0.08], [0.05, 0.1], [0.045, 0.12], [0, 0.14]], 16, 'brass', 0, GLASS.y + GLASS.h, 0, { tones: [undefined, undefined, 'brassDark'] });
  c.finish(g);
  const geos = g.children.map((o) => {
    o.updateMatrix();
    const from = (o as THREE.Mesh<THREE.BufferGeometry>).geometry.clone().applyMatrix4(o.matrix).toNonIndexed();
    const to = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) to.setAttribute(k, from.getAttribute(k));
    return to;
  });
  // It stands over the lamps, so the brass has a little light of its own.
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, emissive: '#8a5a14', emissiveIntensity: 0.35 }));
}

/** The mug under the spout fills with the glass: an ale column and a foam head in the empty mug (in the mug's own space). */
export class MugFill {
  readonly root = new THREE.Group();
  private readonly ale: THREE.Mesh;
  private readonly foam: THREE.Mesh;
  constructor(item: string) {
    this.ale = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 1, 10), new THREE.MeshStandardMaterial({ color: itemColor(item), roughness: 0.6 }));
    this.foam = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.05, 10), new THREE.MeshStandardMaterial({ color: '#f3ecda', roughness: 0.9 }));
    this.root.add(this.ale, this.foam);
  }
  set(level: number, over: boolean): void {
    this.root.visible = level > 0.03;
    const h = 0.2 * Math.min(1, level);
    this.ale.scale.y = h;
    this.ale.position.y = 0.025 + h / 2;
    this.foam.position.y = 0.025 + h + 0.015;
    this.foam.scale.set(over ? 1.5 : 1, over ? 1.7 : 1, over ? 1.5 : 1); // too full: it swells over the rim
  }
}

export class PourTower3d {
  readonly root = new THREE.Group();
  private readonly glass = pane(GLASS.r, GLASS.y, GLASS.h);
  private readonly neck = pane(KEG.r, KEG.y, KEG.h);
  private grown = 0;
  private size = 1;
  private keg = 0;
  private last = 0;

  constructor(
    scene: THREE.Scene,
    private readonly model: (uid: number) => THREE.Object3D | undefined,
    private readonly toScreen: (p: THREE.Vector3) => { x: number; y: number },
  ) {
    this.root.add(brass(), this.glass, this.neck);
    this.root.visible = false;
    this.root.userData.dynamic = true;
    this.root.traverse((o) => void (o.raycast = () => {})); // a press goes to the tap
    scene.add(this.root);
  }

  /** Every frame; null = nothing to pour: the tower sinks back into the column. Returns where it stands on screen, null = not to be seen. */
  draw(look: TowerLook | null, now: number, still = false): TowerRect | null {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const stand = look ? this.model(look.standUid) : undefined;
    this.grown = still ? (stand ? 1 : 0) : Math.min(1, Math.max(0, this.grown + ((stand ? 1 : -1) * dt) / RISE_S));
    this.root.visible = this.grown > 0;
    if (!this.root.visible || !look || !stand) return this.stretch();
    if (this.grown < 0.2) this.keg = look.keg;
    this.keg += (look.keg - this.keg) * Math.min(1, dt * 9);
    stand.updateWorldMatrix(true, false);
    stand.localToWorld(this.root.position.copy(COLUMN));
    stand.getWorldQuaternion(this.root.quaternion);
    const spitting = look.spit && Math.sin(now / 47) + Math.sin(now / 83) > 0.5;
    for (const [m, level, run] of [[this.glass, look.level, look.run && !spitting], [this.neck, this.keg, false]] as const) {
      const u = m.material.uniforms;
      (u.uDrink!.value as THREE.Color).set(itemColor(look.item));
      u.uLevel!.value = level;
      u.uRun!.value = run ? 1 : 0;
      u.uTime!.value = (now / 1000) % 60;
    }
    const g = this.glass.material.uniforms;
    (g.uRim!.value as THREE.Color).set(RIM[look.phase]);
    (this.neck.material.uniforms.uRim!.value as THREE.Color).set(look.spit || look.keg <= 0 ? RIM.over : RIM.idle);
    (g.uBand!.value as THREE.Vector2).set(look.band.bottom / 100, (look.band.bottom + look.band.height) / 100);
    g.uPrev!.value = look.previous ?? -1;
    return this.stretch();
  }

  private readonly at = new THREE.Vector3();
  private stretch(): TowerRect | null {
    if (!this.root.visible) return null;
    const p = this.root.position;
    const foot = this.toScreen(this.at.copy(p));
    const [x, bottom] = [foot.x, foot.y];
    const unit = Math.max(1, bottom - this.toScreen(this.at.set(p.x, p.y + 1, p.z)).y);
    this.size = Math.min(MAX, Math.max(1, WANT_PX / (unit * TOWER_H)));
    const k = 1 - (1 - this.grown) ** 3;
    this.root.scale.set(this.size * (0.6 + 0.4 * k), this.size * Math.max(0.02, k), this.size * (0.6 + 0.4 * k));
    const top = bottom - unit * TOWER_H * this.size;
    return { x, top, bottom, half: (GLASS.r + 0.03) * this.size * unit * 1.25 };
  }
}
