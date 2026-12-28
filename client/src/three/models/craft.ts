// CRAFT (24 Dec, tavern furniture after the owner's reference sheet): the carpenter's bench for the common tavern pieces. Boards with a cut
// edge, turned wood, iron bands, rivets and brass tube, painted per VERTEX: every plank has its own tone and streaks of grain, worn edges are
// lighter, joints, undersides and the foot are darker (baked once per model). No textures; one material per finish, so a piece is 1 to 3 draw calls.
// The solid parts keep a Box / Cylinder type with their size, so models/leanTwin.ts can hide what lies inside them and cast cheap shadows.
import * as THREE from 'three';
import { type FinishMat, finishMaterialLean, finishParts } from './finish.ts';

/** The tavern's shades, read off the owner's sheet in NEUTRAL light (24 Dec, Bladen/neutraal): brown woods that stand apart, blue-grey iron, a
 * true red, white cloth. The warmth comes from the candles in the game and is never painted in here. */
export const TONE = {
  honey: '#b98652', oak: '#9a6b42', chestnut: '#7b4e34', walnut: '#573a2a', pale: '#cda97c',
  amber: '#a4632f', russet: '#a03c36', russetLit: '#bb5145', royal: '#3350a0', pewter: '#8f98a6',
  moss: '#6f8f3e', patch: '#c9a063', plum: '#6b3148', cobalt: '#2c5fd0', gem: '#35b8ee', gemDeep: '#1f7fd0',
  petrol: '#43596b', steel: '#74879a', brass: '#c89c47', brassDark: '#967235',
  wine: '#96273a', sage: '#587443', sageDark: '#465e37', fleece: '#efe9dd',
  oxblood: '#a81d30', oxbloodDark: '#7e1927', forest: '#2f6a48', navy: '#34507a', cream: '#ebe8e0', wax: '#f3ecda', foam: '#fbf9f4', dark: '#352b2a',
  // The workstations (models/stations.ts, from the owner's stations sheet).
  iron: '#6d6c6b', ironPale: '#95938f', ironDark: '#4b4a4c', copper: '#a45c40', brick: '#9d5244', brickPale: '#b46a55', stone: '#97958f', stonePale: '#b8b5ad', soot: '#26242a',
  stew: '#a9562b', carrot: '#de7c30', leaf: '#74a045', leafPale: '#c9dc9c', water: '#8accea', ale: '#dc9d3c', bread: '#c88a4c', hot: '#ff8a34',
  // The kitchen after sheet v3-kok: a redder brick with its dark joint, near-black cast iron, warm copper, vat oak.
  brickRed: '#ad5146', brickRedLit: '#c06555', brickDeep: '#8a3b34', joint: '#5a2c29', cast: '#64666f', castLit: '#868892', castTop: '#a3a6ad', flour: '#f6f1e6', grain: '#e3ab45', copperLit: '#c2784f', copperShine: '#e3a27c', vatStave: '#bd9264', vatOak: '#a5744a', vatOakDark: '#7f5636', go: '#58a84a', glass: '#c9dbe0',
  // The home pieces (models/homeCraft.ts, from the furniture-home sheet): sea blue bedding, fired clay, dark leaves, undyed sacks and a few flowers.
  woad: '#46699c', woadLit: '#5b80b3', clay: '#b5694a', clayPale: '#cc8a68', leafDark: '#4f7d3d', sack: '#c9b088', onion: '#c98a45', rose: '#d9697f', sun: '#f0c548', beet: '#7c3a6b',
  // The catch wall's painted water panel and its smooth brass plate (models/showcase.ts, from the sheet vangstwand).
  tarn: '#486b82', tarnLit: '#86a6b9', plate: '#c4a565',
  // The dark boards on the kitchen wall behind the range (tavern/panWall3d.ts, from the sheet poppetje-aan-het-werk).
  wainscot: '#7a392d',
  // The castle's great hall (castle/hallCraft.ts, from the sheet zaal): warm grey dressed stone in three shades with its joint, carved oak and its lit leaves, deep red wool.
  ashlar: '#a8a299', ashlarPale: '#bdb7ad', ashlarDark: '#938d85', ashlarJoint: '#66615a', castleOak: '#875a38', castleOakLit: '#a57347', castleOakDark: '#62402a', wool: '#97212f', woolDark: '#701a25',
  // The set pieces (models/setCraft.ts, from the sheet setmeubels): dark neutral oak, blue-grey iron.
  setOak: '#8a6349', setOakLit: '#9a735a', setOakDark: '#6b5041', setOakDeep: '#7d5a45', setIron: '#6c7a8a', setIronLit: '#93a0ae',
  // Field stone, brick, copper and gold in their own colours (models/hearthCraft.ts and rewardCraft.ts, from the sheets oudmodel1 to 3).
  field: '#85898f', fieldPale: '#9da0a3', fieldDark: '#6d7178', dressed: '#94979b', mortar: '#b9b4a9', brickSmoked: '#75504b', nightWool: '#2c3c66', nightWoolLit: '#3a4d7d', gold: '#cf9a3c', goldLit: '#e6bb5e', copperRose: '#b0694f', stoneware: '#8d6048',
  // Bone, bleached wood, sea stone, reed, silver and shell (models/boneCraft.ts, stageCraft.ts, shoreCraft.ts, from the sheets oudmodel4 to 8).
  bone: '#dcd5c6', boneShade: '#b9b09f', hide: '#5f4136', graveOak: '#786c63', graveOakLit: '#8a7d73', graveOakDark: '#62574f', drift: '#a39d95', driftLit: '#b7b1a8', driftDark: '#847d76',
  sea: '#7c9095', seaPale: '#90a3a6', seaDark: '#667a80', shell: '#e6c3c6', shellPale: '#f1e2e0', pearl: '#f0eef0', nightPearl: '#3d56a0', kelp: '#44703f', kelpDark: '#35592f', starfish: '#cf6f42', seaWool: '#33705f', plumWool: '#6a2a55',
  reed: '#bda67d', reedPale: '#ccb88f', reedGrey: '#9a8c79', cord: '#6f503d', cordLit: '#87654e', madder: '#8f2a38', madderDark: '#6f1f2c', silver: '#b4bec9', silverLit: '#d5dce4', moonBlue: '#4a7fc4',
  // The garden and the gold pieces (models/gardenCraft.ts and treasureCraft.ts, from the sheets tuin1, tuin2 and goud1).
  shingle: '#5a6a86', shingleLit: '#6f809b', pool: '#2f7fae', limed: '#e4dfd6', bark: '#6b4a35', soil: '#4a352b', roseLeaf: '#5c9138', roseRed: '#b3202f', roseCrimson: '#8d1a2e', rosePink: '#e07a90', turnipTop: '#93498f',
  hay: '#cfa964', hayLit: '#dcbc7a', hayPale: '#e6cc92', hayDark: '#9c7a45', linen: '#cdb791', bronze: '#bd6c45', bronzeLit: '#d38560', goldBright: '#ecb646',
  geodeRock: '#85766b', geodeRockLit: '#98887b', geodeRockDark: '#6d6058', amethyst: '#9a5ae0', amethystLit: '#b884f0', amethystDeep: '#4c2a86', aqua: '#36a5d6', aquaLit: '#66c4ea', aquaDeep: '#1d5f8c', crust: '#e2dde6',
  nacre: '#eceff2', nacreBlue: '#cddbe8', nacrePink: '#ecd8de', nacreGreen: '#d3e4dd', seaBlue: '#5d86a0', tide: '#2f5a66',
  // Velvet, cut stones, honey, straw and vine (models/preciousCraft.ts, from the sheets oudmodel9 and 10).
  heartwood: '#713630', heartwoodLit: '#87443a', heartwoodDark: '#532924', velvetRed: '#8c1528', velvetBlue: '#24386f', ruby: '#d3163f', sapphire: '#1f52d6', ash: '#cbb189', ashLit: '#dcc8a6', straw: '#c4a058', glaze: '#8a4630', honeyGlass: '#f7a81f', comb: '#f2b235', combDark: '#c9862a', greyOak: '#8b8179', greyOakLit: '#9b9189', greyOakDark: '#79706a',
  vineStem: '#7d5340', vineLeaf: '#4f8f39', vineLeafLit: '#79b045', grape: '#5c2f7e', grapeLit: '#74409a', smoked: '#775142', smokedLit: '#86604e', smokedDark: '#614236', forestWool: '#2f5a37', breadCrust: '#b87a48', pewterLit: '#a2a9b3',
  // The old tavern (28 Dec, models/tavernCraft.ts and fittings.ts): worn brown leather, faded oxblood wool, undyed and mud-brown yarn.
  oldOak: '#7f5639', oldOakLit: '#98694a', oldOakDark: '#714c34', oxLeather: '#833c33', leather: '#8d5638', leatherLit: '#b08560', fadedOx: '#7c3a38', fadedOxDark: '#6c3233', fadedOxLit: '#884540', mudWool: '#5f4a3a', undyed: '#b5a68c',
  // The Velvet Parlour (28 Dec, models/parlour.ts): dark polished oak and gold thread; its velvets are velvetRed, velvetBlue and velvetGreen, its trim gold.
  lordOak: '#68412d', lordOakLit: '#8a5b41', lordOakDark: '#4b2e21', goldThread: '#c79a4a', velvetGreen: '#1f5a3c', creamWool: '#d8caa6',
  // Its colours (28 Dec, owner: not everything brown, red cushions back): old milk paint on wood, wool in deep plant dyes, a worn red cushion.
  barGreen: '#5b8a6c', barGreenLit: '#6a997a', cushion: '#902c35', cushionDark: '#6f212b', cushionWorn: '#a0433f', dyeGreen: '#3d6a4c', dyeBlue: '#3a5680', dyeOchre: '#c08f3c',
} as const;
export type Tone = keyof typeof TONE;
type Axis = 'x' | 'y' | 'z';
type V3 = readonly [number, number, number];
/** What a shade is made of: wood shows its grain, iron its hammer marks; cloth, foam and paint stay plain (finish.ts). */
const MADE_OF: Partial<Record<Tone, FinishMat>> = {
  barGreen: 'wood', barGreenLit: 'wood', tarn: 'wood', amber: 'wood', russet: 'wood', wainscot: 'wood', russetLit: 'wood', pewter: 'iron', honey: 'wood', oak: 'wood', chestnut: 'wood', walnut: 'wood', pale: 'wood', dark: 'wood', plum: 'wood', petrol: 'iron', steel: 'iron', brass: 'brass', brassDark: 'brass', wax: 'wax',
  iron: 'iron', ironPale: 'iron', ironDark: 'iron', copper: 'brass', copperLit: 'brass', copperShine: 'brass', vatStave: 'wood', cast: 'iron', castLit: 'iron', castTop: 'iron', vatOak: 'wood', vatOakDark: 'wood', brickRed: 'stone', brickRedLit: 'stone', brickDeep: 'stone', joint: 'stone', brick: 'stone', brickPale: 'stone', clay: 'stone', clayPale: 'stone', stone: 'stone', stonePale: 'stone',
  ashlar: 'stone', ashlarPale: 'stone', ashlarDark: 'stone', ashlarJoint: 'stone', castleOak: 'wood', castleOakLit: 'wood', castleOakDark: 'wood', setOak: 'wood', setOakLit: 'wood', setOakDark: 'wood', setOakDeep: 'wood', setIron: 'iron', setIronLit: 'iron',
  field: 'stone', fieldPale: 'stone', fieldDark: 'stone', dressed: 'stone', mortar: 'stone', brickSmoked: 'stone', gold: 'gold', goldLit: 'gold', copperRose: 'brass', stoneware: 'stone',
  shingle: 'stone', shingleLit: 'stone', pool: 'glass', bark: 'wood', bronze: 'gold', bronzeLit: 'gold', goldBright: 'gold', amethyst: 'gem', amethystLit: 'gem', aqua: 'gem', aquaLit: 'gem',
  graveOak: 'wood', graveOakLit: 'wood', graveOakDark: 'wood', drift: 'wood', driftLit: 'wood', driftDark: 'wood', sea: 'stone', seaPale: 'stone', seaDark: 'stone', pearl: 'pearl', nightPearl: 'pearl', silver: 'silver', silverLit: 'silver', reed: 'wood', reedPale: 'wood', reedGrey: 'wood', cord: 'wood', cordLit: 'wood',
  heartwood: 'wood', heartwoodLit: 'wood', heartwoodDark: 'wood', ash: 'wood', ashLit: 'wood', smoked: 'wood', smokedLit: 'wood', smokedDark: 'wood', greyOak: 'wood', greyOakLit: 'wood', greyOakDark: 'wood', vineStem: 'wood', ruby: 'gem', sapphire: 'gem', honeyGlass: 'glass', glaze: 'glass', grape: 'glass', grapeLit: 'glass', comb: 'glass', pewterLit: 'silver', oldOak: 'wood', oldOakDark: 'wood', oldOakLit: 'wood', lordOak: 'wood', lordOakLit: 'wood', lordOakDark: 'wood',
};
const matOf = (t: Tone): FinishMat => MADE_OF[t] ?? 'plain';
const METALS: readonly FinishMat[] = ['iron', 'brass', 'gold', 'silver'];
const isMetal = (t: Tone): boolean => METALS.includes(matOf(t));

