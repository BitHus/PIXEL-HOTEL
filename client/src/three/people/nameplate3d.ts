// ST3-3 NAMEPLATES (3D): a small rounded plate over a head, name only (+ a small rank pip), drawn as ONE sprite per plate, over everything (26 Dec: roofs and trees cut the sellers' names in half)
// (a canvas texture per distinct name+pip, reused; a pool of at most NAMEPLATE_MAX sprites). Which plates show and how opaque is the pure
// rule nameplatePick.ts; this file only draws it. Sources give the people (players of the lobby later, the castle square sellers now);
// the own avatar never has one in play. A chat line from a person hides their plate while their bubble hangs (watchChat). No rules here.
import * as THREE from 'three';
import { NAMEPLATE_DEFAULT_MODE, NAMEPLATE_MAX, NAMEPLATE_TALK_MS, paletteColor, type NameplateMode, type PaletteName } from '@pixel-hotel/shared';
import { pickPlates, type PlateSubject } from './nameplatePick.ts';

/** One person a source reports this frame; `head` = world point just over their head, `pip` = a palette colour for a title or rank. */
export interface PlatePerson extends PlateSubject {
  head: { x: number; y: number; z: number };
  pip?: PaletteName;
}
export type PlateSource = (now: number, out: PlatePerson[]) => void;

/** The plate's height on screen (CSS px); its width follows the name. */
const PLATE_H = 18;
const FONT_PX = 11;
const SCALE = 2; // texture pixels per CSS px (crisp on phones)

interface Slot {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  key: string;
}

export class Nameplates3d {
  mode: NameplateMode = NAMEPLATE_DEFAULT_MODE;
  private readonly sources: PlateSource[] = [];
  private readonly textures = new Map<string, { tex: THREE.CanvasTexture; w: number }>();
  private readonly slots: Slot[] = [];
  private readonly said = new Map<string, number>();
  private readonly tapped = new Map<string, number>();
  private readonly people: PlatePerson[] = [];
  private readonly byId = new Map<string, PlatePerson>();
  private readonly group = new THREE.Group();

  constructor(scene: THREE.Scene) {
    this.group.renderOrder = 20;
    scene.add(this.group);
    for (let i = 0; i < NAMEPLATE_MAX; i++) {
      const mat = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 20;
      this.group.add(sprite);
      this.slots.push({ sprite, mat, key: '' });
    }
  }

  addSource(fn: PlateSource): void {
    this.sources.push(fn);
  }

  /** A tap on a person (an NPC shows its plate for a few seconds). */
  tap(id: string, now: number): void {
    this.tapped.set(id, now);
  }

  /** Someone said something (a chat bubble hangs over them): their plate steps aside while it lasts. */
  noteSaid(who: string, now: number): void {
    this.said.set(who, now);
  }

  /** Hides the plate of whoever speaks on the chat bus ('say', 'guest' and 'emote' lines carry `who`). */
  watchChat(bus: { on(fn: (l: { who?: string; at: number }) => void): () => void }, now: () => number): () => void {
    return bus.on((l) => {
      if (l.who) this.noteSaid(l.who, now());
    });
  }

  /** The Scene is not drawn (a run, the realm): nothing shows. */
  hide(): void {
    this.group.visible = false;
  }

  /** Every frame in a room. `own` = the own avatar's ground point in world units, `worldPerPx` = world units per CSS pixel on screen. */
  update(now: number, own: { x: number; z: number }, worldPerPx: number): void {
    this.group.visible = this.mode !== 'off';
    if (this.mode === 'off') return;
    this.people.length = 0;
    for (const s of this.sources) s(now, this.people);
    this.byId.clear();
    for (const p of this.people) {
      p.dist = Math.hypot(p.head.x - own.x, p.head.z - own.z);
      const said = this.said.get(p.name);
      p.talking = said !== undefined && now - said < NAMEPLATE_TALK_MS;
      p.tappedAt = this.tapped.get(p.id) ?? null;
      this.byId.set(p.id, p);
    }
    const shown = pickPlates(this.people, this.mode, now);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]!;
      const show = shown[i];
      const p = show ? this.byId.get(show.id) : undefined;
      if (!show || !p) {
        slot.sprite.visible = false;
        continue;
      }
      const tex = this.texture(p.name, p.pip);
      if (slot.key !== tex.key) {
        slot.mat.map = tex.t.tex;
        slot.mat.needsUpdate = true;
        slot.key = tex.key;
      }
      slot.mat.opacity = show.alpha;
      const h = PLATE_H * worldPerPx;
      slot.sprite.scale.set((tex.t.w / PLATE_H) * h, h, 1);
      slot.sprite.position.set(p.head.x, p.head.y, p.head.z);
      slot.sprite.visible = true;
    }
  }

  private texture(name: string, pip: PaletteName | undefined): { key: string; t: { tex: THREE.CanvasTexture; w: number } } {
    const key = `${pip ?? ''}|${name}`;
    let t = this.textures.get(key);
    if (!t) {
      t = drawPlate(name, pip);
      this.textures.set(key, t);
    }
    return { key, t };
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const s of this.slots) s.mat.dispose();
    for (const t of this.textures.values()) t.tex.dispose();
    this.textures.clear();
  }
}

/** One rounded dark plate: a warm 1 px edge, the name in cream, a small pip on the left when there is a title or rank colour. */
function drawPlate(name: string, pip: PaletteName | undefined): { tex: THREE.CanvasTexture; w: number } {
  const font = `${FONT_PX * SCALE}px ${getComputedStyle(document.body).getPropertyValue('--font').trim() || 'monospace'}`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const padX = 7 * SCALE;
  const pipW = pip ? 9 * SCALE : 0;
  const textW = Math.ceil(probe.measureText(name).width);
  const w = Math.min(textW + padX * 2 + pipW, 200 * SCALE);
  const h = PLATE_H * SCALE;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const r = 4 * SCALE;
  g.beginPath();
  g.roundRect(SCALE / 2, SCALE / 2, w - SCALE, h - SCALE, r);
  g.fillStyle = 'rgba(24, 20, 37, 0.8)'; // ink at 0.8
  g.fill();
  g.lineWidth = SCALE;
  g.strokeStyle = paletteColor('walnut');
  g.stroke();
  if (pip) {
    g.fillStyle = paletteColor(pip);
    g.beginPath();
    g.roundRect(padX - SCALE, (h - 5 * SCALE) / 2, 5 * SCALE, 5 * SCALE, SCALE);
    g.fill();
  }
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = paletteColor('cream');
  g.fillText(name, padX + pipW - (pip ? 2 * SCALE : 0), h / 2 + SCALE / 2, w - padX * 2 - pipW);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { tex, w: w / SCALE };
}

/** World units per CSS pixel for an orthographic camera shown in a viewport `viewH` CSS px tall. */
export function worldPerPx(camera: THREE.OrthographicCamera, viewH: number): number {
  return (camera.top - camera.bottom) / camera.zoom / Math.max(1, viewH);
}
