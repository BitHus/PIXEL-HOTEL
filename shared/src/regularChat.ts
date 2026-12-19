// IDEAS B4 REGULARS KNOW EACH OTHER (coder 19 Dec C, words only): two regulars in the tavern at the same time, both seated and already
// served (eating), trade one short opener and one reply by name, once per visit each (Guest.chatted, runtime, no SAVE bump). Calm: never
// on a busy moment (REGULAR_HINT_MIN_WAITING table orders waiting), never while the player is away or the tavern is still learning
// (guests.ts checks those). No money, no renown, no rng: the pair's visit counts pick the lines.
import data from '../data/regularRemarks.json';
import { REGULAR_HINT_MIN_WAITING } from './config.ts';
import { regularOf } from './regulars.ts';
import type { Guest } from './tavern.ts';

const CHATS = (data as unknown as { chat: [string, string][] }).chat;

type ChatGuest = Pick<Guest, 'id' | 'phase' | 'order' | 'regular' | 'seated' | 'kind2' | 'chatted'>;

/** How a regular calls another: the first name ('Hob'); a name that starts with 'Old' keeps the next word too ('Old Gorran'). */
export function callName(fullName: string): string {
  const words = fullName.trim().split(/\s+/);
  if (words.length > 1 && words[0] === 'Old') return `${words[0]} ${words[1]}`;
  return words[0] ?? fullName;
}

/** The opener (said by A to B) and the reply (B to A) for a pair; `pick` (the pair's visit counts) chooses the lines. */
export function chatLines(nameA: string, nameB: string, pick: number): { a: string; b: string } {
  const pair = CHATS[Math.abs(Math.floor(pick)) % CHATS.length] ?? ['', ''];
  return { a: pair[0].replace(/\{name\}/g, callName(nameB)), b: pair[1].replace(/\{name\}/g, callName(nameA)) };
}

/**
 * The chat to start now, or null: the two lowest-id regulars (stable order) that are seated, eating (served) and have not chatted this
 * visit, while fewer than REGULAR_HINT_MIN_WAITING table guests wait on an order. A opens, B replies.
 */
export function regularChat(guests: readonly ChatGuest[], visitsOf: (regularId: string) => number): { aId: number; bId: number; a: string; b: string } | null {
  const waiting = guests.filter((g) => g.phase === 'order' && g.order && g.kind2 !== 'bar').length;
  if (waiting >= REGULAR_HINT_MIN_WAITING) return null;
  const free = guests.filter((g) => g.regular && g.phase === 'eat' && g.seated && g.chatted !== true && regularOf(g.regular)).sort((p, q) => p.id - q.id);
  const [ga, gb] = free;
  if (!ga?.regular || !gb?.regular || ga.regular === gb.regular) return null;
  const ra = regularOf(ga.regular)!;
  const rb = regularOf(gb.regular)!;
  const lines = chatLines(ra.name, rb.name, visitsOf(ga.regular) + visitsOf(gb.regular));
  return { aId: ga.id, bId: gb.id, ...lines };
}
