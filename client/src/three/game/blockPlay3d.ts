import { spawnRoomRewards } from './roomDrops3d.ts';
// BLOCKS AND PLANTS in 3D play (the 3D port of game/blockInput.ts doBlock): place a block, stack it, punch it (hold repeats at the
// block's cooldown, sliding moves on to the next one), plant a seed (soil or a block top), harvest a ripe plant, splice a second seed
// into a young plant (asks first like 2D), and walk closer when out of reach, then try again. Drawn by three/blocks/ (BlockLayer3d,
// PlantLayer3d: instanced). Every change is a GameAPI call; nothing here decides what is allowed (the problems only pick the toast).
import * as THREE from 'three';
import {
  BLOCK_HIT_COOLDOWN_MS, HIT_QUEUE_MAX, hitDueIn, queueHit, BLOCK_REACH, BUILD_CELL, blockInCell, blockKey, blockProblem, blockReachOf, bonusesOf, blockStack, isSoil, blockTapAction, cellOf, getBlockType, getClothing, inReach, isSeedId, plantInCell, plantProblem, rankOf,
  isPreciousBlock, jewelPlaceLine, PLANT_REFUSALS, PRECIOUS_HOLD_MS, roomBlocksProblem, roomSweepPreview, sweepTierOf, type SweepTier, HAND_KIT, toolKitOf, kitInHand, type ToolKit, roomSongNote, roomToyAt, isTapToy, roomTapToyAt, TOY_BREAK_HOLD_MS, type ToyResult, splice, splicePreciousAsk, isTurnableId, placeFacingFrom, shapeOf as blockShapeOf, topTurnable, turnFacing, type BlockProblem, type BlockResult, type FurnitureItem, type GameAPI, type Point, type Room,
} from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { HoldControl, holdCooldown, type HoldResult, type HoldTarget } from '../../input/holdControl.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { spliceSuccess } from '../realm/spliceSuccess.ts';
import { askSplice } from '../../game/spliceDialog.ts';
import { askPrecious as askPreciousPlace, PRECIOUS_LINE_TOAST } from './preciousAsk3d.ts';
import { guideBlockEvents, guideEvent } from './guideEvents3d.ts';
import { fieldCard3dFor } from './fieldCard3d.ts';
import { toolInHand } from './toolInHand.ts';
import { waitImpact } from '../people/strike.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { BlockLayer3d } from '../blocks/blocks3d.ts';
import { BLOCK_H, BLOCK_W, blockY, cellTop, roomMeshKind } from '../blocks/blockLayout.ts';
import { blockLook } from '../blocks/blockLooks.ts';
import { Ghost3d, GhostTag, turnLabel, REFUSAL_TAGS, type GhostMode, type GhostShape } from '../blocks/ghost3d.ts';
import { hex } from '../kit.ts';
import { PlantLayer3d } from '../blocks/plants3d.ts';
import { rankBreakFeel } from '../fx/feelMoments3d.ts';
import { BLINK } from '../fx/feelPass.ts';
import { PreciousBeam3d } from '../fx/preciousBeam3d.ts';
import { createPlantMarks3d } from '../blocks/plantMarks3d.ts';
import { HitLabel } from '../blocks/hitLabel.ts';
import type { Screen } from '../core/input.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { setupBlockUndo3d } from './blockUndo3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';

/** D7 KICK BALL: how long the ball takes per cell it rolls (ms; the roll eases out). */
const BALL_ROLL_MS = 170;
/** D7 CAMPFIRE: the sitting height by the fire (world units: low, on the ground; DEFAULT_SEAT_Y is a stool). HOOK for the animator. */
const CAMPFIRE_SEAT_Y = 0.12;

const REFUSALS: Partial<Record<string, string>> = {
  door: 'Keep the door free.',
  door_blocked: 'That would block the way in.',
  inn_door: 'Keep the doorway free.',
  counter_blocked: 'The counter needs a way behind it.',
  seat_blocked: 'Guests could not get to a seat then.',
  wrong_room: 'That block cannot go here.',
  empty: 'None left.',
  not_buildable: 'You cannot build here.',
  no_soil: 'Seeds grow on a block or soil: plant them on your land, out the garden door.',
  nothing_happens: 'Nothing happens. Both seeds are safe in your bag.',
  already_spliced: 'This cell already holds two seeds.',
  needs_soil: 'This seed needs soil or a block that holds soil (dirt, rich soil).',
  too_many_plants: 'This room cannot hold more plants.',
  too_dark: PLANT_REFUSALS.too_dark,
  stack_full: 'The stack is as high as it goes.',
  stairs: 'Nothing fits on top of stairs.',
  no_top: 'Nothing fits on top of that.',
  shut_on_you: 'Step out of the doorway first.',
  stacked: 'A plant needs a single block, not a stack.',
  not_here: 'Blocks go on your land.',
  taken: '',
};

export interface BlockPlay3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  parent: THREE.Object3D;
  canvas: HTMLCanvasElement;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  rayAt(s: Screen): THREE.Raycaster;
  /** The ground point under a ray (world px). */
  groundPoint(ray: THREE.Raycaster): Point | null;
  items(): readonly FurnitureItem[];
  /** A block result carried a new room (the room view and the build grid follow). */
  roomChanged(room: Room): void;
  /** The bag changed (counts on the hotbar). */
  bagChanged(): void;
  /** True while building or a panel owns the screen. */
  busy(): boolean;
  /** AF2 particle kit: a dust puff where a block is placed. Optional. */
  particles?: Particles3d;
  /** W4: may new blocks go in rooms (the API's roomBlocks; undefined = config ROOM_BLOCKS_ENABLED). Only picks the ghost and the toast. */
  roomBlocks?: () => boolean | undefined;
  /** W4: the 'Blocks go on your land' toast's button: travel to the realm's doorstep. Absent = a plain toast. */
  openLand?: () => void;
  /** GP3-5 Settings 'Sweep' (an iron / steel pickaxe also hits the line behind the block); absent = on. */
  sweep?: () => boolean;
}

