// The ONE place the 3D HUD picks its icons (PLAN-3D-UI): a HUD role -> an icon name. pixelIcon(name) draws the PNG of that name in
// client/src/assets/ui/icons/ when there is one (the artist's art wins), else the code map. A new icon = a PNG, or one line here.
import type { IconName } from '../../ui/pixelIcons.ts';

export const HUD_ICON = {
  worlds: 'worlds',
  shop: 'catalog',
  build: 'build',
  menu: 'more',
  bag: 'bag',
  quests: 'quest',
  skills: 'skills',
  book: 'journal',
  glass: 'glass',
  packs: 'packs',
  workshop: 'workshop',
  avatar: 'avatar',
  // D24 EI-U1: the Wardrobe Menu tile (owned pieces, saved outfits, sets).
  wardrobe: 'hat',
  firstSteps: 'firststeps',
  account: 'account',
  settings: 'settings',
  gems: 'payGem',
  gold: 'gold',
  lantern: 'lantern',
  open: 'sign_open',
  shut: 'sign_shut',
  crypt: 'dungeon',
  potion: 'run_potion',
  food: 'run_food',
  leave: 'run_leave',
  room: 'house',
  rooms: 'key',
  // K1 slice 5: the commission board's Menu tile (the artist may draw a notice-board PNG named 'board' later).
  commissions: 'board',
  // TRADE WINDOW (debug ?tradetest only for now): the Menu tile of the test trade.
  trade: 'coins',
  // HUD CUT (owner 2 Dec): the emote wheel's Menu tile (the round emote button left the right column).
  emotes: 'smile',
  // EV3-1 MIDWINTER LIGHTS: the event card's Menu tile (shown only while the festival runs).
  midwinter: 'midwinter', // the pine bough: a lantern on the HUD means open or closed (28 Dec)
  // GP3-1 TRY NEXT: the card's Menu tile.
  tryNext: 'firststeps',
  // WG8 POND STOCKING: the Pond card's Menu tile.
  pond: 'fish',
  // I4 PHOTO MODE: the Menu tile (a camera, art-src/ui-icons/r10-tools.mjs).
  photo: 'camera',
  // ONLINE: the 'Go online' / 'Online' Menu tile. LS4 (live smoke 8 Dec): it had the Avatar tile's shirt; now a speech bubble (meet others).
  online: 'chat',
} as const satisfies Record<string, IconName>;

export type HudIcon = keyof typeof HUD_ICON;
