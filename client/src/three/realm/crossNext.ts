import {
  feetCell, realmPlaceProblem, standable, type RealmBody, type RealmCell, type RealmDrop, type RealmGrid, type RealmState,
} from '@pixel-hotel/shared';

type Pickup = Pick<RealmDrop, 'from' | 'item' | 'qty'>;

/** Only physical pickups from the three starter block crosses, once per material each session.
 * A single bonus block from a non-block splice is not a building harvest. */
export function crossNext(picked: readonly Pickup[], shown: ReadonlySet<string>) {
  for (const { from, item, qty } of picked) {
    if (from !== 'splice' || qty < 2 || shown.has(item)) continue;
    if (item !== 'brick' && item !== 'mossy_stone' && item !== 'clay') continue;
    const total = picked.reduce((sum, d) => d.from === 'splice' && d.item === item ? sum + d.qty : sum, 0);
    const label = item === 'brick' ? 'bricks for posts' : item === 'clay' ? 'clay blocks' : 'mossy stones';
    return { item, text: `${total} ${label}` };
  }
  return null;
}

export interface BuildSite {
  grid: RealmGrid;
  realm: Pick<RealmState, 'plants' | 'trees'>;
  body: RealmBody;
  tool: string | null;
}

/** Two single-block posts and a clear, walkable gap. Try all four sides before looking farther away. */
export function gardenPosts({ grid, realm, body }: BuildSite): RealmCell[] | null {
  const feet = feetCell(body);
  for (const distance of [1, 2, 3]) {
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const row = [0, -1, 1].map(offset => ({
        x: feet.x + distance * dx + offset * dz, y: feet.y, z: feet.z + distance * dz - offset * dx,
      }));
      if (row.every(c => standable(grid, c.x, c.y, c.z) && !realmPlaceProblem(realm, grid, c, body))) return row.slice(1);
    }
  }
  return null;
}

/** Fixed targets. Ordinary block placement fills each ghost. Switching tools or walking away ends the hint. */
export function remainingPosts(site: BuildSite | null, item: string, posts: RealmCell[]): RealmCell[] {
  if (!site || site.tool !== item) return [];
  return posts.filter(c => standable(site.grid, c.x, c.y, c.z) && !realmPlaceProblem(site.realm, site.grid, c, site.body));
}
