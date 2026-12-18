// CHEAT GATE (tester 18 Dec, HIGH 1): debug grants (test gold, test furniture) work only where the URL words work: the dev server
// and local hosts (pageQuery.ts urlWordsTrusted). On a public host (pocketbarrel.com, GitHub Pages) every grant is refused, in the
// Settings row AND in the API call itself, so neither a tap nor a console call mints anything. No rule, no save field.
import { urlWordsTrusted } from './pageQuery.ts';

/** True when a debug grant may run here: the dev server or a local host. Pure on its argument (the default reads the page). */
export function cheatsAllowed(trusted: boolean = urlWordsTrusted()): boolean {
  return trusted;
}
