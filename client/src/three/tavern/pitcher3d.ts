// D22 THE PITCHER, look only (shared/src/pitcher.ts holds the rule). A pitcher's mugs ride the tray as ONE small serving pitcher
// (pitcherModel3d.ts, its drink colour at the lip) plus one mug of the drink, so a pitcher of 3 never crowds the tray layout (a pitcher
// takes at least PITCHER_MIN mugs, so with BIG_TRAY_MAX 5 at most 3 items show next to it). Nothing here decides anything.

import * as THREE from 'three';
import type { MaterialId, TrayMug } from '@pixel-hotel/shared';
import { bakeCarry } from './carryModels3d.ts';
import { pitcherModel } from './pitcherModel3d.ts';

/** The pitcher on the tray deck: scale of the model (about 0.62 tall -> 0.25) and its spot (back middle of the 0.8 x 0.56 tray). */
export const PITCHER_JUG_SCALE = 0.4;
export const PITCHER_JUG_AT = { x: 0, y: 0.05, z: -0.2 } as const;
const JUG_NAME = 'pitcher-jug';

/** What the tray draws: plain mugs as they are, each pitcher as ONE mug of its drink (the jug shows the rest). `pitchers` = how many jugs. */
export function trayShown(mugs: readonly TrayMug[]): { items: MaterialId[]; pitchers: number } {
  const seen = new Set<number>();
  const items: MaterialId[] = [];
  for (const m of mugs) {
    if (m.pitcher === undefined) items.push(m.item);
    else if (!seen.has(m.pitcher)) {
      seen.add(m.pitcher);
      items.push(m.item);
    }
  }
  return { items, pitchers: seen.size };
}

/** The small serving pitcher of `item` (its drink at the lip), baked (one call per finish), placed on the tray deck. */
export function pitcherJug(item?: MaterialId): THREE.Group | null {
  const g = bakeCarry(pitcherModel(item));
  g.userData.item = item ?? '';
  g.scale.setScalar(PITCHER_JUG_SCALE);
  g.position.set(PITCHER_JUG_AT.x, PITCHER_JUG_AT.y, PITCHER_JUG_AT.z);
  g.name = JUG_NAME;
  return g;
}

/** Puts the jug on the tray model (the tray group's first child, which fillTray keeps) while a pitcher is on the tray, and takes it off after; a new drink swaps it. */
export function syncPitcherJug(tray: THREE.Group, pitchers: number, item?: MaterialId): void {
  const base = tray.children[0];
  if (!base) return;
  let had = base.getObjectByName(JUG_NAME);
  if (had && (pitchers === 0 || had.userData.item !== (item ?? ''))) {
    had.removeFromParent();
    had.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    had = undefined;
  }
  if (pitchers > 0 && !had) {
    const jug = pitcherJug(item);
    if (jug) base.add(jug);
  }
}

/** The tray in the avatar's hands from the tavern's mugs: the shown items, then the jug. Hook for tavernLife3d (both tray updates). */
export function showTray(me: { setTray(items: readonly MaterialId[]): void; readonly trayGroup: THREE.Group }, mugs: readonly TrayMug[]): void {
  const s = trayShown(mugs);
  me.setTray(s.items);
  syncPitcherJug(me.trayGroup, s.pitchers, mugs.find((m) => m.pitcher !== undefined)?.item);
}

/** How many orders may wait to be carried (the view's tray size, never under the old SERVE_QUEUE_MAX): the shared serveQueueMaxFor seen from the view. */
export function queueMaxOf(view: { trayMax?: number }, base: number): number {
  return Math.max(base, view.trayMax ?? base);
}
