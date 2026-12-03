// I4 PHOTO MODE: the pure parts. Framing presets (a camera pose from the live one), the render size of a shot, and the keep-12 rule for
// the snapshot list. No rendering, no storage (the client does both).
import { PHOTO_CLOSE_ZOOM, PHOTO_KEEP, PHOTO_MAX_SIDE, PHOTO_SCALE, PHOTO_WIDE_ZOOM } from './config.ts';

export type PhotoPreset = 'current' | 'wide' | 'close' | 'top';

export const PHOTO_PRESETS: readonly { id: PhotoPreset; label: string }[] = [
  { id: 'current', label: 'This view' },
  { id: 'wide', label: 'Wide' },
  { id: 'close', label: 'Cosy close' },
  { id: 'top', label: 'Top-down' },
];

interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface PhotoPose {
  /** Camera position. */
  pos: V3;
  /** The point it looks at (the pivot kept by every preset). */
  at: V3;
  zoom: number;
  /** The camera's up vector (top-down needs one that is not world up). */
  up: V3;
}

/**
 * The pose of a preset from the live (orthographic) camera: `pos` + `at` = the live pose, `zoom` its zoom. Every preset keeps the pivot
 * `at`; wide / close only change the zoom (clamped to minZoom..maxZoom); top-down moves the camera straight above the pivot at the same
 * distance and keeps the heading, so what was "away" on screen stays up.
 */
export function photoPose(preset: PhotoPreset, live: Pick<PhotoPose, 'pos' | 'at' | 'zoom'>, minZoom = 0.2, maxZoom = 8): PhotoPose {
  const clamp = (z: number): number => Math.min(maxZoom, Math.max(minZoom, z));
  const up = { x: 0, y: 1, z: 0 };
  if (preset === 'wide') return { ...live, zoom: clamp(live.zoom * PHOTO_WIDE_ZOOM), up };
  if (preset === 'close') return { ...live, zoom: clamp(live.zoom * PHOTO_CLOSE_ZOOM), up };
  if (preset === 'top') {
    const dx = live.pos.x - live.at.x;
    const dy = live.pos.y - live.at.y;
    const dz = live.pos.z - live.at.z;
    const dist = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz);
    // Screen-up of the top view = away from the viewer on the ground; straight above already: any fixed heading.
    const upDir = flat < 1e-6 ? { x: 0, y: 0, z: -1 } : { x: -dx / flat, y: 0, z: -dz / flat };
    return { pos: { x: live.at.x, y: live.at.y + dist, z: live.at.z }, at: live.at, zoom: live.zoom, up: upDir };
  }
  return { ...live, up };
}

/** The pixel size of a shot for a CSS-sized view: PHOTO_SCALE times it, the long side capped at PHOTO_MAX_SIDE (aspect kept). */
export function photoSize(cssW: number, cssH: number): { w: number; h: number; ratio: number } {
  const w0 = Math.max(1, cssW);
  const h0 = Math.max(1, cssH);
  const ratio = Math.min(PHOTO_SCALE, PHOTO_MAX_SIDE / Math.max(w0, h0));
  return { w: Math.max(1, Math.round(w0 * ratio)), h: Math.max(1, Math.round(h0 * ratio)), ratio };
}

/** The caption on the card: "<tavern name> · PocketBarrel" (a blank name is just the game's name). */
export function photoCaption(tavernName: string): string {
  const n = tavernName.trim();
  return n === '' ? 'PocketBarrel' : `${n} · PocketBarrel`;
}

/** A file name for a shot: pocketbarrel-YYYYMMDD-HHMMSS.png (UTC). */
export function photoFileName(atMs: number): string {
  const d = new Date(atMs).toISOString(); // 2026-12-03T10:20:30.000Z
  return `pocketbarrel-${d.slice(0, 10).replace(/-/g, '')}-${d.slice(11, 19).replace(/:/g, '')}.png`;
}

/** The snapshot list after adding one: newest first, at most `keep`; `dropped` = the ids that fell out (their blobs get deleted). */
export function keepSnapshots<T extends { id: number }>(list: readonly T[], added: T, keep: number = PHOTO_KEEP): { list: T[]; dropped: number[] } {
  const all = [added, ...list.filter((s) => s.id !== added.id)].sort((a, b) => b.id - a.id);
  return { list: all.slice(0, keep), dropped: all.slice(keep).map((s) => s.id) };
}
