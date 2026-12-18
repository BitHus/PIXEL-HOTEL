import { describe, expect, it } from 'vitest';
import { blockPrice, catalogBlocks, catalogPrice, catalogTypes } from './economy.ts';
import { HATS, hatCatalogPrice } from './clothing.ts';
import { seedsForSale } from './farm.ts';
import { PACK_TYPES } from './packs.ts';
import { STYLE_TYPES } from './styles.ts';
import {
  buildHub, hubBack, hubColumns, hubIsNew, hubCountText, hubLeaves, hubMatches, hubPathOf, hubResolve, hubSearch, hubTotal, shopGoods, shopHubOn,
  HUB_COVER_MAX, HUB_NEW_DAYS, HUB_REST_ID, HUB_TAB_PATHS, SHOP_HUB, type HubData, type HubGood, type HubTile,
} from './shopHub.ts';

const all = (tiles: readonly HubTile[]): HubTile[] => tiles.flatMap((t) => [t, ...all(t.children)]);
const good = (kind: HubGood['kind'], id: string, traits: string[] = []): HubGood => ({ key: `${kind}:${id}`, kind, id, name: id, price: 3, rank: 'common', traits });

describe('shopGoods: everything the catalog sells', () => {
  it('lists every pack, catalog piece, style, block, seed and hat once, at the catalog price', () => {
    const goods = shopGoods();
    const n = PACK_TYPES.length + catalogTypes().length + STYLE_TYPES.filter((s) => s.inCatalog).length + catalogBlocks().length + seedsForSale().length + HATS.filter((h) => hatCatalogPrice(h.id) !== null).length;
    expect(goods).toHaveLength(n);
    expect(new Set(goods.map((g) => g.key)).size).toBe(n);
    expect(goods.find((g) => g.key === 'furniture:chair')?.price).toBe(catalogPrice('chair'));
    expect(goods.find((g) => g.key === 'block:dirt')?.price).toBe(blockPrice('dirt'));
    expect(goods.find((g) => g.key === 'pack:basic_seeds')?.price).toBe(PACK_TYPES.find((p) => p.id === 'basic_seeds')!.gemPrice);
    expect(goods.every((g) => g.price > 0 && g.name.length > 0)).toBe(true);
  });
  it('packs only: nothing but the packs', () => {
    const goods = shopGoods(true);
    expect(goods.map((g) => g.kind)).toEqual(PACK_TYPES.map(() => 'pack'));
  });
  it('furniture traits come from the type (flags, seats, flat, where it goes)', () => {
    const t = (id: string) => shopGoods().find((g) => g.key === `furniture:${id}`)!.traits;
    expect(t('chair')).toEqual(expect.arrayContaining(['sittable', 'seats', 'in:both', 'cat:home_furniture']));
    expect(t('rug')).toContain('flat');
    expect(t('chair')).not.toContain('flat');
    expect(t('stove')).toEqual(expect.arrayContaining(['cooks', 'light', 'in:shop']));
    expect(t('sign')).toContain('wall');
  });
});

