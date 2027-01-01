// PLACE / BREAK GHOST (B2-lite, PLAN-BLOCKS-CUBIC): the preview of what a tap will do, drawn exactly like the result: the block's own
// shape (a cube, or the stepped stairs turned to the facing the rule will pick), its own colour as a translucent fill, sitting on the
// top of the stack. A refused cell is red; out of reach (the avatar walks closer first) is dim with a dashed outline. A break target is
// an outline only, around the TOP block (never the stack). Draws only: the shared rules decide what is allowed and which facing.
import * as THREE from 'three';
import { BLOCK_H, BLOCK_W, stairYaw } from './blockLayout.ts';
import { stairGeometry } from './stairGeo.ts';
import { shapeGeometry, type ShapeKind } from './shapeGeo.ts';

export type GhostMode = 'place' | 'bad' | 'punch';
type PreviewKind = ShapeKind | 'roof';

export interface GhostShape {
  /** 'box' = a cube scaled by sx / sy; 'stairs' = the stepped mesh turned to `facing`; D16: 'fence' / 'pane' (turned by facing, 0 or 1)
   *  and 'slab' = the shape's own mesh (blocks/shapeGeo.ts). */
  kind: 'box' | 'stairs' | PreviewKind;
  /** Cell centre (c + 0.5, r + 0.5) and the y of the shape's centre. */
  x: number;
  y: number;
  z: number;
  /** Box size in world units (box only). */
  sx?: number;
  sy?: number;
  facing?: number;
  mode: GhostMode;
  /** The fill colour (the block's own colour), a CSS colour. */
  color: string;
  near: boolean;
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const boxEdges = new THREE.EdgesGeometry(boxGeo);
let stairG: THREE.BufferGeometry | null = null;
let stairE: THREE.EdgesGeometry | null = null;
function stairGeos(): { geo: THREE.BufferGeometry; edges: THREE.EdgesGeometry } {
  if (!stairG) {
    stairG = stairGeometry(0.01);
    stairE = new THREE.EdgesGeometry(stairG, 20);
  }
  return { geo: stairG, edges: stairE! };
}
// The island roof rises north before the same quarter turns used for stairs.
let roof: THREE.BoxGeometry | undefined;
function roofGhost(): THREE.BoxGeometry {
  if (roof) return roof;
  roof = new THREE.BoxGeometry();
  const pos = roof.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setY(i, -0.5 + 0.04);
  }
  roof.computeVertexNormals();
  return roof;
}

const shapeEdges = new Map<PreviewKind, THREE.EdgesGeometry>();
function shapeGeos(kind: PreviewKind): { geo: THREE.BufferGeometry; edges: THREE.EdgesGeometry } {
  const geo = kind === 'roof' ? roofGhost() : shapeGeometry(kind, 0.01);
  let edges = shapeEdges.get(kind);
  if (!edges) shapeEdges.set(kind, (edges = new THREE.EdgesGeometry(geo, 20)));
  return { geo, edges };
}

const WHITE = new THREE.Color(1, 1, 1);
export const GHOST_BAD = '#e43b44';
export const GHOST_PUNCH = '#feae34';

/** One ghost (a pool of these shows a line). */
export class Ghost3d {
  readonly group = new THREE.Group();
  private readonly fillMat = new THREE.MeshBasicMaterial({ color: 0x63c74d, transparent: true, opacity: 0.4, depthWrite: false });
  private readonly solidMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  private readonly dashMat = new THREE.LineDashedMaterial({ color: 0xc0cbdc, transparent: true, opacity: 0.55, dashSize: 0.12, gapSize: 0.1 });
  private readonly boxFill = new THREE.Mesh(boxGeo, this.fillMat);
  private readonly boxSolid = new THREE.LineSegments(boxEdges, this.solidMat);
  private readonly boxDash = new THREE.LineSegments(boxEdges, this.dashMat);
  private readonly stairFill: THREE.Mesh;
  private readonly stairSolid: THREE.LineSegments;
  private readonly stairDash: THREE.LineSegments;
  private readonly box = new THREE.Group();
  private readonly stair = new THREE.Group();
  /** D16: one fill + solid + dashed set per fence / slab / pane, made on first use. */
  private readonly shapes = new Map<PreviewKind, { group: THREE.Group; solid: THREE.LineSegments; dash: THREE.LineSegments }>();

  constructor(parent: THREE.Object3D) {
    const { geo, edges } = stairGeos();
    this.stairFill = new THREE.Mesh(geo, this.fillMat);
    this.stairSolid = new THREE.LineSegments(edges, this.solidMat);
    this.stairDash = new THREE.LineSegments(edges, this.dashMat);
    this.boxDash.computeLineDistances();
    this.stairDash.computeLineDistances();
    this.box.add(this.boxFill, this.boxSolid, this.boxDash);
    this.stair.add(this.stairFill, this.stairSolid, this.stairDash);
    this.group.add(this.box, this.stair);
    for (const o of [this.boxFill, this.boxSolid, this.boxDash, this.stairFill, this.stairSolid, this.stairDash]) o.renderOrder = 5;
    this.group.visible = false;
    parent.add(this.group);
  }

  hide(): void {
    this.group.visible = false;
  }

