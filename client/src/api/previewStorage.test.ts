import { describe, expect, it } from 'vitest';
import { prefixedStorage, previewName, previewPrefix } from './previewStorage.ts';

function fake(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  } as Storage;
}

describe('preview storage', () => {
  it('detects preview paths only', () => {
    expect(previewName('/preview/cloud-foo/')).toBe('cloud-foo');
    expect(previewName('/preview/cloud-foo/index.html')).toBe('cloud-foo');
    expect(previewName('/preview/')).toBeNull();
    expect(previewName('/')).toBeNull();
    expect(previewName('/index.html')).toBeNull();
    expect(previewName('/previews/x/')).toBeNull();
    expect(previewPrefix('/')).toBeNull();
    expect(previewPrefix('/preview/a-b/')).toBe('preview:a-b:');
  });
  it('keeps preview keys apart from live keys', () => {
    const real = fake();
    real.setItem('pixel-hotel.save.v1', 'LIVE');
    const p = prefixedStorage(real, 'preview:a:');
    expect(p.getItem('pixel-hotel.save.v1')).toBeNull();
    p.setItem('pixel-hotel.save.v1', 'PREVIEW');
    expect(real.getItem('pixel-hotel.save.v1')).toBe('LIVE');
    expect(real.getItem('preview:a:pixel-hotel.save.v1')).toBe('PREVIEW');
    expect(p.length).toBe(1);
    expect(p.key(0)).toBe('pixel-hotel.save.v1');
    p.clear();
    expect(real.getItem('pixel-hotel.save.v1')).toBe('LIVE');
    expect(p.length).toBe(0);
  });
  it('two previews do not share keys', () => {
    const real = fake();
    prefixedStorage(real, 'preview:a:').setItem('k', '1');
    expect(prefixedStorage(real, 'preview:b:').getItem('k')).toBeNull();
  });
});
