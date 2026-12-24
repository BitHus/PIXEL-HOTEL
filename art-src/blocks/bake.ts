// Bakes every block face into client/src/assets/blocks/faces.webp (see client/src/three/blocks/faceAtlas.ts for the layout):
//   npx tsx art-src/blocks/bake.ts [ids,comma]     (ids = only those tiles; the rest is kept from the last lossless bake in art-src/blocks/.cache)
// Writes client/src/assets/blocks/faces.json next to it: the look of every tile at bake time (faceAtlas.test.ts asks for a new bake when one changed).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { blockLook } from '../../client/src/three/blocks/blockLooks.ts';
import { EXTRA_FACES, extraTile, FREE_TILES } from '../../client/src/three/blocks/faceVariants.ts';
import { FACE_INNER, FACE_PAD, FACE_TILE, faceSlot, LAMP_SHARE, RANK_SHARE, ROOM_FACES, SHEET_H, SHEET_W, tileAt } from '../../client/src/three/blocks/faceAtlas.ts';
import { SEAM } from '../../client/src/three/blocks/heightReads.ts';
import { PAINTED } from '../../client/src/three/realm/realmMeshCore.ts';
import { getBlockType, isBlockId } from '../../shared/src/index.ts';
import { drawFace, N } from './facePatterns.ts';

const self = fileURLToPath(import.meta.url);
const here = dirname(self);
const out = resolve(here, '../../client/src/assets/blocks');
const cacheDir = resolve(here, '.cache');
const cache = resolve(cacheDir, 'faces.png');
const BYTES = FACE_TILE * FACE_TILE * 4;

/** One face as a finished tile: half size, its own continuation round it, light in the alpha. */
function tile(id: string, top: boolean, v = 0): Uint8Array {
  if (id === 'gold') return new Uint8Array(BYTES).map((_, i) => (i % 4 === 3 ? Math.round(255 * (1 - 0.5 * RANK_SHARE.ultra_rare! * 0.6)) : 255)); // the line of a joined block: white, its colour comes from the mesh
  const f = drawFace(blockLook(id), id, top, v);
  if (id === 'tidestone' && !top && (v === 1 || v === 3)) { // the lip and the foot end exactly like the middle, so no seam shows down the fall
    const mid = drawFace(blockLook(id), id, false, 2);
    for (let y = 0; y < 30; y++) for (let x = 0; x < N; x++) {
      const i = (v === 1 ? N - 1 - y : y) * N + x, k = Math.max(0, 1 - Math.max(0, y - 6) / 24);
      for (let c = 0; c < 3; c++) f.rgb[i * 3 + c] = f.rgb[i * 3 + c]! * (1 - k) + mid.rgb[i * 3 + c]! * k;
      f.e[i] = f.e[i]! * (1 - k) + mid.e[i]! * k;
    }
  }
  const k = N / FACE_INNER;
  const small = new Float32Array(FACE_INNER * FACE_INNER * 4);
  for (let y = 0; y < FACE_INNER; y++) for (let x = 0; x < FACE_INNER; x++)
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const s = (y * k + j) * N + x * k + i, d = (y * FACE_INNER + x) * 4;
      for (let c = 0; c < 3; c++) small[d + c]! += f.rgb[s * 3 + c]! / (k * k);
      small[d + 3]! += f.e[s]! / (k * k);
    }
  const share = (isBlockId(id) && RANK_SHARE[getBlockType(id).rank]) || LAMP_SHARE;
  const t = new Uint8Array(BYTES);
  const w = (v: number): number => (v - FACE_PAD + FACE_INNER) % FACE_INNER;
  // falling water has a lip and a foot: its margin above and below goes straight on (else the foot would shine through over the lip)
  const wy = id === 'tidestone' && !top ? (v: number): number => Math.min(FACE_INNER - 1, Math.max(0, v - FACE_PAD)) : w;
  for (let y = 0; y < FACE_TILE; y++) for (let x = 0; x < FACE_TILE; x++) {
    const s = (wy(y) * FACE_INNER + w(x)) * 4, d = (y * FACE_TILE + x) * 4;
    for (let c = 0; c < 3; c++) t[d + c] = Math.round(Math.min(1, Math.max(0, small[s + c]!)) * 255);
    t[d + 3] = Math.round(255 * (1 - 0.5 * share * Math.min(1, small[s + 3]!)));
  }
  return t;
}

