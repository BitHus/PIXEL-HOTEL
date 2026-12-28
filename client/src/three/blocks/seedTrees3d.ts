// Port of codex-blender/bomen.py in cell units (Y up). All blocks share the same profiles.
// Bands have open ends where they meet soil, wood or another band.
import * as THREE from 'three';
import { getMaterialType, paletteColor, seedProduct, type MaterialId, type PaletteName, type Rank, type SeedId } from '@pixel-hotel/shared';
import { seedLook, type SeedLook } from '../fx/seedLooks.ts';
import { lifted, lumOf, pipColours } from '../fx/seedPip3d.ts';
import { seedRankMarks } from '../fx/seedRank.ts';
import { treeSkin } from './treeSkin.ts';

export type TreeStage = 'sprout' | 'small' | 'half' | 'full';
export const SEED_TREE_TRI_BUDGET = 320;
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const geometry = new Map<string, THREE.BufferGeometry>();

type Point = [number, number, number];
type UV = [number, number];
const square = [[-1,-1],[1,-1],[1,1],[-1,1]] as const;
const bevel = [[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72],[-1,-.72]] as const;
const earth = ['#663722', '#80462e', '#90543a', '#a76441'];
const green = '#23ad36';
const lime = '#79ee2d';
const silver = paletteColor('silver');
// the gold of the seed's own picture
const gold = paletteColor('gold');
const butter = paletteColor('butter');

class Surface {
  positions: number[] = [];
  uv: number[] = [];
  colors: number[] = [];

  face(points: Point[], paint: string | UV[]): void {
    const color = typeof paint === 'string' ? new THREE.Color(paint) : null;
    for (let k = 2; k < points.length; k++) {
      for (const i of [0, k - 1, k]) {
        this.positions.push(...points[i]!);
        if (typeof paint === 'string') this.colors.push(color!.r, color!.g, color!.b);
        else this.uv.push(...paint[i]!);
      }
    }
  }

  band(a: Point[], b: Point[], paint: (i: number) => string | UV[] | null): void {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const p = paint(i);
      if (p) this.face([a[i]!, a[j]!, b[j]!, b[i]!], p);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    if (this.colors.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

function ring(n: number, r: number, h: number, x = 0, z = 0, rough = 0, bump = 0): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = 2 * Math.PI * i / n;
    const noise = Math.sin(i * 4);
    const radius = r * (1 + rough * noise);
    return [x + radius * Math.cos(angle), h + bump * noise, z - radius * Math.sin(angle)];
  });
}

function leaves(s: Surface, height: number, scale: number, golden: boolean): void {
  for (const sign of [-1, 1]) {
    const points = [[0,0,0],[.09,-.093,.055],[.21,-.073,.089],[.28,0,.14],[.16,.094,.125],[.07,.07,.07],[.14,0,.126],[.14,0,.035]]
      .map(([x,z,y]): Point => [sign * scale * x!, height + scale * y!, -sign * scale * z!]);
    const dark = golden ? gold : green;
    for (let i = 0; i < 6; i++) {
      const a = points[i]!, b = points[(i + 1) % 6]!;
      s.face([a,b,points[6]!], i < 3 ? (golden ? butter : lime) : dark);
      s.face([b,a,points[7]!], dark);
    }
  }
}

/** The rank marks of the seed's picture, on the plant: a silver collar round the sprout (rare), a gold one (ultra rare),
 *  and with it a gold belt round the crown or the seed and a gold foot (legendary). At most 28 triangles: a ripe tree has no more to spare. */
function rankMarks(s: Surface, stage: TreeStage, rank: Rank): void {
  const m = seedRankMarks(rank);
  if (!m.sheen) return;
  const y = { sprout: .345, small: .54, half: .875, full: .875 }[stage];
  const [side, lid] = m.collar ? [gold, butter] : [paletteColor('steel'), silver];
  const rim = ring(6, .165, y + .03);
  if (!m.halo) s.band(ring(6, .165, y - .02), rim, () => side);
  s.band(m.halo ? ring(6, .175, y - .01) : rim, ring(6, .06, y + .05), i => i % 2 ? lid : side);
  if (!m.halo) return;
  if (stage === 'sprout') {
    s.band(ring(8, .235, .15), ring(8, .195, .215), i => i % 2 ? butter : gold);
    return;
  }
  const [w, d, belt, z] = stage === 'small' ? [.49, .44, .4, 0] : [stage === 'half' ? .56 : .44, .52, .72, -.045];
  const loop = (k: number, h: number): Point[] => bevel.map(([a, b]) => [a * (w / 2 + k), belt + h, z - b * (d / 2 + k)]);
  s.band(loop(.022, 0), loop(-.004, .065), i => i % 2 ? butter : gold);
}

function mound(s: Surface, golden: boolean): void {
  let prev = ring(14,.335,0,0,0,.13);
  for (const [j, next] of [ring(14,.31,.063,0,0,.11,.021), ring(14,.25,.133,0,0,.08,.015), ring(14,.199,.15)].entries()) {
    s.band(prev, next, i => earth[[0,2,1][j]! + i % 2]!);
    prev = next;
  }
  for (const [a,r,size] of [[-1.61,.325,.05],[-.42,.32,.043],[-.18,.37,.023],[1.4,.31,.045]] as const) {
    const x = r * Math.cos(a), z = -r * Math.sin(a);
    const top = ring(5,size*.65,size*.81,x,z);
    s.band(ring(5,size,0,x,z), top, () => earth[1]!);
    s.face(top, earth[3]!);
  }
  leaves(s,.395,.57,golden);
}