describe('buildHub: the full catalog', () => {
  const goods = shopGoods();
  const tiles = buildHub(goods);
  it('every sellable thing sits in exactly one leaf', () => {
    const keys = hubLeaves(tiles).flatMap((l) => l.goods.map((g) => g.key));
    expect([...keys].sort()).toEqual(goods.map((g) => g.key).sort());
    expect(hubTotal(tiles)).toBe(goods.length);
  });
  it("today's data needs no automatic 'More' tile and no tile is empty", () => {
    expect(tiles.some((t) => t.id === HUB_REST_ID)).toBe(false);
    for (const t of all(tiles)) if (t.kind === 'leaf' || t.kind === 'group' || t.kind === 'featured') expect(t.count, t.id).toBeGreaterThan(0);
  });
  it('the root is in data order: the featured shortcut, then the nodes shown in the full catalog', () => {
    expect(tiles.map((t) => t.id)).toEqual(['first_buys', 'packs', 'furniture', 'styles', 'blocks', 'seeds', 'hats']);
    expect(tiles.find((t) => t.id === 'furniture')!.children.map((c) => c.id)).toEqual(['bar_kitchen', 'seats', 'tables', 'wall', 'decor', 'farm', 'storage']);
    expect(buildHub(goods).map((t) => t.id)).toEqual(tiles.map((t) => t.id));
  });
  it('counts: a leaf counts its goods, a group the sum of its sub-tiles, a page nothing', () => {
    const f = tiles.find((t) => t.id === 'furniture')!;
    expect(f.count).toBe(catalogTypes().length);
    expect(f.count).toBe(f.children.reduce((a, c) => a + c.count, 0));
    expect(tiles.find((t) => t.id === 'packs')!.count).toBe(PACK_TYPES.length);
    expect(hubCountText(f)).toBe(`${f.count} pieces`);
    expect(hubCountText({ count: 1, kind: 'leaf' })).toBe('1 piece');
  });
  it('the furniture leaves hold what their names say', () => {
    const ids = (id: string) => all(tiles).find((t) => t.id === id)!.goods.map((g) => g.id);
    expect(ids('bar_kitchen')).toEqual(expect.arrayContaining(['bar', 'register', 'tap_stand', 'brewing_barrel', 'stove', 'prep_table']));
    expect(ids('seats')).toEqual(expect.arrayContaining(['chair', 'sofa', 'bench', 'bar_stool', 'bed']));
    expect(ids('tables')).toEqual(expect.arrayContaining(['table', 'desk', 'long_table']));
    expect(ids('tables')).not.toContain('bar');
    expect(ids('wall')).toEqual(expect.arrayContaining(['sign', 'banner', 'menu_board']));
    expect(ids('decor')).toEqual(expect.arrayContaining(['lamp', 'plant', 'rug']));
    expect(ids('decor')).not.toContain('stove');
    expect(ids('farm')).toEqual(expect.arrayContaining(['scarecrow', 'straw_bale']));
  });
  it('exactly one tile carries the accent frame: the featured shortcut, whose goods also sit in their own leaf', () => {
    expect(all(tiles).filter((t) => t.accent).map((t) => t.id)).toEqual(['first_buys']);
    const f = tiles[0]!;
    expect(f.kind).toBe('featured');
    for (const g of f.goods) expect(hubPathOf(tiles, g.key).length, g.key).toBeGreaterThan(0);
  });
  it('covers: at most HUB_COVER_MAX pictures, each a real good or a glyph; a group shows one of each sub-tile first', () => {
    const keys = new Set(goods.map((g) => g.key));
    for (const t of all(tiles)) {
      expect(t.cover.length, t.id).toBeGreaterThan(0);
      expect(t.cover.length).toBeLessThanOrEqual(HUB_COVER_MAX);
      for (const k of t.cover) expect(k.startsWith('glyph:') || keys.has(k), `${t.id} ${k}`).toBe(true);
    }
    const f = tiles.find((t) => t.id === 'furniture')!;
    expect(f.cover).toEqual(f.children.slice(0, HUB_COVER_MAX).map((c) => c.cover[0]));
  });
  it('a season with a stall adds its tile first and moves the accent frame to it', () => {
    const on = buildHub(goods, { season: { id: 'midwinter', name: 'Midwinter' } });
    expect(on[0]).toMatchObject({ id: 'event', kind: 'link', name: 'Midwinter stall', link: 'midwinter', accent: true, count: 0 });
    expect(all(on).filter((t) => t.accent)).toHaveLength(1);
    expect(on.slice(1).map((t) => t.id)).toEqual(tiles.map((t) => t.id));
  });
  it('BIG-ALL-6: the season tile shows the event top line as its sub line when given, else no sub line', () => {
    const plain = buildHub(goods, { season: { id: 'midwinter', name: 'Midwinter' } })[0]!;
    const lead = buildHub(goods, { season: { id: 'midwinter', name: 'Midwinter', line: '12 days left.' } })[0]!;
    expect(hubCountText(plain)).toBe('');
    expect(hubCountText(lead)).toBe('12 days left.');
    expect(lead.line).toBe(plain.line);
    expect(lead.accent).toBe(true);
  });
  it('never a real-money tile: no tile or earn line offers money for coins', () => {
    const words = [...all(tiles).flatMap((t) => [t.name, t.line]), ...SHOP_HUB.earn.flatMap((e) => [e.name, e.line])].join(' ').toLowerCase();
    expect(words).not.toMatch(/\$|€|euro|dollar|buy coins|buy gems/);
    expect(SHOP_HUB.earnFoot.toLowerCase()).toContain('real money');
    expect(SHOP_HUB.earn.length).toBeGreaterThanOrEqual(4);
  });
});

