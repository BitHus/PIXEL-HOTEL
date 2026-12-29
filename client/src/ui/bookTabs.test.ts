import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { familyIconUrls } from '../three/core/familyIcons.ts';
import { TAB_ITEMS } from './bookPanel.ts';

const pictures = familyIconUrls();
it('every Book tab wears a bag picture of its own', () => {
  const ids = Object.values(TAB_ITEMS);
  for (const id of ids) expect(pictures.has(id), id).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
it('the Catalog, Workshop, Skills and Menu tabs wear bag pictures that exist', () => {
  const src = (f: string): string => readFileSync(new URL(`./${f}.ts`, import.meta.url), 'utf8');
  // a row [id, icon, 'Name', 'item'], or the Skills' branch list
  const rows = ['catalogPanel', 'workshopPanel', 'menuPanel'].flatMap((f) => [...src(f).matchAll(/\['\w+', '\w+', '[\w ]+', '(\w+)'\]/g)].map((m) => m[1]!));
  const skills = [.../BRANCH_ITEM: [^{]*\{([^}]*)\}/.exec(src('skillsPanel'))![1]!.matchAll(/: '(\w+)'/g)].map((m) => m[1]!);
  expect([rows.length, skills.length]).toEqual([14, 7]);
  for (const id of [...rows, ...skills]) expect(pictures.has(id), id).toBe(true);
});
