// Heavy tools wait for their turn on the owner's PC (pixel-hotel-team/mag-testen.sh: at most two heavy jobs). Anywhere else this does nothing.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const GATE = 'C:/Users/ajren/pixel-hotel-team/mag-testen.sh';
const BASH = 'C:/Program Files/Git/bin/bash.exe';
/** Starts this same command again inside a slot, and ends with its exit code. Inside a slot already: goes straight on. */
export function waitForTurn() {
  if (process.env.MAG_TESTEN_BEURT || !existsSync(GATE) || !existsSync(BASH)) return;
  const r = spawnSync(BASH, [GATE, '--wacht', '--', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