describe('buildHub: packs only (CS4 SHOP_PACKS_ONLY)', () => {
  const goods = shopGoods(true);
  const tiles = buildHub(goods, { packsOnly: true });
  it('shows Packs and Find it (the Earn coins tile left the shop, owner 18 Dec); furniture, styles, blocks, seeds and hats hide', () => {
    expect(tiles.map((t) => t.id)).toEqual(['packs', 'find']);
    expect(tiles.find((t) => t.id === 'find')).toMatchObject({ kind: 'page', page: 'find' });
  });
  it('every pack sits in exactly one leaf; the featured shortcut hides (its goods are not sold here)', () => {
    expect(hubLeaves(tiles).flatMap((l) => l.goods.map((g) => g.id))).toEqual(PACK_TYPES.map((p) => p.id));
    expect(all(tiles).some((t) => t.kind === 'featured')).toBe(false);
  });
  it('Find it never shows in the full catalog', () => {
    expect(all(buildHub(shopGoods())).some((t) => t.id === 'find')).toBe(false);
  });
});

describe('buildHub: the rules on made-up data', () => {
  const hub: HubData = {
    featured: { id: 'feat', name: 'F', line: '', tint: 'a', keys: ['furniture:b', 'furniture:gone'] },
    event: null,
    earn: [],
    earnFoot: '',
    nodes: [
      { id: 'g', name: 'G', line: '', tint: 'a', children: [
        { id: 'first', name: 'First', line: '', tint: 'a', filter: { kind: 'furniture', any: ['x'] } },
        { id: 'second', name: 'Second', line: '', tint: 'a', since: '2026-12-01', filter: { kind: 'furniture', any: ['x', 'y'], none: ['z'] } },
        { id: 'empty', name: 'Empty', line: '', tint: 'a', filter: { kind: 'furniture', all: ['x', 'never'] } },
      ] },
      { id: 'lonely', name: 'Lonely', line: '', tint: 'a', children: [{ id: 'none', name: 'None', line: '', tint: 'a', filter: { kind: 'hat' } }] },
      { id: 'named', name: 'Named', line: '', tint: 'a', filter: { kind: ['seed', 'block'], ids: ['s1'] }, cover: ['seed:nope', 'glyph:gem'] },
    ],
  };
  const goods = [good('furniture', 'a', ['x', 'y']), good('furniture', 'b', ['y']), good('furniture', 'c', ['y', 'z']), good('seed', 's1'), good('seed', 's2')];
  const tiles = buildHub(goods, {}, hub);
  it('the first matching leaf takes a good; empty leaves and groups hide; the rest lands in More', () => {
    expect(tiles.map((t) => t.id)).toEqual(['feat', 'g', 'named', HUB_REST_ID]);
    const g = tiles.find((t) => t.id === 'g')!;
    expect(g.children.map((c) => [c.id, c.goods.map((x) => x.id)])).toEqual([['first', ['a']], ['second', ['b']]]);
    expect(tiles.find((t) => t.id === HUB_REST_ID)!.goods.map((x) => x.id)).toEqual(['c', 's2']);
    expect(hubTotal(tiles)).toBe(goods.length);
  });
  it('a featured key that is not sold is dropped; a cover key that is not sold too', () => {
    expect(tiles[0]!.goods.map((g) => g.id)).toEqual(['b']);
    expect(tiles.find((t) => t.id === 'named')!.cover).toEqual(['glyph:gem', 'seed:s1']);
  });
  it('since: a leaf keeps its day, a group shows the newest day of its sub-tiles', () => {
    const g = tiles.find((t) => t.id === 'g')!;
    expect(g.children.map((c) => c.since)).toEqual([null, '2026-12-01']);
    expect(g.since).toBe('2026-12-01');
    expect(tiles.find((t) => t.id === 'named')!.since).toBeNull();
  });
  it('hubMatches: kind, ids, any, all, none', () => {
    expect(hubMatches({ kind: 'hat' }, goods[0]!)).toBe(false);
    expect(hubMatches({ kind: 'furniture', all: ['x', 'y'] }, goods[0]!)).toBe(true);
    expect(hubMatches({ kind: 'furniture', all: ['x', 'y'] }, goods[1]!)).toBe(false);
    expect(hubMatches({ kind: 'furniture', none: ['z'] }, goods[2]!)).toBe(false);
    expect(hubMatches({ kind: 'seed', ids: ['s2'] }, goods[3]!)).toBe(false);
  });
});