const part = process.argv.indexOf('--part');
if (part > 0) {
  // a helper process: draws its share and writes the raw tiles (top, side, top, side ...)
  const ids = process.argv[part + 1]!.split(',');
  const extra = (id: string): Uint8Array[] => EXTRA_FACES.filter(([e]) => e === id).map(([, p, v]) => tile(id, p === 'top', v));
  writeFileSync(process.argv[part + 2]!, Buffer.concat(ids.flatMap((id) => (id === 'gold' ? extra(id) : [tile(id, true), tile(id, false), ...extra(id)]))));
} else {
  const only = process.argv[2]?.split(',');
  const all = [...PAINTED, ...ROOM_FACES];
  const ids = [...(only ?? all), 'gold'];
  if (EXTRA_FACES.length > FREE_TILES) throw new Error(`${EXTRA_FACES.length} extra faces, ${FREE_TILES} places`);
  mkdirSync(out, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });
  let sheet: Buffer;
  if (only && existsSync(cache)) sheet = await sharp(cache).ensureAlpha().raw().toBuffer();
  else {
    sheet = Buffer.alloc(SHEET_W * SHEET_H * 4, 238);
    for (let i = 3; i < sheet.length; i += 4) sheet[i] = 255;
  }
  const put = (px: Uint8Array, slot: number, side: boolean): void => {
    const { x, y } = tileAt(slot, side);
    for (let j = 0; j < FACE_TILE; j++) sheet.set(px.subarray(j * FACE_TILE * 4, (j + 1) * FACE_TILE * 4), ((y + j) * SHEET_W + x) * 4);
  };
  // the ground's own top tile: plain (the grass colour comes from the mesh), with the soft line between two cells; its middle stays 238
  const rim = new Uint8Array(BYTES);
  for (let y = 0; y < FACE_TILE; y++) for (let x = 0; x < FACE_TILE; x++) {
    const at = (v: number): number => ((v - FACE_PAD + FACE_INNER) % FACE_INNER + 0.5) / FACE_INNER;
    const e = Math.min(at(x), at(y), 1 - at(x), 1 - at(y));
    const v = Math.round(Math.min(255, 238 * (e < 0.016 ? SEAM.rim : e < 0.073 ? SEAM.glint : 1)));
    rim.set([v, v, v, 255], (y * FACE_TILE + x) * 4);
  }
  put(rim, 0, false);
  const extras: [number, Uint8Array][] = [];
  const jobs = Math.min(3, ids.length);
  await Promise.all(Array.from({ length: jobs }, (_, w) => new Promise<void>((ok, no) => {
    const mine = ids.filter((_, i) => i % jobs === w);
    const file = resolve(cacheDir, `part${w}.raw`);
    const p = spawn(process.execPath, [...process.execArgv, self, '--part', mine.join(','), file], { stdio: 'inherit' });
    p.on('error', no);
    p.on('exit', (code) => {
      if (code !== 0) return no(new Error(`part ${w} stopped with ${code}`));
      const raw = readFileSync(file);
      let at = 0;
      const next = (): Uint8Array => raw.subarray(at * BYTES, ++at * BYTES);
      for (const id of mine) {
        if (id !== 'gold') {
          const top = next(), side = next();
          put(top, faceSlot(id), false);
          put(side, faceSlot(id), true);
          if (id === 'dirt') put(side, 0, true); // the land's own ground: the same grass edge and earth
        }
        EXTRA_FACES.forEach(([e], i) => { if (e === id) extras.push([extraTile(i), next()]); });
      }
      ok();
    });
  })));
  for (const [t, px] of extras) put(px, t >> 1, (t & 1) === 1); // last: some stand where a hidden top was
  const img = (): sharp.Sharp => sharp(sheet, { raw: { width: SHEET_W, height: SHEET_H, channels: 4 } });
  await img().png({ compressionLevel: 3 }).toFile(cache);
  const info = await img().webp({ quality: 88, alphaQuality: 100, smartSubsample: true, effort: 5, exact: true }).toFile(resolve(out, 'faces.webp'));
  writeFileSync(resolve(out, 'faces.json'), JSON.stringify(Object.fromEntries(all.map((id) => [id, blockLook(id).key]))).replace(/","/g, '",\n"') + '\n');
  console.log(`${ids.length} blocks, ${Math.round(info.size / 1024)} KB`);
}
