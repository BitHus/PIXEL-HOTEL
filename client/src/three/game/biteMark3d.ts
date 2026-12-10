// FISHING 10 Dec: the BITE MARK: a clear "!" in a round white bubble over the bobber while it is under (was a small gold bar that read
// as a stick on a phone). One canvas sprite (1 draw call), drawn once; it pops in with an overshoot and throbs while the bite lasts,
// and turns from gold to red as the window closes. Look only: when it shows is the session's phase (lakePlay3d).
import * as THREE from 'three';

const POP_MS = 180;

function drawMark(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 80;
  const g = c.getContext('2d');
  if (!g) return c;
  // Bubble with a little tail down to the bobber.
  g.fillStyle = '#181425';
  g.beginPath();
  g.arc(32, 32, 29, 0, Math.PI * 2);
  g.moveTo(24, 56);
  g.lineTo(32, 78);
  g.lineTo(40, 56);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(32, 32, 25, 0, Math.PI * 2);
  g.moveTo(27, 54);
  g.lineTo(32, 71);
  g.lineTo(37, 54);
  g.fill();
  // The "!": a red rounded bar and a dot (the sprite's tint warms the white bubble from soft gold to pink as the window closes).
  g.fillStyle = '#e43b44';
  g.beginPath();
  g.roundRect(26, 11, 12, 29, 6);
  g.fill();
  g.beginPath();
  g.arc(32, 49, 6.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

export function createBiteMark() {
  const tex = new THREE.CanvasTexture(drawMark());
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 10;
  sprite.visible = false;
  let age = 0;
  const W = 0.42;
  const H = W * (80 / 64);
  const gold = new THREE.Color(0xfff2c0);
  const red = new THREE.Color(0xffc9c9);
  return {
    sprite,
    /** Show it (a new bite pops it in) or hide it. */
    show(on: boolean): void {
      if (on && !sprite.visible) age = 0;
      sprite.visible = on;
    },
    /** Per frame: at = the bobber top (world), left = 0..1 of the bite window still open (1 = just went under). */
    update(dtMs: number, at: THREE.Vector3, left: number, t: number): void {
      if (!sprite.visible) return;
      age += dtMs;
      const k = Math.min(1, age / POP_MS);
      const pop = k < 1 ? 0.5 + 0.5 * k + 0.35 * Math.sin(k * Math.PI) : 1 + Math.sin(t * 16) * 0.07;
      sprite.scale.set(W * pop, H * pop, 1);
      sprite.position.set(at.x, at.y + 0.18, at.z);
      mat.color.copy(gold).lerp(red, 1 - Math.max(0, Math.min(1, left)));
    },
    dispose(): void {
      tex.dispose();
      mat.dispose();
    },
  };
}
