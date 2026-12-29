import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const px = (text: string, find: RegExp): number => Number(find.exec(text)?.[1] ?? NaN);

describe('the Workshop tabs on a PC', () => {
  it('six tabs fit on the panel, so none ends up under the right HUD column (seen: e2e/panelTabs.mjs)', () => {
    const width = px(css('./ui.css'), /\.workshop-panel:not\(\.wide\) \{\s*width: min\((\d+)px/);
    const close = px(css('../three/game/progress3d.css'), /> \.panel-tabs \{ max-width: calc\(100% - (\d+)px\)/);
    const lantern = css('./lantern.css').slice(css('./lantern.css').indexOf('UIR-12 tabs'));
    const [gap, left, tab] = [px(lantern, /gap: (\d+)px/), px(lantern, /padding-left: (\d+)px/), px(lantern, /min-width: (\d+)px/)];
    const openTab = 126; // measured: the hammer with the word Crafting, the widest one
    expect(width - close).toBeGreaterThanOrEqual(left + openTab + 5 * tab + 5 * gap);
  });
});
