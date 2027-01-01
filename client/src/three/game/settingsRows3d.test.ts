import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Controls hints stay visible when the player switches a row on or off.
function controlHints(file: string): string[] {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  return Array.from(source.matchAll(/'([^'\n]+)',\s*'Controls'/g), match => match[1]!);
}

describe('Settings hints', () => {
  it('explains pickup for both modes without implying Rare and better is selected', () => {
    const hint = controlHints('../core/hud.ts').find(text => text.includes('drops'));
    expect(hint).toMatch(/walk over/i);
    expect(hint).not.toMatch(/^Rare and better:/);
  });

  it('explains one-tap carry without exposing URL switches in Controls', () => {
    const hints = controlHints('./settingsRows3d.ts');
    expect(hints.some(text => text.includes('guest you tapped'))).toBe(true);
    expect(hints.join(' ')).not.toMatch(/\?\w+=/);
  });
});
