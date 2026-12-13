// MENU TALKS BACK (FG1, docs/RESEARCH-FIVE-GAMES-7DEC.md): now and then a guest who sits down says something about the MENU as a whole:
// a varied board or a thin one (owner 13 Dec: no price setting, so the dear / cheap remarks are gone). Words only: no money, rate or order
// changes. Pure: the rng is passed in. The tavern step passes menuTalkRng(guestId), NOT its own stream, so every other roll of a seeded
// run stays what it was.

import { MENU_TALK_THIN, MENU_TALK_VARIED } from './config/menuTalk.ts';
import { menuBreadth } from './houseBonus.ts';
import { maybeSay, talkChance, type CustomerKind, type NpcMoment } from './npcTalk.ts';
import { seededRng } from './rng.ts';
import type { MenuOffer } from './tavern.ts';
import type { Rng } from './types.ts';

export type MenuTalkMoment = Extract<NpcMoment, 'menu_varied' | 'menu_thin'>;

/** What there is to say about a menu (what guests can order now). Empty: nothing, or no menu at all (the no_menu lines have that). */
export function menuTalkCases(offers: readonly Pick<MenuOffer, 'id' | 'price' | 'baseValue'>[]): MenuTalkMoment[] {
  if (offers.length === 0) return [];
  const cases: MenuTalkMoment[] = [];
  const breadth = menuBreadth(offers.map((o) => o.id));
  if (breadth >= MENU_TALK_VARIED) cases.push('menu_varied');
  if (breadth <= MENU_TALK_THIN) cases.push('menu_thin');
  return cases;
}

/**
 * Maybe a remark about the menu: rolls TALK_CHANCE.menu for this kind of guest, picks one of the cases that are true, then a line (never
 * the last one of that case). Null = the guest says nothing.
 */
export function menuRemark(
  lastLines: Readonly<Partial<Record<NpcMoment, number>>>,
  offers: readonly Pick<MenuOffer, 'id' | 'price' | 'baseValue'>[],
  kind: CustomerKind,
  rng: Rng,
): { moment: MenuTalkMoment; text: string; lastLines: Partial<Record<NpcMoment, number>> } | null {
  const cases = menuTalkCases(offers);
  if (cases.length === 0 || rng() >= talkChance('menu', kind)) return null;
  const moment = cases[Math.floor(rng() * cases.length) % cases.length]!;
  const said = maybeSay(lastLines, moment, 1, rng);
  return said ? { moment, ...said } : null;
}

/** The guest's own small random stream for the menu remark (by guest id; its own salt). */
export function menuTalkRng(guestId: number): Rng {
  return seededRng(Math.imul(guestId, 0x9e3779b1) ^ 0x4d454e55);
}
