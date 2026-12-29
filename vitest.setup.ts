// Every fc.assert in every test file gets the same fixed seed (a flaky property test is a test nobody trusts).
import fc from 'fast-check';
import { FUZZ_SEED } from './shared/src/fuzz.ts';

fc.configureGlobal({ seed: FUZZ_SEED });

// Project 'kept' (vitest.config.ts): a worker runs many test files and keeps the rules (shared/) and Three.js loaded, the slow part.
// Every file still starts from the same state, whatever ran before it:
//  - client modules and test helpers are loaded again for every file (they hold icons, settings, "already loaded" flags);
//  - the rules stay loaded only while their data is untouched: a file that changed it (a test that turns a switch, a room shape that joins
//    ROOM_SHAPES at the first visit) makes the next file load them again.
// Unloading = the steps of Vitest's own resetModules. If a Vitest update moves these internals this throws, it never skips quietly.
if (process.env.VITEST_KEPT) {
  interface LoadedModule { promise?: unknown; exports?: unknown; evaluated: boolean; importers: Set<string> }
  const g = globalThis as {
    __vitest_worker__?: { evaluatedModules?: { idToModuleMap?: Map<string, LoadedModule> } };
    __keptRules?: { paths: Set<string>; print: string };
  };
  const loaded = g.__vitest_worker__?.evaluatedModules?.idToModuleMap;
  if (!loaded) throw new Error('vitest.setup.ts: cannot find the loaded modules of this worker (Vitest changed?). Run with VITEST_ISOLATE=1 and repair this.');
  const plain = (_key: string, v: unknown): unknown => (v instanceof Map || v instanceof Set ? [...v] : typeof v === 'function' ? undefined : v);
  const rulesPrint = (paths: Iterable<string>): string => {
    let out = '';
    for (const p of paths) {
      const m = loaded.get(p);
      // An unloaded module gives another print, so the rules load again.
      out += m?.evaluated ? Object.values(m.exports as object).map((v) => (typeof v === 'function' ? '' : JSON.stringify(v, plain))).join() : `unloaded ${p}`;
    }
    return out;
  };
  const unload = (which: (path: string) => boolean): void => {
    for (const [path, m] of loaded) {
      if (!/\/(client|shared)\//.test(path) || !which(path)) continue;
      m.promise = undefined;
      m.exports = undefined;
      m.evaluated = false;
      m.importers.clear();
    }
  };
  const kept = g.__keptRules;
  unload((p) => !kept?.paths.has(p) || p.includes('/client/'));
  if (!kept || rulesPrint(kept.paths) !== kept.print) {
    unload(() => true);
    const { recipesOn, RECIPES_ENABLED } = await import('./shared/src/index.ts');
    if (recipesOn() !== RECIPES_ENABLED) throw new Error('vitest.setup.ts: fresh rules expected');
    const paths = new Set([...loaded].filter(([p, m]) => p.includes('/shared/') && m.evaluated).map(([p]) => p));
    g.__keptRules = { paths, print: rulesPrint(paths) };
  }
}
