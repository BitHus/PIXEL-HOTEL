// F-C PIER BOARD (19 Dec, BIG-BEACH-2 step): a small wooden weigh-in board on two posts beside the town park's pier (pierBoard.ts where).
// A pinned note with a painted fish and three little mark ticks; tap it = ONE toast line from shared weighInBoard.ts pierBoardText (this
// week's fish, the next mark's weight, next week's fish). No panel, no walk, never pays. Code-drawn like the tavern's commission board
// (tavern/commissions3d.ts buildBoardProp): one lite merge = one draw call + a coarse shadow proxy. Shown only while the park is on.
// Wraps the lakeside place's tap like pondJoys3d.ts: while a line is out every tap stays the fishing's own; a stroller tap wins (parkTalk
// wraps after this one).
import * as THREE from 'three';
import { crownHides } from '../game/fishShot.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { seePoints, seeStep } from './lakeSee3d.ts';
import { pierBoardText, terrainAt, weighInView, type GameAPI, type Point, type Room } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { Place3d } from '../game/places3d.ts';
import { box, cyl, reducedMotion, U } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { parkOn } from '../square/parkFlag.ts';
import { groundY } from './lakeScene.ts';
import { PIER_BOARD, PIER_BOARD_POST_DX } from './pierBoard.ts';

export interface PierBoardHooks {
  api: GameAPI;
  toast: Toast;
  scene: THREE.Object3D;
}

/** The board: posts from the pond floor (`floor`, below 0) up past the deck, a plank face with a little roof, a note with a fish. Face +z. */
function buildPierBoard(floor: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pier-board';
  const top = 1.28;
  for (const x of [-PIER_BOARD_POST_DX, PIER_BOARD_POST_DX]) box(g, 0.09, top - floor, 0.09, 'oak', x, floor, 0, 0.02);
  box(g, 0.78, 0.5, 0.05, 'walnut', 0, 0.66, 0.05);
  box(g, 0.9, 0.07, 0.2, 'rust', 0, 1.18, 0.04);
  // The note: cream paper, a painted fish (body, tail, eye), three tick marks for the weigh-in marks (bronze, silver, gold tones).
  box(g, 0.42, 0.32, 0.02, 'cream', -0.06, 0.74, 0.085, 0.005);
  box(g, 0.2, 0.08, 0.01, 'sky', -0.1, 0.9, 0.1, 0.03);
  box(g, 0.06, 0.1, 0.01, 'sky', 0.02, 0.89, 0.1, 0.01);
  box(g, 0.02, 0.02, 0.01, 'ink', -0.17, 0.93, 0.106, 0);
  for (const [i, tone] of (['orange', 'silver', 'gold'] as const).entries()) box(g, 0.08, 0.035, 0.01, tone, -0.18 + i * 0.12, 0.8, 0.1, 0);
  cyl(g, 0.02, 0.02, 0.02, 'crimson', -0.06, 1.02, 0.1, 6).rotation.x = Math.PI / 2;
  // A small tag on the right: a second, plain note (the board is not one sheet).
  box(g, 0.16, 0.2, 0.02, 'sand', 0.25, 0.76, 0.085, 0.005);
  cyl(g, 0.02, 0.02, 0.02, 'crimson', 0.25, 0.93, 0.1, 6).rotation.x = Math.PI / 2;
  mergeStatic(g, { lite: true });
  return g;
}

/** The lakeside place (game/lakePlay3d.ts). */
export function addPierBoard(place: Place3d & { readonly fishing?: boolean }, h: PierBoardHooks): void {
  const { tap, enter, leave, update } = place;
  let board: THREE.Group | null = null;
  let reading = false;

  const show = (): void => {
    if (board || !parkOn()) return;
    const floor = groundY(terrainAt({ x: PIER_BOARD.x * U, y: PIER_BOARD.z * U })) - 0.05;
    board = buildPierBoard(floor);
    fade = 0;
    // Its own copies of the shared palette materials: only this board fades.
    board.traverse((o) => {
      if (o instanceof THREE.Mesh && !Array.isArray(o.material)) o.material = (o.material as THREE.Material).clone();
    });
    board.position.set(PIER_BOARD.x, 0, PIER_BOARD.z);
    h.scene.add(board);
  };
  /** F3: the board fades as a whole while it stands between the camera and a cast or a held-up catch. */
  let fade = 0;
  const fadeStep = (dtMs: number, yaw: number): void => {
    if (!board) return;
    const at = { x: PIER_BOARD.x, y: 0.95, z: PIER_BOARD.z };
    const next = seeStep(fade, seePoints().some((p) => crownHides(at, 0.5, p, yaw, ISO_PITCH)), dtMs, reducedMotion());
    if (next === fade) return;
    fade = next;
    board.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      const m = o.material as THREE.Material;
      if (m.transparent !== fade > 0) m.needsUpdate = true;
      m.transparent = fade > 0;
      m.depthWrite = fade === 0;
      m.opacity = 1 - 0.86 * fade;
      o.renderOrder = fade > 0 ? 3 : 0;
    });
  };
  const hide = (): void => {
    if (!board) return;
    board.removeFromParent();
    board.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (!Array.isArray(o.material)) (o.material as THREE.Material).dispose();
    });
    board = null;
  };

  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    if (place.fishing || !board || ray.intersectObject(board, true).length === 0) return tap.call(place, ray, ground);
    if (reading) return true;
    reading = true;
    void h.api
      .getPlayer()
      .then((p) => weighInView(p.seen, Date.now()))
      .catch(() => null)
      .then((v) => h.toast(pierBoardText(v)))
      .finally(() => (reading = false));
    return true;
  };

  place.enter = (room: Room): void => {
    enter?.call(place, room);
    show();
  };

  place.update = (dt: number, t: number, yaw: number): void => {
    update.call(place, dt, t, yaw);
    fadeStep(dt * 1000, yaw);
  };

  place.leave = (): void => {
    leave?.call(place);
    hide();
  };
}
