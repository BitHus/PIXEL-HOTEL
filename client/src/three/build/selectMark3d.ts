// Build mode: the SELECTED item (item menu open) gets a calm warm ring: a rounded outline with a soft fill just under it on the floor
// (or on the surface it stands on), or a frame on the wall plane for wall items. It breathes slowly; no lights (no shader recompile).
// markFrame is pure (tested); SelectMark3d only draws.
import * as THREE from 'three';

/** Extra room around the item's bounds (units). */
export const MARK_MARGIN = 0.12;
/** Outline width (units). */
export const MARK_LINE = 0.05;
/** One slow breath (seconds). */
const BREATH_S = 1.6;

export interface MarkFrame {
  /** Centre of the frame (world units). */
  x: number;
  y: number;
  z: number;
  /** Outer width and height of the frame (units). */
  w: number;
  h: number;
  /** True = stands up on the back wall (faces +z); false = lies flat. */
  wall: boolean;
}

/** Where the mark goes for an item's world bounds: flat just above its bottom, or upright just in front of a wall item. */
export function markFrame(box: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }, wall: boolean): MarkFrame {
  const m = MARK_MARGIN;
  const cx = (box.min.x + box.max.x) / 2;
  if (wall) {
    return { x: cx, y: (box.min.y + box.max.y) / 2, z: box.min.z + 0.02, w: box.max.x - box.min.x + 2 * m, h: box.max.y - box.min.y + 2 * m, wall: true };
  }
  return { x: cx, y: box.min.y + 0.025, z: (box.min.z + box.max.z) / 2, w: box.max.x - box.min.x + 2 * m, h: box.max.z - box.min.z + 2 * m, wall: false };
}

function rounded(w: number, h: number, r: number): THREE.Path {
  const p = new THREE.Path();
  const x = -w / 2;
  const y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

const LINE_MAT = new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
const FILL_MAT = new THREE.MeshBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });

export class SelectMark3d {
  private readonly group = new THREE.Group();
  private readonly line = new THREE.Mesh(new THREE.BufferGeometry(), LINE_MAT);
  private readonly fill = new THREE.Mesh(new THREE.BufferGeometry(), FILL_MAT);
  private size = '';
  private readonly box = new THREE.Box3();

  constructor(scene: THREE.Scene) {
    this.line.renderOrder = 4;
    this.fill.renderOrder = 3;
    this.group.add(this.fill, this.line);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** Call every frame with the selected model (null = none) and whether it hangs on the wall; t = seconds. */
  update(model: THREE.Object3D | null, wall: boolean, t: number): void {
    if (!model || !model.visible) {
      this.group.visible = false;
      return;
    }
    this.box.setFromObject(model);
    if (this.box.isEmpty()) {
      this.group.visible = false;
      return;
    }
    const f = markFrame(this.box, wall);
    const key = `${f.w.toFixed(3)}:${f.h.toFixed(3)}`;
    if (key !== this.size) {
      this.size = key;
      const r = Math.min(0.14, f.w / 4, f.h / 4);
      const outer = rounded(f.w, f.h, r);
      const ring = new THREE.Shape(outer.getPoints(6));
      ring.holes.push(rounded(f.w - 2 * MARK_LINE, f.h - 2 * MARK_LINE, Math.max(0.02, r - MARK_LINE)));
      this.line.geometry.dispose();
      this.line.geometry = new THREE.ShapeGeometry(ring, 6);
      this.fill.geometry.dispose();
      this.fill.geometry = new THREE.ShapeGeometry(new THREE.Shape(outer.getPoints(6)), 6);
    }
    this.group.position.set(f.x, f.y, f.z);
    this.group.rotation.set(f.wall ? 0 : -Math.PI / 2, 0, 0);
    const breath = 0.5 + 0.5 * Math.sin((t / BREATH_S) * Math.PI * 2);
    LINE_MAT.opacity = 0.65 + 0.3 * breath;
    FILL_MAT.opacity = 0.1 + 0.1 * breath;
    this.group.visible = true;
  }
}