const linear = new Map<Tone, THREE.Color>();
const toneOf = (t: Tone): THREE.Color => {
  let c = linear.get(t);
  if (!c) linear.set(t, (c = new THREE.Color(TONE[t])));
  return c;
};
/** A steady 0..1 value for a number pair (no Math.random: the same piece always looks the same). */
const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface BoardOpts {
  /** The way of the grain (default: the longest side). */
  grain?: Axis;
  /** Streaks of grain across the widest side (default 1: one tone). */
  streaks?: number;
  /** Pieces along the grain: more = softer shadow in the joints (default 1). */
  cuts?: number;
  /** The cut edge (0 = a sharp box). */
  edge?: number;
  /** No cut edge at the two ends on this axis: pieces that meet the next cell. */
  flush?: Axis;
  /** The top's size as a share of the foot's (x, z). */
  taper?: readonly [number, number];
  /** The top stands this much aside of the foot (x, z): splayed legs with flat feet. */
  lean?: readonly [number, number];
  rot?: V3;
  /** Casts no shadow of its own (thin trim). */
  trim?: boolean;
  /** Faces nobody can ever see (against another part or the floor), left out: '-y', '+z' ... */
  open?: readonly `${'-' | '+'}${Axis}`[];
}
export interface TurnOpts {
  rot?: V3;
  /** Every stave its own tone. */
  staves?: boolean;
  /** The top disc is laid in this many boards (an even number of sides); so is a flat foot. */
  boards?: number;
  trim?: boolean;
  tones?: readonly (Tone | undefined)[];
  /** The way of the grain (default: up; 'x' for a boarded table top). */
  grain?: Axis;
}

