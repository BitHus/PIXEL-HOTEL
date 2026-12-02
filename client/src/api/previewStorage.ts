// PREVIEW BUILDS (docs/OPS.md PREVIEW LINKS): a branch build served under /preview/<branch>/ shares the origin (and so
// localStorage) with the live game. To never touch live saves, every key a preview page reads or writes gets a prefix.
// Pure helpers here; previewStorageInstall.ts wires them in before anything else runs.

/** The preview branch folder when the page path is /preview/<name>/..., else null. */
export function previewName(pathname: string): string | null {
  const m = /^\/preview\/([A-Za-z0-9._-]+)(?:\/|$)/.exec(pathname);
  return m ? m[1] : null;
}

/** The key prefix for a preview page, null on the live game. */
export function previewPrefix(pathname: string): string | null {
  const n = previewName(pathname);
  return n ? `preview:${n}:` : null;
}

/** A Storage-like view of `real` where every key lives under `prefix` (length, key, clear only see that prefix). */
export function prefixedStorage(real: Storage, prefix: string): Storage {
  const mine = (): string[] => {
    const out: string[] = [];
    for (let i = 0; i < real.length; i++) {
      const k = real.key(i);
      if (k !== null && k.startsWith(prefix)) out.push(k);
    }
    return out;
  };
  const api = {
    get length() { return mine().length; },
    key: (i: number): string | null => { const k = mine()[i]; return k === undefined ? null : k.slice(prefix.length); },
    getItem: (k: string): string | null => real.getItem(prefix + k),
    setItem: (k: string, v: string): void => real.setItem(prefix + k, v),
    removeItem: (k: string): void => real.removeItem(prefix + k),
    clear: (): void => { for (const k of mine()) real.removeItem(k); },
  };
  return api as Storage;
}
