// THE RUN-DOWN TAVERN (SAVE 92, owner 30 Dec): a new tavern starts a bit run down and the player mends it with his own materials. Pure.
// Room.worn = the jobs still to do in that room. Absent = whole: every room from before, so nobody's tavern is ever made worse.
// One job at a time, in any order, no timers, and the tavern works all the while.
import data from '../data/restore.json';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import type { Room } from './room.ts';
import type { MaterialId } from './types.ts';
import type { RestoreId } from './wornSpots.ts';

export interface RestoreJob {
  id: RestoreId;
  /** The words on the button and in the list. */
  do: string;
  /** The line after it. */
  done: string;
  cost: Partial<Record<MaterialId, number>>;
}
interface RestoreRoom { gift: string[]; giftLine: string; jobs: RestoreJob[] }
const ROOMS = data.rooms as unknown as Partial<Record<Room['kind'], RestoreRoom>>;

/** Every job a new room of this kind starts with. */
export const restoreJobs = (kind: Room['kind']): readonly RestoreJob[] => ROOMS[kind]?.jobs ?? [];
export const restoreGiftLine = (kind: Room['kind']): string => ROOMS[kind]?.giftLine ?? '';

/** A new room with its worn spots. */
export function wearRoom(room: Room): Room {
  const jobs = restoreJobs(room.kind);
  return jobs.length ? { ...room, worn: jobs.map((j) => j.id) } : room;
}

/** The jobs still to do in this room, in the order of the list. */
export function wornJobs(room: Pick<Room, 'kind' | 'worn'>): RestoreJob[] {
  return room.worn ? restoreJobs(room.kind).filter((j) => room.worn!.includes(j.id)) : [];
}

/** What is still missing for a job (material -> how many), {} = it can be done now. */
export function restoreMissing(state: Pick<GameState, 'player'>, job: RestoreJob): Partial<Record<MaterialId, number>> {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of Object.entries(job.cost) as [MaterialId, number][]) {
    const short = n - (state.player.materials[id] ?? 0);
    if (short > 0) out[id] = short;
  }
  return out;
}

/** Mends one spot of the room the player stands in: the materials leave the bag, the last job of a room gives its gift. Null = refused. */
export function restoreSpot(state: GameState, id: string, at: number): { state: GameState; job: RestoreJob; last: boolean } | null {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || state.run) return null;
  const jobs = wornJobs(room);
  const job = jobs.find((j) => j.id === id);
  if (!job) return null;
  const last = jobs.length === 1;
  const materials = Object.fromEntries(Object.entries(job.cost).map(([m, n]) => [m, -n]));
  const gift = last ? (ROOMS[room.kind]?.gift ?? []) : [];
  const paid = Object.keys(materials).length || gift.length
    ? applyChange(state, { reason: 'restore', ...(Object.keys(materials).length ? { materials } : {}), ...(gift.length ? { addFurniture: [...gift] } : {}), note: job.id }, at)
    : state;
  if (!paid) return null;
  const { worn: _worn, ...whole } = room;
  const next: Room = last ? whole : { ...room, worn: room.worn!.filter((w) => w !== id) };
  return { state: { ...paid, rooms: paid.rooms.map((r) => (r.id === room.id ? next : r)) }, job, last };
}
