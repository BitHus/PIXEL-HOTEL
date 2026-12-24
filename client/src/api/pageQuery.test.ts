import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { honouredSearch, localHost, pageSearch, trialSearch } from './pageQuery.ts';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const CHEATS = '?carnival=1&stage=0&season=midwinter&square=1&park=1&life=1&packsonly=1&trophies=1&plate=1&e2e&water=1';

describe('URL words (pageQuery)', () => {
  it('only local hosts are trusted', () => {
    for (const h of ['localhost', '127.0.0.1', '[::1]', '10.0.0.4', '192.168.1.20', '172.16.0.9', '172.31.9.9', 'mypc.local']) expect(localHost(h), h).toBe(true);
    for (const h of ['pocketbarrel.com', 'www.pocketbarrel.com', 'server.pocketbarrel.com', 'bithus.github.io', '203.0.113.7', '172.32.0.1', 'localhost.example.com', '10.example.com', '']) expect(localHost(h), h).toBe(false);
  });

  it('a public host keeps the look-only words and nothing else', () => {
    expect(honouredSearch(CHEATS, false)).toBe('');
    expect(honouredSearch(`${CHEATS}&hour=18.5&weather=rain&quality=low&stats`, false)).toBe('?hour=18.5&weather=rain&quality=low&stats=');
    expect(honouredSearch(CHEATS, true)).toBe(CHEATS);
  });

  it('reads the page through the host check in a build', () => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal('location', { hostname: 'pocketbarrel.com', search: '?stage=0&weather=rain' });
    expect(pageSearch()).toBe('?weather=rain');
    expect(trialSearch()).toBe('');
    vi.stubGlobal('location', { hostname: 'bithus.github.io', search: '?e2e' });
    expect(pageSearch()).toBe('');
    vi.stubGlobal('location', { hostname: 'localhost', search: '?e2e&stage=0' });
    expect(pageSearch()).toBe('?e2e&stage=0');
    expect(trialSearch()).toBe('?e2e&stage=0');
  });

  it('the dev server trusts every word on any host', () => {
    vi.stubEnv('DEV', true);
    vi.stubGlobal('location', { hostname: 'pocketbarrel.com', search: '?stage=0' });
    expect(pageSearch()).toBe('?stage=0');
  });

  it('is empty without a page', () => {
    vi.stubGlobal('location', undefined);
    expect(pageSearch()).toBe('');
    expect(trialSearch()).toBe('');
  });
});

// The guard: one reader of the address. Exempt = pageQuery.ts itself and the scripts of the dev-only pages (three-*.html), which the
// build does not include (checked below).
const DEV_PAGE_SCRIPTS = [
  'three/blocks/blockIconBake.ts', 'three/blocks/gemGallery.ts', 'three/fx/dropGallery.ts', 'three/fx/gemIconBake.ts', 'three/fx/iconBake.ts', 'three/fx/metalGallery.ts', 'three/models/gallery.ts',
  'three/people/gallery3d.ts', 'three/square/townPreview.ts', 'three/thumbs/thumbGallery.ts',
];
const DIRECT_READ = [
  /\blocation\s*(\?\.|\.)\s*(search|hash|href)\b/,
  /\bdocument\s*\.\s*(URL|documentURI|location)\b/,
  /\bnew URL\(\s*(window\.|globalThis\.|self\.)?location\b/,
  /\{[^}]*\b(search|hash|href)\b[^}]*\}\s*=\s*(window\.|globalThis\.)?location\b/,
  /\blocation\s*\[/,
];
const readsAddress = (code: string): boolean => DIRECT_READ.some((re) => re.test(code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1')));

describe('no direct read of the query string', () => {
  const src = fileURLToPath(new URL('..', import.meta.url));

  it('every file reads the address through pageQuery.ts', () => {
    const files = (readdirSync(src, { recursive: true }) as string[])
      .map((f) => f.replace(/\\/g, '/'))
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'api/pageQuery.ts' && !DEV_PAGE_SCRIPTS.includes(f));
    expect(files.length).toBeGreaterThan(300);
    expect(files.filter((f) => readsAddress(readFileSync(`${src}/${f}`, 'utf8')))).toEqual([]);
  });

  it('the guard sees the usual forms', () => {
    for (const code of ['new URLSearchParams(location.search)', 'window.location.hash', 'const { search } = window.location;', 'new URL(location.href)']) expect(readsAddress(code), code).toBe(true);
    expect(readsAddress('// location.search\nlocation.reload();')).toBe(false);
  });

  it('the exempt dev pages are not part of the build', () => {
    const config = readFileSync(fileURLToPath(new URL('../../vite.config.ts', import.meta.url)), 'utf8');
    const inputs = [...config.matchAll(/resolve\(__dirname, '([\w-]+\.html)'\)/g)].map((m) => m[1]).sort();
    expect(inputs).toEqual(['index.html', 'three.html', 'voxel.html']);
  });
});
