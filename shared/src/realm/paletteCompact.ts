// SPLICE TREE S4 PALETTE COMPACTION (docs/PLAN-SPLICE-TREE.md 2.9, fact 3): a land's palette is append-only while you play, so every kind
// ever placed keeps a place (stairs take 4, one per facing) even when the last block of it was broken. On LOAD (saveRepair.ts) the kinds
// no saved chunk names any more are taken out and the chunk strings renumbered. Kept always: the base palette of the generator (the
// codec's base terrain uses those indices) and every terrain kind "t:..." (granite.ts reads the palette to know its veins were laid).
// Pure string work on the codec's diff format: no terrain is generated, the cells never change, only the numbers that name them.
import { REALM_PALETTE_COMPACT_AT } from '../config/realm.ts';
import { basePaletteOf } from './grid.ts';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** The tokens of a chunk diff: [index or -1 for '.', count digits]. Throws on a damaged string (like decodeChunk). */
function tokens(s: string): [number, string][] {
  const out: [number, string][] = [];
  let p = 0;
  while (p < s.length) {
    const ch = s[p]!;
    let idx: number;
    if (ch === '.') {
      idx = -1;
      p++;
    } else if (ch === '_') {
      idx = Number.parseInt(s.slice(p + 1, p + 3), 36);
      p += 3;
    } else {
      idx = LETTERS.indexOf(ch);
      p++;
    }
    if (Number.isNaN(idx) || idx < -1) throw new Error('bad realm chunk token');
    let q = p;
    while (q < s.length && s.charCodeAt(q) >= 48 && s.charCodeAt(q) <= 57) q++;
    out.push([idx, s.slice(p, q)]);
    p = q;
  }
  return out;
}

const token = (idx: number): string => (idx < 0 ? '.' : idx < LETTERS.length ? LETTERS[idx]! : `_${idx.toString(36).padStart(2, '0')}`);

/**
 * The realm with its unused palette kinds taken out and every chunk renumbered (the SAME object when nothing is unused). A kind is used
 * when any chunk diff names its index. Never touches the base kinds or a "t:" kind. Only from `at` kinds on (REALM_PALETTE_COMPACT_AT). Pure.
 */
export function compactRealmPalette<R extends { gen: number; palette: string[]; chunks: Record<string, string> }>(realm: R, at = REALM_PALETTE_COMPACT_AT): R {
  if (realm.palette.length < at) return realm; // far from full: keep the save exactly as written
  const base = basePaletteOf(realm.gen).length;
  const used = new Set<number>();
  const parsed = new Map<string, [number, string][]>();
  for (const [key, diff] of Object.entries(realm.chunks)) {
    const list = tokens(diff);
    parsed.set(key, list);
    for (const [idx] of list) if (idx >= 0) used.add(idx);
  }
  // Covering grass on placed dirt needs its original slot even in a full palette.
  if (used.has(realm.palette.indexOf('dirt@grass'))) used.add(realm.palette.indexOf('dirt'));
  const keep = (i: number): boolean => i < base || realm.palette[i]!.startsWith('t:') || used.has(i);
  if (realm.palette.every((_, i) => keep(i))) return realm;
  const map = new Map<number, number>();
  const palette: string[] = [];
  realm.palette.forEach((k, i) => {
    if (!keep(i)) return;
    map.set(i, palette.length);
    palette.push(k);
  });
  const chunks: Record<string, string> = {};
  for (const [key, list] of parsed) chunks[key] = list.map(([idx, n]) => token(idx < 0 ? -1 : map.get(idx)!) + n).join('');
  return { ...realm, palette, chunks };
}
