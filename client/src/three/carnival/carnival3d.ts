// L2c THE CARNIVAL GROUNDS in 3D (owner L14): a public data room beside the town, like the castle square (negative id, never saved).
// This module is the grounds' Place3d: you arrive on the forecourt by the town's road (data: stalls.json town.exits `to: carnival`), the
// GATE is shut while the fair is closed (its sign names the next opening, a calm line, nothing else) and stands open while it is open.
// A tap on a game tent walks to its counter and opens the BOOTH card; Play takes ONE carnival ticket through the GameAPI and opens the
// existing minigame (minigameBus.ts); the round's score goes back through the GameAPI (a win = a prize token, never coins). The PRIZE
// TENT card shows the odds first and turns a token into a prize. Stepping onto the road's west end walks back to town.
// The read-only guard (hotel/publicGuard.ts) shadows the api while you are here. No rules here: carnivalGames.ts has them all.
import type * as THREE from 'three';
import {
  CARNIVAL_BOOTHS, carnivalArrival, carnivalBoothFront, carnivalBoothRect, carnivalExitRect, carnivalGateFront, carnivalLookup, carnivalProblemLine, carnivalScene,
  carnivalViewItems, getCarnivalBooth, insideCarnival, onCarnivalExit, CARNIVAL_PRIZE_BOOTH_ID,
  type CarnivalGameId, type CarnivalScene, type FurnitureItem, type GameAPI, type Point, type Room,
} from '@pixel-hotel/shared';
import { loadPrefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { PanelName, Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { frontCue } from '../core/cueShapes.ts';
import { sellerIcon } from '../core/shopPicture.ts';
import type { Cue } from '../core/nearCue.ts';
import { audio3d } from '../audio/audio3d.ts';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import type { Place3d } from '../game/places3d.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { matsMesh, roadMat } from '../room/doorMats3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { registerShapeWorld } from '../world.ts';
import { setupCarnivalDarts3d } from './carnivalDarts3d.ts';
import { createCarnivalFolk, type CarnivalFolk } from './carnivalFolk3d.ts';
import { BIG_TENT } from './carnivalTents3d.ts';
import { CAROUSEL } from './carnivalRides3d.ts';
import { buildBoothHits, type BoothHits } from './carnivalHits3d.ts';
import { createCarnivalPanels } from './carnivalPanels3d.ts';
import { clawBlock, fairLive, TENT_LINES } from './carnivalText.ts';
import { buildCarnivalWorld, setCarnivalLook } from './carnivalWorld3d.ts';
import { hasMinigame, offerPaidAgain, onMinigame, openMinigame, setPaidRound } from './minigameBus.ts';

export interface Carnival3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** Shows a data room: fade, the view with these pieces, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  /** `swapped` runs in the dark, once the old place has ended: only then this place's rules go on (a refused switch changes nothing). */
  show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void): Promise<boolean>;
  /** Back to the town, arriving by the road that leads here. */
  goTown(): void;
  /** The grounds hide the hotbar and the Build button (nothing to place or punch here), like the square. */
  hudForPublic(on: boolean): void;
  popups?: GainPopups;
  /** The bag changed (a ticket spent, a token or a prize came in). */
  bagChanged?(): void;
  /** The sun's shadow window follows a point while you are here (core/stage.ts), like on the square; null = as it was. */
  sunFollow?(p: { x: number; z: number } | null): void;
}

/** The panel each game plays in: a round is forfeit when its panel closes before the game reported a score. */
const GAME_PANEL: Record<CarnivalGameId, PanelName> = { darts: 'carnivalDarts', mug_tower: 'mugtower', bowling: 'barrelbowling', bard_beat: 'bardbeat', claw: 'claw' };
/** How often the gate's hour is looked at again while you stand on the grounds (s). */
const GATE_CHECK_S = 10;
/** Before the rope of the big tent, and what a tap on it brings (the show itself does not exist yet: the lines promise nothing). */
const TENT_FRONT = { x: (BIG_TENT.x - BIG_TENT.r - 1.2) * U, y: (BIG_TENT.z + 0.4) * U };
/** A game that never opened its panel is given up after this long (s). */
const OPEN_GRACE_S = 6;
const tz = (): number => new Date().getTimezoneOffset();

