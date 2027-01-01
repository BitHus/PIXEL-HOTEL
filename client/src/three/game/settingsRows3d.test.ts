import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Controls hints stay visible when the player switches a row on or off.
function controlHints(file: string): string[] {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  return Array.from(source.matchAll(/'([^'\n]+)',\s*'Controls'/g), match => match[1]!);
}

describe('Settings hints', () => {
  it('always collects nearby loot even if the device previously preferred rare drops', () => {
    const source = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
    expect(source('../core/hud.ts')).not.toContain('Pick up: Rare and better');
    expect(source('../main.ts')).not.toContain('api.pickupFilter = loadPrefs');
    expect(source('./tavernHud3d.ts')).not.toContain('togglePickup');
  });

  it('explains one-tap carry without exposing URL switches in Controls', () => {
    const hints = controlHints('./settingsRows3d.ts');
    expect(hints.some(text => text.includes('guest you tapped'))).toBe(true);
    expect(hints.join(' ')).not.toMatch(/\?\w+=/);
  });
});