interface Part { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; mat: FinishMat; grain?: V3 }

const AX: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

export class Craft {
  private readonly parts: Part[] = [];
  private frame = new THREE.Matrix4();
  /** The stones of stoneOn, one part per material and frame: a wall of loose parts costs more to build than its triangles. */
  private readonly walls: { frame: THREE.Matrix4; mat: FinishMat; pos: number[]; nor: number[]; col: number[] }[] = [];
  private seed = 1;

  /** `foot` = how high the dark of the floor climbs (0 = none, for a wall piece); `ao` = the shadow in the joints (0 = none: a small loose part builds faster). */
  constructor(private readonly foot = 0.14, private readonly ao = 1) {}

  /** Builds what `make` adds in a moved and turned frame. */
  at(p: V3, rot: V3, scale: number, make: () => void): this {
    const old = this.frame;
    this.frame = old.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(scale, scale, scale)));
    make();
    this.frame = old;
    return this;
  }

  private add(geo: THREE.BufferGeometry, tone: Tone, p: V3, rot: V3 | undefined, trim: boolean, grain?: V3): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    geo.userData.noShadow = trim;
    this.parts.push({ geo, matrix: this.frame.clone().multiply(m), mat: matOf(tone), ...(grain ? { grain } : {}) });
  }

  /** A ready grown shape (its corners carry their colours) of what `tone` is made of: the skull, a pearl. */
  shape(geo: THREE.BufferGeometry, tone: Tone, x = 0, y = 0, z = 0, rot?: V3, trim = false, grain?: V3): this {
    this.add(geo, tone, [x, y, z], rot, trim, grain);
    return this;
  }

  /** A board of w x h x d with cut edges; (x, z) = its middle, y = its bottom. */
  board(w: number, h: number, d: number, tone: Tone, x = 0, y = 0, z = 0, o: BoardOpts = {}): this {
    const seed = this.seed++;
    const size = [w, h, d] as const;
    const half = [w / 2, h / 2, d / 2] as const;
    const grain = AX[o.grain ?? (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z')];
    const c = Math.min(o.edge ?? 0.022, w / 2.6, h / 2.6, d / 2.6);
    const inner = half.map((v, i) => (o.flush && AX[o.flush] === i ? v : v - c));
    const cross = [0, 1, 2].filter((a) => a !== grain);
    const wide = size[cross[0]!]! >= size[cross[1]!]! ? cross[0]! : cross[1]!;
    const streaks = o.streaks ?? 1;
    const lines = [0, 1, 2].map((a) => {
      const n = a === grain ? (o.cuts ?? 1) : a === wide ? streaks : 1;
      return Array.from({ length: n + 1 }, (_, i) => {
        const k = i / n;
        const jog = a === wide && i > 0 && i < n ? (hash(seed, i) - 0.5) * (0.5 / n) : 0;
        return -inner[a]! + 2 * inner[a]! * (k + jog);
      });
    });
    const own = 0.93 + hash(seed, 9) * 0.14;
    const streak = Array.from({ length: streaks }, (_, i) => (streaks === 1 ? 1 : 0.9 + hash(seed, i + 20) * 0.2));
    const base = toneOf(tone);
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const warp = (p: number[]): THREE.Vector3 => {
      const k = (p[1]! + half[1]) / h;
      const [tx, tz] = o.taper ?? [1, 1];
      const [lx, lz] = o.lean ?? [0, 0];
      return new THREE.Vector3(p[0]! * (1 + (tx - 1) * k) + lx * k, p[1]!, p[2]! * (1 + (tz - 1) * k) + lz * k);
    };
    const ab = new THREE.Vector3();
    const n = new THREE.Vector3();
    const face = (pts: number[][], out: number[], shade: number): void => {
      const v = pts.map(warp);
      n.crossVectors(ab.subVectors(v[1]!, v[0]!), v[v.length - 1]!.clone().sub(v[0]!));
      if (n.lengthSq() < 1e-14) return;
      n.normalize();
      const flip = n.x * out[0]! + n.y * out[1]! + n.z * out[2]! < 0;
      if (flip) n.negate();
      const mid = (pts.reduce((s, p) => s + p[wide]!, 0)) / pts.length;
      const li = lines[wide]!;
      let s = 0;
      while (s < streaks - 1 && mid > li[s + 1]!) s++;
      const k = shade * own * streak[s]!;
      for (const t of v.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
        for (const i of flip ? [t[0]!, t[2]!, t[1]!] : t) {
          pos.push(v[i]!.x, v[i]!.y, v[i]!.z);
          nor.push(n.x, n.y, n.z);
          col.push(base.r * k, base.g * k, base.b * k);
        }
      }
    };
    const point = (a: number, va: number, b: number, vb: number, c2: number, vc: number): number[] => {
      const p = [0, 0, 0];
      p[a] = va; p[b] = vb; p[c2] = vc;
      return p;
    };
    const worn = isMetal(tone) ? 1.3 : 1.2;
    for (let a = 0; a < 3; a++) {
      const [b, e] = [(a + 1) % 3, (a + 2) % 3];
      const lb = lines[b]!;
      const le = lines[e]!;
      for (const s of [-1, 1]) {
        const out = [0, 0, 0];
        out[a] = s;
        // The cut end of a board is a shade darker than its face.
        if (!o.open?.includes(`${s < 0 ? '-' : '+'}${'xyz'[a] as Axis}`)) for (let i = 0; i + 1 < lb.length; i++) for (let j = 0; j + 1 < le.length; j++)
          face([point(a, s * half[a]!, b, lb[i]!, e, le[j]!), point(a, s * half[a]!, b, lb[i + 1]!, e, le[j]!), point(a, s * half[a]!, b, lb[i + 1]!, e, le[j + 1]!), point(a, s * half[a]!, b, lb[i]!, e, le[j + 1]!)], out, a === grain ? 0.86 : 1);
        if (c <= 0) continue;
        // The worn edges along axis e, between the faces of a and b.
        for (const t of [-1, 1]) {
          const o2 = [0, 0, 0];
          o2[a] = s;
          o2[b] = t;
          for (let j = 0; j + 1 < le.length; j++)
            face([point(a, s * half[a]!, b, t * inner[b]!, e, le[j]!), point(a, s * inner[a]!, b, t * half[b]!, e, le[j]!), point(a, s * inner[a]!, b, t * half[b]!, e, le[j + 1]!), point(a, s * half[a]!, b, t * inner[b]!, e, le[j + 1]!)], o2, worn);
        }
      }
    }
    if (c > 0) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
      face([[sx * half[0], sy * inner[1]!, sz * inner[2]!], [sx * inner[0]!, sy * half[1], sz * inner[2]!], [sx * inner[0]!, sy * inner[1]!, sz * half[2]]], [sx, sy, sz], worn);
    const geo = geometry(pos, nor, col);
    Object.assign(geo, { type: 'BoxGeometry', parameters: { width: w, height: h, depth: d } });
    this.add(geo, tone, [x, y + h / 2, z], o.rot, o.trim === true, [+(grain === 0), +(grain === 1), +(grain === 2)]);
    return this;
  }

  /** A board from a to b (their middles), w wide and t thick. */
  beam(a: V3, b: V3, w: number, t: number, tone: Tone, o: BoardOpts = {}): this {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    const m = va.add(vb).multiplyScalar(0.5);
    return this.at([m.x, m.y, m.z], [e.x, e.y, e.z], 1, () => this.board(w, len, t, tone, 0, -len / 2, 0, { grain: 'y', ...o }));
  }

  /**
   * Turned wood or metal: `profile` = [radius, height] from the foot up (radius 0 at an end closes it). A band profile (no zero ends) is open.
   * y = where height 0 stands. Soft bends are shaded round, sharp ones stay an edge.
   */
  turn(profile: readonly (readonly [number, number])[], sides: number, tone: Tone, x = 0, y = 0, z = 0, o: TurnOpts = {}): this {
    const seed = this.seed++;
    const low = Math.min(...profile.map((p) => p[1]));
    const high = Math.max(...profile.map((p) => p[1]));
    const mid = (low + high) / 2;
    const cs = Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a)] as const;
    });
    const segs = profile.slice(1).map((p, i) => {
      const q = profile[i]!;
      const [dr, dy] = [p[0] - q[0], p[1] - q[1]];
      const l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const; // outward (radius, height)
    });
    const bend = (i: number, j: number): readonly [number, number] => {
      const a = segs[i]!;
      const b = segs[j];
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.8) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const own = Array.from({ length: sides }, (_, i) => (o.staves ? 0.86 + hash(seed, i) * 0.26 : 1));
    const push = (r: number, h: number, i: number, nr: readonly [number, number], c: THREE.Color, k: number): void => {
      const [cx, cz] = cs[i % sides]!;
      pos.push(r * cx, h - mid, r * cz);
      nor.push(nr[0] * cx, nr[1], nr[0] * cz);
      col.push(c.r * k, c.g * k, c.b * k);
    };
    for (let s = 0; s + 1 < profile.length; s++) {
      const [r0, h0] = profile[s]!;
      const [r1, h1] = profile[s + 1]!;
      if (r0 === 0 && r1 === 0) continue;
      const c = toneOf(o.tones?.[s] ?? tone);
      const [n0, n1] = [bend(s, s - 1), bend(s, s + 1)];
      const flat = Math.abs(h1 - h0) < 1e-6;
      if (o.boards && flat && (r0 === 0 || r1 === 0)) {
        // Rows between mirrored corners: every cut runs from corner to corner, so no gap can open.
        const order = cs.map((v, i) => i).filter((i) => cs[i]![0] > -1e-6).sort((a, b) => cs[a]![1] - cs[b]![1]);
        const twin = (i: number): number => cs.findIndex((v) => Math.abs(v[0] + cs[i]![0]) < 1e-6 && Math.abs(v[1] - cs[i]![1]) < 1e-6);
        const rows = order.length - 1;
        for (let i = 0; i < rows; i++) {
          const b = Math.min(o.boards - 1, Math.floor(((i + 0.5) / rows) * o.boards));
          const k = 0.88 + hash(seed, b + 40) * 0.24;
          const [p, q] = [order[i]!, order[i + 1]!];
          const quad = [p, twin(p), twin(q), p, twin(q), q];
          if (r1 === 0) for (const j of quad) push(r0, h0, j, [0, 1], c, k);
          else for (const j of quad.reverse()) push(r1, h1, j, [0, -1], c, k);
        }
        continue;
      }
      for (let i = 0; i < sides; i++) {
        const k = own[i]!;
        // The outside faces out when height rises with the angle turning from x to z.
        if (r0 > 0) { push(r0, h0, i, n0, c, k); push(r1, h1, i + 1, n1, c, k); push(r0, h0, i + 1, n0, c, k); }
        if (r1 > 0) { push(r0, h0, i, n0, c, k); push(r1, h1, i, n1, c, k); push(r1, h1, i + 1, n1, c, k); }
      }
    }
    const geo = geometry(pos, nor, col);
    const closed = profile[0]![0] === 0 && profile.at(-1)![0] === 0;
    let convex = closed;
    for (let i = 0; i + 1 < segs.length; i++) if (segs[i]![0] * segs[i + 1]![1] - segs[i]![1] * segs[i + 1]![0] < -1e-6) convex = false;
    if (convex) {
      const r = Math.max(...profile.map((p) => p[0]));
      const near = (h: number): number => Math.max(...profile.filter((p) => Math.abs(p[1] - h) < 0.12 * (high - low) + 1e-6).map((p) => p[0]));
      Object.assign(geo, { type: 'CylinderGeometry', parameters: { radiusTop: (near(high) + r) / 2, radiusBottom: (near(low) + r) / 2, height: high - low, radialSegments: sides, openEnded: false, thetaStart: 0, thetaLength: Math.PI * 2 } });
    }
    const up = new THREE.Vector3(0, mid, 0);
    if (o.rot) up.applyEuler(new THREE.Euler(...o.rot));
    this.add(geo, tone, [x + up.x, y + up.y, z + up.z], o.rot, o.trim === true, o.grain === 'x' ? [1, 0, 0] : o.grain === 'z' ? [0, 0, 1] : [0, 1, 0]);
    return this;
  }

  /**
   * A fleece thrown over a back: a woolly sheet along `line` = [height, z, half width] from the front tip, over the top, to the hem behind.
   * Its middle bulges in tufts and its rim lies on what is under it (the line runs a little inside the wood, `puff` lifts the wool out).
   */
  fleece(x: number, line: readonly V3[], puff = 0.075, cols = 9, tone: Tone = 'fleece'): this {
    const c = toneOf(tone);
    const seed = this.seed++;
    const last = line.length - 1;
    const grid = line.map(([y, z, half], i) => {
      const a = line[Math.max(0, i - 1)]!;
      const b = line[Math.min(last, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [ny, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      return Array.from({ length: cols + 1 }, (_, j) => {
        const rim = i === 0 || i === last || j === 0 || j === cols;
        const up = rim ? 0 : puff * ((i + j) % 2 ? 0.5 : 0.95 + hash(seed + i, j) * 0.3);
        const wave = 1 + (hash(seed + i, j + 30) - 0.5) * 0.16;
        return { p: new THREE.Vector3(x + ((j / cols) * 2 - 1) * half * wave, y + ny * up, z + nz * up), n: new THREE.Vector3(), k: rim ? 0.8 : 0.78 + (up / puff) * 0.2 };
      });
    });
    const tris: (typeof grid)[number][] = [];
    for (let i = 0; i < last; i++) for (let j = 0; j < cols; j++) {
      const [a, b, d, e] = [grid[i]![j]!, grid[i]![j + 1]!, grid[i + 1]![j + 1]!, grid[i + 1]![j]!];
      tris.push(...((i + j) % 2 ? [[a, b, e], [b, d, e]] : [[a, b, d], [a, d, e]]));
    }
    // Soft all over: every corner takes the mean of its faces.
    for (const [a, b, d] of tris) {
      const n = b!.p.clone().sub(a!.p).cross(d!.p.clone().sub(a!.p));
      for (const v of [a!, b!, d!]) v.n.add(n);
    }
    const all = tris.flat();
    for (const v of new Set(all)) v.n.normalize();
    const pos = all.flatMap((v) => v.p.toArray());
    const nor = all.flatMap((v) => v.n.toArray());
    const col = all.flatMap((v) => [c.r * v.k, c.g * v.k, c.b * v.k]);
    this.add(geometry(pos, nor, col), tone, [0, 0, 0], undefined, true);
    return this;
  }

  /** A square-edged band round a turned part: radius r (inside) at y0..y1, t thick. r2 = the inside radius at its top. */
  band(r: number, y0: number, y1: number, t: number, sides: number, tone: Tone, x = 0, y = 0, z = 0, r2 = r): this {
    return this.turn([[r - 0.004, y0], [r + t, y0], [r2 + t, y1], [r2 - 0.004, y1]], sides, tone, x, y, z, { trim: true });
  }

  /** A rivet head: a little cone, its middle at p, looking along `dir`. */
  stud(p: V3, dir: V3, r = 0.022, tone: Tone = 'brass'): this {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.at(p, [e.x, e.y, e.z], 1, () => this.turn([[r, -0.003], [0, r * 0.6]], 6, tone, 0, 0, 0, { trim: true }));
  }

  /** A flat painted strip lying `lift` above a top (a seam between boards, a stripe on cloth): w along x, d along z. */
  strip(w: number, d: number, tone: Tone, x: number, y: number, z: number, turn = 0): this {
    const c = toneOf(tone);
    const [a, b] = [w / 2, d / 2];
    const pos = [-a, 0, -b, -a, 0, b, a, 0, b, -a, 0, -b, a, 0, b, a, 0, -b];
    const nor = Array.from({ length: 18 }, (_, i) => (i % 3 === 1 ? 1 : 0));
    this.add(geometry(pos, nor, Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat()), tone, [x, y, z], [0, turn, 0], true);
    return this;
  }

  /**
   * A half-round arch standing on (x, y), its front at z: rIn to rOut, `depth` deep. With `fill` = [half width, height] its outside is a
   * rectangle: the board an arch is sawn from. rOut = rIn without `fill` = only the inside, a lining.
   */
  arch(rIn: number, rOut: number, depth: number, tone: Tone, x: number, y: number, z: number, segs = 8, fill?: readonly [number, number]): this {
    const c = toneOf(tone);
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const quad = (v: readonly V3[], n: V3, k: number): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]!); nor.push(...n); col.push(c.r * k, c.g * k, c.b * k); }
    };
    const at = (i: number): [number, number] => [Math.cos((i / segs) * Math.PI), Math.sin((i / segs) * Math.PI)];
    for (let i = 0; i < segs; i++) {
      const [[c0, s0], [c1, s1]] = [at(i), at(i + 1)];
      const [mx, my] = at(i + 0.5);
      const out = (cx: number, sy: number): [number, number] => (fill ? [cx * fill[0], fill[1]] : [cx * rOut, sy * rOut]);
      const [a, b] = [out(c0, s0), out(c1, s1)];
      if (fill || rOut > rIn) quad([[c0 * rIn, s0 * rIn, 0], [...a, 0], [...b, 0], [c1 * rIn, s1 * rIn, 0]], [0, 0, 1], 1);
      quad([[c0 * rIn, s0 * rIn, 0], [c1 * rIn, s1 * rIn, 0], [c1 * rIn, s1 * rIn, -depth], [c0 * rIn, s0 * rIn, -depth]], [-mx, -my, 0], 0.8);
      if (!fill && rOut > rIn) quad([[...a, 0], [...a, -depth], [...b, -depth], [...b, 0]], [mx, my, 0], 1.25);
    }
    this.add(geometry(pos, nor, col), tone, [x, y, z], undefined, true);
    return this;
  }

  /**
   * A board sawn to an outline: `outline` = [x, y] corners (hollows allowed), t thick along z round its middle, both faces with a cut edge.
   * For the shaped ends of a rack, a skirt or a frieze. rot [0, -PI / 2, 0] turns the outline's x to the room's z.
   */
  sawn(outline: readonly (readonly [number, number])[], t: number, tone: Tone, x = 0, y = 0, z = 0, o: { edge?: number; rot?: V3; trim?: boolean; grain?: Axis } = {}): this {
    const own = 0.93 + hash(this.seed++, 9) * 0.14;
    const c = toneOf(tone);
    const e = Math.min(o.edge ?? 0.016, t / 2.6);
    const pts = outline.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.area(pts) < 0) pts.reverse();
    const n = pts.length;
    const out = pts.map((p, i) => { const q = pts[(i + 1) % n]!; return new THREE.Vector2(q.y - p.y, p.x - q.x).normalize(); });
    const inner = pts.map((p, i) => {
      const [a, b] = [out[(i + n - 1) % n]!, out[i]!];
      return p.clone().addScaledVector(a.clone().add(b), -e / Math.max(0.4, 1 + a.dot(b)));
    });
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const put = (v: readonly (readonly [THREE.Vector2, number])[], m: V3, k: number): void => {
      for (const [p, d] of v) { pos.push(p.x, p.y, d); nor.push(...m); col.push(c.r * k * own, c.g * k * own, c.b * k * own); }
    };
    const h = t / 2;
    for (const f of THREE.ShapeUtils.triangulateShape(inner, [])) {
      const [a, b, d] = [inner[f[0]!]!, inner[f[1]!]!, inner[f[2]!]!];
      put([[a, h], [b, h], [d, h]], [0, 0, 1], 1);
      put([[a, -h], [d, -h], [b, -h]], [0, 0, -1], 1);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [p, q, a, b, m] = [pts[i]!, pts[j]!, inner[i]!, inner[j]!, out[i]!];
      const g = h - e;
      put([[p, -g], [q, -g], [q, g], [p, -g], [q, g], [p, g]], [m.x, m.y, 0], 0.92);
      if (e <= 0) continue;
      const r = Math.SQRT1_2;
      put([[p, g], [q, g], [b, h], [p, g], [b, h], [a, h]], [m.x * r, m.y * r, r], 1.2);
      put([[q, -g], [p, -g], [a, -h], [q, -g], [a, -h], [b, -h]], [m.x * r, m.y * r, -r], 1.2);
    }
    const g = o.grain ?? 'y';
    this.add(geometry(pos, nor, col), tone, [x, y, z], o.rot, o.trim === true, [+(g === 'x'), +(g === 'y'), +(g === 'z')]);
    return this;
  }

  /** A field stone lying in a wall that looks along +z: a convex `outline` (counter-clockwise) at z = 0, its face h proud and `inset` smaller. It has no back. */
  pillow(outline: readonly (readonly [number, number])[], h: number, inset: number, tone: Tone): this {
    const own = 0.9 + hash(this.seed++, 9) * 0.2;
    const c = toneOf(tone);
    const n = outline.length;
    const [mx, my] = [0, 1].map((a) => outline.reduce((s, p) => s + p[a]!, 0) / n) as [number, number];
    const low = outline.map(([x, y]) => new THREE.Vector3(x, y, 0));
    const top = outline.map(([x, y]) => {
      const k = 1 - inset / Math.max(inset * 1.4, Math.hypot(x - mx, y - my));
      return new THREE.Vector3(mx + (x - mx) * k, my + (y - my) * k, h);
    });
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const tri = (v: readonly THREE.Vector3[], k: number): void => {
      const m = v[1]!.clone().sub(v[0]!).cross(v[2]!.clone().sub(v[0]!)).normalize();
      for (const q of v) { pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); col.push(c.r * k * own, c.g * k * own, c.b * k * own); }
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri([low[i]!, low[j]!, top[j]!], 1);
      tri([low[i]!, top[j]!, top[i]!], 1);
      if (i > 0 && j > 0) tri([top[0]!, top[i]!, top[j]!], 1);
    }
    this.add(geometry(pos, nor, col), tone, [0, 0, 0], undefined, true);
    return this;
  }

  /**
   * A rounded stone on any wall: `face(a, b, h)` = the point at (a along, b up) h proud of it, `poly` = its room, counter-clockwise in (a, b), straight or
   * bent with the wall. Its shading bends over the rim, so it reads as a pillow for few triangles. `rim(p, q)` per side: 'joint' (default: down into the
   * mortar), 'corner' (round the corner of the building: over to the face beside it) or 'meet' (the other half of that corner: nothing to draw).
   */
  stoneOn(face: (a: number, b: number, h: number) => V3, poly: readonly (readonly [number, number])[], tone: Tone, o: { proud?: number; gap?: number; inset?: number; sink?: number; rim?: (p: readonly [number, number], q: readonly [number, number]) => 'joint' | 'corner' | 'meet' } = {}): this {
    const { proud = 0.038, gap = 0.011, sink = 0.02 } = o;
    let inset = o.inset ?? 0.034;
    const own = 0.92 + hash(this.seed++, 9) * 0.16;
    const c = toneOf(tone);
    const n = poly.length;
    const rims = poly.map((p, i) => o.rim?.(p, poly[(i + 1) % n]!) ?? 'joint');
    const outs = poly.map((p, i) => { const q = poly[(i + 1) % n]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l] as const; });
    const over = proud - inset * 0.8;
    // The corner where side i - 1 and side i, moved in by their own share, cross.
    const ring = (by: (r: 'joint' | 'corner' | 'meet', way: readonly [number, number]) => number): [number, number][] => poly.map((p, i) => {
      const k = (i + n - 1) % n;
      const [u, v] = [outs[k]!, outs[i]!];
      const det = u[0] * v[1] - u[1] * v[0];
      const [s, t] = [-by(rims[k]!, u), -by(rims[i]!, v)];
      return Math.abs(det) < 0.05 ? [p[0] + v[0] * t, p[1] + v[1] * t] : [p[0] + (s * v[1] - t * u[1]) / det, p[1] + (t * u[0] - s * v[0]) / det];
    });
    // Round a corner both faces step level, along a, also where the corner leans (a hood): so their points are the same.
    const crownRing = (): [number, number][] => ring((r, way) => (r === 'joint' ? gap + inset : -over * Math.abs(way[0])));
    let top = crownRing();
    // A small stone gets a smaller rim: its crown may never fold over itself.
    for (let k = 0; k < 5 && top.some((p, i) => { const [q, a, b] = [top[(i + 1) % n]!, poly[i]!, poly[(i + 1) % n]!]; return (q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1]) <= 0; }); k++) {
      inset *= 0.6;
      top = crownRing();
    }
    const low = ring((r) => (r === 'joint' ? gap : 0));
    const at = (p: readonly [number, number], h: number, outA: number, outB: number, up: number): { p: THREE.Vector3; n: THREE.Vector3 } => {
      const e = 0.002;
      const m = new THREE.Vector3(...face(p[0], p[1], h));
      const ea = new THREE.Vector3(...face(p[0] + e, p[1], h)).sub(m).normalize();
      const eb = new THREE.Vector3(...face(p[0], p[1] + e, h)).sub(m).normalize();
      const eh = new THREE.Vector3(...face(p[0], p[1], h + e)).sub(m).normalize();
      return { p: m, n: eh.multiplyScalar(up).addScaledVector(ea, outA).addScaledVector(eb, outB).normalize() };
    };
    type Corner = ReturnType<typeof at>;
    const mat = matOf(tone);
    let wall = this.walls.find((w) => w.frame === this.frame && w.mat === mat);
    if (!wall) this.walls.push((wall = { frame: this.frame, mat, pos: [], nor: [], col: [] }));
    const { pos, nor, col } = wall;
    const ab = new THREE.Vector3();
    const tri = (x: Corner, y: Corner, z: Corner, k: number): void => {
      ab.subVectors(y.p, x.p).cross(z.p.clone().sub(x.p));
      if (ab.lengthSq() < 1e-12) return;
      for (const v of ab.dot(x.n) + ab.dot(y.n) + ab.dot(z.n) < 0 ? [x, z, y] : [x, y, z]) { pos.push(...v.p.toArray()); nor.push(...v.n.toArray()); col.push(c.r * k * own, c.g * k * own, c.b * k * own); }
    };
    const crown = top.map((p, i) => { const [u, v] = [outs[(i + n - 1) % n]!, outs[i]!]; return at(p, proud, (u[0] + v[0]) * 0.27, (u[1] + v[1]) * 0.27, 1); });
    for (let i = 1; i + 1 < n; i++) tri(crown[0]!, crown[i]!, crown[i + 1]!, 1);
    const turned = (i: number, p: readonly [number, number]): Corner => { const w = outs[i]!; return at([p[0] + Math.sign(w[0]) * (proud - over), p[1]], over, w[0], w[1], 0.4); };
    // Where two joints meet at the corner of the building both faces end in the same point, so nothing gapes.
    const foot = (i: number, p: readonly [number, number], bare = false): Corner => at(p, bare ? 0 : -sink, outs[i]![0], outs[i]![1], 0.45);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (rims[i] === 'meet') continue;
      const corner = rims[i] === 'corner';
      const [a, b] = corner ? [turned(i, top[i]!), turned(i, top[j]!)] : [foot(i, low[i]!, rims[(i + n - 1) % n] !== 'joint'), foot(i, low[j]!, rims[j] !== 'joint')];
      tri(crown[i]!, a, b, corner ? 1.06 : 0.94);
      tri(crown[i]!, b, crown[j]!, corner ? 1.06 : 0.94);
      if (corner) {
        tri(crown[i]!, a, foot((i + n - 1) % n, low[i]!, true), 0.94);
        tri(crown[j]!, b, foot(j, low[j]!, true), 0.94);
      }
    }
    return this;
  }

  /** A bent round bar through `pts`. */
  tube(pts: readonly V3[], r: number, tone: Tone, sides = 6, closed = false): this {
    const v = pts.map((p) => new THREE.Vector3(...p));
    const last = v.length - 1;
    const c = toneOf(tone);
    const dirs = v.map((p, i) => {
      const a = v[i - 1] ?? (closed ? v[last]! : null);
      const b = v[i + 1] ?? (closed ? v[0]! : null);
      return (b ?? p).clone().sub(a ?? p).normalize();
    });
    // One steady side vector: the bars here bend in a plane.
    const span = new THREE.Vector3();
    for (let i = 1; i < last; i++) span.add(v[i]!.clone().sub(v[0]!).cross(v[i + 1]!.clone().sub(v[0]!)));
    if (span.lengthSq() < 1e-10) span.copy(Math.abs(dirs[0]!.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).cross(dirs[0]!);
    span.normalize();
    const rings = v.map((p, i) => {
      const side = span.clone().cross(dirs[i]!).normalize();
      return Array.from({ length: sides }, (_, k) => {
        const a = ((k + 0.5) / sides) * Math.PI * 2;
        const n = span.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        return { p: p.clone().addScaledVector(n, r), n };
      });
    });
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const push = (q: { p: THREE.Vector3; n: THREE.Vector3 }, n = q.n): void => { pos.push(...q.p.toArray()); nor.push(...n.toArray()); col.push(c.r, c.g, c.b); };
    for (let i = 0; i < (closed ? v.length : last); i++) {
      const [a, b] = [rings[i]!, rings[(i + 1) % v.length]!];
      for (let k = 0; k < sides; k++) {
        const l = (k + 1) % sides;
        for (const q of [a[k]!, b[k]!, b[l]!, a[k]!, b[l]!, a[l]!]) push(q);
      }
    }
    if (!closed) for (const [ring, n, back] of [[rings[0]!, dirs[0]!.clone().negate(), true], [rings[last]!, dirs[last]!, false]] as const)
      for (let k = 1; k + 1 < sides; k++) for (const q of back ? [ring[0]!, ring[k]!, ring[k + 1]!] : [ring[0]!, ring[k + 1]!, ring[k]!]) push(q, n);
    this.add(geometry(pos, nor, col), tone, [0, 0, 0], undefined, r < 0.03);
    return this;
  }

  /** The shared last step (finish.ts: grain, hammer marks, worn edges, the shadow of the joints, a dark foot) and the parts go into g: one material. */
  finish(g: THREE.Object3D): void {
    for (const w of this.walls) {
      const geo = geometry(w.pos, w.nor, w.col);
      geo.userData.noShadow = true;
      this.parts.push({ geo, matrix: w.frame, mat: w.mat });
    }
    this.walls.length = 0;
    finishParts(this.parts.map((p) => ({ geo: p.geo, mat: p.mat, place: p.matrix, ...(p.grain ? { grain: p.grain } : {}) })), { foot: this.foot, ao: this.ao, budget: 0, lean: true });
    for (const part of this.parts) {
      const mesh = new THREE.Mesh(part.geo, finishMaterialLean());
      mesh.applyMatrix4(part.matrix);
      g.add(mesh);
    }
    this.parts.length = 0;
  }
}

