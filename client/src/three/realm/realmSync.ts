// REALM SYNC (B1 S3): the client's OWN decoded copy of the saved realm (for the mesher, the ray picks and the stick's moveStep). It is
// decoded once on entry (shared decodeRealm on a copied palette, so nothing here can touch the saved state) and, after a change, only
// the chunks the GameAPI named are decoded again from the saved diff (shared decodeChunk). No rules: the API decided the change.
import { chunkKey, decodeChunk, decodeRealm, getCell, kindFlags, parseRealmKey, pondBaseChunk, R_AIR, R_WATER, REALM_CHUNK, setCell, type RealmGrid, type RealmTerrain } from '@pixel-hotel/shared';

/** A grid of the saved realm that shares no array with it. */
export function gridOf(realm: RealmTerrain): RealmGrid {
  return decodeRealm({ ...realm, palette: [...realm.palette] });
}

/** Brings the palette (append-only) and the named chunks of `g` up to the saved realm. Returns the chunks it rewrote. */
export function syncChunks(g: RealmGrid, realm: RealmTerrain & { water?: readonly string[] }, chunks: readonly { cx: number; cz: number }[]): { cx: number; cz: number }[] {
  for (let i = g.palette.length; i < realm.palette.length; i++) {
    g.palette.push(realm.palette[i]!);
    g.flags[i] = kindFlags(realm.palette[i]!);
  }
  const C = REALM_CHUNK;
  const done: { cx: number; cz: number }[] = [];
  const seen = new Set<string>();
  for (const { cx, cz } of chunks) {
    const k = chunkKey(cx, cz);
    if (seen.has(k) || cx < 0 || cz < 0 || cx * C >= g.w || cz * C >= g.d) continue;
    seen.add(k);
    const base = pondBaseChunk(g.gen, g.seed, g.size, cx, cz);
    const diff = realm.chunks[k];
    const cells = diff === undefined ? base : decodeChunk(diff, base, realm.palette.length);
    for (let y = 0; y < g.h; y++)
      for (let lz = 0; lz < C; lz++) g.cells.set(cells.subarray((y * C + lz) * C, (y * C + lz + 1) * C), (y * g.d + cz * C + lz) * g.w + cx * C);
    done.push({ cx, cz });
  }
  // REALM WATER 3D: the saved diff holds PLACED water as air (codec.ts); lay it back like decodeRealm does, so a block placed or broken in
  // a chunk with a poured pond never empties the pond on screen.
  if (done.length > 0)
    for (const k of realm.water ?? []) {
      const p = parseRealmKey(k);
      if (!p || p.y <= 0 || !seen.has(chunkKey(Math.floor(p.x / C), Math.floor(p.z / C)))) continue;
      if (getCell(g, p.x, p.y, p.z) === R_AIR) setCell(g, p.x, p.y, p.z, R_WATER);
    }
  return done;
}
