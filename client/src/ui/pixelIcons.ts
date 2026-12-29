// Small pixel-art UI icons drawn in code (placeholders, original). Each icon is a pixel map:
// one string per row, one character per pixel, '.' = empty. Rendered as a crisp inline SVG.

import { PALETTE } from '@pixel-hotel/shared';
import { MEDIEVAL_ICONS } from './pixelIconsMedieval.ts';
import { CURRENCY_ICONS } from './pixelIconsCurrency.ts';
import { UI_ICONS } from './pixelIconsUi.ts';
import { sharpenSvg } from './smoothIcons.ts';
import { gemCrystalUrl } from './gemCrystal.ts';
import keyUrl from '../assets/sprites/icons/key.png?url';

// PixelLab 32 x 32 icons (docs/PLAN-PIXELLAB-ART.md, owner 19 Nov): client/src/assets/ui/icons/<icon name>.png wins over the code map of the same name.
const ART_URLS = import.meta.glob('../assets/ui/icons/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
// 26 Dec: ui/pixel/icons wins over ui/icons (names the 3D bake list still writes at 64 px: the tools and two run actions). All made by
// art-src/ui-icons/knoppen-26dec/build.py: 32 px, Endesga 32, one dark rim, like every bag picture.
const PIXEL_URLS = import.meta.glob('../assets/ui/pixel/icons/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const ART: Record<string, string> = { key: keyUrl };
for (const [path, url] of [...Object.entries(ART_URLS), ...Object.entries(PIXEL_URLS)]) ART[path.slice(path.lastIndexOf('/') + 1, -4)] = url;
const currencyGems = ['gem-small', 'payGem', 'gem', 'gems'];
for (const name of currencyGems) ART[name] = gemCrystalUrl();
/** Drawn without pixelation: the gem (owner: perfect as it is), the large surprise chest, and the bag: pixel art on its own 50 px grid, shipped
 *  4x (200 px), because a 50 px picture has no whole-pixel size near 32 on most screens. */
const RENDERED: ReadonlySet<string> = new Set([...currencyGems, 'surprise_chest_gold', 'bag']);

type PixelMap = { rows: string[]; colors: Record<string, string> };

const O = PALETTE[6]; // dark warm outline

const BASE_ICONS = {
  // The Snowball button on the square (snow3d.ts): a packed ball, light from the top left.
  snowball: {
    rows: [
      '...oooooo...',
      '..owwwwsso..',
      '.owwwwwwsso.',
      'owwwwwwwwsso',
      'owwswwwwwsso',
      'owwwwwwwwsso',
      'owwwwwswwsbo',
      'owwwwwwwssbo',
      'oswwwwwsssbo',
      '.osssssssbo.',
      '..obbbbbbo..',
      '...oooooo...',
    ],
    colors: { o: O, w: PALETTE[19], s: PALETTE[20], b: PALETTE[21] },
  },
  bag: {
    rows: [
      '....oooo....',
      '...occcco...',
      '...o....o...',
      '..oooooooo..',
      '.obbbbbbbbo.',
      'oabbbbbbbbao',
      'oaaaaddaaaao',
      'oaaaaddaaaao',
      'oaaaaaaaaaao',
      'oaaaaaaaaaao',
      '.occcccccco.',
      '..oooooooo..',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[3], c: PALETTE[5], d: PALETTE[10] },
  },
  avatar: {
    rows: [
      '....oooo....',
      '...occcco...',
      '..occcccco..',
      '..obbbbbbo..',
      '..obbbbbbo..',
      '...obbbbo...',
      '....oooo....',
      '..oooooooo..',
      '.oaaaaaaaao.',
      'oaaaaaaaaaao',
      'oaaaaaaaaaao',
      'oooooooooooo',
    ],
    colors: { o: O, a: PALETTE[7], b: PALETTE[30], c: PALETTE[5] },
  },
  chat: {
    rows: [
      '............',
      '.oooooooooo.',
      'obbbbbbbbbbo',
      'obbbbbbbbbbo',
      'obbcbbcbbcbo',
      'obbbbbbbbbbo',
      'obbbbbbbbbbo',
      '.ooobbooooo.',
      '...obo......',
      '...oo.......',
      '............',
      '............',
    ],
    colors: { o: O, b: PALETTE[2], c: O },
  },
  gear: {
    rows: [
      '....oooo....',
      '..o.oaao.o..',
      '.oaooaaooao.',
      '..oaaaaaao..',
      '.ooaaooaaoo.',
      'oaaaobboaaao',
      'oaaaobboaaao',
      '.ooaaooaaoo.',
      '..oaaaaaao..',
      '.oaooaaooao.',
      '..o.oaao.o..',
      '....oooo....',
    ],
    colors: { o: O, a: PALETTE[20], b: PALETTE[22] },
  },
  coin: {
    rows: [
      '..oooooo..',
      '.obbbbbao.',
      'obbaaaabao',
      'obaabbaaao',
      'obaabbaaao',
      'obaabbaaao',
      'obaabbaaao',
      'obbaaaaaao',
      '.oaaaaaao.',
      '..oooooo..',
    ],
    colors: { o: O, a: PALETTE[10], b: PALETTE[11] },
  },
  chair: {
    rows: [
      '..oooooo....',
      '..obbbbo....',
      '..oaaaao....',
      '..oaaaao....',
      '..oaaaao....',
      '..oaaaao....',
      '..oooooooo..',
      '..obbbbbbo..',
      '..oaaaaaao..',
      '..oooooooo..',
      '..oa....ao..',
      '..oo....oo..',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[3] },
  },
  wood: {
    rows: [
      '............',
      '............',
      '..ooooooooo.',
      '.obaaaaaaaco',
      '.obaaaaaaaco',
      '..ooooooooo.',
      '.ooooooooo..',
      'obaaaaaaaco.',
      'obaaaaaaaco.',
      '.ooooooooo..',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[3], c: PALETTE[2] },
  },
  hammer: {
    rows: [
      '..oooooo....',
      '.obbbbbbo...',
      '.oaaaaaaao..',
      '..oooaoooo..',
      '....oco.....',
      '....oco.....',
      '....oco.....',
      '....oco.....',
      '....oco.....',
      '....oco.....',
      '....oco.....',
      '....ooo.....',
    ],
    colors: { o: O, a: PALETTE[21], b: PALETTE[20], c: PALETTE[4] },
  },
  sort: {
    rows: [
      '..o.........',
      '.oao..oooooo',
      'oaaao.oaaaao',
      '..a...oooooo',
      '..a.........',
      '..a...oooo..',
      '..a...oaao..',
      '..a...oooo..',
      'oaaao.......',
      '.oao..oo....',
      '..o...oo....',
      '............',
    ],
    colors: { o: O, a: PALETTE[2] },
  },
  stack: {
    rows: [
      '............',
      '...oooooo...',
      '...oaaaao...',
      '...oooooo...',
      '..oooooooo..',
      '..oaaaaaao..',
      '..oooooooo..',
      '.oooooooooo.',
      '.oaaaaaaaao.',
      '.oooooooooo.',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[2] },
  },
  big_smile: {
    rows: [
      '...oooooo...',
      '..oyyyyyyo..',
      '.oyyyyyyyyo.',
      'oyyyyyyyyyyo',
      'oyyoyyyyoyyo',
      'oyyoyyyyoyyo',
      'oyyyyyyyyyyo',
      'oyoyyyyyyoyo',
      'oyymmmmmmyyo',
      '.oyyyyyyyyo.',
      '..oyyyyyyo..',
      '...oooooo...',
    ],
    colors: { o: O, y: PALETTE[11], m: PALETTE[7] },
  },
  smile: {
    rows: [
      '...oooooo...',
      '..oyyyyyyo..',
      '.oyyyyyyyyo.',
      'oyyyyyyyyyyo',
      'oyyoyyyyoyyo',
      'oyyoyyyyoyyo',
      'oyyyyyyyyyyo',
      'oyyoyyyyoyyo',
      'oyyyooooyyyo',
      '.oyyyyyyyyo.',
      '..oyyyyyyo..',
      '...oooooo...',
    ],
    colors: { o: O, y: PALETTE[11], m: PALETTE[7] },
  },
  shrug: {
    rows: [
      '...oooooo...',
      '..oyyyyyyo..',
      '.oyyyyyyyyo.',
      'oyyyyyyyyyyo',
      'oyyoyyyyoyyo',
      'oyyoyyyyoyyo',
      'oyyyyyyyyyyo',
      'oyyyyyyyyyyo',
      'oyyoooooyyyo',
      '.oyyyyyyyyo.',
      '..oyyyyyyo..',
      '...oooooo...',
    ],
    colors: { o: O, y: PALETTE[11], m: PALETTE[7] },
  },
  frown: {
    rows: [
      '...oooooo...',
      '..oyyyyyyo..',
      '.oyyyyyyyyo.',
      'oyyyyyyyyyyo',
      'oyyoyyyyoyyo',
      'oyyoyyyyoyyo',
      'oyyyyyyyyyyo',
      'oyyyooooyyyo',
      'oyyoyyyyoyyo',
      '.oyyyyyyyyo.',
      '..oyyyyyyo..',
      '...oooooo...',
    ],
    colors: { o: O, y: PALETTE[11], m: PALETTE[7] },
  },
  book: {
    rows: [
      '............',
      '.oooooooooo.',
      '.oaaaaaaaco.',
      '.oabbbbbaco.',
      '.oaaaaaaaco.',
      '.oabbbbbaco.',
      '.oaaaaaaaco.',
      '.oaddddaaco.',
      '.oaaaaaaaco.',
      '.oaaaaaaaco.',
      '.oooooooooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[7], b: PALETTE[10], c: PALETTE[2], d: PALETTE[3] },
  },
  journal: {
    rows: [
      '............',
      '.ooooo.ooooo',
      'oaaaaaoaaaao',
      'oabbbaoabbao',
      'oaaaaaoaaaao',
      'oabbbaoabbao',
      'oaaaaaoaadao',
      'oabbbaoaadao',
      'oaaaaaoaadao',
      'occcccocccdo',
      '.ooooo.oooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[2], b: PALETTE[4], c: PALETTE[27], d: PALETTE[8] },
  },
  house: {
    rows: [
      '.....oo.....',
      '....oaao....',
      '...oaaaao...',
      '..oaaaaaao..',
      '.oaaaaaaaao.',
      'oooooooooooo',
      '.obbbbbbbbo.',
      '.obccbbddbo.',
      '.obccbbddbo.',
      '.obbbbbddbo.',
      '.obbbbbddbo.',
      '.oooooooooo.',
    ],
    colors: { o: O, a: PALETTE[0], b: PALETTE[3], c: PALETTE[10], d: PALETTE[5] },
  },
  quest: {
    rows: [
      '.oooooooooo.',
      'oaaaaaaaaaao',
      '.obbbccbbbo.',
      '.obbbccbbbo.',
      '.obbbccbbbo.',
      '.obbbccbbbo.',
      '.obbbbbbbbo.',
      '.obbbccbbbo.',
      '.obbbbbbbbo.',
      'oaaaaaaaaaao',
      '.oooooooooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[2], c: PALETTE[7] },
  },
  dungeon: {
    rows: [
      '...oooooo...',
      '..oaaaaaao..',
      '.oaaoooaaao.',
      '.oaobbbbaao.',
      'oaobccccbaao',
      'oaobcddcbaao',
      'oaobcddcbaao',
      'oaobccccbaao',
      'oaobbbbbbaao',
      'oaaoooooaaao',
      'oaaaaaaaaaao',
      'oooooooooooo',
    ],
    colors: { o: O, a: PALETTE[22], b: PALETTE[24], c: PALETTE[25], d: PALETTE[9] },
  },
  workshop: {
    rows: [
      '............',
      '.oooooooo...',
      'oaaaaaaaaoo.',
      'obbbbbbbbbbo',
      '.oobbbbbbooo',
      '...obbbbo...',
      '...obbbbo...',
      '..oobbbboo..',
      '.occcccccco.',
      '.occcccccco.',
      '.oooooooooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[20], b: PALETTE[22], c: PALETTE[5] },
  },
  sword: {
    rows: [
      '..........oo',
      '.........oao',
      '........oao.',
      '.......oao..',
      '......oao...',
      '.....oao....',
      '.oo.oao.....',
      '.obooo......',
      '..obo.......',
      '.ocobo......',
      'occo.oo.....',
      'oo..........',
    ],
    colors: { o: O, a: PALETTE[20], b: PALETTE[10], c: PALETTE[5] },
  },
  armor: {
    rows: [
      '.oo......oo.',
      'oaao....oaao',
      'oaaaooooaaao',
      'oaaaaaaaaaao',
      '.oaaabbaaao.',
      '..oaaabaao..',
      '..oaaaaaao..',
      '..occcccco..',
      '..oaaaaaao..',
      '..oaaaaaao..',
      '...oooooo...',
      '............',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[5], c: PALETTE[6] },
  },
  potion: {
    rows: [
      '....oooo....',
      '....obbo....',
      '.....oo.....',
      '....oaao....',
      '...oaaaao...',
      '..occcccco..',
      '.occdccccco.',
      '.occcccccco.',
      '.occcccccco.',
      '..occcccco..',
      '...oooooo...',
      '............',
    ],
    colors: { o: O, a: PALETTE[20], b: PALETTE[5], c: PALETTE[8], d: PALETTE[19] },
  },
  // Step 9b: the Map button (a folded map), the farm (a sprout), the cooking pot and the lunch box.
  map: {
    rows: [
      '............',
      '.oooo.oooo..',
      'oaaabobbbbo.',
      'oaacbobdbbbo',
      'oaaabobbdbbo',
      'oacaabobbbbo',
      'oaaacbobbdbo',
      'oaaaabobbbbo',
      'oaacabobdbbo',
      'oaaaabobbbbo',
      '.oooo.ooooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[2], b: PALETTE[3], c: PALETTE[8], d: PALETTE[13] },
  },
  sprout: {
    rows: [
      '............',
      '..oo....oo..',
      '.obbo..obbo.',
      '.obbbooabbo.',
      '..obbbabbo..',
      '...ooaaoo...',
      '.....aa.....',
      '..oooaaooo..',
      '.occcccccco.',
      'ocdcccdcccco',
      'occcdcccdcco',
      '.oooooooooo.',
    ],
    colors: { o: O, a: PALETTE[13], b: PALETTE[12], c: PALETTE[5], d: PALETTE[4] },
  },
  pot: {
    rows: [
      '...d...d....',
      '....d...d...',
      '...d...d....',
      '.oooooooooo.',
      'oaccccccccao',
      '.obbbbbbbbo.',
      'obbbbbbbbbbo',
      'obbbbbbbbbbo',
      '.obbbbbbbbo.',
      '..oooooooo..',
      '...e....e...',
      '..oeo..oeo..',
    ],
    colors: { o: O, a: PALETTE[22], b: PALETTE[24], c: PALETTE[1], d: PALETTE[20], e: PALETTE[9] },
  },
  food: {
    rows: [
      '............',
      '....o..o....',
      '...o..o.....',
      '....o..o....',
      '............',
      'oooooooooooo',
      'obbccbbbccbo',
      '.oaaaaaaaao.',
      '.oaaaaaaaao.',
      '..oaaaaaao..',
      '...oooooo...',
      '............',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[1], c: PALETTE[9] },
  },
  lantern: {
    rows: [
      '....oooo....',
      '...o....o...',
      '..oooooooo..',
      '..oaaaaaao..',
      '.oabbbbbbao.',
      '.oabccccbao.',
      '.oabccccbao.',
      '.oabbccbbao.',
      '.oabbbbbbao.',
      '..oaaaaaao..',
      '..oooooooo..',
      '............',
    ],
    colors: { o: O, a: PALETTE[25], b: PALETTE[9], c: PALETTE[11] },
  },
  star: {
    rows: [
      '............',
      '.....oo.....',
      '.....oao....',
      '....oaaao...',
      'ooooaaaaoooo',
      '.oaaaabaaao.',
      '..oaabbaao..',
      '...oaabao...',
      '..oaaoaaao..',
      '..oao..oaao.',
      '..oo....ooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[10], b: PALETTE[11] },
  },
  zzz: {
    rows: [
      '............',
      '.oooooo.....',
      '.oaaaao.....',
      '....oao.....',
      '...oao..oooo',
      '..oaaaao.oao',
      '.........oao',
      '........oao.',
      '......oooaoo',
      '......oaaaao',
      '......oooooo',
      '............',
    ],
    colors: { o: O, a: PALETTE[19] },
  },
  heart: {
    rows: [
      '............',
      '.ooo...ooo..',
      'oaabo.oaaao.',
      'oabaaoaaaao.',
      'oaaaaaaaaao.',
      'oaaaaaaaaao.',
      '.oaaaaaaao..',
      '..oaaaaao...',
      '...oaaao....',
      '....oao.....',
      '.....o......',
      '............',
    ],
    colors: { o: O, a: PALETTE[8], b: PALETTE[19] },
  },
  look: {
    rows: [
      '............',
      '............',
      '...oooooo...',
      '.ooaaaaaaoo.',
      'oaaabbbbaaao',
      'oaabbooobbao',
      'oaabbooobbao',
      'oaaabbbbaaao',
      '.ooaaaaaaoo.',
      '...oooooo...',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[26], b: PALETTE[10] },
  },
  more: {
    rows: [
      '............',
      '.oooo..oooo.',
      '.oaao..oaao.',
      '.oaao..oaao.',
      '.oooo..oooo.',
      '............',
      '............',
      '.oooo..oooo.',
      '.oaao..oaao.',
      '.oaao..oaao.',
      '.oooo..oooo.',
      '............',
    ],
    colors: { o: O, a: PALETTE[10] },
  },
  hair: {
    rows: [
      '............',
      '...oooooo...',
      '..oaaaaaao..',
      '.oaaaaaaaao.',
      '.oaaaaaaaao.',
      '.oaabbbbaao.',
      '.oabbbbbbao.',
      '.oabbbbbbao.',
      '..obbbbbbo..',
      '..obbbbbbo..',
      '...oooooo...',
      '............',
    ],
    colors: { o: O, a: PALETTE[5], b: PALETTE[3] },
  },
  shirt: {
    rows: [
      '............',
      '..ooo..ooo..',
      '.oaaaooaaao.',
      'oaaaaaaaaaao',
      'oaaaaaaaaaao',
      '.ooaaaaaaoo.',
      '..oaaaaaao..',
      '..oaaaaaao..',
      '..oaaaaaao..',
      '..oaaaaaao..',
      '..oooooooo..',
      '............',
    ],
    colors: { o: O, a: PALETTE[7] },
  },
  trousers: {
    rows: [
      '..oooooooo..',
      '..obbbbbbo..',
      '..oaaaaaao..',
      '..oaaaaaao..',
      '..oaaooaao..',
      '..oao..oao..',
      '..oao..oao..',
      '..oao..oao..',
      '..oao..oao..',
      '..oao..oao..',
      '..ooo..ooo..',
      '............',
    ],
    colors: { o: O, a: PALETTE[23], b: PALETTE[4] },
  },
  fish: {
    rows: [
      '............',
      '............',
      '....oooo..o.',
      '..ooaaaaoooo',
      '.oaaaaaaaaao',
      'oabaaaaaaaao',
      '.oaaaaaaaaao',
      '..ooccccoooo',
      '....oooo..o.',
      '............',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[17], b: PALETTE[19], c: PALETTE[20] },
  },
  axe: {
    rows: [
      '............',
      '...ooooo....',
      '..oaaaaao...',
      '..oabbbaao..',
      '..oaaaaoco..',
      '...ooooco...',
      '......oco...',
      '......oco...',
      '......oco...',
      '......oco...',
      '......ooo...',
      '............',
    ],
    colors: { o: O, a: PALETTE[21], b: PALETTE[20], c: PALETTE[4] },
  },
  rod: {
    rows: [
      '........ooo.',
      '......oooco.',
      '.....oco.co.',
      '....oco...o.',
      '...oco....o.',
      '..oco.....r.',
      '.oco.....rrr',
      'oco......rrr',
      'oao.......r.',
      'ooo.........',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[5], c: PALETTE[4], r: PALETTE[8] },
  },
  hat: {
    rows: [
      '............',
      '....oooo....',
      '...oaaaao...',
      '...oabbao...',
      '..oaaaaaao..',
      '..oaaaaaao..',
      'oooooooooooo',
      'occcccccccco',
      '.oooooooooo.',
      '............',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[13], b: PALETTE[12], c: PALETTE[10] },
  },
  shoe: {
    rows: [
      '............',
      '............',
      '..oooo......',
      '..oaao......',
      '..oaao......',
      '..oaaoooo...',
      '..oaaaaaaoo.',
      '..oaaaaaaaao',
      '..obbbbbbbbo',
      '..oooooooooo',
      '............',
      '............',
    ],
    colors: { o: O, a: PALETTE[4], b: PALETTE[5] },
  },
} satisfies Record<string, PixelMap>;

// UIR-11: the Skills button icon (a figure on a three-step podium), staged in art-src/staging/icons/skills-icon-map.txt.
const SKILLS_ICON = {
  skills: {
    rows: [
      '................',
      '......oooo......',
      '.....obbbao.....',
      '.....obbaao.....',
      '.....oaaaco.....',
      '......oooo......',
      '.......dd.......',
      '..dddddddddddd..',
      '..d....dd....d..',
      '.oooo.oooo.oooo.',
      '.offo.offo.offo.',
      '.oeeo.oeeo.oeeo.',
      '.oggo.oggo.oggo.',
      '.oooo.oooo.oooo.',
      '................',
      '................',
    ],
    colors: { o: O, a: PALETTE[10], b: PALETTE[11], c: PALETTE[9], d: PALETTE[4], e: PALETTE[21], f: PALETTE[20], g: PALETTE[22] },
  },
} satisfies Record<string, PixelMap>;

// UI round 4: the 16 x 16 medieval redraws win over the old 12 x 12 maps of the same name (and add level, refused).
const ICONS = { ...BASE_ICONS, ...MEDIEVAL_ICONS, ...CURRENCY_ICONS, ...UI_ICONS, ...SKILLS_ICON };

export type IconName =
  | 'key'
  | keyof typeof ICONS
  | 'account' | 'packs' | 'pickaxe' | 'lookaround' | 'sleep' | 'glass' | 'board' | 'camera'
  // PLAN-3D-UI icons (PNG only, client/src/assets/ui/icons): the 3D HUD, menu tiles and run buttons.
  | 'gold' | 'sign_open' | 'sign_shut' | 'firststeps' | 'settings' | 'run_potion' | 'run_food' | 'run_leave'
  // Action buttons (icon artist 2 Dec): realm Punch / Jump, run Dodge.
  | 'punch' | 'jump' | 'dodge' | 'act_use' | 'act_down'
  // The Midwinter Menu tile (its own pine bough).
  | 'midwinter'
  // GEM R3 (3 Dec): the small gem bake for prices and chips at 24 px or less (gem.png / gems.png from 28 px).
  | 'gem-small'
  // ICON CHARMS R1 (3 Dec): the rendered shovel (art only, ui/icons/shovel.png).
  | 'shovel'
  // THE CALM MINE (29 Dec): the Book's insect page (ui/icons/insect.png, the glow beetle's bag picture).
  | 'insect'
  // SURPRISE LADDER: the baked containers (ui/icons/surprise_<carrier>_<tier>.png).
  | `surprise_${'pouch' | 'chest' | 'geode'}_${'bronze' | 'silver' | 'gold' | 'diamond'}`;

/** An inline SVG element for the icon (crisp edges, scaled by CSS). */
export function pixelIcon(name: IconName): SVGSVGElement {
  const art = ART[name];
  if (art) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    const crystal = currencyGems.includes(name);
    svg.setAttribute('shape-rendering', crystal ? 'auto' : 'crispEdges');
    if (crystal) svg.setAttribute('style', 'image-rendering:auto');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('pixel-icon', 'px16', 'px-art');
    const smooth = RENDERED.has(name);
    if (smooth) svg.classList.add('px-render');
    const img = document.createElementNS(ns, 'image');
    img.setAttribute('href', art);
    img.setAttribute('width', '32');
    img.setAttribute('height', '32');
    img.setAttribute('style', smooth ? 'image-rendering:auto' : 'image-rendering:pixelated');
    svg.appendChild(img);
    if (!smooth) sharpenSvg(svg);
    return svg;
  }
  const { rows, colors } = ICONS[name as keyof typeof ICONS] as PixelMap;
  const w = Math.max(...rows.map((r) => [...r].length));
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${rows.length}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('pixel-icon');
  if (w >= 16) svg.classList.add('px16');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const fill = colors[ch];
      if (!fill) return;
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', '1');
      r.setAttribute('height', '1');
      r.setAttribute('fill', fill);
      svg.appendChild(r);
    });
  });
  return svg;
}

const urlCache = new Map<string, string>();

/** A pixel icon as a data URL of a 16 x 16 PNG (for <img> and the gain chips; shown at 16 or 32 px, whole pixels). Cached. */
export function pixelIconUrl(name: IconName): string {
  const hit = urlCache.get(name);
  if (hit !== undefined) return hit;
  if (ART[name]) return ART[name];
  const { rows, colors } = ICONS[name as keyof typeof ICONS] as PixelMap;
  const w = Math.max(...rows.map((r) => [...r].length));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = rows.length;
  const g = canvas.getContext('2d');
  if (g) {
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const fill = colors[ch];
        if (!fill) return;
        g.fillStyle = fill;
        g.fillRect(x, y, 1, 1);
      }),
    );
  }
  const url = canvas.toDataURL('image/png');
  urlCache.set(name, url);
  return url;
}