/** A flat plate of w x h facing +z, finished like the pieces it lies on (it joins their batch: no draw call of its own). */
export function craftPlate(tone: Tone, w: number, h: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const c = toneOf(tone);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [c.r, c.g, c.b]).flat(), 3));
  geo.deleteAttribute('uv');
  finishParts([{ geo, mat: matOf(tone), grain: [0, 1, 0] }], { foot: 0, ao: 0, budget: 0, lean: true });
  return new THREE.Mesh(geo, finishMaterialLean());
}

function geometry(pos: number[], nor: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** A plain mug of glazed clay (royal) or pewter, square handle to +x. 0.2 high at s = 1. */
export function plainMug(c: Craft, x: number, y: number, z: number, tone: Tone = 'royal', s = 1, turn = 0): void {
  c.at([x, y, z], [0, turn, 0], s, () => {
    c.turn([[0, 0], [0.11, 0], [0.112, 0.03], [0.094, 0.045], [0.09, 0.165], [0.102, 0.2], [0.082, 0.2], [0, 0.17]], 8, tone, 0, 0, 0, { tones: [undefined, undefined, undefined, undefined, undefined, undefined, 'dark'] });
    for (const hy of [0.045, 0.135]) c.board(0.08, 0.03, 0.036, tone, 0.12, hy, 0, { edge: 0, trim: true });
    c.board(0.03, 0.12, 0.042, tone, 0.165, 0.045, 0, { edge: 0.008 });
  });
}

/** Stave mug: two iron bands, a square brass handle, foam over the rim. 0.2 high at s = 1. */
export function staveMug(c: Craft, x: number, y: number, z: number, foam = true, s = 1, turn = 0, tone: Tone = 'oak'): void {
  c.at([x, y, z], [0, turn, 0], s, () => {
    const n = 8;
    c.turn([[0, 0], [0.108, 0], [0.096, 0.19], [0, 0.19]], n, tone, 0, 0, 0, { staves: true, tones: [tone, tone, foam ? 'foam' : 'dark'] });
    c.band(0.107, 0.02, 0.056, 0.014, n, 'petrol', 0, 0, 0, 0.105);
    c.band(0.101, 0.13, 0.162, 0.014, n, 'petrol', 0, 0, 0, 0.099);
    for (const hy of [0.035, 0.135]) c.board(0.075, 0.03, 0.036, 'brass', 0.13, hy, 0, { edge: 0, trim: true });
    c.board(0.03, 0.138, 0.042, 'brass', 0.17, 0.031, 0, { edge: 0.008 });
    if (foam) {
      c.turn([[0, 0], [0.112, 0.006], [0.108, 0.034], [0.062, 0.056], [0, 0.056]], n, 'foam', 0, 0.184, 0, {});
      c.board(0.04, 0.075, 0.022, 'foam', -0.02, 0.118, 0.105, { edge: 0.008, trim: true, rot: [-0.06, 0, 0] });
    }
  });
}
