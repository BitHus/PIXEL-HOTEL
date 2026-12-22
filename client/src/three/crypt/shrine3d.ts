// D23 CRYPT SHRINE in 3D (rules: shared/src/dungeon/shrine.ts; this file only draws and asks): the floor's shrine (a small stone
// pedestal with a floating ember gem and a faint glow on the floor, seen once the fog showed its block; it dims once its boon was
// taken) and the two-card boon picker (picture, name, one short line; the choice is the GameAPI input 'shrine'). It reuses the landmark
// gift card's stone panel (cryptLife3d.css) with bigger pictures (shrine3d.css). Placeholder shapes: the artist may replace the look.
import * as THREE from 'three';
import { boonInfo, DUNGEON_BLOCK, SHRINE_MAX_BOONS, shrineChoiceOpen, type BoonId, type DungeonRun } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { boonPicture, shrineCardKey } from './shrineCards.ts';
import './cryptLife3d.css';
import './shrine3d.css';

const U = DUNGEON_BLOCK;
const GLOW_ON = 0.32; // T15C 15 Dec: a little brighter, the shrine read small and dark from 3 blocks
const GLOW_TAKEN = 0.06;

export interface ShrineHooks {
  pick(b: BoonId): void;
}

function stone(w: number, h: number, d: number, y: number, color: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.position.y = y;
  return m;
}

export class Shrine3d {
  private readonly group = new THREE.Group();
  private readonly gem: THREE.Mesh;
  private readonly gemMat = new THREE.MeshStandardMaterial({ color: '#feae34', emissive: '#f77622', emissiveIntensity: 1.1, roughness: 0.3 });
  private readonly glowMat = new THREE.MeshBasicMaterial({ color: '#fee761', transparent: true, opacity: GLOW_ON, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly card: HTMLElement;
  private readonly row: HTMLElement;
  private readonly count: HTMLElement;
  private readonly hooks: ShrineHooks;
  private cardOn = false;
  private cardKey = '';

  constructor(scene: THREE.Object3D, ui: HTMLElement, hooks: ShrineHooks) {
    this.hooks = hooks;
    // The pedestal: a wide foot, a short column and a top slab (stone blues), the ember gem floating above it.
    this.group.add(stone(0.7, 0.16, 0.7, 0.08, '#3a4466'), stone(0.34, 0.5, 0.34, 0.41, '#5a6988'), stone(0.56, 0.08, 0.56, 0.7, '#8b9bb4'));
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), this.gemMat);
    this.gem.position.y = 1.0;
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), this.glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.02;
    this.group.add(this.gem, glow);
    this.group.visible = false;
    scene.add(this.group);

    this.card = el('div', 'ui-panel crypt3d-gift crypt3d-shrine');
    this.row = el('div', 'crypt3d-gift-row');
    this.count = el('div', 'crypt3d-shrine-count');
    this.card.append(el('div', 'crypt3d-gift-title', 'A shrine offers a blessing'), el('div', 'crypt3d-gift-rule'), el('div', 'crypt3d-gift-line', 'Take one for this run.'), this.row, this.count);
    this.card.hidden = true;
    ui.append(this.card);
  }

  /** A new floor: the shrine stands at r.shrine (none = hidden). */
  setFloor(r: DungeonRun): void {
    const s = r.shrine?.floor === r.floor ? r.shrine : undefined;
    this.group.visible = false;
    this.cardKey = '';
    this.showCard(false);
    if (!s) return;
    this.group.position.set(s.x / U, 0, s.y / U);
    this.dim(s.taken !== undefined);
  }

  clear(): void {
    this.group.visible = false;
    this.showCard(false);
  }

  /** The shrine's floor point (units) for the pick's light pillar, or null. */
  where(): { x: number; z: number } | null {
    return this.group.visible ? { x: this.group.position.x, z: this.group.position.z } : null;
  }

  /** The boon was taken: the gem cools to grey and the glow fades. */
  dim(taken: boolean): void {
    this.gemMat.color.set(taken ? '#8b9bb4' : '#feae34');
    this.gemMat.emissiveIntensity = taken ? 0.05 : 1.1;
    this.glowMat.opacity = taken ? GLOW_TAKEN : GLOW_ON;
  }

  private build(r: DungeonRun): void {
    const s = r.shrine!;
    this.row.replaceChildren(
      ...s.offer.map((id) => {
        const b = boonInfo(id);
        const btn = textButton('', () => this.hooks.pick(id), 'crypt3d-gift-btn');
        const sign = el('span', 'crypt3d-gift-sign');
        sign.append(pixelIcon(boonPicture(id)));
        btn.append(sign, el('span', 'crypt3d-gift-label', b.name), el('span', 'crypt3d-gift-note', b.note));
        btn.setAttribute('aria-label', `${b.name}: ${b.note}`);
        return btn;
      }),
    );
  }

  private showCard(on: boolean): void {
    if (on === this.cardOn) return;
    this.cardOn = on;
    this.card.hidden = !on;
  }

  /** Every frame: the shrine shows once its block was seen; the gem bobs and turns; the card shows while the choice is open. */
  update(t: number, r: DungeonRun, seen: ReadonlySet<number>, calm = true): void {
    const s = r.shrine?.floor === r.floor ? r.shrine : undefined;
    if (!s) {
      this.showCard(false);
      return;
    }
    if (!this.group.visible && seen.has(Math.floor(s.y / U) * r.map.cols + Math.floor(s.x / U))) this.group.visible = true;
    if (!prefersReducedMotion() && s.taken === undefined) {
      this.gem.position.y = 1.0 + Math.sin(t * 2.2) * 0.05;
      this.gem.rotation.y = t * 0.9;
      this.glowMat.opacity = GLOW_ON + Math.sin(t * 1.7) * 0.05;
    }
    const open = calm && shrineChoiceOpen(r); // C3: no card over a fight
    if (open) {
      const key = shrineCardKey(s);
      if (key !== this.cardKey) {
        this.cardKey = key;
        this.build(r);
      }
      this.count.textContent = `Blessings ${r.boons?.length ?? 0} / ${SHRINE_MAX_BOONS}`;
    }
    this.showCard(open);
  }
}
