import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// The sound asks from the first frame, long before the land's code is in: what the lazy land (runs3d.ts) has no idle answer for throws there.
it('everything the sound asks the land has an answer before the land is loaded', () => {
  const read = (f: string): string => readFileSync(resolve(import.meta.dirname, f), 'utf8');
  const wire = /setupSoundWire3d\(\{.*\}\);/.exec(read('../main.ts'))![0];
  const idle = /lazyPart<Realm3d>\(\{([\s\S]*?)\n {2}\}, async/.exec(read('runs3d.ts').replace(/\r/g, ''))![1]!;
  const asked = [...wire.matchAll(/realm\.(\w+)/g)].map((m) => m[1]!);
  expect(asked.length).toBeGreaterThan(2);
  for (const name of asked) expect(idle, name).toMatch(new RegExp(`^ {4}(async )?${name}[:(]`, 'm'));
});
