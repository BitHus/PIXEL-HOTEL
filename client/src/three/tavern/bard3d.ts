// A9 THE TRAVELLING BARD (MI-14 BARD'S CORNER, docs/IDEAS-14DEC.md A9): the square's busker walks into an open tavern now and then,
// plays one tune for two minutes on the stage (or by a Bard's Corner piece, or mid-floor), guests near him tap along, he bows and leaves.
// Every rule (when, which tune, where, the notes, learning) is shared/src/bardVisit.ts; this file only draws, plays sound and asks the
// GameAPI to learn a taught tune after a FULL set. The end of the last full set is a device value ('bard-set-end'), like the tide chime.
// No money: nothing here pays or costs gems, gold or items. Reduced motion: the Character already drops the strum; no other motion is added.
import * as THREE from 'three';
import {
  BARD_SET_MS,
  BARD_TAP_ALONG_MS,
  bardSetEndLine,
  bardSetNotes,
  bardSetStartLine,
  bardSetTeaches,
  bardSetTune,
  bardSpot,
  bardVisitDue,
  bardWayIn,
  buildNavGrid,
  guestZones,
  npcGrid,
  roomBlockers,
  type BardNote,
  type BardTune,
  type FurnitureItem,
  type GameAPI,
  type Point,
  type Room,
  type SeenMap,
} from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { Character, type Look } from '../character.ts';
import { sellerLook } from '../square/townDress3d.ts';

const KEY = 'bard-set-end';
/** His walk (px/s): an easy stroll, a little slower than a guest. */
const BARD_SPEED = 62;
/** How often the visit check runs (s). */
const CHECK_S = 1;
/** A note this late (ms, a slow frame or a hidden tab) is skipped, never played in a heap. */
const NOTE_LATE_MS = 250;
/** A note rings at most this long (ms). */
const NOTE_MAX_MS = 700;
/** The bow at the end (ms) before he walks out. */
const BOW_MS = 1800;
/** How far (rad) he turns from the room's front toward his audience. */
const FACE_LEAN = 0.7;

/** The busker's look with the lute in his hand (the Character strums a hand lute while standing). */
export function bardLook(): Look {
  const { held: _lute, town: _town, ...rest } = sellerLook('bard');
  return { ...rest, hand: 'lute' };
}

export interface Bard3dHooks {
  scene: THREE.Object3D;
  api: GameAPI;
  room: { readonly room: Room; readonly items: readonly FurnitureItem[] };
  toast: Toast;
  storage?: SaveStorage;
  /** Where seated guests are (world px). */
  seated(): readonly Point[];
  /** The OPEN sign is up. */
  isOpen(): boolean;
  seen(): SeenMap;
  /** Staged discovery: the bard's beat is open. */
  staged(): boolean;
  /** A panel or menu is up: he does not walk in now. */
  busy(): boolean;
  /** Guests near a point play a short gesture (look only). */
  react(from: Point, count: number, g: 'cheer' | 'wave' | 'drum', range: number, ms: number): void;
  /** A tune was learned: the store refreshes, and Play opens Bard's Beat on it. */
  learned(id: string): void;
  openTune?(id: string): void;
}

type Phase = 'off' | 'in' | 'play' | 'bow' | 'out';

