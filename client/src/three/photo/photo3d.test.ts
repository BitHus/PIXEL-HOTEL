import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeDocument, FakeEl } from '../../testDom.ts';
import { setupPhoto3d, type Photo3dHooks } from './photo3d.ts';

const shot = vi.hoisted(() => ({ done: (): void => {} }));
vi.mock('./photoCapture.ts', () => ({
  createPhotoCapture: () => ({ open: vi.fn(), setPreset: vi.fn(), shoot: () => new Promise((r) => (shot.done = () => r({ blob: new Blob(['x']), w: 2, h: 2 }))) }),
}));

beforeEach(() => {
  vi.stubGlobal('document', fakeDocument());
  vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: () => ({ matches: true }) }));
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 0));
});
afterEach(() => void vi.unstubAllGlobals());
const settle = () => new Promise((r) => setTimeout(r, 10));

it('a photo that is ready after you closed photo mode does not wait there on the next open', async () => {
  const ui = new FakeEl();
  const photo = setupPhoto3d({
    api: { getPlayer: async () => ({ innName: '', name: 'Robin' }) }, ui, panels: { close: vi.fn() }, toast: vi.fn(), renderer: {}, pixel: () => false, addToMenu: vi.fn(),
  } as unknown as Photo3dHooks);
  const cardBack = ui.all().find((e) => e.children.some((c) => c instanceof FakeEl && c.className.includes('photo-card')))!;
  photo.open();
  ui.find('photo-shutter').click();
  await settle();
  photo.close();
  shot.done();
  await settle();
  photo.open();
  expect(cardBack.hidden).toBe(true);
  ui.find('photo-shutter').click();
  await settle();
  shot.done();
  await settle();
  expect(cardBack.hidden).toBe(false);
});
