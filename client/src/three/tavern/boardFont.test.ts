import { expect, it, vi } from 'vitest';

it('can draw before page styles are available and then picks up the game font', async () => {
  vi.resetModules();
  const { boardFont } = await import('./boardFont.ts');
  try {
    vi.stubGlobal('document', {});
    expect(boardFont()).toBe('monospace');
    vi.stubGlobal('document', { body: {} });
    vi.stubGlobal('getComputedStyle', () => ({
      getPropertyValue: (key: string) => key === '--font' ? ' "Game Font", sans-serif ' : '',
    }));
    expect(boardFont()).toBe('"Game Font", sans-serif');
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