export function setupBard3d(h: Bard3dHooks) {
  let phase: Phase = 'off';
  let c: Character | null = null;
  let hereSince: number | null = null;
  let checkT = 0;
  let tune: BardTune | null = null;
  let teaches = false;
  let notes: BardNote[] = [];
  let next = 0;
  let playMs = 0;
  let tapAt = 0;
  let bowMs = 0;
  let spot: Point = { x: 0, y: 0 };
  let way: Point[] = [];

  const lastEnd = (): number => Number(h.storage?.get(KEY)) || 0;

  function vanish(): void {
    if (phase === 'play') audio3d.bardPlaying(false);
    if (c) {
      c.root.removeFromParent();
      c.dispose();
    }
    c = null;
    phase = 'off';
    tune = null;
  }

  /** A player faces the room's front (yaw 0, toward the usual view) and leans toward his audience, never with his back to the view. */
  function faceAudience(): void {
    if (!c) return;
    const s = h.seated();
    const mid = s.length ? s.reduce((a, p) => ({ x: a.x + p.x / s.length, y: a.y + p.y / s.length }), { x: 0, y: 0 }) : spot;
    const toward = Math.hypot(mid.x - spot.x, mid.y - spot.y) > 8 ? Math.atan2(mid.x - spot.x, mid.y - spot.y) : 0;
    c.face(Math.abs(toward) <= Math.PI / 2 ? Math.max(-FACE_LEAN, Math.min(FACE_LEAN, toward)) : 0);
  }

  function comeIn(now: number): void {
    const { room, items } = h.room;
    const grid = npcGrid(buildNavGrid(room, roomBlockers(room, items)), guestZones(items, room));
    const at = bardSpot(room, items, grid);
    if (!at) return;
    const seen = h.seen();
    const t = bardSetTune(seen, now);
    if (!t) return;
    spot = at;
    way = bardWayIn(room, grid, at);
    tune = t;
    teaches = bardSetTeaches(seen, t);
    notes = bardSetNotes(t);
    next = 0;
    playMs = 0;
    tapAt = 0;
    c = new Character(bardLook(), way[0]!, BARD_SPEED, 963);
    h.scene.add(c.root);
    phase = 'in';
    c.walk(way, () => {
      phase = 'play';
      audio3d.bardPlaying(true);
      faceAudience();
      h.toast(bardSetStartLine(t, teaches));
    });
  }

  function endSet(): void {
    const t = tune!;
    audio3d.bardPlaying(false);
    h.storage?.set(KEY, String(Date.now()));
    h.react(spot, 4, 'cheer', 360, 1600);
    c?.gesture('bow', BOW_MS);
    phase = 'bow';
    bowMs = 0;
    if (!teaches) {
      h.toast(bardSetEndLine(t, false));
      return;
    }
    void h.api.learnBardTune(t.id).then((ok) => {
      if (!ok) return;
      h.learned(t.id);
      h.toast(bardSetEndLine(t, true), h.openTune ? { label: 'Play', run: () => h.openTune?.(t.id) } : undefined);
    });
  }

  return {
    /** Every frame while the tavern page is up; `here` = the player is in the tavern room. */
    update(dt: number, t: number, here: boolean): void {
      if (!here) {
        hereSince = null;
        if (phase !== 'off') vanish();
        return;
      }
      const now = Date.now();
      hereSince ??= now;
      if (phase === 'off') {
        checkT += dt;
        if (checkT < CHECK_S) return;
        checkT = 0;
        if (h.busy() || document.hidden) return;
        if (bardVisitDue({ now, hereSince, lastSetEnd: lastEnd(), seated: h.seated().length, open: h.isOpen(), staged: h.staged() })) comeIn(now);
        return;
      }
      if (!c) return;
      c.update(dt, t);
      if (phase === 'play') {
        playMs += dt * 1000;
        while (next < notes.length && notes[next]!.ms <= playMs) {
          const n = notes[next++]!;
          if (playMs - n.ms <= NOTE_LATE_MS && !document.hidden) audio3d.bardNote(n.hz, Math.min(NOTE_MAX_MS, Math.max(140, n.lenMs)));
        }
        if (playMs - tapAt >= BARD_TAP_ALONG_MS) {
          tapAt = playMs;
          faceAudience();
          h.react(spot, 3, 'drum', 320, 2400);
        }
        if (playMs >= BARD_SET_MS) endSet();
      } else if (phase === 'bow') {
        bowMs += dt * 1000;
        if (bowMs >= BOW_MS) {
          phase = 'out';
          c.walk([spot, ...[...way].reverse().slice(1)], () => vanish());
        }
      }
    },
    /** The player left the tavern (or the page went away): he goes too; a cut set is not counted. */
    leave(): void {
      hereSince = null;
      vanish();
    },
    /** The bard's head (world units) while he is in, for a marker; null = not here. */
    headOf(): THREE.Vector3 | null {
      return c ? new THREE.Vector3(c.root.position.x, c.headTopY(), c.root.position.z) : null;
    },
  };
}