  private shapeSet(kind: PreviewKind): { group: THREE.Group; solid: THREE.LineSegments; dash: THREE.LineSegments } {
    let set = this.shapes.get(kind);
    if (!set) {
      const { geo, edges } = shapeGeos(kind);
      const fill = new THREE.Mesh(geo, this.fillMat);
      const solid = new THREE.LineSegments(edges, this.solidMat);
      const dash = new THREE.LineSegments(edges, this.dashMat);
      dash.computeLineDistances();
      for (const o of [fill, solid, dash]) o.renderOrder = 5;
      const group = new THREE.Group();
      group.add(fill, solid, dash);
      this.group.add(group);
      set = { group, solid, dash };
      this.shapes.set(kind, set);
    }
    return set;
  }

  show(s: GhostShape): void {
    const stairs = s.kind === 'stairs';
    const shaped = s.kind !== 'box' && s.kind !== 'stairs' ? this.shapeSet(s.kind) : null;
    this.box.visible = !stairs && !shaped;
    this.stair.visible = stairs;
    for (const [k, set] of this.shapes) set.group.visible = k === s.kind;
    if (stairs || shaped) {
      this.group.scale.set(1, 1, 1);
      this.group.rotation.y = stairYaw(s.facing);
    } else {
      this.group.scale.set(s.sx ?? BLOCK_W, s.sy ?? BLOCK_H, s.sx ?? BLOCK_W);
      this.group.rotation.y = 0;
    }
    this.group.position.set(s.x, s.y, s.z);
    const punch = s.mode === 'punch';
    // A break target is a crisp outline only (a faint wash keeps it readable on dark blocks); a place ghost carries the block's colour.
    // The block's colour, lifted toward white so a dark block (dirt, stone) still reads over a dark floor.
    this.fillMat.color.set(s.mode === 'bad' ? GHOST_BAD : s.color).lerp(WHITE, punch ? 0 : 0.3);
    this.fillMat.opacity = punch ? (s.near ? 0.1 : 0.04) : s.near ? 0.55 : 0.2;
    this.solidMat.color.set(s.mode === 'bad' ? '#ff9aa0' : punch ? GHOST_PUNCH : '#ffffff');
    for (const o of [this.boxSolid, this.stairSolid]) o.visible = s.near;
    for (const o of [this.boxDash, this.stairDash]) o.visible = !s.near;
    if (shaped) (shaped.solid.visible = s.near, shaped.dash.visible = !s.near);
    this.group.visible = true;
  }
}

/** The refusal tag over the ghost (ONE tiny HTML element; a short reason, positioned by the caller each frame). */
export class GhostTag {
  private readonly el = document.createElement('div');
  private text = '';
  constructor(parent: HTMLElement) {
    if (!document.getElementById('ghost-tag-css')) {
      const st = document.createElement('style');
      st.id = 'ghost-tag-css';
      st.textContent = `.ghost-tag { position: fixed; left: 0; top: 0; z-index: 6; pointer-events: none; display: none; font-family: var(--font); font-size: 12px; line-height: 14px;
  color: #fff; background: #3a0d12cc; border: 1px solid #e43b44; padding: 1px 5px; white-space: nowrap; will-change: transform; transform: translate(-50%, -100%); }
.ghost-tag.turn { color: #fff3cc; background: #19253bee; border-color: #ffce63; border-radius: 4px; }
@media (min-width: 900px) { .ghost-tag { font-size: 14px; line-height: 16px; } }`;
      document.head.appendChild(st);
    }
    this.el.className = 'ghost-tag';
    parent.appendChild(this.el);
  }
  hide(): void {
    this.el.style.display = 'none';
  }
  show(text: string, x: number, y: number, turn = false): void {
    this.el.classList.toggle('turn', turn);
    if (text !== this.text) {
      this.el.textContent = text;
      this.text = text;
    }
    this.el.style.display = 'block';
    this.el.style.left = `${Math.round(x)}px`;
    this.el.style.top = `${Math.round(y)}px`;
  }
}

/** The direction the existing block will have after the next tap. */
export function turnLabel(shape: Pick<GhostShape, 'kind' | 'facing'>): string {
  const facing = shape.facing ?? 0;
  if (shape.kind === 'stairs') return 'Stairs rise ' + ['north', 'east', 'south', 'west'][facing];
  const axis = facing === 1 ? 'north-south' : 'east-west';
  if (shape.kind === 'trellis') return 'Trellis ' + axis;
  return (shape.kind === 'fence' ? 'Fence ' : 'Pane ') + axis;
}

/** Short refusal tags from the shared problem codes (the long sentences stay the toasts on the press). */
export const REFUSAL_TAGS: Partial<Record<string, string>> = {
  stack_full: 'Stack full',
  door: 'Door route',
  door_blocked: 'Door route',
  inn_door: 'Door route',
  counter_blocked: 'Bar route',
  seat_blocked: 'Seat route',
  reach: 'Too far',
  avatar: 'Someone is there',
  furniture: 'Furniture there',
  floor: 'Not floor',
  stairs: 'Needs a flat top',
  palette_full: 'Land is full of kinds',
  no_top: 'No top',
  stacked: 'Single block only',
  wrong_room: 'Not here',
  not_buildable: 'Cannot build',
  no_soil: 'Needs soil',
  needs_soil: 'Needs soil',
  tree_space: 'Too close to another tree',
  too_many_trees: 'Tree limit reached',
  too_many_plants: 'Room full of plants',
  too_dark: 'Too dark for this seed',
  taken: 'Taken',
  empty: 'None left',
  planted: 'Has a plant',
  fixed: 'Fixed',
  not_here: 'Your land',
  lock_home: 'Only in a wild world',
  lock_there: 'Already locked',
  kept_max: 'All worlds kept',
  world_full: 'World is full',
};
