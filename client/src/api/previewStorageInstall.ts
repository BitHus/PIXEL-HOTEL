// Import this FIRST in every page entry: under /preview/<branch>/ it swaps window.localStorage for a prefixed view
// (api/previewStorage.ts) so a preview never reads or writes the live saves. On the live game it does nothing.
import { prefixedStorage, previewPrefix } from './previewStorage.ts';

try {
  const prefix = typeof location === 'undefined' ? null : previewPrefix(location.pathname);
  if (prefix) {
    const real = window.localStorage;
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => prefixedStorage(real, prefix) });
  }
} catch {
  // Storage blocked: the game already copes with that.
}