export function setupBlockPlay3d(h: BlockPlay3dHooks) {
  const { api, me, toast } = h;
  const blocks = new BlockLayer3d(h.parent);
  const plants = new PlantLayer3d(h.parent);
  /** D18 I7: the light that comes down on a precious block as it lands. */
  const beam = new PreciousBeam3d(h.parent);
  // FV1 GROW RING: the station timer ring over every growing plant near the avatar (blocks/growRing.ts, drawn by the world mark family).
  const ringV = new THREE.Vector3();
  const plantMarks = createPlantMarks3d(
    h.ui,
    (p) => {
      const rc = h.canvas.getBoundingClientRect();
      ringV.copy(p).project(h.rayAt({ x: 0, y: 0 }).camera);
      return { x: rc.left + ((ringV.x + 1) / 2) * rc.width, y: rc.top + ((1 - ringV.y) / 2) * rc.height };
    },
    () => ({ w: innerWidth, h: innerHeight }),
  );
  let room: Room | null = null;
  // W-B7 DC16 UNDO LINE: the last placed line (a hold-line or one place), 6 s, one chip above the hotbar.
  const undo = setupBlockUndo3d({
    ui: h.ui,
    toast,
    take: async (line) => {
      if (!room || room.id !== line.roomId) return null;
      const res = await api.undoBlockLine(line.cells, line.blockId);
      if (!res) return null;
      setRoom(res.room);
      h.roomChanged(res.room);
      h.bagChanged();
      return res.returned;
    },
  });
  let selected: string | null = null;
  /** The held seed or block was told once that it does not go here (speeltest 25 Dec: the same line came with every walk tap). */
  let toldAway = false;
  /** The player's block reach with skills (the rule uses blockReachOf too), refreshed whenever the ghost shows up. */
  let reach = BLOCK_REACH;
  /** GP3-5: the forged pickaxe's tier (refreshed with the reach). */
  let tier: SweepTier = 'hand';
  /** WG10: the owned tools; a punch shows the picked one in the hand (the hits come back from the rule). */
  let kit: ToolKit = HAND_KIT;
  const sweepOn = (): boolean => h.sweep?.() ?? true;
  let reachAsked = false;
  const refreshReach = (): void => {
    if (reachAsked) return;
    reachAsked = true;
    void api.getPlayer().then((p) => {
      reach = blockReachOf(bonusesOf(p));
      tier = sweepTierOf(p.gear);
      kit = toolKitOf(p.gear);
      reachAsked = false;
    }, () => (reachAsked = false));
  };
  // VS 14: the name and hit bar over the block being broken (cracked results carry hits / hardness).
  const label = new HitLabel(h.ui);
  let labelAt: { c: number; r: number } | null = null;
  const labelV = new THREE.Vector3();

  const standing = (): Point[] => (me.c.walking ? [] : [{ x: me.pos.x, y: me.pos.y }]);
  const problemOf = (c: number, r: number, stand: Point[]): BlockProblem | null => {
    if (!room || selected === null) return 'empty';
    const on = h.roomBlocks?.();
    const ctx = { standing: stand, from: null, ...(on !== undefined ? { roomBlocks: on } : {}) };
    return isSeedId(selected)
      ? (roomBlocksProblem(room.kind, selected, on) ?? plantProblem(room, h.items(), c, r, ctx, undefined, selected))
      : blockProblem(room, h.items(), getBlockType(selected), c, r, ctx);
  };
  /** W4: one refusal toast; 'not_here' carries a button that travels to your land (the realm's doorstep). */
  const refuse = (problem: BlockProblem): void => {
    const text = REFUSALS[problem];
    if (!text) return;
    if (problem === 'not_here' && h.openLand) toast(text, { label: 'Go there', run: h.openLand });
    else toast(text);
  };
  /** A seed is selected and the cell is a block without a plant: a tap plants on its top (a press never punches it). */
  const seedOnBlock = (c: number, r: number): boolean => {
    if (!room || selected === null || !isSeedId(selected) || !blockInCell(room, c, r) || plantInCell(room, c, r)) return false;
    if (isTapToy(blockInCell(room, c, r)?.id)) return false; // D7: a door, ball or fire is used, never planted on
    const p = problemOf(c, r, []);
    return p === null || p === 'needs_soil' || p === 'too_many_plants' || p === 'not_here';
  };
  /** A block is selected and the stack has room: a tap stacks it on top. */
  const stackTap = (c: number, r: number): boolean =>
    room !== null &&
    selected !== null &&
    blockInCell(room, c, r) !== null &&
    blockTapAction({ selectedId: selected, selectedIsSeed: isSeedId(selected), hasPlant: plantInCell(room, c, r) !== null, placeProblem: problemOf(c, r, standing()), topTurnable: topTurnable(room, c, r) !== null }) !== 'punch';

  /** C3 TOY BLOCKS: a song block plays its note, a bell dings (in the tavern it calls the guest who waited longest), a cushion boings. */
  function playToy(toy: string, note: number | null): void {
    if (toy === 'song' && note !== null) audio3d.toy('song', note);
    else if (toy === 'spring') audio3d.toy('spring', 0.6);
    else if (toy === 'bell') {
      audio3d.toy('bell');
      if (room?.kind === 'shop') void api.ringCallBell().then((r) => r && r.guestId !== null && toast('A guest will wait a little longer.'));
    }
  }
  /** C3: the cell the avatar stood in last frame (a step onto a song block plays its note). */
  let stepAt = '';

  /** D7: a press on a door, ball or campfire that has not punched yet (released before TOY_BREAK_HOLD_MS = a use). */
  let toyWait: { c: number; r: number } | null = null;
  /**
   * D7 TOY BLOCKS: uses the door, ball or campfire on top of a cell (the API walks closer first when it is out of reach, then once more).
   * Door: open / shut. Ball: it rolls (BALL_ROLL_MS per cell). Campfire: the avatar walks to a free side and sits facing the flames.
   */
  const useToy = async (c: number, r: number, tries = 0): Promise<void> => {
    const was = room;
    if (!was) return;
    const res: ToyResult = await api.useToyBlock(c, r);
    if (!room || room.id !== was.id) return;
    if (res.kind === 'walk') {
      me.follow(res.path, tries < 1 ? () => void useToy(c, r, tries + 1) : null, true);
      return;
    }
    if (res.kind === 'refused') {
      if (res.problem === 'reach' && roomTapToyAt(room, c, r) === 'campfire') toast('No free spot by the fire.');
      else refuse(res.problem);
      return;
    }
    if (res.kind === 'door') {
      audio3d.toy('door', res.open ? 1 : 0);
      setRoom(res.room);
      h.roomChanged(res.room);
      return;
    }
    if (res.kind === 'ball') {
      audio3d.toy('ball', res.cells);
      haptic('hit');
      if (res.cells === 0) {
        blocks.punch(c, r);
        return;
      }
      blocks.roll(c, r, res.to.c, res.to.r, BALL_ROLL_MS * res.cells);
      setRoom(res.room);
      h.roomChanged(res.room);
      return;
    }
    audio3d.toy('fire');
    const yaw = Math.atan2(res.face.dc, res.face.dr);
    me.follow(res.path, () => me.sit(res.seat, yaw, CAMPFIRE_SEAT_Y), true);
  };

  // ---------- One request (the 2D doBlock) ----------
  let spliceAsked: string | null = null;
  let spliceBusy: string | null = null;
  let spliceDeclined: string | null = null;
  h.canvas.addEventListener('pointerdown', () => (spliceDeclined = null));
  const hitOrSplice = async (c: number, r: number): Promise<BlockResult> => {
    if (selected !== null && isSeedId(selected)) {
      const seed = selected;
      const key = `${c},${r},${seed}`;
      if (spliceAsked !== key) {
        if (spliceBusy === key || spliceDeclined === key) return { kind: 'refused', problem: 'taken' };
        spliceBusy = key;
        const preview = await api.previewSplice(c, r, seed);
        if (splicePreciousAsk(preview)) { // splice at once (owner 17 Dec); only a precious (ultra rare+) seed asks
          const yes = await askSplice(h.ui, preview);
          spliceBusy = null;
          if (!yes) {
            spliceDeclined = key;
            return { kind: 'refused', problem: 'taken' };
          }
          spliceAsked = key;
        } else spliceBusy = null;
      }
      const res = await api.spliceSeed(c, r, seed);
      if (res.kind !== 'walk') spliceAsked = null;
      if (!(res.kind === 'refused' && (res.problem === 'ripe' || res.problem === 'already_spliced'))) return res;
    }
    return api.hitPlant(c, r);
  };

  // W-B5 DC12 INSTANT FEEL: a tap on a block during the swing or the cooldown waits (at most HIT_QUEUE_MAX) and fires when it is due.
  // AUDIT 27 DEC: every press is a hold, and a hold asks again by itself while the finger is down. `owed` = this press met only the
  // cooldown so far: letting go then puts its one hit in the queue. `seed` = the plant that was meant (null = the block).
  interface WaitingHit { c: number; r: number; seed: string | null }
  const waiting: WaitingHit[] = [];
  let owed: WaitingHit | null = null;
  /** The press that is down already landed a hit: letting go owes nothing. */
  let pressHit = false;
  let lastHitAt: number | null = null;
  /** Hits whose answer and impact are not in yet. */
  let hitsBusy = 0;
  const seedIn = (c: number, r: number): string | null => (room ? plantInCell(room, c, r)?.seed ?? null : null);
  /** The top block here breaks only by a long press (a precious one, a door, ball or fire): no late or queued tap may hit it. */
  const longPressOnly = (c: number, r: number): boolean => {
    const top = room && seedIn(c, r) === null ? blockInCell(room, c, r) : null;
    return top !== null && (isPreciousBlock(top.id) || isTapToy(top.id));
  };
  const queueTap = (w: WaitingHit): void => {
    if (queueHit(waiting.length, HIT_QUEUE_MAX).queued) waiting.push(w);
    drainSoon();
  };
  /** The cooldown was not over: a finger still down asks again next frame, a tap that is over waits in the queue. */
  const tooEarly = (c: number, r: number): HoldResult => {
    const w = { c, r, seed: seedIn(c, r) };
    if (holdAt === null) queueTap(w);
    else if (!pressHit) owed = w;
    return 'retry';
  };
  const dueIn = (): number => hitDueIn(lastHitAt, performance.now(), holdCooldown({ kind: 'block', c: 0, r: 0 }));
  let drainTimer: ReturnType<typeof setTimeout> | null = null;
  const drainSoon = (): void => {
    if (drainTimer !== null || waiting.length === 0) return;
    drainTimer = setTimeout(() => {
      drainTimer = null;
      if (hitsBusy > 0 || dueIn() > 0) return drainSoon();
      const next = waiting.shift();
      // Only what the tap meant: not the soil after its crop was picked, not a precious block that came free.
      if (next && room && seedIn(next.c, next.r) === next.seed && (next.seed !== null || blockInCell(room, next.c, next.r)) && !longPressOnly(next.c, next.r))
        void doBlock('hit', next.c, next.r, null, { hold: true });
      else drainSoon();
    }, Math.max(dueIn(), hitsBusy > 0 ? 30 : 0));
  };
  const doBlock = async (kind: 'place' | 'hit', c: number, r: number, id: string | null, o: { tries?: number; line?: boolean; hold?: boolean } = {}): Promise<HoldResult> => {
    if (!room) return 'stop';
    if (kind === 'hit') hitsBusy++;
    try {
      return await doBlockNow(kind, c, r, id, o);
    } finally {
      if (kind === 'hit') hitsBusy--;
      drainSoon();
    }
  };
  const doBlockNow = async (kind: 'place' | 'hit', c: number, r: number, id: string | null, o: { tries?: number; line?: boolean; hold?: boolean }): Promise<HoldResult> => {
    if (!room) return 'stop';
    const before = room;
    const was = blockStack(room, c, r);
    const wasSeed = plantInCell(room, c, r)?.seed ?? null;
    // LR1 PRECIOUS BLOCKS (ultra rare, legendary): ONE clear question before placing (no safe pick-up afterwards), never in a hold-line;
    // a punch needs a LONG press (the first hit waits PRECIOUS_HOLD_MS, the hit bar shows meanwhile), so a tap never breaks one.
    if (kind === 'place' && id && !isSeedId(id) && isPreciousBlock(id)) {
      if (o.line) {
        toast(PRECIOUS_LINE_TOAST);
        return 'stop';
      }
      if (!o.tries && !(await askPrecious(id))) return 'stop';
      if (!room || room.id !== before.id) return 'stop';
    }
    const preciousTop = kind === 'hit' && !wasSeed && was.length > 0 && isPreciousBlock(was[was.length - 1]!.id) ? was[was.length - 1]! : null;
    if (preciousTop && preciousOwn?.key !== `${c},${r},${was.length},${preciousTop.id}`) return holdAt ? 'retry' : 'stop';
    if (preciousTop && performance.now() - pressAt < PRECIOUS_HOLD_MS) {
      preciousWait = true;
      const t = getBlockType(preciousTop.id);
      label.show(`${c},${r}`, t.name, 0, t.hardness, performance.now(), t.rank);
      labelAt = { c, r };
      return holdAt ? 'retry' : 'stop';
    }
    if (preciousTop) preciousWait = false;
    // D7: a press on a door, ball or campfire USES it on release (release()); only a press held TOY_BREAK_HOLD_MS starts punching it.
    if (kind === 'hit' && !wasSeed && was.length > 0 && isTapToy(was[was.length - 1]!.id)) {
      if (!holdAt) return 'stop';
      if (performance.now() - pressAt < TOY_BREAK_HOLD_MS) {
        toyWait = { c, r };
        return 'retry';
      }
      toyWait = null;
    }
    // The rule would refuse it: no swing, sound or request yet (within a frame's rounding the API decides).
    if (kind === 'hit' && !wasSeed && dueIn() > 2) return tooEarly(c, r);
    const press = pressNo;
    // C3: a toy on top of the stack speaks when punched (its note from the room before the hit).
    const toy = kind === 'hit' && !wasSeed ? roomToyAt(room, c, r) : null;
    const toyNote = toy === 'song' ? roomSongNote(room, c, r) : null;
    // W-B5: a hit on a plain block thocks and puffs on the press; the answer confirms it or takes it back.
    let predicted = false;
    if (kind === 'hit' && !wasSeed && was.length > 0) {
      const top = was[was.length - 1]!;
      predicted = true;
      lastHitAt = performance.now();
      audio3d.block('cracked', { id: top.id, progress: 0.5 });
      blocks.punch(c, r, top.id, { x: me.pos.x / BUILD_CELL, z: me.pos.y / BUILD_CELL }, was.length - 1);
    }
    const res: BlockResult =
      kind === 'place' && id ? (isSeedId(id) ? await api.plantSeed(c, r, id, sweepOn()) : await api.placeBlock(c, r, id)) : wasSeed ? await hitOrSplice(c, r) : await api.hitBlock(c, r, sweepOn());
    const soundId = kind === 'place' ? id : was[was.length - 1]?.id ?? null;
    // FV18: a harvest passes the plant's seed (the pluck is pitched by the crop's size)
    const sound = (): void => audio3d.block(res.kind, res.kind === 'harvested' ? { id: wasSeed ?? '' } : soundId && !wasSeed && !(id && isSeedId(id)) ? { id: soundId, progress: res.kind === 'cracked' ? res.hits / res.hardness : res.kind === 'broken' ? 1 : 0 } : undefined);
    // O20: a block hit plays the strike (tool or fist); its sound, crack and puff land on the impact.
    const struck = (res.kind === 'cracked' || res.kind === 'broken') && was.length > 0;
    if (predicted && !struck) {
      blocks.unpunch(c, r); // W-B5 rollback: refused (cooldown, reach, walk ...)
      if (res.kind === 'refused' || res.kind === 'walk') lastHitAt = null;
    }
    if (!struck) sound();
    if (res.kind === 'unripe') {
      plants.shake(c, r);
      // FV6 FIELD CARD: name, stage, time left in words and the plant's lines replace the "Not grown yet" toast (a hold repeat stays quiet).
      if (o.hold && cardKey === `${c},${r}`) return 'stop';
      if (showFieldCard(c, r)) return 'stop';
      toast(res.leftMs < 60_000 ? 'Not grown yet: ready in under a minute.' : `Not grown yet: ready in ${Math.max(1, Math.ceil(res.leftMs / 60_000))} min.`);
      return 'stop';
    }
    // A cancelled hold may still receive a walk or cooldown reply. Neither may restart it.
    if (o.hold && press !== pressNo && (res.kind === 'walk' || res.kind === 'refused')) return 'stop';
    if (res.kind === 'walk') {
      if (o.line) return 'go';
      const tries = o.tries ?? 0;
      // Too far: walk closer first, then once more. A finger still down goes on by itself after arriving; a tap that was let go on the way
      // gets its one hit then, unless a new press came or only a long press may break it.
      const again = (): void => {
        if (!o.hold) return void doBlock(kind, c, r, id, { tries: tries + 1 });
        if (pressNo === press && holdAt === null && pressCell === `${c},${r}` && !longPressOnly(c, r)) void doBlock(kind, c, r, id, { tries: tries + 1 });
      };
      me.follow(res.path, tries >= 2 ? null : again, !o.hold);
      return 'walk';
    }
    if (res.kind === 'refused') {
      if (res.problem === 'cooldown') {
        lastHitAt = performance.now() - holdCooldown({ kind: 'block', c, r }) + 30; // another swing (a crop, a skill) set the clock: ask again soon
        return tooEarly(c, r);
      }
      // W4: a hold-line that meets 'not_here' says it once and stops (every next cell would answer the same).
      if (!o.line || res.problem === 'not_here') refuse(res.problem);
      return o.line && res.problem !== 'not_here' ? 'go' : 'stop';
    }
    if (kind === 'hit' && press === pressNo) {
      pressHit = true;
      owed = null;
    }
    if (res.kind === 'harvested') {
      plants.harvestFx(c, r);
      haptic('harvest'); // HF1
      h.particles?.burst('dust', c + 0.5, cellTop(before, c, r) + 0.05, r + 0.5, 6); // FV3 dirt puff at the root
      if (res.clothing) {
        const c = getClothing(res.clothing);
        toast(['New clothes unlocked: ', c ? { name: c.name, rank: rankOf(res.clothing) } : res.clothing, '.']);
      }
      if (res.recipe) h.ui.dispatchEvent(new CustomEvent('new-mix', { detail: { key: res.recipe, mix: res.mix } }));
    } else if (res.kind === 'spliced') {
      plants.spliceFx(c, r, res.room.plants?.[blockKey(c, r)]); // SPLICE AT ONCE: old plant out, the new one pops in, sparkles
      toast(spliceSuccess(res.room.plants?.[blockKey(c, r)], (await api.getPlayer()).splicesFound ?? []));
    }
    if ((res.kind === 'cracked' || res.kind === 'broken') && toy) playToy(toy, toyNote);
    if (struck) {
      const topId = was[was.length - 1]!.id;
      const hitMs = me.c.strike(BLOCK_HIT_COOLDOWN_MS, { tool: toolInHand(topId, kitInHand(kit, me.c.heldBagTool), me.c.heldBagTool), reduced: prefersReducedMotion() });
      await waitImpact(hitMs);
      if (!room || room.id !== before.id) return 'stop'; // left the room meanwhile
      if (!predicted) sound();
    }
    if (res.kind === 'cracked') {
      const top = was[was.length - 1];
      if (predicted) blocks.punch(c, r); // W-B5: the chips flew on the press; only the squash lands on the impact
      else blocks.punch(c, r, top?.id, { x: me.pos.x / BUILD_CELL, z: me.pos.y / BUILD_CELL }, was.length - 1);
      if (top) {
        label.show(`${c},${r}`, getBlockType(top.id).name, res.hits, res.hardness, performance.now(), getBlockType(top.id).rank);
        labelAt = { c, r };
      }
    } else if (res.kind === 'broken') {
      label.hide();
      const top = was[was.length - 1];
      if (top) {
        blocks.breakFx(c, r, top.id, was.length - 1);
        // D18 I4: a rare block breaks with its own pop per rank (sound, tinted flash, sparks in the rank colour).
        const y = blockY(was.length - 1) + BLOCK_H / 2;
        rankBreakFeel(getBlockType(top.id).rank, (n, tint) => h.particles?.burst('dust', c + 0.5, y, r + 0.5, n, tint));
      }
      haptic('break'); // HF1: on the impact, with the puff (rooms never move the camera on a hit: AF10)
    }
    // GP3-5 TOOL SWEEPS: the extra blocks of the swing's line crack or break with their own puff.
    if ((res.kind === 'cracked' || res.kind === 'broken') && res.swept) {
      for (const s of res.swept) {
        const st = blockStack(before, s.c, s.r);
        const t = st[st.length - 1];
        if (!t) continue;
        if (blockStack(res.room, s.c, s.r).length < st.length) blocks.breakFx(s.c, s.r, t.id, st.length - 1);
        else blocks.punch(s.c, s.r, t.id, { x: me.pos.x / BUILD_CELL, z: me.pos.y / BUILD_CELL }, st.length - 1);
      }
    }
    guideBlockEvents(res.kind, res.gains, { c, r }, id);
    if (res.kind === 'spliced') {
      // GUIDE V2: the pair's result is the rich soil seed (step 9); the rule is shared/src/splice.ts, read-only here.
      const plant = res.room.plants?.[blockKey(c, r)];
      if (plant?.with && splice(plant.seed, plant.with) === 'rich_soil_seed') guideEvent('rich_soil_spliced', { c, r });
    }
    setRoom(res.room);
    if (res.kind === 'placed') {
      // AF5: the block settles and a small dust puff rises at its foot (no camera move).
      blocks.settle(c, r);
      h.particles?.burst('dust', c + 0.5, blockY(blockStack(res.room, c, r).length - 1) + 0.05, r + 0.5);
      // D18 I7 PRECIOUS CEREMONY: light comes down onto an ultra rare or legendary block as it lands, with one clear tone.
      if (id && isPreciousBlock(id)) {
        const rank = getBlockType(id).rank;
        audio3d.feel('ceremony', rank);
        if (!prefersReducedMotion()) beam.start(c + 0.5, blockY(blockStack(res.room, c, r).length - 1) + BLOCK_H, r + 0.5, BLINK[rank === 'legendary' ? 'legendary' : 'ultra_rare'].color);
      }
      // RB3 JEWEL MOMENT: the first of a jewel in this room says one line (the beam and the tone above are the precious ceremony).
      const jewelLine = id ? jewelPlaceLine(id, before) : null;
      if (jewelLine) toast(jewelLine);
      // W-B7: a real new block (a stair turn answers 'placed' too, but the stack did not grow) joins or starts the undo line.
      // R3 L1: never a precious one (the question said it cannot be picked up again).
      const grew = blockStack(res.room, c, r).length;
      if (id && grew > was.length && !isPreciousBlock(id)) undo.note('room', res.room.id, id, { x: c, y: grew - 1, z: r }, !!o.line);
    }
    h.roomChanged(res.room);
    if (res.kind === 'broken' || res.kind === 'harvested') {
      spawnRoomRewards(res.gains, { x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
    }
    h.popups.show(res.gains);
    h.bagChanged();
    // BREAK ROW: a break / harvest lets a still-held press carry on to the next thing under the pointer (HoldControl aim).
    return res.kind === 'broken' || res.kind === 'harvested' ? 'broke' : res.kind === 'spliced' ? 'stop' : 'go';
  };

  // ---------- FV6 FIELD CARD (game/fieldCard3d.ts) ----------
  const cardV = new THREE.Vector3();
  /** The plant last shown by a press (a held press shows it once). Reset when the press ends. */
  let cardKey = '';
  /** Show the field card of the plant in this cell; false = no plant there. */
  const showFieldCard = (c: number, r: number): boolean => {
    const plant = room?.plants?.[blockKey(c, r)];
    if (!room || !plant) return false;
    cardKey = `${c},${r}`;
    const shownIn = room.id;
    fieldCard3dFor(h.ui, api).show({
      plant,
      now: () => Date.now(),
      at: () => {
        if (!room || room.id !== shownIn) return null;
        cardV.set(c + 0.5, cellTop(room, c, r) + 0.9, r + 0.5).project(h.rayAt({ x: 0, y: 0 }).camera);
        const rc = h.canvas.getBoundingClientRect();
        return { x: rc.left + ((cardV.x + 1) / 2) * rc.width, y: rc.top + ((1 - cardV.y) / 2) * rc.height };
      },
    });
    return true;
  };

  // ---------- What is under the pointer ----------
  /** The block cell (top of its stack) or plant cell under a screen point, else the floor cell, or null. */
  const cellAt = (s: Screen): { c: number; r: number; on: 'block' | 'plant' | 'floor' } | null => {
    const ray = h.rayAt(s);
    const p = plants.pick(ray);
    const b = blocks.pick(ray);
    if (p && (!b || p.distance <= b.distance)) return { c: p.c, r: p.r, on: 'plant' };
    if (b) return { c: b.c, r: b.r, on: 'block' };
    const g = h.groundPoint(ray);
    return g ? { ...cellOf(g), on: 'floor' } : null;
  };
  /** A held thing under the pointer (a block to punch, a plant to harvest), or null. */
  const holdTargetAt = (s: Screen): HoldTarget | null => {
    if (!room || room.kind === 'lakeside' || h.busy()) return null;
    const at = cellAt(s);
    if (!at || at.on === 'floor') return null;
    const { c, r } = at;
    if (blockInCell(room, c, r) && !seedOnBlock(c, r) && (breaking || !stackTap(c, r))) return { kind: 'block', c, r };
    if (plantInCell(room, c, r) && !blockInCell(room, c, r)) return { kind: 'plant', c, r };
    return null;
  };

  const hold = new HoldControl({
    now: () => performance.now(),
    walking: () => me.c.walking,
    hit: async (t) => {
      if (t.kind === 'block' || t.kind === 'plant') return doBlock('hit', t.c, t.r, null, { hold: true });
      if (t.kind === 'line') return selected === null ? 'stop' : doBlock('place', t.c, t.r, selected, { line: true });
      return 'stop';
    },
    // BREAK ROW (owner bug 4 Dec): after a break the pointer may not move at all; the hold looks under it itself.
    aim: () => (holdAt ? holdTargetAt(holdAt) : null),
  });
  /** LR1: when the current press went down (a precious block waits PRECIOUS_HOLD_MS from here), and whether it was still waiting at release. */
  let pressAt = 0;
  /** Counts the presses: a walk that ends after a new press does nothing for the old one. */
  let pressNo = 0;
  /** The cell that press went down on, '' once it slid to another. */
  let pressCell = '';
  let preciousWait = false;
  /** LR1: the one clear question before a precious block goes down. */
  const askPrecious = (id: string): Promise<boolean> => askPreciousPlace(h.ui, id);
  /** Where the held press is now (press / move), for BREAK ROW; null = no press. */
  let holdAt: Screen | null = null;
  let lineCell = '';
  /** HOLD TO BREAK (owner 1 Jan): this press held still on a block with a block in the hand: it punches like the fist and never places. */
  let breaking = false;
  // Touch can wait for a second finger, then for a stacking tap. Only pointerdown can grant a precious hit.
  let preciousOwn: { key: string; pointer: number; at: Screen } | null = null;
  const preciousAt = (s: Screen): string | null => {
    if (!room || room.kind === 'lakeside') return null;
    const cell = cellAt(s);
    if (cell?.on !== 'block') return null;
    const { c, r } = cell;
    const stack = blockStack(room, c, r);
    const top = stack[stack.length - 1];
    return top && isPreciousBlock(top.id) ? `${c},${r},${stack.length},${top.id}` : null;
  };
  h.canvas.addEventListener('pointerdown', (e) => {
    const at = { x: e.clientX, y: e.clientY };
    const key = e.isPrimary === false || holdAt ? null : preciousAt(at);
    preciousOwn = key ? { key, pointer: e.pointerId, at } : null;
  }, true);

  /** A new press on `t`: the first hit comes at once, then again while held. */
  const beginHit = (t: HoldTarget, s: Screen): void => {
    holdAt = s;
    pressAt = performance.now();
    pressNo++;
    pressCell = 'c' in t ? `${t.c},${t.r}` : '';
    if (preciousOwn && preciousAt(s) !== preciousOwn.key) preciousOwn = null;
    pressHit = false;
    owed = null;
    preciousWait = false;
    toyWait = null;
    hold.start(t);
  };
  /** The held press slid: aim at the block or plant under it now. */
  const slide = (s: Screen): void => {
    if (!hold.repeating) return;
    holdAt = s;
    const t = holdTargetAt(s);
    // D7: sliding off the toy is no use of it.
    if (toyWait && !(t?.kind === 'block' && t.c === toyWait.c && t.r === toyWait.r)) toyWait = null;
    if (!t || t.kind !== 'block' || `${t.c},${t.r}` !== pressCell) preciousOwn = null;
    if (t && !('c' in t && `${t.c},${t.r}` === pressCell)) pressCell = '';
    if (owed && !(t && 'c' in t && t.c === owed.c && t.r === owed.r)) owed = null;
    if (t) hold.retarget(t);
  };
  /** `cancelled` = a second finger or the system ended the press: a hit that still waited is dropped. */
  const letGo = (cancelled: boolean): void => {
    preciousOwn = null;
    if (cancelled && holdAt !== null) pressNo++; // invalidate arrival callbacks too
    holdAt = null;
    hold.stop();
    if (owed && !cancelled) queueTap(owed);
    owed = null;
    if (toyWait) {
      const at = toyWait;
      toyWait = null;
      // A hold that was breaking with a block in the hand is no use of the toy.
      if (!cancelled && !breaking) void useToy(at.c, at.r);
    }
    if (preciousWait) {
      preciousWait = false;
      label.hide();
      toast('Precious: HOLD to break (likely lost).');
    }
  };

  // ---------- TARGET GHOST (VS 1 + B2-lite): exactly what a tap or hold would do ----------
  // The place ghost is the block's own shape (stairs turned to the facing the rule picks), colour and height (on top of the stack); red
  // with a short reason tag when refused; dim and dashed out of reach. A break target is an outline around the TOP block only. While a
  // hold-line runs, every cell of the line shows before it is placed. PC: on hover with something selected; touch: while the finger is down.
  const ghost = new Ghost3d(h.parent);
  const lineGhosts: Ghost3d[] = [];
  /** GP3-5: the dotted outlines of the extra blocks a punch's sweep also hits (pooled). */
  const sweepGhosts: Ghost3d[] = [];
  const showSweep = (g: GhostPlan | null): void => {
    let n = 0;
    if (g && g.mode === 'punch' && room && !me.c.walking) {
      for (const cell of roomSweepPreview(room, g.c, g.r, { x: me.pos.x, y: me.pos.y }, tier, sweepOn(), reach)) {
        const sg = (sweepGhosts[n++] ??= new Ghost3d(h.parent));
        sg.show({ ...shapeOf({ c: cell.c, r: cell.r, mode: 'punch', problem: null, turn: false }, true), near: false });
      }
    }
    for (let i = n; i < sweepGhosts.length; i++) sweepGhosts[i]!.hide();
  };
  const tag = new GhostTag(h.ui);
  const tagV = new THREE.Vector3();
  /** The cells a hold-line passed (key -> stack size when it was added; a cell that grew has been placed). */
  const lineCells = new Map<string, { c: number; r: number; n: number }>();
  /** The screen point being aimed at (hover or finger down), or null. */
  let aim: Screen | null = null;
  let aimTouch = false;
  const SEED_GREEN = '#63c74d';
  const colorOf = (id: string): string => (isSeedId(id) ? SEED_GREEN : hex(blockLook(id).base));

  interface GhostPlan { c: number; r: number; mode: GhostMode; problem: BlockProblem | null; turn: boolean }
  /** What the ghost shows for the cell under the pointer: place / plant / stack on it / turn a stair, or punch what is there. */
  const ghostAt = (s: Screen): GhostPlan | null => {
    if (!room || room.kind === 'lakeside' || h.busy()) return null;
    const at = cellAt(s);
    if (!at) return null;
    const { c, r } = at;
    const hasBlock = blockInCell(room, c, r) !== null;
    const hasPlant = plantInCell(room, c, r) !== null;
    if (selected !== null && (at.on === 'floor' || stackTap(c, r) || seedOnBlock(c, r))) {
      if (at.on === 'floor' && (hasBlock || hasPlant)) return null;
      const problem = problemOf(c, r, standing());
      // STYLE 7 / D16: a stairs, fence or pane selected on such a top turns it (the API does the same).
      const turn = !isSeedId(selected) && isTurnableId(selected) && topTurnable(room, c, r) !== null && (problem === 'stairs' || problem === 'no_top');
      return { c, r, mode: problem === null || turn ? 'place' : 'bad', problem: turn ? null : problem, turn };
    }
    if (at.on !== 'floor' && (hasBlock || hasPlant) && (aimTouch || selected !== null)) return { c, r, mode: 'punch', problem: null, turn: false };
    return null;
  };
  /** D16: the ghost mesh of a block id (a cube, or its shape: stairs, fence, slab, pane). */
  const ghostKind = (id: string): GhostShape['kind'] => {
    const s = roomMeshKind(id, blockShapeOf(id));
    return s === 'full' ? 'box' : s;
  };
  /** The shape for one plan: the same geometry the placed block will have. */
  const shapeOf = (g: GhostPlan, near: boolean): GhostShape => {
    const rm = room!;
    const top = cellTop(rm, g.c, g.r);
    const x = g.c + 0.5;
    const z = g.r + 0.5;
    const stack = blockStack(rm, g.c, g.r);
    if (g.mode === 'punch') {
      const t = stack[stack.length - 1];
      if (!t) return { kind: 'box', x, y: top + 0.4, z, sx: 1.02 * BLOCK_W, sy: 0.8, mode: 'punch', color: '#ffffff', near };
      // The outline hugs the top block only (its own shape), not the stack under it.
      const tk = ghostKind(t.id);
      if (tk !== 'box') return { kind: tk, x, y: top - BLOCK_H / 2, z, facing: t.facing ?? 0, mode: 'punch', color: '#ffffff', near };
      return { kind: 'box', x, y: top - BLOCK_H / 2, z, sx: 1.02 * BLOCK_W, sy: 1.02 * BLOCK_H, mode: 'punch', color: '#ffffff', near };
    }
    const id = selected!;
    const color = colorOf(id);
    if (isSeedId(id)) return { kind: 'box', x, y: top + 0.05 * BLOCK_H + 0.005, z, sx: 0.7 * BLOCK_W, sy: 0.1 * BLOCK_H, mode: g.mode, color, near };
    const t = stack[stack.length - 1];
    if (g.turn && t) return { kind: ghostKind(t.id), x, y: top - BLOCK_H / 2, z, facing: turnFacing(t.id, t.facing), mode: g.mode, color: colorOf(t.id), near };
    const kind = ghostKind(id);
    if (kind !== 'box') {
      // STYLE 7 / D16: a new stair rises away from the avatar, a new fence or pane runs across the line from it (shared, as the API).
      const facing = placeFacingFrom(id, me.c.walking ? null : { x: me.pos.x, y: me.pos.y }, g.c, g.r) ?? 0;
      return { kind, x, y: top + BLOCK_H / 2 + 0.005, z, facing, mode: g.mode, color, near };
    }
    return { kind: 'box', x, y: top + BLOCK_H / 2 + 0.005, z, sx: BLOCK_W, sy: BLOCK_H, mode: g.mode, color, near };
  };
  /** The cell a press would punch or harvest now (its ripe label goes first), or null. */
  let aimedCell: { c: number; r: number } | null = null;
  const updateGhost = (): void => {
    const g = aim && room ? ghostAt(aim) : null;
    aimedCell = g?.mode === 'punch' ? g : null;
    // The line so far (before the blocks are placed): one pooled ghost per cell the hold passed.
    let used = 0;
    if (room && selected !== null && lineCell !== '') {
      const seed = isSeedId(selected);
      for (const [key, cell] of lineCells) {
        // A placed block grew the stack; a planted seed (FV5 row) put a plant in the cell.
        if (seed ? plantInCell(room, cell.c, cell.r) !== null : blockStack(room, cell.c, cell.r).length > cell.n) {
          lineCells.delete(key);
          continue;
        }
        if (g && g.c === cell.c && g.r === cell.r) continue;
        const problem = problemOf(cell.c, cell.r, standing());
        const lg = (lineGhosts[used] ??= new Ghost3d(h.parent));
        const plan: GhostPlan = { c: cell.c, r: cell.r, mode: problem === null ? 'place' : 'bad', problem, turn: false };
        lg.show(shapeOf(plan, inReach(me.pos, cell.c, cell.r, reach)));
        used++;
      }
    }
    for (let i = used; i < lineGhosts.length; i++) lineGhosts[i]!.hide();
    showSweep(g);
    if (!g || !room) {
      ghost.hide();
      tag.hide();
      return;
    }
    if (!ghost.group.visible) refreshReach();
    const near = inReach(me.pos, g.c, g.r, reach);
    const shape = shapeOf(g, near);
    ghost.show(shape);
    // The reason tag: PC on hover, touch while the finger is down (the ghost only exists then).
    const why = g.mode === 'bad' ? (REFUSAL_TAGS[g.problem ?? ''] ?? 'Cannot place') : g.mode === 'place' && !near ? 'Too far' : g.turn ? turnLabel(shape) : '';
    if (why && g.problem !== 'taken') {
      const cam = h.rayAt({ x: 0, y: 0 }).camera;
      tagV.set(shape.x, shape.y + (shape.kind === 'box' ? (shape.sy ?? BLOCK_H) / 2 : BLOCK_H / 2) + 0.12, shape.z).project(cam);
      const rc = h.canvas.getBoundingClientRect();
      tag.show(why, rc.left + ((tagV.x + 1) / 2) * rc.width, rc.top + ((1 - tagV.y) / 2) * rc.height, g.turn && near);
    } else tag.hide();
  };
  h.canvas.addEventListener('pointermove', (e) => {
    if (preciousOwn && preciousOwn.pointer === e.pointerId) {
      preciousOwn.at = { x: e.clientX, y: e.clientY };
      if (preciousAt(preciousOwn.at) !== preciousOwn.key) preciousOwn = null;
    }
    if (e.pointerType === 'mouse') aim = selected !== null ? { x: e.clientX, y: e.clientY } : null;
    else if (aim) aim = { x: e.clientX, y: e.clientY };
  });
  h.canvas.addEventListener('pointerdown', (e) => {
    aimTouch = e.pointerType !== 'mouse';
    aim = { x: e.clientX, y: e.clientY };
  });
  const aimEnd = (e: PointerEvent): void => {
    if (preciousOwn?.pointer === e.pointerId) preciousOwn = null;
    if (e.pointerType !== 'mouse') aim = null;
  };
  h.canvas.addEventListener('pointerup', aimEnd);
  h.canvas.addEventListener('pointercancel', aimEnd);
  h.canvas.addEventListener('pointerleave', () => (aim = null));

  function setRoom(next: Room): void {
    if (!room || room.id !== next.id) {
      preciousOwn = null;
      label.hide();
      undo.clear();
      waiting.length = 0;
      owed = null;
    }
    room = next;
    const now = Date.now();
    blocks.set(next, now);
    plants.set(next, now);
  }

  return {
    blocks,
    plants,
    setRoom,
    get selected(): string | null {
      return selected;
    },
    /** The hotbar picked a block or seed (null = put away). */
    select(id: string | null): boolean {
      if (selected !== id) toldAway = false;
      selected = id;
      if (id === null && aim && !aimTouch) aim = null;
      if (id !== null && room?.kind === 'lakeside') toast('No blocks or seeds by the lake.');
      return true;
    },
    /**
     * LR1 PICK UP (build mode): the top block under a screen point goes back to the bag WHOLE (no seed, no gems): common and rare only;
     * a precious block (ultra rare, legendary) says it can only be broken. True = a block was under the point (the tap is used).
     */
    pickUpAt(s: Screen): boolean {
      if (!room || room.kind === 'lakeside') return false;
      const at = cellAt(s);
      if (!at || at.on !== 'block') return false;
      const { c, r } = at;
      const top = blockInCell(room, c, r);
      void api.pickUpBlock(c, r).then((res) => {
        if (res.kind === 'placed') {
          if (top) blocks.breakFx(c, r, top.id, Math.max(0, blockStack(room ?? res.room, c, r).length - 1));
          setRoom(res.room);
          h.roomChanged(res.room);
          h.bagChanged();
          toast(top ? ['Back in your bag: ', { name: getBlockType(top.id).name, rank: getBlockType(top.id).rank }, '.'] : 'Back in your bag.');
        } else if (res.kind === 'refused') {
          if (res.problem === 'precious') toast('Precious blocks cannot be picked up. Hold to break (likely lost).');
          else if (res.problem === 'planted') toast('Harvest the plant first.');
        }
      });
      return true;
    },
    /** A press: a block or plant under it is hit at once and again while held. True = the press is ours. */
    press(s: Screen): boolean {
      const t = holdTargetAt(s);
      if (!t) return false;
      beginHit(t, s);
      return true;
    },
    move: slide,
    release(cancelled = false): void {
      letGo(cancelled);
    },
    /** A finger that had no press of ours (core/input.ts hold) lifted: a break hold stops punching. */
    holdEnd(): void {
      if (breaking && holdAt !== null) letGo(true);
    },
    /** The break hold aims again (after walking with the stick or keys). */
    holdSlide(s: Screen): void {
      if (breaking && holdAt !== null) slide(s);
    },
    /** The held block or seed does something at this point (it fits, or a block / plant is there): the tap is exact, no near-miss help. */
    handAt(s: Screen): boolean {
      if (!room || selected === null) return false;
      const at = cellAt(s);
      return at !== null && (at.on !== 'floor' || problemOf(at.c, at.r, standing()) === null);
    },
    /** A tap with a block or seed selected: place it, stack it or plant it. True = used (else the tap walks). */
    tap(s: Screen): boolean {
      if (breaking) return true; // a hold that broke never also places or walks (a lift that waited behind a long frame reads as a tap)
      // D7: a tap on a door, ball or campfire uses it (also with nothing in the hand).
      if (room && room.kind !== 'lakeside' && !h.busy()) {
        const t = cellAt(s);
        if (t && t.on === 'block' && roomTapToyAt(room, t.c, t.r) !== null && !stackTap(t.c, t.r)) {
          void useToy(t.c, t.r);
          return true;
        }
      }
      if (!room || selected === null || room.kind === 'lakeside') return false;
      const at = cellAt(s);
      if (!at) return false;
      const { c, r } = at;
      if (seedOnBlock(c, r)) {
        const why = problemOf(c, r, standing());
        if (why === null) void doBlock('place', c, r, selected);
        else refuse(why);
        return true;
      }
      if (blockInCell(room, c, r) || plantInCell(room, c, r)) {
        if (!stackTap(c, r)) return false;
        void doBlock('place', c, r, selected);
        return true;
      }
      const problem = problemOf(c, r, standing());
      if (problem === null) {
        void doBlock('place', c, r, selected);
        return true;
      }
      // Nothing in the hand goes in this room: said once per pick, and the tap still walks.
      if (problem === 'no_soil' || problem === 'not_here') {
        if (!toldAway) refuse(problem);
        toldAway = true;
        return false;
      }
      if (REFUSALS[problem] && !['wrong_room', 'empty', 'not_buildable', 'taken'].includes(problem)) {
        refuse(problem);
        return true;
      }
      return false;
    },
    /**
     * Holding still ON A BLOCK with a BLOCK selected breaks it like the fist (owner 1 Jan); a short tap still places on it.
     * Holding still on the floor with a BLOCK selected places a line of blocks along the cells the pointer passes. FV5 HOLD TO PLANT: with
     * a SEED it plants a row (soil cells and free block tops it passes), but only when the first held cell takes the seed: anywhere else
     * the hold still walks. FV6: a still hold on a plant the press did not take shows its field card. True = used.
     */
    holdPlace(s: Screen): boolean {
      if (!room || room.kind === 'lakeside') return false;
      if (breaking) {
        slide(s);
        return true;
      }
      if (lineCell === '' && selected !== null && !isSeedId(selected)) {
        const b = cellAt(s);
        if (b?.on === 'block' && blockInCell(room, b.c, b.r)) {
          breaking = true;
          const t = holdTargetAt(s);
          if (t) {
            beginHit(t, s);
            return true;
          }
          breaking = false;
        }
      }
      if (lineCell === '' && (selected === null || !isSeedId(selected))) {
        const p = cellAt(s);
        if (p?.on === 'plant') {
          if (cardKey !== `${p.c},${p.r}`) showFieldCard(p.c, p.r);
          return true;
        }
      }
      if (selected === null) return false;
      const seed = isSeedId(selected);
      const at = cellAt(s);
      if (!at) return lineCell !== '';
      const fits = at.on === 'floor' || (seed && at.on === 'block' && seedOnBlock(at.c, at.r));
      if (!fits) return lineCell !== '';
      if (lineCell === '' && seed && problemOf(at.c, at.r, standing()) !== null) return false;
      const key = `${at.c},${at.r}`;
      if (lineCell === '') {
        hold.start({ kind: 'line', c: at.c, r: at.r });
        lineCells.clear();
      } else if (key !== lineCell) hold.push([{ c: at.c, r: at.r }]);
      if (key !== lineCell && lineCells.size < 40) lineCells.set(key, { c: at.c, r: at.r, n: blockStack(room, at.c, at.r).length });
      lineCell = key;
      return true;
    },
    /** A press ended (any): the next hold starts a new line. */
    pressEnded(): void {
      if (breaking && holdAt !== null) letGo(true);
      breaking = false;
      cardKey = '';
      undo.close();
      lineCell = '';
      lineCells.clear();
    },
    update(dt: number, t: number): void {
      // Walking or turning the camera can move the block away from a still finger.
      if (preciousOwn && preciousAt(preciousOwn.at) !== preciousOwn.key) preciousOwn = null;
      hold.tick();
      if (room) {
        const fc = cellOf(me.pos);
        const k = `${room.id}:${fc.c},${fc.r}`;
        if (k !== stepAt) {
          stepAt = k;
          const note = roomSongNote(room, fc.c, fc.r);
          if (note !== null) {
            audio3d.toy('song', note);
            blocks.settle(fc.c, fc.r);
          }
        }
      }
      updateGhost();
      if (label.key !== null && labelAt && room) {
        const cam = h.rayAt({ x: 0, y: 0 }).camera;
        labelV.set(labelAt.c + 0.5, cellTop(room, labelAt.c, labelAt.r) + 0.25, labelAt.r + 0.5).project(cam);
        const rc = h.canvas.getBoundingClientRect();
        label.place(rc.left + ((labelV.x + 1) / 2) * rc.width, rc.top + ((1 - labelV.y) / 2) * rc.height, performance.now());
      }
      const now = Date.now();
      blocks.update(dt, now);
      beam.update(dt);
      audio3d.campfire(blocks.fireCells(), me.c.root.position.x, me.c.root.position.z); // D19: crackle loop by distance
      plants.camera = h.rayAt({ x: 0, y: 0 }).camera;
      plants.still = prefersReducedMotion();
      plants.brush(me.c.root.position.x, me.c.root.position.z, aimedCell); // D18 H2: plants lean as you walk past
      plants.update(dt, t, now);
      plantMarks.frame(plants.growSpots(), { x: me.c.root.position.x, z: me.c.root.position.z }, now, room?.kind === 'cellar');
    },
    /** FV5 SEED POUCH: the avatar stands on a soil cell of the farm (food crops grow there). */
    onField(): boolean {
      if (!room || room.kind !== 'farm') return false;
      const { c, r } = cellOf(me.pos);
      return isSoil(room, c, r);
    },
    /** For the e2e hook and the stats line. */
    stats: () => ({ ...blocks.stats(), plants: plants.count(), selected }),
  };
}

export type BlockPlay3d = ReturnType<typeof setupBlockPlay3d>;
