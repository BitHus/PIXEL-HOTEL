// The browser half of icon-styles.mjs (vite serves it): the real furniture models, large and see-through, for trying icon treatments. Never built.
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { cameraOffset, ISO_YAW0 } from '../../client/src/three/core/isoCamera.ts';
import { furnitureModel } from '../../client/src/three/models.ts';

export interface Ask { id: string; turn: number; pitch: number; plain: boolean; light: number }
const PX = 768;

/** The mean colour of a texture, linear, as a tint for the bare material. */
function meanOf(t: THREE.Texture): THREE.Color | null {
  const img = t.image as CanvasImageSource & { width: number };
  if (!img || !img.width) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data;
  const s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k]! += d[i + k]! / 256 / 255;
  return new THREE.Color().setRGB(s[0]!, s[1]!, s[2]!, t.colorSpace === THREE.SRGBColorSpace ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace);
}

export function draw(asks: Ask[]): string[] {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(PX, PX, false);
  r.setClearColor(0, 0);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const out: string[] = [];
  for (const a of asks) {
    const scene = new THREE.Scene();
    const yaw = ISO_YAW0;
    scene.add(new THREE.HemisphereLight('#f8f8fa', '#7a86a8', 1.6 * a.light));
    const key = new THREE.DirectionalLight('#fbf8f4', 2.6 * a.light);
    key.position.set(-Math.cos(yaw) * 2 + Math.sin(yaw) * 1.2, 3, Math.sin(yaw) * 2 + Math.cos(yaw) * 1.2);
    const fill = new THREE.DirectionalLight('#d8e4ff', 0.5 * a.light);
    fill.position.set(Math.cos(yaw) * 2, 0.5, -Math.sin(yaw) * 2 + 1);
    scene.add(key, fill);
    const t = getFurnitureType(a.id);
    const m = furnitureModel(a.id, t.w, t.d);
    m.rotation.y = a.turn;
    if (a.plain) m.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const one = (mat: THREE.Material): THREE.Material => {
        const s = mat as THREE.MeshStandardMaterial;
        if (!s.map && !s.bumpMap && !s.normalMap) return mat;
        const c = s.clone();
        const mean = s.map && meanOf(s.map);
        if (mean) { c.color.multiply(mean); c.map = null; }
        c.bumpMap = c.normalMap = null;
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
    scene.add(m);
    const off = cameraOffset(yaw, 20, a.pitch);
    cam.position.set(off.x, off.y, off.z);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    m.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    m.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
    });
    const h = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 0.56;
    const cx = (box.max.x + box.min.x) / 2;
    const cy = (box.max.y + box.min.y) / 2;
    Object.assign(cam, { left: cx - h, right: cx + h, top: cy + h, bottom: cy - h });
    cam.updateProjectionMatrix();
    r.render(scene, cam);
    out.push(r.domElement.toDataURL('image/png'));
  }
  r.dispose();
  return out;
}