export function setupCarnival3d(h: Carnival3dHooks) {
  const { api, toast, view, me, panels } = h;
  registerShapeWorld('carnival_grounds', buildCarnivalWorld);
  // FUN 19 Dec: the device bests (score only) for the darts card's chalk line and each booth card's 'Your best' line.
  const storage = prefixedStorage(browserStorage());
  setupCarnivalDarts3d(h.ui, panels, { storage, toast });
  const guard = createPublicGuard(api);
  let scene: CarnivalScene | null = null;
  let hits: BoothHits | null = null;
  let folk: CarnivalFolk | null = null;
  /** The light on the ground at the ways out (room/doorMats3d.ts; the material is shared). */
  let mats: ReturnType<typeof matsMesh> = null;
  const dropMats = (): void => {
    mats?.removeFromParent();
    mats?.geometry.dispose();
    mats = null;
  };
  let clock = 0;
  /** The road back: armed once the avatar stood off it (arriving next to it never sends you away). */
  let exitArmed = false;
  let sinceCheck = 0;
  /** False once closing time passed while you are still on the grounds (the gate is not shut on you). */
  let live = false;
  /** The round a ticket paid for: its game, whether its panel has been seen open, and how long it has run. */
  let round: { game: CarnivalGameId; booth: string; seen: boolean; age: number } | null = null;
  /** A ticket is being taken (a second press waits). */
  let starting = false;
  /** The game whose own restart button offers the next ticketed round (its panel is still open after a paid round). */
  let offered: CarnivalGameId | null = null;
  const takeOffer = (): void => {
    if (offered) offerPaidAgain(offered, null);
    offered = null;
  };
  /** The gate's line was said for this state of the gate (once per change, not on every tap). */
  let said: boolean | null = null;

  const cards = createCarnivalPanels({
    ui: h.ui,
    panels,
    view: () => api.getCarnival(tz()),
    claw: () => api.getClaw(tz()),
    best: (game) => {
      const p = loadPrefs(storage);
      return { darts: p.dartsBest, mug_tower: p.mugTowerBest, bowling: p.barrelBowlingBest, bard_beat: p.bardBeatBest, claw: 0 }[game];
    },
    play: (boothId) => void play(boothId),
    draw: async () => {
      const r = await api.drawCarnivalPrize();
      if (!r.ok) {
        toast(carnivalProblemLine(r.problem === 'off' ? 'unknown' : r.problem));
        return null;
      }
      h.popups?.show(r.gains);
      h.bagChanged?.();
      return { prize: r.prize, spare: r.spare };
    },
  });

  /** Play at a booth: the game must exist here, then ONE ticket through the GameAPI, then the game opens. */
  async function play(boothId: string): Promise<void> {
    const booth = getCarnivalBooth(boothId);
    if (!booth || round || starting) return;
    if (!hasMinigame(booth.game)) return toast('This booth is still setting up.');
    if (booth.game === 'claw') {
      const no = clawBlock(await api.getClaw(tz()));
      if (no) {
        cards.refresh();
        return toast(no);
      }
    }
    starting = true;
    const r = await api.startCarnivalGame(boothId).finally(() => (starting = false));
    if (!r.ok) {
      toast(carnivalProblemLine(r.problem));
      return cards.refresh();
    }
    h.bagChanged?.();
    takeOffer();
    round = { game: r.game, booth: boothId, seen: false, age: 0 };
    setPaidRound(r.game);
    panels.close();
    openMinigame(r.game);
  }

  /** The round ended with a score (or was given up: score 0): through the GameAPI, then one calm line. */
  async function finish(game: CarnivalGameId, score: number, gaveUp = false): Promise<void> {
    if (!round || round.game !== game) return;
    const booth = round.booth;
    round = null;
    setPaidRound(null);
    // The game's panel stays open on its score: its own restart now offers the next TICKETED round (never a free one that counts
    // for nothing). Set before the game draws its button (this runs inside reportMinigame); taken back when the panel closes.
    if (!gaveUp) {
      takeOffer();
      offered = game;
      offerPaidAgain(game, () => void play(booth));
    }
    const r = await api.finishCarnivalGame(game, score);
    if (!r.counted) return;
    if (r.won) {
      h.popups?.show(r.gains);
      h.bagChanged?.();
      toast('Prize token! Spend it at the Prize Tent.');
    } else toast(gaveUp ? 'The round is over. No token this time.' : 'No token this round. Thank you for playing.');
  }
  onMinigame((game, score) => void finish(game, score));

  function walkThen(to: Point, then: (() => void) | null): void {
    void api.walk(to).then((path) => {
      if (!path) return toast('There is no way there.');
      if (path.length <= 1) return then?.();
      me.follow(path, then, true);
    });
  }

  /** How often the big tent was tapped: each tap its next line. */
  let tentTap = 0;

  async function sayGate(): Promise<void> {
    const v = await api.getCarnival(tz());
    toast(v.gate.line);
  }

  const place: Place3d = {
    claims: (ray) => !!scene && (hits?.pick(ray) ?? null) !== null,
    cues() {
      if (!scene) return [];
      const out: Cue[] = [];
      const gate = carnivalGateFront();
      if (!scene.open) {
        out.push(frontCue('gate', gate, { x: gate.x + U, y: gate.y }, 2, 'look', { x: gate.x + U / 2, y: gate.y - 1.2 * U, w: U, h: 2.4 * U }, { quiet: true }));
        if (!insideCarnival(me.pos)) return out;
      }
      for (const id of [...CARNIVAL_BOOTHS.map((b) => b.id), CARNIVAL_PRIZE_BOOTH_ID]) {
        const [front, rect] = [carnivalBoothFront(id), carnivalBoothRect(id)];
        if (front && rect) out.push(frontCue(`booth:${id}`, front, { x: front.x, y: front.y - U }, 1.9, id === CARNIVAL_PRIZE_BOOTH_ID ? 'shop' : live ? 'play' : 'look', rect, id === CARNIVAL_PRIZE_BOOTH_ID ? sellerIcon('prizes') : {}));
      }
      out.push(frontCue('tent', TENT_FRONT, { x: TENT_FRONT.x + U, y: TENT_FRONT.y }, 1.9, 'look', { x: (BIG_TENT.x - BIG_TENT.r) * U, y: (BIG_TENT.z - BIG_TENT.r) * U, w: 2 * BIG_TENT.r * U, h: 2 * BIG_TENT.r * U }, { quiet: true }));
      return out;
    },
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!scene) return false;
      const spot = hits?.pick(ray) ?? null;
      if (spot?.kind === 'gate') {
        if (scene.open) walkThen({ x: carnivalGateFront().x + 64, y: carnivalGateFront().y }, null);
        else walkThen(carnivalGateFront(), () => void sayGate());
        return true;
      }
      if (spot?.kind === 'tent') {
        if (!scene.open && !insideCarnival(me.pos)) walkThen(carnivalGateFront(), () => void sayGate());
        else walkThen(TENT_FRONT, () => {
          me.c.face(YAW.right);
          toast(TENT_LINES[tentTap++ % TENT_LINES.length]!);
        });
        return true;
      }
      if (spot) {
        const id = spot.kind === 'prizes' ? CARNIVAL_PRIZE_BOOTH_ID : spot.id;
        const front = carnivalBoothFront(id);
        if (!front) return true;
        // Shut: the booths are behind the gate; the tap says when the fair opens instead of failing silently.
        if (!scene.open && !insideCarnival(me.pos)) {
          walkThen(carnivalGateFront(), () => void sayGate());
          return true;
        }
        walkThen(front, () => {
          me.c.face(YAW.up);
          if (spot.kind === 'prizes') cards.openPrizes();
          else cards.openBooth(id);
        });
        return true;
      }
      if (!ground) return true;
      if (onCarnivalExit(ground) && onCarnivalExit(me.pos) && !me.c.walking) {
        h.goTown();
        return true;
      }
      walkThen(ground, null);
      return true;
    },
    update(dt) {
      if (!scene) return;
      clock += dt;
      folk?.update(dt, clock);
      if (live) audio3d.carnival(Math.hypot(me.pos.x / U - CAROUSEL.x, me.pos.y / U - CAROUSEL.z));
      h.sunFollow?.({ x: me.pos.x / U, z: me.pos.y / U });
      const on = onCarnivalExit(me.pos);
      if (on && exitArmed) {
        exitArmed = false;
        h.goTown();
        return;
      } else if (!on) exitArmed = true;
      // A paid round is forfeit when its game's panel closes before a score came (or never opened).
      if (round) {
        round.age += dt;
        const open = panels.open === GAME_PANEL[round.game];
        if (open) round.seen = true;
        else if (round.seen || round.age > OPEN_GRACE_S) void finish(round.game, 0, true);
      } else if (offered && panels.open !== GAME_PANEL[offered]) takeOffer();
      sinceCheck += dt;
      if (sinceCheck >= GATE_CHECK_S) {
        sinceCheck = 0;
        void checkGate();
      }
    },
    leave() {
      // A round still running is over: its score may not be made up in the tavern.
      if (round) void finish(round.game, 0, true);
      takeOffer();
      hits?.dispose();
      hits = null;
      folk?.dispose();
      folk = null;
      dropMats();
      h.sunFollow?.(null);
      scene = null;
      h.hudForPublic(false);
      if (panels.open === 'carnivalBooth' || panels.open === 'carnivalPrize') panels.close();
    },
  };

  /** The hour moved on: the gate opens in front of you (the grounds are redrawn where you stand), or closing time is said once. */
  async function checkGate(): Promise<void> {
    if (!scene) return;
    const v = await api.getCarnival(tz());
    if (!scene) return;
    const now = fairLive(scene.open, v.gate.open);
    if (now !== live) {
      live = now;
      cards.refresh(); // an open booth card loses (or gets back) its Play button
    }
    if (v.gate.open === scene.open) return;
    if (v.gate.open) return void enter(me.pos);
    // Closing time: whoever is inside may walk out (the gate is not shut on them); new rounds are refused by the GameAPI.
    if (insideCarnival(me.pos)) {
      if (said !== false) toast('The carnival closes for today.');
      said = false;
      return;
    }
    void enter(me.pos);
  }

  /** Onto the grounds: from the town's road (the forecourt), or redrawn where you stand when the gate's hour changed. */
  async function enter(at: Point = carnivalArrival()): Promise<boolean> {
    const v = await api.getCarnival(tz());
    if (!v.on) return false;
    const next = carnivalScene(v.gate.open);
    setCarnivalLook({ open: v.gate.open });
    const items = carnivalViewItems(next);
    if (!(await h.show(next.room, items, at, () => guard.enter(next, () => me.pos, { lookup: carnivalLookup, viewItems: items, anchor: carnivalArrival() })))) return false;
    const first = scene === null;
    scene = next;
    live = v.gate.open;
    exitArmed = false;
    sinceCheck = 0;
    hits?.dispose();
    hits = buildBoothHits(next);
    folk?.dispose();
    folk = createCarnivalFolk();
    dropMats();
    mats = matsMesh([roadMat(carnivalExitRect(), 'left')]);
    if (mats) (view.group.parent ?? view.group).add(mats);
    (view.group.parent ?? view.group).add(hits.group, folk.group);
    if (first) me.c.face(YAW.right);
    h.hudForPublic(true);
    if (said !== v.gate.open) {
      said = v.gate.open;
      toast(v.gate.line);
    }
    return true;
  }

  return {
    place,
    get inGrounds(): boolean {
      return scene !== null;
    },
    enter,
    /** Out of the grounds (another room opens): props gone, the api is the real one again. */
    exit(): void {
      if (!scene && !guard.on) return;
      place.leave?.();
      guard.exit();
    },
    /** e2e: the booth ids, the card of one booth, the prize card, the middle of the road back. */
    booths: (): string[] => CARNIVAL_BOOTHS.map((b) => b.id),
    openBooth: (id: string): void => cards.openBooth(id),
    openPrizes: (): void => cards.openPrizes(),
    exitMid: (): Point => {
      const r = carnivalExitRect();
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    },
  };
}

export type Carnival3d = ReturnType<typeof setupCarnival3d>;