function pip(s: Surface): void {
  let prev = ring(14,.199,.15);
  let low = .02;
  for (const [r,h] of [[.20,.194],[.164,.29],[.098,.365],[.034,.401]] as const) {
    const next = ring(14,r,h);
    const high = .02 + (h-.15)*3.8;
    // Show one complete face on either side, with the seam at the edges.
    const u = (i: number) => .5 + .48 * Math.cos(2 * Math.PI * i / 14);
    s.band(prev,next,i => [[u(i),low],[u(i+1),low],[u(i+1),high],[u(i),high]]);
    prev = next;
    low = high;
  }
  s.face(prev, prev.map(() => [.5,.98]));
}

function crown(s: Surface, x: number, z: number, base: number, w: number, d: number, h: number, hidden: readonly number[] = []): void {
  let prev: Point[] = [];
  let low = .02;
  for (const [level,r] of [[0,.75],[.16,1],[.79,.96],[1,.68]] as const) {
    const next = bevel.map(([a,b]): Point => [x+a*w*r/2,base+h*level,z-b*d*r/2]);
    const high = Math.min(.98,level);
    if (!prev.length) s.face([...next].reverse(), next.map(() => [.5,.04]));
    // `hidden` = the sides of the top bevel that lie inside the middle crown
    else s.band(prev,next,i => {
      if (level === 1 && hidden.includes(i)) return null;
      const left = i%2 ? .88 : .12, right = i%2 ? .99 : .88;
      return [[left,low],[right,low],[right,high],[left,high]];
    });
    prev = next;
    low = high;
  }
  s.face(prev, bevel.map(([a,b]) => [.5+a*.34,.76+b*.2]));
}

/** The little blocks of a ripe tree: how far out they sit, how far forward, half their width, and their height above the fork. */
const FRUIT = { x: .33, z: .06, r: .112, y: .575, tilt: .026, top: .254 };
/** Where the ripe glint sits: on the front corner of the higher little block (in the model's own space). */
export const TREE_GLINT = new THREE.Vector3(FRUIT.x + .02, FRUIT.y + FRUIT.tilt + FRUIT.top, FRUIT.z + .07);

function fork(s: Surface, part: string, stage: TreeStage, trunk: string, golden: boolean, foot: boolean): void {
  const young = stage === 'small', ripe = stage === 'full';
  if (part === 'wood') {
    const mid = ring(8,.20,.059,0,0,.08,.008);
    s.band(ring(8,.263,0,0,0,.08), mid, i => earth[i%2]!);
    s.band(mid, ring(8,.087,.083,0,0,.08,.01), i => foot ? (i%2 ? butter : gold) : earth[1+i%2]!);
    s.band(ring(5,young ? .115 : .134,.03), ring(5,young ? .055 : .064,young ? .29 : .55), () => trunk);
    leaves(s,young ? .52 : .86,young ? 1.08 : 1,golden);
  } else if (part === 'crown') {
    if (young) crown(s,0,0,.22,.49,.44,.325);
    else crown(s,0,-.045,.477,ripe ? .44 : .56,.52,.403);
  }
  if (young) return;
  for (const sign of [-1,1]) {
    const top = FRUIT.y + sign*FRUIT.tilt;
    const box = (r: number, y: number) => square.map(([a,b]): Point => [sign*FRUIT.x+a*r,top+y,FRUIT.z-b*r]);
    if (part === 'wood') {
      s.band(ring(5,.071,.17),ring(5,.058,.4,sign*.29),() => trunk);
      if (ripe) {
        // the cup closes on the little block itself
        s.band(box(.085,-.024),box(FRUIT.r,.036),i => i%2 ? (golden ? butter : lime) : (golden ? gold : green));
      }
    } else if (part === 'crown') crown(s,sign*.264,0,top-.275,.346,.378,.275,sign > 0 ? [5,6,7] : [2,3]);
    else {
      const lid = box(FRUIT.r,FRUIT.top);
      s.band(box(FRUIT.r,.03),lid,() => [[.02,.02],[.98,.02],[.98,.98],[.02,.98]]);
      s.face(lid,[[.2,.65],[.8,.65],[.8,.95],[.2,.95]]);
    }
  }
}

export function trunkColour(look: SeedLook): PaletteName {
  const { a, b } = pipColours(look);
  return lifted(lumOf(a) <= lumOf(b) ? a : b, 0.05);
}

export function seedTreeModel(seed: string, stage: TreeStage): THREE.Group {
  const group = new THREE.Group();
  group.name = `seedTree:${seed}:${stage}`;
  const block = seedProduct(seed as SeedId);
  const skin = treeSkin(block);
  const trunk = paletteColor(trunkColour(seedLook(seed)));
  const { rank } = getMaterialType(seed as MaterialId);
  const golden = seedRankMarks(rank).goldLeaves;
  for (const part of ['wood','crown','fruit']) {
    if (part === 'fruit' && stage !== 'full') continue;
    const tint = part === 'wood' ? rank + (stage === 'sprout' ? '' : trunk) : '';
    const key = stage + part + tint;
    let geo = geometry.get(key);
    if (!geo) {
      const surface = new Surface();
      if (stage !== 'sprout') fork(surface,part,stage,trunk,golden,seedRankMarks(rank).halo);
      else if (part === 'wood') mound(surface,golden);
      else pip(surface);
      if (part === 'wood') rankMarks(surface,stage,rank);
      geo = surface.build();
      geometry.set(key,geo);
    }
    const mesh = new THREE.Mesh(geo,part === 'wood' ? woodMat : skin);
    mesh.name = part;
    mesh.castShadow = stage !== 'sprout' && part !== 'fruit';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Triangles of a model (the budget tests). */
export function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((x) => {
    const geo = (x as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!(x as THREE.Mesh).isMesh || !geo) return;
    n += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
  });
  return n;
}