describe('moving through the hub', () => {
  const tiles = buildHub(shopGoods());
  it('hubResolve follows a stored path and stops at an id that is gone', () => {
    expect(hubResolve(tiles, ['furniture', 'seats']).map((t) => t.id)).toEqual(['furniture', 'seats']);
    expect(hubResolve(tiles, ['furniture', 'gone', 'seats']).map((t) => t.id)).toEqual(['furniture']);
    expect(hubResolve(tiles, ['gone'])).toEqual([]);
    expect(hubResolve(buildHub(shopGoods(), { season: { id: 'midwinter', name: 'Midwinter' } }), ['event'])).toEqual([]);
  });
  it('hubPathOf finds the leaf of a good', () => {
    expect(hubPathOf(tiles, 'furniture:chair')).toEqual(['furniture', 'seats']);
    expect(hubPathOf(tiles, 'pack:basic_seeds')).toEqual(['packs']);
    expect(hubPathOf(tiles, 'furniture:nope')).toEqual([]);
  });
  it('Back / Escape: drop the picked thing, then one level up, then close', () => {
    expect(hubBack(['furniture', 'seats'], true)).toEqual({ t: 'unpick' });
    expect(hubBack(['furniture', 'seats'], false)).toEqual({ t: 'up', path: ['furniture'] });
    expect(hubBack(['furniture'], false)).toEqual({ t: 'up', path: [] });
    expect(hubBack([], false)).toEqual({ t: 'close' });
  });
  it('the old tab ids open a tile that exists', () => {
    const packsOnly = buildHub(shopGoods(true), { packsOnly: true });
    for (const [tab, path] of Object.entries(HUB_TAB_PATHS)) {
      const from = tab === 'find' ? packsOnly : tiles;
      expect(hubResolve(from, path).map((t) => t.id), tab).toEqual([...path]);
    }
  });
  it('search: by name, case ignored, each good once, nothing for an empty query', () => {
    const goods = shopGoods();
    expect(hubSearch(goods, '  ')).toEqual([]);
    const hits = hubSearch(goods, 'TABLE');
    expect(hits.map((g) => g.id)).toEqual(expect.arrayContaining(['table', 'long_table', 'prep_table']));
    expect(new Set(hits.map((g) => g.key)).size).toBe(hits.length);
  });
  it('NEW ribbon: from the since day for HUB_NEW_DAYS, until the tile was opened; never without a day', () => {
    const day = Date.UTC(2026, 11, 4);
    const d = 86_400_000;
    expect(hubIsNew(null, day, null)).toBe(false);
    expect(hubIsNew('2026-12-04', day, null)).toBe(true);
    expect(hubIsNew('2026-12-04', day - 1, null)).toBe(false);
    expect(hubIsNew('2026-12-04', day + HUB_NEW_DAYS * d - 1, null)).toBe(true);
    expect(hubIsNew('2026-12-04', day + HUB_NEW_DAYS * d, null)).toBe(false);
    expect(hubIsNew('2026-12-04', day + d, day + 5)).toBe(false);
    expect(hubIsNew('2026-12-04', day + d, day - d)).toBe(true);
    expect(hubIsNew('not a day', day, null)).toBe(false);
  });
  it('every since in the data is a real day', () => {
    const days = (ts: readonly HubTile[]): string[] => ts.flatMap((t) => [...(t.since ? [t.since] : []), ...days(t.children)]);
    for (const s of days(tiles)) expect(Number.isNaN(Date.parse(`${s}T00:00:00Z`)), s).toBe(false);
  });
  it('columns: 2 on a phone, 3 on a wide panel, 4 from there', () => {
    expect([238, 360, 439, 440, 639, 640, 1200].map(hubColumns)).toEqual([2, 2, 2, 3, 3, 4, 4]);
  });
  it('the flag: on by default, ?shophub=0 or the stored 0 falls back, ?shophub=1 wins', () => {
    expect(shopHubOn(true, null, null)).toBe(true);
    expect(shopHubOn(true, '0', null)).toBe(false);
    expect(shopHubOn(true, null, '0')).toBe(false);
    expect(shopHubOn(true, '1', '0')).toBe(true);
    expect(shopHubOn(false, null, null)).toBe(false);
    expect(shopHubOn(false, null, '1')).toBe(true);
  });
});

describe('LF9 one-line tile names', () => {
  it('every category name is 14 characters at most (the event stall name carries the season and is left out)', () => {
    const names = (nodes: readonly { name: string; children?: readonly unknown[] }[]): string[] =>
      nodes.flatMap((n) => [n.name, ...names((n.children ?? []) as { name: string }[])]);
    const list = [SHOP_HUB.featured?.name ?? '', ...names(SHOP_HUB.nodes)].filter((n) => n !== '');
    for (const n of list) expect(n.length, n).toBeLessThanOrEqual(14);
  });
});
